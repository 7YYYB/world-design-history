/**
 * Three.js Single-Canvas Multi-Slot 3D Slit-Scan Time-Block Engine
 *
 * 完整复刻 /films 页的 3D 渲染管线：
 * 1. 单个全屏透明 WebGLRenderer（LinearSRGBColorSpace + setScissorTest），遍历可见格子按 rect 裁剪渲染；
 * 2. 窄视角透视相机 FOV=14°，球坐标 (r=8.6, phi=π/2-0.2, theta=0.52) 呈现微透视等距果冻块观感；
 * 3. 三层透明几何体叠放（depthWrite=false）：
 *    - 外壳 RoundedBoxGeometry(2, 0.92, 2.4, 8, 0.24)：4 侧面 1px 狭缝扫描 CanvasTexture（right 0.3 / left 0.9 / top 0.8 / bottom 0.92，renderOrder=50）
 *    - 内部 20 层圆角时间切片 ShapeGeometry：5 秒生命周期错峰从 z=+1.16 漂向 z=-1.16，三角淡入淡出包络（峰值 0.17，renderOrder=10..29）
 *    - 正面实时画面盖板 ShapeGeometry：直接贴 VideoTexture/CanvasTexture（opacity=0.82，z=1.188，renderOrder=100）
 * 4. Rec.709 提色 ShaderMaterial（sat=1.3, gain=1.08）；
 * 5. 空闲正弦微晃 + 鼠标阻尼视差 + 滚动视差 + Hover 灵敏度提升与轻盈上浮（y += 0.04）。
 */

import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

const BLOCK_W = 2.0;
const BLOCK_H = 0.92;
const BLOCK_D = 2.4;
const CORNER_R = 0.24;
const ASPECT_COMP = BLOCK_W / BLOCK_H / (16 / 9); // ≈ 1.2228

const CAP_W = 256;
const CAP_H = 144;
const EDGE_DEPTH = 120;
const SLICE_COUNT = 20;
const SLICE_LIFETIME = 5.0;

const CROP_TOP_Y = Math.round(CAP_H * (1 - 1 / ASPECT_COMP) * 0.5 + 2); // ≈ 15
const CROP_BOT_Y = CAP_H - CROP_TOP_Y - 1; // ≈ 128

const VERT_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG_SHADER = /* glsl */ `
  uniform sampler2D map;
  uniform float opacity;
  uniform float sat;
  uniform float gain;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor = vec4(mix(vec3(l), c, sat) * gain, opacity);
  }
`;

function createGradeMaterial(texture, opacity, side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    uniforms: {
      map: { value: texture },
      opacity: { value: opacity },
      sat: { value: 1.3 },
      gain: { value: 1.08 },
    },
    transparent: true,
    depthWrite: false,
    side,
  });
}

function makeCanvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Create a rounded-rectangle ShapeGeometry with UVs mapped cleanly to the cropped 16:9 video slice.
 */
function createRoundedPlaneGeometry(scale = 1.0) {
  const w = BLOCK_W * scale;
  const h = BLOCK_H * scale;
  const r = CORNER_R * scale;
  const hw = w * 0.5;
  const hh = h * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ShapeGeometry(shape, 12);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const u = px / w + 0.5;
    const v = 0.5 + (py / h) / ASPECT_COMP;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Create the RoundedBoxGeometry outer shell with seamless front-to-back slit-scan UVs on the 4 side faces.
 */
function createSlitShellGeometry() {
  const geo = new RoundedBoxGeometry(BLOCK_W, BLOCK_H, BLOCK_D, 8, CORNER_R);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const faceVerts = pos.count / 6;

  for (let i = 0; i < pos.count; i++) {
    const side = Math.floor(i / faceVerts);
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);

    const nx = Math.max(0, Math.min(1, px / BLOCK_W + 0.5));
    const ny = Math.max(0, Math.min(1, 0.5 + (py / BLOCK_H) / ASPECT_COMP));
    const nz = Math.max(0, Math.min(1, (BLOCK_D * 0.5 - pz) / BLOCK_D));

    if (side === 0 || side === 1) {
      // Right (+X) and Left (-X): canvas is 120×144, newest column at x=0 (u=0 -> front nz=0)
      uv.setXY(i, nz, ny);
    } else if (side === 2 || side === 3) {
      // Top (+Y) and Bottom (-Y): canvas is 256×120, newest row at y=0 (v=1 -> front nz=0)
      uv.setXY(i, nx, 1 - nz);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

class FilmBlockInstance {
  constructor({ slotEl, glowEl, source, index, sharedShellGeo, sharedFrontGeo, sharedSliceGeo }) {
    this.slotEl = slotEl;
    this.glowEl = glowEl;
    this.glowCtx = glowEl && glowEl.tagName === 'CANVAS' ? glowEl.getContext('2d') : null;
    this.source = source;
    this.index = index;
    this.phase = 1.3 * index;

    this.scene = new THREE.Scene();
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    // Offscreen sampling & 4 slit-scan canvases
    this.capCanvas = document.createElement('canvas');
    this.capCanvas.width = CAP_W;
    this.capCanvas.height = CAP_H;
    this.capCtx = this.capCanvas.getContext('2d');

    this.topCanvas = document.createElement('canvas');
    this.topCanvas.width = CAP_W;
    this.topCanvas.height = EDGE_DEPTH;
    this.topCtx = this.topCanvas.getContext('2d');

    this.bottomCanvas = document.createElement('canvas');
    this.bottomCanvas.width = CAP_W;
    this.bottomCanvas.height = EDGE_DEPTH;
    this.bottomCtx = this.bottomCanvas.getContext('2d');

    this.leftCanvas = document.createElement('canvas');
    this.leftCanvas.width = EDGE_DEPTH;
    this.leftCanvas.height = CAP_H;
    this.leftCtx = this.leftCanvas.getContext('2d');

    this.rightCanvas = document.createElement('canvas');
    this.rightCanvas.width = EDGE_DEPTH;
    this.rightCanvas.height = CAP_H;
    this.rightCtx = this.rightCanvas.getContext('2d');

    this.topTex = makeCanvasTexture(this.topCanvas);
    this.bottomTex = makeCanvasTexture(this.bottomCanvas);
    this.leftTex = makeCanvasTexture(this.leftCanvas);
    this.rightTex = makeCanvasTexture(this.rightCanvas);

    // 1a. Far inner shell walls (left + bottom, BackSide, renderOrder 5) visible through translucent right face
    const invisibleMat = new THREE.MeshBasicMaterial({ visible: false });
    this.innerShellMats = [
      invisibleMat,
      createGradeMaterial(this.leftTex, 0.90, THREE.BackSide),
      invisibleMat,
      createGradeMaterial(this.bottomTex, 0.92, THREE.BackSide),
      invisibleMat,
      invisibleMat,
    ];
    this.innerShellMesh = new THREE.Mesh(sharedShellGeo, this.innerShellMats);
    this.innerShellMesh.renderOrder = 5;
    this.pivot.add(this.innerShellMesh);

    // 1b. Near outer slit-scan shell walls (right + top, FrontSide, renderOrder 50)
    this.shellMats = [
      createGradeMaterial(this.rightTex, 0.30, THREE.FrontSide),
      createGradeMaterial(this.leftTex, 0.90, THREE.FrontSide),
      createGradeMaterial(this.topTex, 0.80, THREE.FrontSide),
      createGradeMaterial(this.bottomTex, 0.92, THREE.FrontSide),
      invisibleMat,
      invisibleMat,
    ];
    this.shellMesh = new THREE.Mesh(sharedShellGeo, this.shellMats);
    this.shellMesh.renderOrder = 50;
    this.pivot.add(this.shellMesh);

    // 2. 20 internal time-slices (order 10..29)
    this.slices = [];
    for (let i = 0; i < SLICE_COUNT; i++) {
      const sc = document.createElement('canvas');
      sc.width = CAP_W;
      sc.height = CAP_H;
      const sctx = sc.getContext('2d');
      const stex = makeCanvasTexture(sc);
      const smat = createGradeMaterial(stex, 0, THREE.DoubleSide);
      const mesh = new THREE.Mesh(sharedSliceGeo, smat);
      mesh.renderOrder = 10 + i;
      this.pivot.add(mesh);

      this.slices.push({
        canvas: sc,
        ctx: sctx,
        tex: stex,
        mat: smat,
        mesh,
        born: -((i + 0.5) * SLICE_LIFETIME) / SLICE_COUNT,
      });
    }

    // 3. Front live video cap (order 100)
    if (this.source.isVideo) {
      this.frontTex = new THREE.VideoTexture(this.source.getElement());
      this.frontTex.minFilter = THREE.LinearFilter;
      this.frontTex.magFilter = THREE.LinearFilter;
      this.frontTex.generateMipmaps = false;
    } else {
      this.frontTex = makeCanvasTexture(this.source.getElement());
    }
    this.frontMat = createGradeMaterial(this.frontTex, 0.82);
    this.frontMesh = new THREE.Mesh(sharedFrontGeo, this.frontMat);
    this.frontMesh.position.z = 1.188;
    this.frontMesh.renderOrder = 100;
    this.pivot.add(this.frontMesh);

    // Motion & state
    this.primed = false;
    this.clock = 0;
    this.hoverTarget = 0;
    this.hover = 0;
    this.tiltX = 0;
    this.tiltY = 0;
    this.visible = true;

    this._onEnter = () => { this.hoverTarget = 1; };
    this._onLeave = () => { this.hoverTarget = 0; };
    slotEl.addEventListener('pointerenter', this._onEnter);
    slotEl.addEventListener('pointerleave', this._onLeave);
    slotEl.addEventListener('focusin', this._onEnter);
    slotEl.addEventListener('focusout', this._onLeave);

    // Immediately pre-populate synthetic clips with rich historical slit-scan depth!
    if (!this.source.isVideo) {
      this._primeSyntheticHistory();
    }
  }

  _primeSyntheticHistory() {
    const nowT = this.source.getCurrentTime();
    const dtPerPx = 1 / 28; // ~4.3s of history across 120px depth
    // Fill 120 historical rows/columns back-to-front (step=2 for ultra-fast startup <15ms!)
    for (let d = EDGE_DEPTH - 1; d >= 0; d -= 2) {
      const sampleT = nowT - d * dtPerPx;
      this.source.renderAt(this.capCtx, CAP_W, CAP_H, sampleT);
      const span = d === 0 ? 1 : 2;
      const rowY = Math.max(0, d - 1);
      this.topCtx.drawImage(this.capCanvas, 0, CROP_TOP_Y, CAP_W, 1, 0, rowY, CAP_W, span);
      this.bottomCtx.drawImage(this.capCanvas, 0, CROP_BOT_Y, CAP_W, 1, 0, rowY, CAP_W, span);
      this.leftCtx.drawImage(this.capCanvas, 0, 0, 1, CAP_H, rowY, 0, span, CAP_H);
      this.rightCtx.drawImage(this.capCanvas, CAP_W - 1, 0, 1, CAP_H, rowY, 0, span, CAP_H);
    }

    // Prime all 20 slices with their staggered historical timestamps
    for (let i = 0; i < this.slices.length; i++) {
      const s = this.slices[i];
      const age = this.clock - s.born;
      this.source.renderAt(s.ctx, CAP_W, CAP_H, nowT - age);
      s.tex.needsUpdate = true;
    }

    // Draw current frame into capCanvas & ambient glow
    this.source.drawTo(this.capCtx, CAP_W, CAP_H);
    this._syncGlow();

    this.topTex.needsUpdate = true;
    this.bottomTex.needsUpdate = true;
    this.leftTex.needsUpdate = true;
    this.rightTex.needsUpdate = true;
    this.frontTex.needsUpdate = true;
    this.primed = true;
    this._updateSlicesLayout();
  }

  _syncGlow() {
    if (this.glowCtx) {
      this.glowCtx.drawImage(this.capCanvas, 0, 0, this.glowEl.width, this.glowEl.height);
    }
  }

  _sampleCurrentFrame() {
    this.source.drawTo(this.capCtx, CAP_W, CAP_H);
    this._syncGlow();

    if (!this.primed) {
      // First real video frame: stretch 1px border strip across full 120px depth & prime slices
      this.topCtx.drawImage(this.capCanvas, 0, CROP_TOP_Y, CAP_W, 1, 0, 0, CAP_W, EDGE_DEPTH);
      this.bottomCtx.drawImage(this.capCanvas, 0, CROP_BOT_Y, CAP_W, 1, 0, 0, CAP_W, EDGE_DEPTH);
      this.leftCtx.drawImage(this.capCanvas, 0, 0, 1, CAP_H, 0, 0, EDGE_DEPTH, CAP_H);
      this.rightCtx.drawImage(this.capCanvas, CAP_W - 1, 0, 1, CAP_H, 0, 0, EDGE_DEPTH, CAP_H);

      for (const s of this.slices) {
        s.ctx.drawImage(this.capCanvas, 0, 0);
        s.tex.needsUpdate = true;
      }
      this.primed = true;
    } else {
      // Shift edge buffers 1px deeper along Z and stamp newest 1px border at row/col 0
      this.topCtx.drawImage(this.topCanvas, 0, 1);
      this.topCtx.drawImage(this.capCanvas, 0, CROP_TOP_Y, CAP_W, 1, 0, 0, CAP_W, 1);

      this.bottomCtx.drawImage(this.bottomCanvas, 0, 1);
      this.bottomCtx.drawImage(this.capCanvas, 0, CROP_BOT_Y, CAP_W, 1, 0, 0, CAP_W, 1);

      this.leftCtx.drawImage(this.leftCanvas, 1, 0);
      this.leftCtx.drawImage(this.capCanvas, 0, 0, 1, CAP_H, 0, 0, 1, CAP_H);

      this.rightCtx.drawImage(this.rightCanvas, 1, 0);
      this.rightCtx.drawImage(this.capCanvas, CAP_W - 1, 0, 1, CAP_H, 0, 0, 1, CAP_H);
    }

    this.topTex.needsUpdate = true;
    this.bottomTex.needsUpdate = true;
    this.leftTex.needsUpdate = true;
    this.rightTex.needsUpdate = true;
    if (!this.source.isVideo) {
      this.frontTex.needsUpdate = true;
    }
  }

  _updateSlicesLayout() {
    // Update lifecycle & position along Z, then sort back-to-front for clean alpha blending
    for (let i = 0; i < this.slices.length; i++) {
      const s = this.slices[i];
      if (this.clock - s.born >= SLICE_LIFETIME) {
        while (this.clock - s.born >= SLICE_LIFETIME) {
          s.born += SLICE_LIFETIME;
        }
        s.ctx.drawImage(this.capCanvas, 0, 0);
        s.tex.needsUpdate = true;
      }
      const l = Math.max(0, Math.min(1, (this.clock - s.born) / SLICE_LIFETIME));
      s.mesh.position.z = 1.16 - 2.32 * l;
      const env = Math.max(0, Math.min(1, l / 0.12, (1 - l) / 0.12));
      s.mat.uniforms.opacity.value = 0.17 * env;
      s._z = s.mesh.position.z;
    }

    const sorted = this.slices.slice().sort((a, b) => a._z - b._z);
    for (let i = 0; i < sorted.length; i++) {
      sorted[i].mesh.renderOrder = 10 + i;
    }
  }

  update(dt, nowMs, running, pointerNdcX, rect, viewportW, viewportH) {
    // Advance clock & video frame sampling only while running & visible
    if (running && this.visible) {
      this.clock += dt;
      if (this.source.step(nowMs)) {
        this._sampleCurrentFrame();
      }
      this._updateSlicesLayout();
    }

    // Hover smoothing (6 * dt) & tilt smoothing (3 * dt)
    const hStep = Math.min(1, 6 * dt);
    this.hover += (this.hoverTarget - this.hover) * hStep;

    const slotCenterNdcX = ((rect.left + rect.width * 0.5) / Math.max(1, viewportW)) * 2 - 1;
    const slotCenterY = rect.top + rect.height * 0.5;

    const idleYaw = running ? 0.06 * Math.sin(0.35 * this.clock + this.phase) : 0;
    const idlePitch = running ? 0.03 * Math.sin(0.27 * this.clock + 1.7 * this.phase) : 0;

    const targetYaw = idleYaw + (pointerNdcX - slotCenterNdcX) * (0.04 + 0.10 * this.hover);
    const targetPitch = idlePitch - ((slotCenterY / Math.max(1, viewportH) - 0.5) * 0.12);

    const tStep = Math.min(1, 3 * dt);
    this.tiltY += (targetYaw - this.tiltY) * tStep;
    this.tiltX += (targetPitch - this.tiltX) * tStep;

    this.pivot.rotation.y = this.tiltY;
    this.pivot.rotation.x = this.tiltX;
    this.pivot.position.y = 0.04 * this.hover;
  }

  destroy() {
    this.slotEl.removeEventListener('pointerenter', this._onEnter);
    this.slotEl.removeEventListener('pointerleave', this._onLeave);
    this.slotEl.removeEventListener('focusin', this._onEnter);
    this.slotEl.removeEventListener('focusout', this._onLeave);
    this.topTex.dispose();
    this.bottomTex.dispose();
    this.leftTex.dispose();
    this.rightTex.dispose();
    this.frontTex.dispose();
    this.innerShellMats.forEach((m) => m.dispose());
    this.shellMats.forEach((m) => m.dispose());
    this.frontMat.dispose();
    this.slices.forEach((s) => {
      s.tex.dispose();
      s.mat.dispose();
    });
  }
}

export class FilmBlocksStage {
  constructor(canvas, items) {
    this.canvas = canvas;
    this.running = true;
    this.destroyed = false;
    this.pointerNdcX = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setScissorTest(true);

    // Narrow-FOV isometric-feel perspective camera
    this.camera = new THREE.PerspectiveCamera(14, 1.6, 0.1, 50);
    this.camera.position.setFromSphericalCoords(8.6, Math.PI / 2 - 0.2, 0.52);
    this.camera.lookAt(0, 0, 0);

    // Shared geometries across all 6 film blocks
    this.sharedShellGeo = createSlitShellGeometry();
    this.sharedFrontGeo = createRoundedPlaneGeometry(0.965);
    this.sharedSliceGeo = createRoundedPlaneGeometry(0.94);

    this.blocks = items.map((item, index) => new FilmBlockInstance({
      ...item,
      index,
      sharedShellGeo: this.sharedShellGeo,
      sharedFrontGeo: this.sharedFrontGeo,
      sharedSliceGeo: this.sharedSliceGeo,
    }));

    this._onPointerMove = (e) => {
      this.pointerNdcX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    };
    this._onResize = () => this._resize();

    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('resize', this._onResize, { passive: true });

    this._resize();
    this._lastTime = performance.now();
    this._loop = this._loop.bind(this);
    this._rafId = requestAnimationFrame(this._loop);
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  setRunning(next) {
    this.running = Boolean(next);
    for (const b of this.blocks) {
      if (this.running && b.visible) b.source.play();
      else b.source.pause();
    }
  }

  setSlotVisibility(index, isVisible) {
    const b = this.blocks[index];
    if (!b) return;
    b.visible = isVisible;
    if (this.running && isVisible) b.source.play();
    else b.source.pause();
  }

  _loop(now) {
    if (this.destroyed) return;
    this._rafId = requestAnimationFrame(this._loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Clear full viewport first
    this.renderer.setScissorTest(false);
    this.renderer.clear(true, true, true);
    this.renderer.setScissorTest(true);

    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      const rect = b.slotEl.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= vh || rect.width < 2 || rect.height < 2) {
        continue;
      }

      b.update(dt, now, this.running, this.pointerNdcX, rect, vw, vh);

      const x = Math.floor(rect.left);
      const y = Math.floor(vh - rect.bottom);
      const w = Math.ceil(rect.width);
      const h = Math.ceil(rect.height);

      this.renderer.setViewport(x, y, w, h);
      this.renderer.setScissor(x, y, w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.render(b.scene, this.camera);
    }
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this._rafId);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('resize', this._onResize);
    this.blocks.forEach((b) => b.destroy());
    this.sharedShellGeo.dispose();
    this.sharedFrontGeo.dispose();
    this.sharedSliceGeo.dispose();
    this.renderer.dispose();
  }
}
