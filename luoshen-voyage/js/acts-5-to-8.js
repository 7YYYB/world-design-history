import * as THREE from 'three';
import { createSoftGlowTexture } from './procedural-textures.js';
import { PixelNarrativeRenderer } from './pixel-narrative-engine.js?v=20261211a';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-5, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function loadTexPromise(texLoader, url, maxAniso = 4, promises = null) {
  let resolveFn;
  if (promises) {
    promises.push(new Promise((res) => { resolveFn = res; }));
  }
  const tex = texLoader.load(
    url,
    () => { if (resolveFn) resolveFn(); },
    undefined,
    () => { if (resolveFn) resolveFn(); }
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

// ============================================================================
// ACT 5 · 像素叙事世界 · 相遇 -> 赠玉佩 -> 像素玉佩特写放大 (60fps GPU Dot-Matrix!)
// ============================================================================
export class DotscapeAct {
  constructor() {
    this.loadPromises = [];
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.pixelEngine = new PixelNarrativeRenderer();
    this.pixelTex = new THREE.CanvasTexture(this.pixelEngine.canvas);
    this.pixelTex.minFilter = THREE.NearestFilter;
    this.pixelTex.magFilter = THREE.NearestFilter;
    this.pixelTex.generateMipmaps = false;
    this.pixelTex.colorSpace = THREE.SRGBColorSpace;

    // Separate linear-filtered handle for silky GPU bloom taps without CPU blur overhead
    this.bloomTex = new THREE.CanvasTexture(this.pixelEngine.canvas);
    this.bloomTex.minFilter = THREE.LinearFilter;
    this.bloomTex.magFilter = THREE.LinearFilter;
    this.bloomTex.generateMipmaps = false;
    this.bloomTex.colorSpace = THREE.SRGBColorSpace;

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tGrid: { value: this.pixelTex },
        tBloom: { value: this.bloomTex },
        uTime: { value: 0 },
        uZoomK: { value: 0 },
        uRes: { value: new THREE.Vector2(1440, 900) },
        uGridSize: { value: new THREE.Vector2(this.pixelEngine.width, this.pixelEngine.height) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tGrid, tBloom;
        uniform float uTime, uZoomK;
        uniform vec2 uRes, uGridSize;
        varying vec2 vUv;

        void main() {
          // Cover-fit 16:9 pixel canvas cleanly to any viewport aspect (zero black bars!)
          float viewAspect = uRes.x / max(1.0, uRes.y);
          float gridAspect = uGridSize.x / uGridSize.y;
          vec2 uv = vUv;
          if (viewAspect > gridAspect) {
            float sc = gridAspect / viewAspect;
            uv.y = (uv.y - 0.5) * sc + 0.5;
          } else {
            float sc = viewAspect / gridAspect;
            uv.x = (uv.x - 0.5) * sc + 0.5;
          }

          // Quantize cleanly to authentic dotscape grid cell
          vec2 cellF = uv * uGridSize;
          vec2 cellIdx = floor(cellF);
          vec2 cellLocal = fract(cellF) - 0.5;
          vec2 sampleUv = (cellIdx + 0.5) / uGridSize;

          vec3 baseCol = texture2D(tGrid, clamp(sampleUv, 0.001, 0.999)).rgb;

          // 9-tap soft GPU bloom over bright highlights (sun, Luo Shen halo, jade glow)
          vec2 px = 1.65 / uGridSize;
          vec3 bl = vec3(0.0);
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2(-px.x, -px.y)).rgb - 0.44);
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2( 0.0,  -px.y)).rgb - 0.44) * 1.4;
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2( px.x, -px.y)).rgb - 0.44);
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2(-px.x,  0.0 )).rgb - 0.44) * 1.4;
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv).rgb - 0.44) * 2.0;
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2( px.x,  0.0 )).rgb - 0.44) * 1.4;
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2(-px.x,  px.y)).rgb - 0.44);
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2( 0.0,   px.y)).rgb - 0.44) * 1.4;
          bl += max(vec3(0.0), texture2D(tBloom, sampleUv + vec2( px.x,  px.y)).rgb - 0.44);
          bl /= 11.6;

          // Authentic dotscape circular dot mask (inner .36 / outer .64 / gap .42)
          float dist = length(cellLocal);
          float k = clamp((0.64 - dist) / 0.28, 0.0, 1.0);
          float dotMask = mix(0.42, 1.0, k * k * (3.0 - 2.0 * k));
          // Gently soften grid contrast right at end of jade portal zoom into the silk painting
          dotMask = mix(dotMask, 1.0, smoothstep(0.76, 1.0, uZoomK) * 0.55);

          vec3 col = baseCol * dotMask + bl * (0.68 + uZoomK * 0.35);

          // Delicate woven-silk edge vignette
          float vig = 1.0 - 0.14 * dot(vUv - 0.5, vUv - 0.5) * 2.2;
          gl_FragColor = vec4(clamp(col * vig, 0.0, 1.0), 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    // Initial frame so GPU warmup renders real pixel content immediately
    this.pixelEngine.renderFrame(0, 0);
  }

  resize(w, h, dpr = 1) {
    this.mat.uniforms.uRes.value.set(Math.floor(w * dpr), Math.floor(h * dpr));
  }

  render(renderer, targetRT, dt, elapsed, localP) {
    const zoomK = this.pixelEngine.renderFrame(elapsed, clamp(localP, 0, 1));
    this.pixelTex.needsUpdate = true;
    this.bloomTex.needsUpdate = true;
    this.mat.uniforms.uTime.value = elapsed;
    this.mat.uniforms.uZoomK.value = zoomK;

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x09131c, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 6 · 莲塘赠玉 · 2D 活画分层与全人物「高古游丝描」 (Fig 10 / s07 Living Tableau!)
// Fixed poetic scene (NO ugly dark spots, NO ugly geese!). All figures animate
// smoothly in 2D (eca1fc80 style) while 70 pure-GPU OpenCV silk contours glide
// effortlessly across Luoshen, Maids, Cao Zhi & Attendant at locked 60fps!
// ============================================================================
const LIVING_DISP_GLSL = `
  // Shared 2D living-painting displacement (used identically by figures AND GPU silk ribbons!)
  vec3 displaceMid(vec2 uv, float t) {
    // uv.y: 0=bottom, 1=top in Three.js PlaneGeometry!
    // Convert to image-top-down ny = 1.0 - uv.y for exact semantic zones:
    float ny = 1.0 - uv.y;
    float nx = uv.x;

    // Gentle ethereal levitation of Luoshen & retinue above cresting waves
    float hoverY = sin(t * 1.15) * 0.075;
    float driftX = cos(t * 0.72) * 0.032;

    // Canopy top (ny < 0.24) sways softly in river breeze
    float canopyZone = smoothstep(0.26, 0.04, ny);
    float canopySway = sin(t * 1.35 + nx * 8.0) * 0.065 * canopyZone;

    // Rolling cresting wave base (ny > 0.54) surges rhythmically
    float waveZone = smoothstep(0.52, 0.76, ny);
    float waveX = sin(t * 1.65 + nx * 16.0) * 0.055 * waveZone;
    float waveY = cos(t * 1.45 + nx * 12.0) * 0.042 * waveZone;

    // Delicate maid side breathing (phase-offset from Luoshen center nx ~ 0.64)
    float leftMaid = smoothstep(0.64, 0.57, nx) * smoothstep(0.58, 0.28, ny);
    float rightMaid = smoothstep(0.66, 0.73, nx) * smoothstep(0.58, 0.25, ny);
    float maidBob = sin(t * 1.32 + 1.4) * 0.035 * leftMaid + sin(t * 1.24 + 2.8) * 0.035 * rightMaid;

    // Silk shawl & ribbon gentle flutter (zero distortion inside all 3 facial circles!)
    float f1 = smoothstep(0.024, 0.055, length((vec2(nx, ny) - vec2(0.640, 0.195)) * vec2(1.0, 0.65)));
    float f2 = smoothstep(0.020, 0.048, length((vec2(nx, ny) - vec2(0.605, 0.312)) * vec2(1.0, 0.65)));
    float f3 = smoothstep(0.020, 0.048, length((vec2(nx, ny) - vec2(0.699, 0.280)) * vec2(1.0, 0.65)));
    float faceSafe = f1 * f2 * f3;
    float silkRipple = sin(ny * 18.0 - t * 2.1 + nx * 9.0) * 0.024 * faceSafe * (1.0 - waveZone * 0.5);

    return vec3(driftX + canopySway + waveX + silkRipple, hoverY + waveY + maidBob, 0.0);
  }

  vec3 displaceFg(vec2 uv, float t) {
    float ny = 1.0 - uv.y;
    float nx = uv.x;

    // Anchored smoothly on the riverbank hill at bottom (ny > 0.84 stays grounded)
    float grounded = smoothstep(0.92, 0.62, ny);

    // Cao Zhi (right figure nx > 0.465) dignified breathing + wide sleeve sway
    float isCao = smoothstep(0.455, 0.485, nx) * grounded;
    float caoBreath = sin(t * 1.05 + 0.5) * 0.028 * isCao;
    float caoSway = sin(t * 1.25 + ny * 9.0) * 0.022 * isCao;

    // Red-Robed Attendant (left figure nx < 0.465) phase-offset gentle sway
    float isAtt = (1.0 - smoothstep(0.455, 0.485, nx)) * smoothstep(0.32, 0.38, nx) * grounded;
    float attBreath = sin(t * 1.15 + 2.2) * 0.024 * isAtt;
    float attSway = sin(t * 1.38 + ny * 10.0 + 1.5) * 0.024 * isAtt;

    // Foreground wildflowers & riverside grass breeze (ny > 0.72)
    float grassZone = smoothstep(0.70, 0.88, ny) * (1.0 - smoothstep(0.95, 1.0, ny));
    float grassSway = sin(t * 1.85 + nx * 24.0) * 0.032 * grassZone;

    // Lock both faces razor crisp
    float fc1 = smoothstep(0.022, 0.050, length((vec2(nx, ny) - vec2(0.504, 0.494)) * vec2(1.0, 0.65)));
    float fc2 = smoothstep(0.020, 0.046, length((vec2(nx, ny) - vec2(0.432, 0.562)) * vec2(1.0, 0.65)));
    float faceSafe = fc1 * fc2;

    return vec3((caoSway + attSway) * faceSafe + grassSway, caoBreath + attBreath, 0.0);
  }
`;

export class PortalSanctuaryAct {
  constructor(texLoader, maxAniso) {
    this.texLoader = texLoader;
    this.loadPromises = [];
    this.scene = new THREE.Scene();

    // Fixed painterly 16:9 stage: width 16.0, height 9.0 (exact 1920x1080 ratio!)
    this.W = 16.0;
    this.H = 9.0;
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 80);
    this.camera.position.set(0, 0, 13.85);

    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);

    // 1. Clean Fixed Background (Fig 10 / s07_bg_clean) with subtle animated river-ripple & contrast focus!
    const bgTex = loadTexPromise(texLoader, './assets/tableau/s07_bg_clean.webp', maxAniso, this.loadPromises);
    this.bgMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: bgTex }, uTime: { value: 0 }, uSilkK: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime, uSilkK;
        varying vec2 vUv;
        void main() {
          vec2 uv = vUv;
          float pondMask = smoothstep(0.38, 0.55, uv.y) * smoothstep(0.92, 0.72, uv.y) * smoothstep(0.68, 0.42, uv.x);
          uv.x += sin(uv.y * 42.0 - uTime * 1.15 + uv.x * 10.0) * 0.0014 * pondMask;
          float cloudMask = smoothstep(0.55, 0.85, uv.x) * smoothstep(0.30, 0.70, uv.y);
          uv.y += cos(uv.x * 16.0 - uTime * 0.65) * 0.0011 * cloudMask;

          vec3 col = texture2D(uMap, clamp(uv, 0.001, 0.999)).rgb;
          float glint = pow(max(0.0, sin(uv.x * 58.0 + uTime * 1.4) * cos(uv.y * 46.0 - uTime * 0.9)), 8.0) * pondMask;
          col += vec3(0.98, 0.90, 0.66) * glint * 0.14;

          // As the high-archaic silk lines awaken on all 5 figures, softly deepen the background veil
          // so the gleaming gold/vermilion gossamer tracery POPs dramatically off the characters!
          float figFocus = length((vUv - vec2(0.56, 0.48)) * vec2(1.15, 0.95));
          float dim = mix(1.0, mix(0.84, 0.68, smoothstep(0.18, 0.68, figFocus)), uSilkK);
          col *= dim;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      depthWrite: false,
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.W * 1.04, this.H * 1.04), this.bgMat);
    bgMesh.position.set(0, 0, -0.55);
    bgMesh.renderOrder = 1;
    this.stageGroup.add(bgMesh);

    // 2. Authentic Gu Kaizhi Paired Cranes Cut Directly from Fig 10 (NO ugly geese!)
    const craneATex = loadTexPromise(texLoader, './assets/tableau/crane_a.webp', maxAniso, this.loadPromises);
    const craneBTex = loadTexPromise(texLoader, './assets/tableau/crane_b.webp', maxAniso, this.loadPromises);
    const makeCrane = (tex, x, y, w, h, ph) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uPhase: { value: ph } },
        vertexShader: `
          uniform float uTime, uPhase;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            // Subtle organic wingtip flutter
            float wingDist = abs(uv.x - 0.5) * 2.0;
            p.y += sin(uTime * 3.8 + uPhase) * 0.032 * wingDist;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          varying vec2 vUv;
          void main() {
            vec4 c = texture2D(uMap, vUv);
            if (c.a < 0.04) discard;
            gl_FragColor = c;
          }
        `,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 4), mat);
      mesh.position.set(x, y, -0.32);
      mesh.renderOrder = 3;
      this.stageGroup.add(mesh);
      return { mesh, mat, bx: x, by: y, ph };
    };
    this.cranes = [
      makeCrane(craneATex, -3.35, 3.82, 0.86, 0.72, 0.0),
      makeCrane(craneBTex, -2.35, 3.68, 0.80, 0.68, 1.9),
    ];

    // 3. Living 2D Clouds & Surging Chen Waves (eca1fc80 v4 living-painting technique!)
    const cloudTex = loadTexPromise(texLoader, '../luoshen-scroll/art/v4/prop_clouds_chen.webp', maxAniso, this.loadPromises);
    this.cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.42, depthWrite: false });
    this.cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.W * 1.06, this.H * 1.06), this.cloudMat);
    this.cloudMesh.position.set(0.4, 0.55, -0.22);
    this.cloudMesh.renderOrder = 4;
    this.stageGroup.add(this.cloudMesh);

    const waveTex = loadTexPromise(texLoader, '../luoshen-scroll/art/v4/prop_waves_chen.webp', maxAniso, this.loadPromises);
    this.waveMat = new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, opacity: 0.36, depthWrite: false });
    this.waveMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.W * 1.05, this.H * 1.05), this.waveMat);
    this.waveMesh.position.set(0.0, -0.55, 0.02);
    this.waveMesh.renderOrder = 6;
    this.stageGroup.add(this.waveMesh);

    // 4. Mid Layer: Luoshen + Left Maid + Right Maid + Canopy + Cresting Waves (64x48 Living 2D Mesh!)
    const midTex = loadTexPromise(texLoader, '../luoshen-scroll/art/v3/s07_mid.webp', maxAniso, this.loadPromises);
    this.midMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: midTex }, uTime: { value: 0 } },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        ${LIVING_DISP_GLSL}
        void main() {
          vUv = uv;
          vec3 p = position + displaceMid(uv, uTime);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        void main() {
          vec4 tx = texture2D(uMap, vUv);
          if (tx.a < 0.015) discard;
          gl_FragColor = tx;
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    this.midMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H, 64, 36), this.midMat);
    this.midMesh.position.set(0, 0, 0.14);
    this.midMesh.renderOrder = 10;
    this.stageGroup.add(this.midMesh);

    // 5. Foreground Layer: Cao Zhi + Red Attendant + Floral Bank (64x48 Living 2D Mesh!)
    const fgTex = loadTexPromise(texLoader, '../luoshen-scroll/art/v3/s07_fg.webp', maxAniso, this.loadPromises);
    this.fgMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: fgTex }, uTime: { value: 0 } },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        ${LIVING_DISP_GLSL}
        void main() {
          vUv = uv;
          vec3 p = position + displaceFg(uv, uTime);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        void main() {
          vec4 tx = texture2D(uMap, vUv);
          if (tx.a < 0.015) discard;
          gl_FragColor = tx;
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    this.fgMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H, 64, 36), this.fgMat);
    this.fgMesh.position.set(0, 0, 0.34);
    this.fgMesh.renderOrder = 20;
    this.stageGroup.add(this.fgMesh);

    // 6. HERO FEATURE: Dual-Pass Ink-Locked Pure-GPU 「高古游丝描」 Crawling Across ALL 5 Characters!
    // Pass A (NormalBlending): Crisp burnished antique-gold + cinnabar ink contour hugging exact brushwork.
    // Pass B (AdditiveBlending): Brilliant racing golden-pearl "春蚕吐丝" light filaments + luminous bloom aura!
    // Placed at z + 0.001 relative to figure meshes -> ZERO perspective parallax drift!
    const makeSilkMat = (isMid, isGlowPass) => new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSilkK: { value: 0 },
      },
      vertexShader: `
        attribute float aU;
        attribute float aAcross;
        attribute float aPathId;
        attribute vec2 aImgUv;
        uniform float uTime;
        varying float vU;
        varying float vAcross;
        varying float vPathId;
        ${LIVING_DISP_GLSL}
        void main() {
          vU = aU;
          vAcross = aAcross;
          vPathId = aPathId;
          vec3 disp = ${isMid ? 'displaceMid(aImgUv, uTime)' : 'displaceFg(aImgUv, uTime)'};
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position + disp, 1.0);
        }
      `,
      fragmentShader: isGlowPass ? `
        uniform float uTime, uSilkK;
        varying float vU, vAcross, vPathId;

        void main() {
          float stagger = mod(vPathId, 11.0) * 0.020;
          float drawLimit = clamp(uSilkK * 1.45 - stagger, 0.16, 1.06);
          float reveal = 1.0 - smoothstep(drawLimit - 0.08, drawLimit, vU);
          if (reveal < 0.01) discard;

          // Twin racing luminous silkworm light heads along every contour fold!
          float spd = 0.34 + mod(vPathId, 6.0) * 0.042;
          float h1 = mod(uTime * spd + vPathId * 0.21, 1.32) - 0.14;
          float h2 = mod(uTime * spd * 0.78 + vPathId * 0.37 + 0.65, 1.32) - 0.14;
          float d1 = h1 - vU;
          float d2 = h2 - vU;
          float p1 = pow(clamp(1.0 - d1 / 0.38, 0.0, 1.0), 1.7) * step(0.0, d1) * step(d1, 0.38);
          float p2 = pow(clamp(1.0 - d2 / 0.34, 0.0, 1.0), 1.9) * step(0.0, d2) * step(d2, 0.34) * 0.75;
          float pulse = clamp(p1 + p2, 0.0, 1.25);

          float absA = abs(vAcross);
          float core = exp(-(absA * absA) * 14.0);
          float bloom = exp(-(absA * absA) * 2.6) * 0.62;

          vec3 goldHalo = vec3(1.00, 0.78, 0.26);
          vec3 jadeSpark = vec3(0.42, 0.96, 0.80);
          vec3 pearlHead = vec3(1.00, 0.98, 0.88);
          vec3 tint = mix(goldHalo, jadeSpark, step(0.82, fract(vPathId * 0.43)) * 0.55);
          vec3 col = mix(tint, pearlHead, clamp(core * 0.65 + pulse * 0.45, 0.0, 1.0));

          float endFade = smoothstep(0.0, 0.035, vU) * smoothstep(1.0, 0.965, vU);
          float glow = (core * (0.35 + 1.15 * pulse) + bloom * (0.18 + 0.82 * pulse)) * reveal * endFade;
          if (glow < 0.01) discard;

          gl_FragColor = vec4(col * glow * 1.15, clamp(glow, 0.0, 1.0));
        }
      ` : `
        uniform float uTime, uSilkK;
        varying float vU, vAcross, vPathId;

        void main() {
          float stagger = mod(vPathId, 11.0) * 0.020;
          float drawLimit = clamp(uSilkK * 1.45 - stagger, 0.16, 1.06);
          float reveal = 1.0 - smoothstep(drawLimit - 0.08, drawLimit, vU);
          if (reveal < 0.01) discard;

          float spd = 0.34 + mod(vPathId, 6.0) * 0.042;
          float h1 = mod(uTime * spd + vPathId * 0.21, 1.32) - 0.14;
          float d1 = h1 - vU;
          float pulse = clamp(1.0 - d1 / 0.38, 0.0, 1.0) * step(0.0, d1) * step(d1, 0.38);

          // Crisp lacquer-gold & dark bronze calligraphy border so linework pops sharply over bright silk!
          float absA = abs(vAcross);
          float outerInk = exp(-(absA * absA) * 5.2);
          float goldCore = exp(-(absA * absA) * 16.0);

          vec3 bronzeInk = vec3(0.46, 0.22, 0.04);
          vec3 antiqueGold = vec3(0.95, 0.72, 0.20);
          vec3 hotIvory = vec3(1.00, 0.96, 0.80);
          vec3 col = mix(bronzeInk, antiqueGold, clamp(goldCore * 1.15, 0.0, 1.0));
          col = mix(col, hotIvory, pulse * goldCore * 0.75);

          float endFade = smoothstep(0.0, 0.035, vU) * smoothstep(1.0, 0.965, vU);
          float alpha = clamp((outerInk * 0.68 + goldCore * (0.45 + 0.50 * pulse)) * reveal * endFade, 0.0, 0.96);
          if (alpha < 0.01) discard;

          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: isGlowPass ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    this.midSilkBaseMat = makeSilkMat(true, false);
    this.midSilkGlowMat = makeSilkMat(true, true);
    this.fgSilkBaseMat = makeSilkMat(false, false);
    this.fgSilkGlowMat = makeSilkMat(false, true);

    this.loadPromises.push(
      fetch('./assets/tableau/tableau_silk_paths.json?v=20261211b')
        .then((r) => r.json())
        .then((d) => {
          const all = d.paths || [];
          const midPaths = all.filter((x) => x.layer === 'mid').map((x) => x.pts);
          const fgPaths = all.filter((x) => x.layer === 'fg').map((x) => x.pts);

          // Place silk meshes at z + 0.001 relative to figure meshes -> ZERO perspective parallax offset!
          const midBase = this._buildGPUSilkRibbons(midPaths, this.W, this.H, this.midSilkBaseMat, 0.032);
          const midGlow = this._buildGPUSilkRibbons(midPaths, this.W, this.H, this.midSilkGlowMat, 0.072);
          if (midBase && midGlow) {
            midBase.position.set(0, 0, 0.141); midBase.renderOrder = 14;
            midGlow.position.set(0, 0, 0.142); midGlow.renderOrder = 15;
            this.stageGroup.add(midBase, midGlow);
          }

          const fgBase = this._buildGPUSilkRibbons(fgPaths, this.W, this.H, this.fgSilkBaseMat, 0.034);
          const fgGlow = this._buildGPUSilkRibbons(fgPaths, this.W, this.H, this.fgSilkGlowMat, 0.074);
          if (fgBase && fgGlow) {
            fgBase.position.set(0, 0, 0.341); fgBase.renderOrder = 24;
            fgGlow.position.set(0, 0, 0.342); fgGlow.renderOrder = 25;
            this.stageGroup.add(fgBase, fgGlow);
          }
        })
        .catch(() => {})
    );

    // 7. Graceful Glowing Jade-Gold Energy Arc Linking Cao Zhi's Hand to Luoshen's Raised Jade
    const pStart = new THREE.Vector3((0.553 - 0.5) * this.W, (0.5 - 0.495) * this.H, 0.345);
    const pCtrl = new THREE.Vector3((0.608 - 0.5) * this.W, (0.5 - 0.330) * this.H, 0.28);
    const pEnd = new THREE.Vector3((0.659 - 0.5) * this.W, (0.5 - 0.228) * this.H, 0.145);
    const arcCurve = new THREE.QuadraticBezierCurve3(pStart, pCtrl, pEnd);
    this.jadeArcMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSilkK: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime, uSilkK;
        varying vec2 vUv;
        void main() {
          float rev = 1.0 - smoothstep(uSilkK * 1.18 - 0.08, uSilkK * 1.18, vUv.x);
          float pulse = pow(0.5 + 0.5 * sin(vUv.x * 14.0 - uTime * 3.4), 2.5);
          float crossA = exp(-pow((vUv.y - 0.5) * 3.4, 2.0));
          vec3 col = mix(vec3(0.18, 0.72, 0.58), vec3(1.0, 0.90, 0.56), pulse);
          float al = (0.38 + 0.62 * pulse) * crossA * rev * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          if (al < 0.01) discard;
          gl_FragColor = vec4(col, al * 0.82);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const arcMesh = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 56, 0.038, 6, false), this.jadeArcMat);
    arcMesh.renderOrder = 28;
    this.stageGroup.add(arcMesh);

    // 8. Soft Drifting Golden-Jade Silk Motes across the Lotus Pond (Atmosphere, zero clutter)
    const moteCount = 90;
    const mp = new Float32Array(moteCount * 3);
    const mSeed = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      mp[i * 3] = (Math.random() - 0.5) * this.W;
      mp[i * 3 + 1] = (Math.random() - 0.5) * this.H;
      mp[i * 3 + 2] = 0.45 + Math.random() * 0.4;
      mSeed[i * 3] = Math.random() * 6.28;
      mSeed[i * 3 + 1] = 0.6 + Math.random() * 1.4;
      mSeed[i * 3 + 2] = Math.random();
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    mGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 3));
    this.moteMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uPixelRatio;
        varying float vAl;
        varying float vHue;
        void main() {
          vec3 p = position;
          p.x = mod(p.x + uTime * 0.16 * aSeed.y + 8.0, 16.0) - 8.0;
          p.y += sin(uTime * 0.9 + aSeed.x) * 0.25;
          vAl = 0.25 + 0.45 * sin(uTime * 2.1 + aSeed.x * 2.0);
          vHue = aSeed.z;
          gl_PointSize = (2.2 + aSeed.y * 2.0) * uPixelRatio;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        varying float vAl, vHue;
        void main() {
          float r2 = dot(gl_PointCoord - 0.5, gl_PointCoord - 0.5);
          if (r2 > 0.25) discard;
          float g = exp(-r2 * 18.0);
          vec3 col = mix(vec3(0.95, 0.80, 0.40), vec3(0.50, 0.88, 0.78), step(0.6, vHue));
          gl_FragColor = vec4(col, g * vAl);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(mGeo, this.moteMat);
    motes.renderOrder = 30;
    this.stageGroup.add(motes);
  }

  _buildGPUSilkRibbons(paths, planeW, planeH, mat, halfWidth = 0.022) {
    const positions = [];
    const uList = [];
    const acrossList = [];
    const pathIdList = [];
    const imgUvList = [];
    const indices = [];
    let vertOffset = 0;

    for (let pIdx = 0; pIdx < paths.length; pIdx++) {
      const pts = paths[pIdx];
      const n = pts.length;
      if (n < 4) continue;

      const worldPts = pts.map(([nx, ny]) => [
        (nx - 0.5) * planeW,
        (0.5 - ny) * planeH,
      ]);

      let lastTx = 1;
      let lastTy = 0;
      for (let i = 0; i < n; i++) {
        const [x, y] = worldPts[i];
        const [origNx, origNy] = pts[i];
        const imgU = origNx;
        const imgV = 1.0 - origNy; // PlaneGeometry UV convention (0=bottom, 1=top)

        const prev = worldPts[Math.max(0, i - 1)];
        const next = worldPts[Math.min(n - 1, i + 1)];
        let tx = next[0] - prev[0];
        let ty = next[1] - prev[1];
        const len = Math.hypot(tx, ty);
        if (len < 1e-4) {
          tx = lastTx;
          ty = lastTy;
        } else {
          tx /= len;
          ty /= len;
          lastTx = tx;
          lastTy = ty;
        }
        const nx = -ty;
        const ny = tx;
        const u = i / (n - 1);

        positions.push(x - nx * halfWidth, y - ny * halfWidth, 0);
        positions.push(x + nx * halfWidth, y + ny * halfWidth, 0);
        uList.push(u, u);
        acrossList.push(-1.0, 1.0);
        pathIdList.push(pIdx, pIdx);
        imgUvList.push(imgU, imgV, imgU, imgV);

        if (i < n - 1) {
          const a = vertOffset + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
      }
      vertOffset += n * 2;
    }

    if (indices.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aU', new THREE.Float32BufferAttribute(uList, 1));
    geo.setAttribute('aAcross', new THREE.Float32BufferAttribute(acrossList, 1));
    geo.setAttribute('aPathId', new THREE.Float32BufferAttribute(pathIdList, 1));
    geo.setAttribute('aImgUv', new THREE.Float32BufferAttribute(imgUvList, 2));
    geo.setIndex(indices);
    return new THREE.Mesh(geo, mat);
  }

  resize(w, h, dpr = 1) {
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.moteMat.uniforms.uPixelRatio.value = Math.min(dpr, 2);

    // Exact full-bleed cover fit of the 16x9 painting for ANY aspect ratio (zero side bars!)
    const vFovRad = (this.camera.fov * Math.PI) / 180;
    const distForH = (this.H * 0.5) / Math.tan(vFovRad * 0.5);
    const distForW = (this.W * 0.5) / (Math.tan(vFovRad * 0.5) * aspect);
    this.baseCamZ = Math.min(distForH, distForW) * 0.965;
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    // Fixed scenic composition: camera stays calmly framed (gentle micro-parallax only!)
    const camZ = (this.baseCamZ || 13.4) - smoothstep(0.0, 1.0, localP) * 0.35;
    this.camera.position.set(ptr.x * 0.22, -ptr.y * 0.14, camZ);
    this.camera.lookAt(ptr.x * 0.06, -ptr.y * 0.04, 0);

    // Update all 2D living elements
    this.bgMat.uniforms.uTime.value = elapsed;
    this.midMat.uniforms.uTime.value = elapsed;
    this.fgMat.uniforms.uTime.value = elapsed;
    this.moteMat.uniforms.uTime.value = elapsed;

    // Gentle living cloud & wave drift (eca1fc80 style)
    this.cloudMesh.position.x = 0.4 + Math.sin(elapsed * 0.28) * 0.42;
    this.cloudMesh.position.y = 0.55 + Math.cos(elapsed * 0.22) * 0.10;
    this.waveMesh.position.x = Math.sin(elapsed * 0.85) * 0.32;
    this.waveMesh.position.y = -0.55 + Math.cos(elapsed * 1.1) * 0.09;

    // Graceful gliding paired cranes across the upper pond sky
    for (const c of this.cranes) {
      c.mat.uniforms.uTime.value = elapsed;
      c.mesh.position.x = c.bx + Math.sin(elapsed * 0.42 + c.ph) * 0.48;
      c.mesh.position.y = c.by + Math.cos(elapsed * 0.65 + c.ph) * 0.14;
      c.mesh.rotation.z = Math.sin(elapsed * 0.55 + c.ph) * 0.045;
    }

    // Dual-Pass Ink-Locked Pure-GPU High-Archaic Silk Lines crawling across ALL 5 characters (0 stutter!)
    const silkK = smoothstep(0.04, 0.68, localP);
    this.bgMat.uniforms.uSilkK.value = silkK;
    this.midSilkBaseMat.uniforms.uTime.value = elapsed;
    this.midSilkBaseMat.uniforms.uSilkK.value = silkK;
    this.midSilkGlowMat.uniforms.uTime.value = elapsed;
    this.midSilkGlowMat.uniforms.uSilkK.value = silkK;
    this.fgSilkBaseMat.uniforms.uTime.value = elapsed;
    this.fgSilkBaseMat.uniforms.uSilkK.value = silkK;
    this.fgSilkGlowMat.uniforms.uTime.value = elapsed;
    this.fgSilkGlowMat.uniforms.uSilkK.value = silkK;
    this.jadeArcMat.uniforms.uTime.value = elapsed;
    this.jadeArcMat.uniforms.uSilkK.value = silkK;

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0xe5d7be, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 7 · 星河游丝长廊 (Extended 10-Panel Golden Silk Narrative Gallery — Fig 3!)
// ============================================================================
export class StarrySilkLineAct {
  constructor(texLoader, maxAniso) {
    this.loadPromises = [];
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 180);
    this.camera.position.set(0, 0, 11.5);

    this.world = new THREE.Group();
    this.scene.add(this.world);

    // 1. Extended Continuous 3D Golden Gossamer Curve spanning 10 narrative paintings!
    const PANEL_COUNT = 10;
    const SPAN_X = 96.0;
    const pts = [];
    for (let i = 0; i <= 56; i++) {
      const t = i / 56;
      pts.push(new THREE.Vector3(
        -5 + t * SPAN_X,
        Math.sin(t * Math.PI * 8.0) * 2.05 + Math.cos(t * Math.PI * 3.4) * 0.65,
        Math.cos(t * Math.PI * 6.5) * 1.65 - 1.2
      ));
    }
    this.curve = new THREE.CatmullRomCurve3(pts);
    this.tubeMat = new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0.04 }, uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uProgress, uTime; varying vec2 vUv;
        void main(){
          if (vUv.x > uProgress) discard;
          float tip = smoothstep(uProgress - 0.032, uProgress, vUv.x);
          float pulse = 0.82 + 0.18 * sin(vUv.x * 84.0 - uTime * 3.4);
          vec3 col = mix(vec3(0.89, 0.70, 0.32), vec3(1.0, 0.96, 0.80), tip);
          gl_FragColor = vec4(col * (1.0 + tip * 0.85) * pulse, 0.96);
        }
      `,
      transparent: true,
    });
    this.world.add(new THREE.Mesh(new THREE.TubeGeometry(this.curve, 520, 0.052, 8, false), this.tubeMat));

    // Glowing comet orb tracking the drawing tip
    const glowTex = createSoftGlowTexture('rgba(255,250,225,1)', 'rgba(226,179,82,0.55)');
    this.tipSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tipSprite.scale.set(1.45, 1.45, 1);
    this.world.add(this.tipSprite);

    // 2. 10 Distinct Narrative Silk Painting Panels Positioned Along the Extended Golden Line!
    this.plates = [];
    const plateVS = `
      uniform float uTime, uSeed; varying vec2 vUv;
      void main(){
        vUv=uv; vec3 p=position;
        p.z += sin(p.x * 1.1 + uTime * 1.3 + uSeed) * 0.13 + cos(p.y * 1.2 - uTime * 0.85 + uSeed) * 0.07;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }
    `;
    const plateFS = `
      uniform sampler2D uMap; uniform float uAlpha; varying vec2 vUv;
      void main(){
        vec3 rgb = texture2D(uMap, vUv).rgb;
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float rim = smoothstep(0.020, 0.010, edge);
        rgb = mix(rgb, vec3(0.89, 0.70, 0.32), rim * 0.88);
        gl_FragColor = vec4(rgb, uAlpha);
      }
    `;

    for (let i = 0; i < PANEL_COUNT; i++) {
      const t = 0.06 + (i / (PANEL_COUNT - 1)) * 0.88;
      const anchor = this.curve.getPointAt(t);
      const num = String(i + 1).padStart(2, '0');
      const tex = loadTexPromise(texLoader, `./assets/plates/plate_${num}.webp`, maxAniso, this.loadPromises);

      const mat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uSeed: { value: i * 1.73 }, uAlpha: { value: 1.0 } },
        vertexShader: plateVS,
        fragmentShader: plateFS,
        transparent: true,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.65, 2.62, 16, 10), mat);
      const ySign = i % 2 === 0 ? 1 : -1;
      const basePos = new THREE.Vector3(anchor.x, anchor.y * 0.42 + ySign * 1.02, anchor.z + 1.25);
      mesh.position.copy(basePos);
      this.world.add(mesh);
      this.plates.push({ mesh, mat, basePos, t, phase: i * 1.25 });
    }

    // 3. Multi-Scale, Varying-Opacity Floating《洛神赋图》Constellation in the Deep Cosmos (40 Paintings!)
    this.cosmosCards = [];
    const cosmosFS = `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uDepthTint;
      varying vec2 vUv;
      void main() {
        vec3 rgb = texture2D(uMap, vUv).rgb;
        // Soft atmospheric indigo integration for deeper paintings + subtle gold hairline border
        rgb = mix(rgb, rgb * vec3(0.68, 0.76, 0.94), uDepthTint);
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float rim = smoothstep(0.022, 0.008, edge);
        rgb = mix(rgb, vec3(0.84, 0.68, 0.34), rim * 0.45);
        float softEdge = smoothstep(0.0, 0.025, edge);
        gl_FragColor = vec4(rgb, uOpacity * softEdge);
      }
    `;

    // Deterministic RNG for rich balanced composition across all 3 depth strata
    let cSeed = 882026;
    const cRng = () => {
      cSeed = (cSeed + 0x6D2B79F5) | 0;
      let t = Math.imul(cSeed ^ (cSeed >>> 15), 1 | cSeed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    this.loadPromises.push(
      fetch('./assets/cosmos/manifest.json?v=20261211b')
        .then((r) => r.json())
        .then((items) => {
          if (!Array.isArray(items) || !items.length) return;
          const subPromises = [];
          const cardTexs = items.map((it) => ({
            tex: loadTexPromise(texLoader, `./assets/cosmos/${it.file}`, maxAniso, subPromises),
            aspect: it.aspect || 1.6,
          }));

          const TOTAL_BG_CARDS = 40;
          for (let i = 0; i < TOTAL_BG_CARDS; i++) {
            const src = cardTexs[i % cardTexs.length];
            const tier = i % 3; // 0: far grand mural, 1: mid medium scroll, 2: near-bg intimate card
            const x = -10.0 + (i / (TOTAL_BG_CARDS - 1)) * 114.0 + (cRng() - 0.5) * 3.4;
            const yBand = (i % 2 === 0 ? 1 : -1) * (1.2 + cRng() * 3.9);
            const y = yBand + (cRng() - 0.5) * 1.4;
            const z = tier === 0
              ? (-13.5 + cRng() * 3.0)
              : (tier === 1 ? (-8.8 + cRng() * 2.6) : (-5.2 + cRng() * 2.0));

            // Varied sizes (large distant murals, medium scrolls, small jewel detail plates!)
            const baseW = tier === 0
              ? (6.2 + cRng() * 2.8)
              : (tier === 1 ? (3.5 + cRng() * 1.9) : (2.1 + cRng() * 1.2));
            const w = src.aspect < 1.0 ? baseW * 0.68 : baseW;
            const h = w / src.aspect;

            // Varied opacities (deeper = mistier & softer; closer = clearer yet still subordinate to hero plates!)
            const opacity = tier === 0
              ? (0.14 + cRng() * 0.12)
              : (tier === 1 ? (0.24 + cRng() * 0.18) : (0.36 + cRng() * 0.22));
            const depthTint = tier === 0 ? 0.58 : (tier === 1 ? 0.34 : 0.14);

            const mat = new THREE.ShaderMaterial({
              uniforms: {
                uMap: { value: src.tex },
                uTime: { value: 0 },
                uSeed: { value: i * 1.37 },
                uOpacity: { value: opacity },
                uDepthTint: { value: depthTint },
              },
              vertexShader: plateVS,
              fragmentShader: cosmosFS,
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
            });

            const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 6), mat);
            const basePos = new THREE.Vector3(x, y, z);
            mesh.position.copy(basePos);
            mesh.rotation.z = (cRng() - 0.5) * 0.08;
            mesh.renderOrder = tier;
            this.world.add(mesh);
            this.cosmosCards.push({
              mesh,
              mat,
              basePos,
              baseOpacity: opacity,
              phase: cRng() * 6.28,
              driftSpeed: 0.45 + cRng() * 0.45,
            });
          }
          return Promise.all(subPromises);
        })
        .catch(() => {})
    );

    // 4. Starry Indigo Cosmos Motes spanning the full extended gallery
    const starCount = 720;
    const sp = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      sp[i * 3] = -16 + Math.random() * 124;
      sp[i * 3 + 1] = (Math.random() - 0.5) * 16;
      sp[i * 3 + 2] = -8 + Math.random() * 10;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.world.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xf4ebd7, size: 0.085, transparent: true, opacity: 0.72 })));
  }

  resize(w, h) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    // Hold gently at panel 1 during entry transition and finish panel 10 cleanly before exit transition!
    const navP = clamp((localP - 0.07) / 0.86, 0, 1);
    const drawP = clamp(0.03 + navP * 0.97, 0.03, 1.0);
    this.tubeMat.uniforms.uProgress.value = drawP;
    this.tubeMat.uniforms.uTime.value = elapsed;

    const tipPt = this.curve.getPointAt(drawP);
    this.tipSprite.position.copy(tipPt);

    // Strictly smooth linear camera glide across all 10 paintings
    const camX = lerp(-1.5, 89.5, navP);
    const camY = Math.sin(navP * Math.PI * 4.5) * 0.58 - ptr.y * 0.48;
    this.camera.position.set(camX + ptr.x * 0.65, camY, 10.2 + Math.max(0, 1.5 - this.camera.aspect) * 3.0);
    this.camera.lookAt(camX + 0.9, camY * 0.42, 0);

    for (const pl of this.plates) {
      // Frustum cull distant plates for silky performance
      const distX = Math.abs(camX - pl.basePos.x);
      pl.mesh.visible = distX < 26.0;
      if (!pl.mesh.visible) continue;
      pl.mat.uniforms.uTime.value = elapsed;
      const appear = smoothstep(pl.t - 0.11, pl.t - 0.015, drawP);
      pl.mat.uniforms.uAlpha.value = appear;
      pl.mesh.position.y = pl.basePos.y + Math.sin(elapsed * 0.9 + pl.phase) * 0.13 - (1 - appear) * 0.85;
      pl.mesh.rotation.y = clamp((camX - pl.basePos.x) * 0.042, -0.32, 0.32) + ptr.x * 0.10;
      pl.mesh.rotation.x = -ptr.y * 0.07;
    }

    for (const c of this.cosmosCards) {
      const distX = Math.abs(camX - c.basePos.x);
      c.mesh.visible = distX < 38.0;
      if (!c.mesh.visible) continue;
      c.mat.uniforms.uTime.value = elapsed;
      // Gentle breathing opacity + floating parallax drift across depth
      const breathe = 0.86 + 0.14 * Math.sin(elapsed * c.driftSpeed + c.phase);
      const distFade = 1.0 - smoothstep(22.0, 38.0, distX);
      c.mat.uniforms.uOpacity.value = c.baseOpacity * breathe * distFade;
      c.mesh.position.y = c.basePos.y + Math.sin(elapsed * c.driftSpeed + c.phase) * 0.22;
      c.mesh.rotation.y = clamp((camX - c.basePos.x) * 0.018, -0.22, 0.22) + ptr.x * 0.05;
    }

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x060e20, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 8 · 紫檀木轴 · 洛神赋图人物长卷自右向左匀速全展开 (Fig 4 & Fig 9 FIXED!)
// ============================================================================
export class RollerFinaleAct {
  constructor(texLoader, maxAniso) {
    this.loadPromises = [];
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // Authentic Panoramic Character+Scene《洛神赋图》Excerpt (3600x480)
    const artTex = loadTexPromise(texLoader, './assets/finale/luoshen_character_scroll.webp', maxAniso, this.loadPromises);
    artTex.wrapS = THREE.ClampToEdgeWrapping;
    artTex.wrapT = THREE.ClampToEdgeWrapping;

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tArt: { value: artTex },
        uPhase: { value: 0.0 },
        uTime: { value: 0 },
        uAspect: { value: 16 / 9 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `
        uniform sampler2D tArt;
        uniform float uPhase, uTime, uAspect;
        varying vec2 vUv;

        void main() {
          // Warm Raw Silk Art-Book Backdrop (#F4EBD7) with delicate cobalt museum hairline
          vec3 paper = vec3(0.957, 0.922, 0.843);
          float px = abs(vUv.x - 0.5);
          float py = abs(vUv.y - 0.5);

          // Exact 1:1 Aspect-Locked Scroll Framing (ZERO stretch/squeeze on 4:3, 16:9, 21:9, or 32:9 screens!)
          // Our panoramic character scroll texture is 3600x480 -> natural full aspect ratio = 7.50:1!
          float mountMargin = 0.088;
          float boxH = 0.50;
          float maxBoxW = min(0.90, (0.96 * 7.50 * boxH * (1.0 - 2.0 * mountMargin)) / max(0.5, uAspect));
          float boxW = max(0.45, maxBoxW);
          vec2 boxMin = vec2(0.5 - boxW * 0.5, 0.5 - boxH * 0.5);
          vec2 boxMax = vec2(0.5 + boxW * 0.5, 0.5 + boxH * 0.5);

          if (vUv.x < boxMin.x || vUv.x > boxMax.x || vUv.y < boxMin.y || vUv.y > boxMax.y) {
            float border = smoothstep(0.0032, 0.0, abs(max(px - (boxW * 0.5 + 0.016), py - (boxH * 0.5 + 0.020))));
            vec3 outCol = mix(paper, vec3(0.07, 0.26, 0.54), border * 0.20);
            gl_FragColor = vec4(outCol, 1.0);
            return;
          }

          vec2 uv = (vUv - boxMin) / (boxMax - boxMin);
          float p = clamp(uPhase, 0.0, 1.0);

          // Compute exact 1:1 undistorted horizontal texture window matching the viewport's inner pixel aspect!
          float innerScreenAspect = (boxW * uAspect) / (boxH * (1.0 - 2.0 * mountMargin));
          float uSpan = clamp(innerScreenAspect / 7.50, 0.22, 0.96);
          float uRight = 0.985;
          float uLeft = max(0.015, uRight - uSpan);

          // Traditional Chinese Handscroll: UNROLLS AT STRICT CONSTANT SPEED FROM RIGHT TO LEFT!
          float radius = mix(0.044, 0.022, p);
          float axisX = mix(0.972, 0.024, p);
          float leftEdge = axisX - radius;
          float rightEdge = axisX + radius;
          bool inKnob = (uv.y < mountMargin || uv.y > 1.0 - mountMargin);

          // True 1:1 aspect-locked stationary silk painting on the desk (zero distortion!)
          float innerY = clamp((uv.y - mountMargin) / (1.0 - 2.0 * mountMargin), 0.001, 0.999);
          float artU = clamp(mix(uLeft, uRight, uv.x), 0.001, 0.999);

          vec3 col;

          if (uv.x > rightEdge) {
            // FULLY UNROLLED CHARACTER PAINTING TO THE RIGHT OF THE ROLLER!
            float d = uv.x - rightEdge;
            if (inKnob) {
              float weave = sin(uv.x * 260.0 + uv.y * 160.0) * 0.012;
              col = vec3(0.84, 0.77, 0.62) + weave;
              float seamDist = min(abs(uv.y - mountMargin), abs(uv.y - (1.0 - mountMargin)));
              col = mix(col, vec3(0.68, 0.54, 0.30), smoothstep(0.008, 0.0, seamDist) * 0.65);
            } else {
              col = texture2D(tArt, vec2(artU, innerY)).rgb;
            }
            col *= 1.0 - exp(-d * 24.0) * 0.36;

          } else if (uv.x >= leftEdge) {
            // PHYSICAL ROSEWOOD + JADE-CAPPED ROLLER CYLINDER WRAPPING THE SILK!
            float dx = clamp((uv.x - axisX) / max(0.0001, radius), -1.0, 1.0);
            float nz = sqrt(max(0.0, 1.0 - dx * dx));
            float theta = asin(dx);
            float light = clamp(dot(normalize(vec3(dx, 0.08, nz)), normalize(vec3(0.42, 0.16, 0.89))), 0.0, 1.0);
            float spec = pow(clamp(dot(normalize(vec3(dx, 0.0, nz)), normalize(vec3(0.32, 0.12, 0.94))), 0.0, 1.0), 14.0);

            if (inKnob) {
              vec3 rosewood = vec3(0.34, 0.14, 0.09) + sin(uv.y * 220.0 + dx * 6.0) * 0.028;
              float tip = smoothstep(mountMargin * 0.48, mountMargin * 0.12, min(uv.y, 1.0 - uv.y));
              vec3 jadeCap = vec3(0.86, 0.83, 0.72);
              col = mix(rosewood, jadeCap, tip * 0.88) * (0.44 + 0.78 * light) + vec3(0.28, 0.23, 0.18) * spec;
            } else {
              float arc = (1.570796 - theta) * radius;
              float wrapU = clamp(mix(uLeft, uRight, rightEdge - arc * 0.68), 0.001, 0.999);
              vec3 painted = texture2D(tArt, vec2(wrapU, innerY)).rgb;
              float backBlend = smoothstep(0.35, -0.45, dx);
              vec3 silkBack = vec3(0.86, 0.79, 0.65) + sin(theta * 6.0 - p * 34.0) * 0.020;
              vec3 surf = mix(painted, silkBack, backBlend * 0.86);
              col = surf * (0.44 + 0.72 * light) + vec3(0.18, 0.15, 0.11) * spec;
            }

          } else {
            // Deep indigo desk silk mat on the left side waiting to be uncovered as scroll unrolls leftward
            float distLeft = leftEdge - uv.x;
            float grain = sin(uv.x * 190.0 + sin(uv.y * 14.0) * 1.3) * 0.008;
            vec3 matCol = vec3(0.055, 0.118, 0.228) + grain;
            matCol *= 1.0 - exp(-distLeft * 22.0) * 0.50;
            col = matCol;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }

  resize(w, h) {
    this.mat.uniforms.uAspect.value = w / Math.max(1, h);
  }

  render(renderer, targetRT, dt, elapsed, localP) {
    // STRICTLY LINEAR CONSTANT-SPEED UNROLL FROM RIGHT TO LEFT (Zero ease-stop!)
    // Holds cleanly at right edge during Act 7->8 overlap (localP < 0.18), then unrolls 100% by localP = 0.96!
    this.mat.uniforms.uPhase.value = clamp((localP - 0.18) / 0.78, 0, 1);
    this.mat.uniforms.uTime.value = elapsed;

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0xf4ebd7, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}
