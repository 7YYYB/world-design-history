import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sleep-Well-inspired flat-shaded graphic organic spotted texture
 * (Bold two-tone + mineral gold speckle, zero muddy gradients)
 */
export function createSpottedGraphicTexture({
  bg = '#0C1A33',
  spotA = '#F4EBD7',
  spotB = '#164B94',
  speckle = '#E2B352',
  density = 95,
  seed = 101,
  size = 512,
} = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Seamless wrapped organic ink blotches
  const drawWrappedBlob = (cx, cy, rx, ry, rot, fill) => {
    ctx.fillStyle = fill;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        ctx.save();
        ctx.translate(cx + ox * size, cy + oy * size);
        ctx.rotate(rot);
        ctx.beginPath();
        const pts = 7;
        for (let k = 0; k <= pts; k++) {
          const ang = (k / pts) * Math.PI * 2;
          const wob = 0.78 + 0.36 * Math.sin(ang * 3 + rot * 2.1);
          const x = Math.cos(ang) * rx * wob;
          const y = Math.sin(ang) * ry * wob;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  };

  for (let i = 0; i < density; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const r = 8 + rng() * 24;
    const col = i % 3 === 0 ? spotB : spotA;
    drawWrappedBlob(cx, cy, r, r * (0.65 + rng() * 0.55), rng() * Math.PI * 2, col);
  }

  // Fine mineral gold / silk dots
  ctx.fillStyle = speckle;
  for (let i = 0; i < density * 2.4; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.2 + rng() * 2.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSilkWeaveMaps(maxAniso = 8) {
  const size = 256;
  const rc = document.createElement('canvas');
  const bc = document.createElement('canvas');
  rc.width = rc.height = bc.width = bc.height = size;
  const rctx = rc.getContext('2d');
  const bctx = bc.getContext('2d');
  const rImg = rctx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const weft = Math.sin(y * Math.PI * 0.5);
    for (let x = 0; x < size; x++) {
      const warp = Math.sin(x * Math.PI * 0.5);
      const weave = 0.5 + 0.25 * weft + 0.25 * warp;
      const idx = (y * size + x) * 4;
      const rv = Math.round(92 + weave * 56);
      const bv = Math.round(115 + weave * 38);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  rctx.putImageData(rImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  const wrap = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(42, 4);
    t.anisotropy = Math.min(8, maxAniso);
    t.needsUpdate = true;
    return t;
  };
  return { roughnessMap: wrap(rc), bumpMap: wrap(bc) };
}

export function createSoftGlowTexture(inner = 'rgba(255,244,205,1)', mid = 'rgba(226,179,82,0.45)') {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.42, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function createStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x162b52);
  const addPanel = (color, intensity, pos, rot, scale) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    envScene.add(mesh);
  };
  addPanel(0xfff9ec, 2.5, [0, 8, 2], [Math.PI / 2, 0, 0], [12, 12, 1]);
  addPanel(0xffebc2, 2.9, [6, 3, 6], [0, -Math.PI / 4, 0], [8, 8, 1]);
  addPanel(0xc8e0ff, 2.2, [-7, 2, 5], [0, Math.PI / 3, 0], [8, 8, 1]);
  addPanel(0xffe7b3, 1.9, [0, -6, 4], [-Math.PI / 2.4, 0, 0], [10, 8, 1]);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
