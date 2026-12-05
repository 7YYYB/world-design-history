/* Catomino Hand-Crafted 3D Cozy Diorama Renderer v5
 * - Calibrated velvet-cozy PBR lighting (low-exposure studio IBL + sculpted shadows, zero overexposure!)
 * - Hand-painted procedural CanvasTextures for walls (with floor-wall AO crease), weathered bricks,
 *   woven radio grilles, vinyl grooves, feathered window-light gobos, watercolor sakura petals & maple leaves!
 * - Rounded beveled sculpted miniature furniture (arched hearth fireplace with soft glowing embers & candles,
 *   rounded retro radio & turntable, figure-8 acoustic guitar, cat tree, clawfoot tub, sandcastle, greenhouse!)
 * - Soft plush watercolor fur coats (fixed yarn-wrap tabby & 2x2 tuxedo chest ruff) + grounded Contact AO!
 * - Multi-segment spring-chain soft-body jelly cat physics + 3 camera modes + Day/Sunset/Night atmosphere!
 */
(function (root, factory) {
  const api = factory(root.THREE, root.CatominoEngine);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatominoRenderer3D = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, Engine) {
  'use strict';

  function linColor(hexOrCss) {
    return new THREE.Color(hexOrCss).convertSRGBToLinear();
  }

  /* ============================================================
   * STUDIO IBL (CONTROLLED MOODY REFLECTIONS — NEVER WASHES OUT!)
   * ============================================================ */
  let sharedContactShadow = null;
  function getContactShadowTexture() {
    if (sharedContactShadow) return sharedContactShadow;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 10, 64, 64, 62);
    grd.addColorStop(0, 'rgba(36, 16, 5, 0.52)');
    grd.addColorStop(0.55, 'rgba(36, 16, 5, 0.24)');
    grd.addColorStop(1, 'rgba(36, 16, 5, 0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    sharedContactShadow = new THREE.CanvasTexture(c);
    return sharedContactShadow;
  }

  function createStudioEnvTexture(renderer, mood) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');

    // Intentionally rich, muted mid-dark studio dome so matte fur/wood NEVER blows out,
    // while crisp window specular dots still sparkle vividly on glossy eyes, ceramic & brass!
    const top = mood === 'night' ? '#0e152b' : mood === 'sunset' ? '#4a261c' : '#5e4c3c';
    const mid = mood === 'night' ? '#192442' : mood === 'sunset' ? '#6b3824' : '#735a44';
    const bot = mood === 'night' ? '#0b0e1c' : mood === 'sunset' ? '#2c170f' : '#3a2616';

    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, top);
    grd.addColorStop(0.5, mid);
    grd.addColorStop(0.58, bot);
    grd.addColorStop(1, bot);
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 128);

    // Focused softbox highlights for glossy specular reflections only
    g.fillStyle = mood === 'night' ? 'rgba(170, 208, 255, 0.85)' : mood === 'sunset' ? 'rgba(255, 200, 130, 0.90)' : 'rgba(255, 248, 228, 0.92)';
    g.beginPath(); g.roundRect(36, 18, 42, 26, 8); g.fill();
    g.fillStyle = mood === 'night' ? 'rgba(255, 195, 110, 0.82)' : 'rgba(255, 224, 210, 0.65)';
    g.beginPath(); g.roundRect(174, 24, 34, 20, 8); g.fill();

    const eqTex = new THREE.CanvasTexture(c);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.encoding = THREE.sRGBEncoding;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmrem.dispose();
    return envRT.texture;
  }

  /* ============================================================
   * HAND-CRAFTED PROCEDURAL TEXTURES (FUR, FLOORS, WALLS, BRICKS,
   * RADIO GRILLE, FEATHERED SUNLIGHT, FIRE GLOW, LEAVES & PETALS)
   * ============================================================ */
  let sharedFurBump = null;
  let sharedRugBump = null;
  let sharedSunbeamTex = null;
  let sharedBrickTex = null;
  let sharedRadioFrontTex = null;
  let sharedVinylTex = null;
  let sharedFlameTex = null;
  const furTextureCache = new Map();
  const floorMatCache = new Map();
  const rugTexCache = new Map();
  const wallTexCache = new Map();
  const foliageTexCache = new Map();

  function getFurBumpTexture() {
    if (sharedFurBump) return sharedFurBump;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      const x = (i * 97 + (i * i) % 131) % 256;
      const y = (i * 193 + (i * 37)) % 256;
      const len = 5 + (i % 6);
      const bright = i % 2 === 0 ? 148 : 112;
      g.strokeStyle = `rgba(${bright},${bright},${bright},0.34)`;
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + ((i % 3) - 1) * 1.8, y + len); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.2, 2.2);
    sharedFurBump = tex;
    return tex;
  }

  function getRugBumpTexture() {
    if (sharedRugBump) return sharedRugBump;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      for (let x = 0; x < 256; x += 6) {
        const v = ((x + y) / 6) % 2 === 0 ? 152 : 108;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x, y, 4, 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    sharedRugBump = tex;
    return tex;
  }

  /** Soft painterly velvety plush coat (smooth organic tabby flecks — ZERO yarn-ball rings!) */
  function getFurCoatTexture(palette) {
    const key = [palette.base, palette.highlight, palette.shadow, palette.pattern, palette.stripe || ''].join('|');
    if (furTextureCache.has(key)) return furTextureCache.get(key);

    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = palette.base;
    g.fillRect(0, 0, 256, 256);

    // Warm plush velvety mottling
    for (let i = 0; i < 52; i++) {
      const x = (i * 73 + 19) % 256;
      const y = (i * 137 + 41) % 256;
      const r = 18 + (i % 5) * 10;
      g.fillStyle = i % 2 === 0 ? palette.highlight : palette.shadow;
      g.globalAlpha = 0.08;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }

    // Soft dappled watercolor tabby markings (organic broken ovals, NOT continuous banded rings!)
    if (palette.pattern === 'tabby' && palette.stripe) {
      g.fillStyle = palette.stripe;
      for (let i = 0; i < 26; i++) {
        const x = (i * 67 + 21) % 256;
        const y = (i * 97 + 15) % 256;
        const rw = 16 + (i % 4) * 7;
        const rh = 5 + (i % 3) * 2.5;
        g.globalAlpha = 0.14 + (i % 3) * 0.04;
        g.beginPath();
        g.ellipse(x, y, rw, rh, ((i % 5) - 2) * 0.12, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Delicate fuzzy plush micro-strokes
    for (let i = 0; i < 1600; i++) {
      const x = (i * 89 + (i * 13) % 71) % 256;
      const y = (i * 179 + (i * 29)) % 256;
      g.strokeStyle = i % 3 === 0 ? palette.highlight : palette.shadow;
      g.globalAlpha = i % 3 === 0 ? 0.13 : 0.09;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + ((i % 3) - 1) * 2.0, y + 5 + (i % 4));
      g.stroke();
    }
    g.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.5);
    tex.encoding = THREE.sRGBEncoding;
    furTextureCache.set(key, tex);
    return tex;
  }

  /** Ultra-soft feathered windowpane sunlight beam (ZERO sharp hard-edged plastic tape!) */
  function getSoftSunbeamTexture() {
    if (sharedSunbeamTex) return sharedSunbeamTex;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 512);

    // Draw 3 softly blurred glowing window light shafts with smooth feathered edges
    const drawPane = (cx, cy, rx, ry) => {
      const grd = g.createRadialGradient(cx, cy, 10, cx, cy, Math.max(rx, ry));
      grd.addColorStop(0, 'rgba(255, 246, 205, 0.85)');
      grd.addColorStop(0.45, 'rgba(255, 236, 178, 0.42)');
      grd.addColorStop(0.78, 'rgba(255, 226, 155, 0.10)');
      grd.addColorStop(1, 'rgba(255, 220, 140, 0)');
      g.save();
      g.translate(cx, cy);
      g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
      g.fillStyle = grd;
      g.beginPath(); g.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2); g.fill();
      g.restore();
    };
    drawPane(150, 210, 88, 175);
    drawPane(276, 256, 94, 195);
    drawPane(392, 295, 82, 168);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    sharedSunbeamTex = tex;
    return tex;
  }

  /** Hand-painted weathered terracotta brick texture for the Autumn Fireplace! */
  function getBrickTexture() {
    if (sharedBrickTex) return sharedBrickTex;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#c8b8a4'; // warm pale mortar
    g.fillRect(0, 0, 512, 512);
    const bricks = ['#a6543c', '#984833', '#b35f45', '#8c422f', '#ab583e'];
    const bh = 32, bw = 80;
    for (let row = 0; row < 16; row++) {
      const ox = (row % 2) * (bw / 2);
      for (let col = -1; col < 8; col++) {
        const bx = col * bw + ox;
        const by = row * bh;
        g.fillStyle = bricks[Math.abs(row * 5 + col * 3) % bricks.length];
        g.beginPath();
        g.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 4);
        g.fill();
        g.fillStyle = 'rgba(255, 225, 195, 0.12)';
        g.fillRect(bx + 5, by + 5, bw - 10, 5);
        g.fillStyle = 'rgba(42, 16, 8, 0.14)';
        g.fillRect(bx + 5, by + bh - 8, bw - 10, 4);
      }
    }
    // Subtle smoky warmth near bottom firebox opening
    const soot = g.createRadialGradient(256, 430, 40, 256, 430, 210);
    soot.addColorStop(0, 'rgba(32, 14, 6, 0.42)');
    soot.addColorStop(1, 'rgba(32, 14, 6, 0)');
    g.fillStyle = soot;
    g.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    sharedBrickTex = tex;
    return tex;
  }

  /** Hand-painted Retro Radio speaker cloth grille & glowing amber tuning dial! */
  function getRadioFrontTexture() {
    if (sharedRadioFrontTex) return sharedRadioFrontTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#efe0c2';
    g.fillRect(0, 0, 256, 128);
    // Woven speaker cloth on left half
    g.fillStyle = '#d4bc94';
    g.beginPath(); g.roundRect(14, 16, 118, 96, 12); g.fill();
    g.strokeStyle = 'rgba(120, 82, 46, 0.35)';
    g.lineWidth = 2;
    for (let x = 22; x < 128; x += 8) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 108); g.stroke(); }
    for (let y = 24; y < 108; y += 8) { g.beginPath(); g.moveTo(18, y); g.lineTo(128, y); g.stroke(); }
    // Glowing retro frequency dial on right half
    const dGrd = g.createLinearGradient(144, 18, 144, 64);
    dGrd.addColorStop(0, '#ffe48f');
    dGrd.addColorStop(1, '#f2b850');
    g.fillStyle = dGrd;
    g.beginPath(); g.roundRect(144, 18, 96, 44, 8); g.fill();
    g.strokeStyle = '#6e4020'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = '#8c4c22'; g.lineWidth = 1.6;
    for (let x = 154; x <= 230; x += 10) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 48); g.stroke(); }
    g.strokeStyle = '#d93838'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(192, 22); g.lineTo(192, 58); g.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    sharedRadioFrontTex = tex;
    return tex;
  }

  /** Grooved vinyl LP disc texture! */
  function getVinylTexture() {
    if (sharedVinylTex) return sharedVinylTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#18181f';
    g.fillRect(0, 0, 256, 256);
    for (let r = 46; r < 124; r += 4) {
      g.strokeStyle = r % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
      g.lineWidth = 1.4;
      g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = '#d95d3e';
    g.beginPath(); g.arc(128, 128, 42, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe9c4';
    g.beginPath(); g.arc(128, 128, 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a1a22';
    g.beginPath(); g.arc(128, 128, 5, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    sharedVinylTex = tex;
    return tex;
  }

  /** Soft painterly radial fire flame glow sprite (replaces sharp ugly yellow cones!) */
  function getSoftFlameTexture() {
    if (sharedFlameTex) return sharedFlameTex;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    const grd = g.createRadialGradient(64, 82, 6, 64, 72, 54);
    grd.addColorStop(0, 'rgba(255, 252, 210, 1)');
    grd.addColorStop(0.32, 'rgba(255, 186, 68, 0.92)');
    grd.addColorStop(0.66, 'rgba(235, 86, 28, 0.55)');
    grd.addColorStop(1, 'rgba(180, 40, 10, 0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(64, 14);
    g.bezierCurveTo(106, 56, 114, 108, 64, 118);
    g.bezierCurveTo(14, 108, 22, 56, 64, 14);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    sharedFlameTex = tex;
    return tex;
  }

  /** Hand-painted silhouette CanvasTextures for Sakura Petals, Autumn Maple Leaves & Butterflies! */
  function getFoliageTexture(kind, tint = '#ffb5cc') {
    const key = kind + '|' + tint;
    if (foliageTexCache.has(key)) return foliageTexCache.get(key);
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.translate(64, 64);

    if (kind === 'sakura') {
      const grd = g.createRadialGradient(0, 10, 6, 0, 0, 48);
      grd.addColorStop(0, '#fff5f8');
      grd.addColorStop(0.6, tint);
      grd.addColorStop(1, '#e87fa2');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, 46);
      g.bezierCurveTo(-40, 22, -44, -32, -12, -44);
      g.lineTo(0, -28); // cute sakura tip notch!
      g.lineTo(12, -44);
      g.bezierCurveTo(44, -32, 40, 22, 0, 46);
      g.closePath();
      g.fill();
    } else if (kind === 'maple') {
      const grd = g.createRadialGradient(0, 10, 4, 0, 0, 52);
      grd.addColorStop(0, '#f5ba4b');
      grd.addColorStop(0.55, tint);
      grd.addColorStop(1, '#8c2818');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, 48);
      g.lineTo(-4, 24);
      g.lineTo(-42, 22);
      g.lineTo(-28, 4);
      g.lineTo(-48, -14);
      g.lineTo(-20, -16);
      g.lineTo(0, -52);
      g.lineTo(20, -16);
      g.lineTo(48, -14);
      g.lineTo(28, 4);
      g.lineTo(42, 22);
      g.lineTo(4, 24);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255, 232, 175, 0.45)';
      g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(0, 38); g.lineTo(0, -34); g.moveTo(0, 8); g.lineTo(-30, -8); g.moveTo(0, 8); g.lineTo(30, -8); g.stroke();
    } else if (kind === 'butterfly') {
      g.fillStyle = tint;
      // Upper wing + lower wing
      g.beginPath(); g.ellipse(0, -18, 46, 30, -0.22, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(-6, 22, 34, 24, 0.28, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.65)';
      g.beginPath(); g.arc(14, -20, 10, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(2, 22, 7, 0, Math.PI * 2); g.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    foliageTexCache.set(key, tex);
    return tex;
  }

  /** Hand-painted patterned Wallpaper + Wainscot + Grounded Floor-Wall AO Shadow Crease! */
  function getWallTexture(biome) {
    if (wallTexCache.has(biome)) return wallTexCache.get(biome);
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');

    if (biome === 'living_sun') {
      g.fillStyle = '#efe0c6'; g.fillRect(0, 0, 512, 166);
      g.fillStyle = 'rgba(205, 168, 124, 0.22)';
      for (let x = 0; x < 512; x += 32) g.fillRect(x, 0, 14, 166);
      // Warm carved cream-oak wainscot paneling below
      g.fillStyle = '#cf9e6e'; g.fillRect(0, 166, 512, 90);
      for (let x = 14; x < 512; x += 64) {
        g.strokeStyle = 'rgba(118, 70, 32, 0.35)'; g.lineWidth = 3;
        g.strokeRect(x, 180, 44, 56);
      }
    } else if (biome === 'sakura_tatami') {
      g.fillStyle = '#e5dac2'; g.fillRect(0, 0, 512, 256);
      // Natural Japanese sand-plaster texture
      for (let i = 0; i < 1600; i++) {
        g.fillStyle = i % 2 ? 'rgba(148,132,102,0.14)' : 'rgba(255,250,235,0.16)';
        g.fillRect((i * 131) % 512, (i * 97) % 256, 2, 2);
      }
      g.fillStyle = '#754b2c'; g.fillRect(0, 162, 512, 12);
      g.fillStyle = '#bfa17c'; g.fillRect(0, 174, 512, 82);
    } else if (biome === 'bakery_cafe') {
      g.fillStyle = '#f2e2ca'; g.fillRect(0, 0, 512, 164);
      // Delicate pastel bakery diamond wallpaper
      g.strokeStyle = 'rgba(208, 148, 102, 0.24)'; g.lineWidth = 2;
      for (let x = -128; x < 640; x += 44) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 164, 164); g.stroke();
        g.beginPath(); g.moveTo(x + 164, 0); g.lineTo(x, 164); g.stroke();
      }
      g.fillStyle = '#c48358'; g.fillRect(0, 164, 512, 92);
      g.strokeStyle = 'rgba(92, 50, 24, 0.25)'; g.lineWidth = 2;
      for (let x = 0; x < 512; x += 24) { g.beginPath(); g.moveTo(x, 168); g.lineTo(x, 256); g.stroke(); }
    } else if (biome === 'autumn_study') {
      // Rich vintage olive-sage library stripe wallpaper + dark walnut recessed wainscot!
      g.fillStyle = '#6f7c61'; g.fillRect(0, 0, 512, 162);
      g.fillStyle = 'rgba(235, 220, 185, 0.14)';
      for (let x = 0; x < 512; x += 32) g.fillRect(x, 0, 14, 162);
      g.fillStyle = '#5e3922'; g.fillRect(0, 162, 512, 94);
      for (let x = 12; x < 512; x += 64) {
        g.fillStyle = '#4f2e1a'; g.fillRect(x, 176, 46, 62);
        g.strokeStyle = 'rgba(225, 176, 128, 0.24)'; g.lineWidth = 2; g.strokeRect(x, 176, 46, 62);
      }
    } else if (biome === 'garden_greenhouse') {
      g.fillStyle = '#d3e3d0'; g.fillRect(0, 0, 512, 164);
      g.fillStyle = '#a8ba9e'; g.fillRect(0, 164, 512, 92);
      // Soft painted stone-brick base + vine accents
      g.strokeStyle = 'rgba(84, 112, 76, 0.28)'; g.lineWidth = 2;
      for (let y = 166; y < 256; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    } else if (biome === 'bathroom') {
      g.fillStyle = '#ddebe7'; g.fillRect(0, 0, 512, 256);
      g.strokeStyle = 'rgba(130, 158, 152, 0.34)'; g.lineWidth = 2;
      for (let y = 0; y < 256; y += 24) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
        const ox = (y / 24) % 2 ? 28 : 0;
        for (let x = ox; x < 512; x += 56) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24); g.stroke(); }
      }
    } else {
      // Starry midnight attic wallpaper!
      g.fillStyle = '#212947'; g.fillRect(0, 0, 512, 166);
      g.fillStyle = '#181e36'; g.fillRect(0, 166, 512, 90);
      g.fillStyle = 'rgba(255, 228, 150, 0.42)';
      for (let i = 0; i < 36; i++) {
        g.beginPath(); g.arc((i * 83 + 21) % 512, (i * 59 + 17) % 150, 1.5 + (i % 3), 0, Math.PI * 2); g.fill();
      }
    }

    // Grounded Contact AO Shadow along bottom floor-wall crease!
    const ao = g.createLinearGradient(0, 212, 0, 256);
    ao.addColorStop(0, 'rgba(24, 10, 4, 0)');
    ao.addColorStop(1, 'rgba(24, 10, 4, 0.38)');
    g.fillStyle = ao;
    g.fillRect(0, 212, 512, 44);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.encoding = THREE.sRGBEncoding;
    wallTexCache.set(biome, tex);
    return tex;
  }

  function getFloorMaterialProps(biome) {
    if (floorMatCache.has(biome)) return floorMatCache.get(biome);

    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const bc = document.createElement('canvas'); bc.width = 512; bc.height = 512;
    const bg = bc.getContext('2d');
    bg.fillStyle = '#c8c8c8'; bg.fillRect(0, 0, 512, 512);

    let rep = 5.0, roughness = 0.68, metalness = 0.02, bumpScale = 0.022;

    if (biome === 'living_sun' || biome === 'moonlit') {
      const dark = biome === 'moonlit';
      const planks = dark
        ? ['#262f4d', '#1f2742', '#2c3759', '#232c4a']
        : ['#cf8c42', '#c48036', '#d6954c', '#bc782f'];
      const pw = 64;
      for (let i = 0; i < 8; i++) {
        g.fillStyle = planks[i % planks.length]; g.fillRect(i * pw, 0, pw, 512);
        bg.fillStyle = i % 2 === 0 ? '#d2d2d2' : '#c4c4c4'; bg.fillRect(i * pw, 0, pw, 512);
        g.strokeStyle = dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,232,188,0.14)'; g.lineWidth = 2;
        bg.strokeStyle = 'rgba(155,155,155,0.32)'; bg.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) {
          const x0 = i * pw + 10 + k * 14;
          g.beginPath(); g.moveTo(x0, 0); g.bezierCurveTo(x0 + 7, 170, x0 - 7, 340, x0 + 2, 512); g.stroke();
          bg.beginPath(); bg.moveTo(x0, 0); bg.bezierCurveTo(x0 + 7, 170, x0 - 7, 340, x0 + 2, 512); bg.stroke();
        }
        g.strokeStyle = dark ? 'rgba(10,13,26,0.58)' : 'rgba(110,56,16,0.38)'; g.lineWidth = 2.4;
        bg.strokeStyle = '#383838'; bg.lineWidth = 3.0;
        g.beginPath(); g.moveTo(i * pw, 0); g.lineTo(i * pw, 512); g.stroke();
        bg.beginPath(); bg.moveTo(i * pw, 0); bg.lineTo(i * pw, 512); bg.stroke();
        const jointY = ((i * 157 + 80) % 440) + 36;
        g.beginPath(); g.moveTo(i * pw, jointY); g.lineTo((i + 1) * pw, jointY); g.stroke();
        bg.beginPath(); bg.moveTo(i * pw, jointY); bg.lineTo((i + 1) * pw, jointY); bg.stroke();
      }
      roughness = dark ? 0.56 : 0.64;
    } else if (biome === 'sakura_tatami') {
      const drawMat = (x, y, w, h, vertical) => {
        g.fillStyle = vertical ? '#bdb87f' : '#b3ae76'; g.fillRect(x, y, w, h);
        bg.fillStyle = '#c8c8c8'; bg.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(130, 120, 72, 0.28)'; bg.strokeStyle = 'rgba(92, 92, 92, 0.42)';
        g.lineWidth = 1.3; bg.lineWidth = 1.4;
        if (vertical) {
          for (let yy = y + 3; yy < y + h; yy += 4) {
            g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
            bg.beginPath(); bg.moveTo(x, yy); bg.lineTo(x + w, yy); bg.stroke();
          }
        } else {
          for (let xx = x + 3; xx < x + w; xx += 4) {
            g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke();
            bg.beginPath(); bg.moveTo(xx, y); bg.lineTo(xx, y + h); bg.stroke();
          }
        }
        g.strokeStyle = '#385242'; g.lineWidth = 14; g.strokeRect(x + 7, y + 7, w - 14, h - 14);
        g.strokeStyle = 'rgba(232, 204, 144, 0.5)'; g.lineWidth = 2; g.strokeRect(x + 7, y + 7, w - 14, h - 14);
        bg.strokeStyle = '#505050'; bg.lineWidth = 6; bg.strokeRect(x + 3, y + 3, w - 6, h - 6);
      };
      drawMat(0, 0, 256, 512, true);
      drawMat(256, 0, 256, 256, false);
      drawMat(256, 256, 256, 256, false);
      rep = 4.2; roughness = 0.86;
    } else if (biome === 'bakery_cafe') {
      const s = 128;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const warm = (x + y) % 2 === 0;
          g.fillStyle = warm ? '#e8dac2' : '#c98b5e';
          g.fillRect(x * s, y * s, s, s);
          g.strokeStyle = 'rgba(116, 76, 48, 0.42)'; g.lineWidth = 4; g.strokeRect(x * s + 2, y * s + 2, s - 4, s - 4);
          bg.fillStyle = '#dadada'; bg.fillRect(x * s + 5, y * s + 5, s - 10, s - 10);
          bg.strokeStyle = '#3a3a3a'; bg.lineWidth = 7; bg.strokeRect(x * s + 2, y * s + 2, s - 4, s - 4);
        }
      }
      rep = 4.6; roughness = 0.34; metalness = 0.04; bumpScale = 0.026;
    } else if (biome === 'autumn_study') {
      // Deep rich roasted walnut parquet wood!
      const cols = ['#754626', '#673c1f', '#824f2c', '#5e351b'];
      const bw = 64, bh = 128;
      for (let row = -1; row < 6; row++) {
        for (let col = -1; col < 10; col++) {
          const x = col * bw;
          const y = row * bh + (col % 2 === 0 ? 0 : bh / 2);
          g.fillStyle = cols[(Math.abs(row * 3 + col)) % cols.length];
          g.fillRect(x, y, bw, bh);
          g.strokeStyle = 'rgba(255, 206, 152, 0.09)'; g.lineWidth = 1.6;
          for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 15, y); g.lineTo(x + k * 15, y + bh); g.stroke(); }
          g.strokeStyle = 'rgba(34, 15, 5, 0.52)'; g.lineWidth = 2.5; g.strokeRect(x, y, bw, bh);
          bg.strokeStyle = '#323232'; bg.lineWidth = 3.5; bg.strokeRect(x, y, bw, bh);
        }
      }
      rep = 4.8; roughness = 0.52; bumpScale = 0.024;
    } else if (biome === 'garden_greenhouse') {
      g.fillStyle = '#628a4f'; g.fillRect(0, 0, 512, 512);
      bg.fillStyle = '#404040'; bg.fillRect(0, 0, 512, 512);
      const stones = ['#cec4ae', '#c2b69d', '#d6cdb8', '#bab095'];
      const s = 128;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const sx = (x * s + (y % 2) * 32) % 512;
          const sy = y * s;
          const drawPaver = (px, py) => {
            g.fillStyle = stones[(x + y * 2) % stones.length];
            g.beginPath(); g.roundRect(px + 6, py + 6, s - 12, s - 12, 16); g.fill();
            bg.fillStyle = '#d8d8d8';
            bg.beginPath(); bg.roundRect(px + 6, py + 6, s - 12, s - 12, 16); bg.fill();
          };
          drawPaver(sx, sy);
          if (sx + s > 512) drawPaver(sx - 512, sy);
        }
      }
      rep = 4.6; roughness = 0.80; bumpScale = 0.032;
    } else if (biome === 'bathroom') {
      const s = 128;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillStyle = (x + y) % 2 === 0 ? '#e5dfd3' : '#d9d1c3';
          g.fillRect(x * s, y * s, s, s);
          g.strokeStyle = 'rgba(136,126,112,0.44)'; g.lineWidth = 4; g.strokeRect(x * s + 2, y * s + 2, s - 4, s - 4);
          bg.fillStyle = '#dcdcdc'; bg.fillRect(x * s + 5, y * s + 5, s - 10, s - 10);
          bg.strokeStyle = '#363636'; bg.lineWidth = 7; bg.strokeRect(x * s + 2, y * s + 2, s - 4, s - 4);
        }
      }
      rep = 5.2; roughness = 0.28; metalness = 0.04; bumpScale = 0.024;
    } else {
      const grd = g.createLinearGradient(0, 0, 512, 512);
      grd.addColorStop(0, '#e5c282'); grd.addColorStop(0.5, '#dab16a'); grd.addColorStop(1, '#cea157');
      g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
      bg.fillStyle = '#848484'; bg.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(255,244,218,0.22)'; g.lineWidth = 5;
      bg.strokeStyle = '#d4d4d4'; bg.lineWidth = 10;
      for (let y = 24; y < 512; y += 44) {
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + 10, 340, y - 10, 512, y); g.stroke();
        bg.beginPath(); bg.moveTo(0, y); bg.bezierCurveTo(170, y + 10, 340, y - 10, 512, y); bg.stroke();
      }
      rep = 3.5; roughness = 0.88; bumpScale = 0.032;
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(rep, rep); map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(bc);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(rep, rep);

    const out = { map, bumpMap, bumpScale, roughness, metalness };
    floorMatCache.set(biome, out);
    return out;
  }

  function makeRugTexture(biome) {
    if (rugTexCache.has(biome)) return rugTexCache.get(biome);
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');

    if (biome === 'living_sun' || biome === 'moonlit') {
      g.fillStyle = biome === 'living_sun' ? '#e684a3' : '#6c5eb0';
      g.fillRect(0, 0, 512, 512);
      g.strokeStyle = biome === 'living_sun' ? 'rgba(255,220,232,0.68)' : 'rgba(216,204,255,0.40)';
      g.lineWidth = 28; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let x = -64; x < 600; x += 92) {
        g.beginPath();
        for (let y = -40, k = 0; y < 560; y += 46, k++) {
          const px = x + (k % 2 === 0 ? 0 : 42);
          if (k === 0) g.moveTo(px, y); else g.lineTo(px, y);
        }
        g.stroke();
      }
      if (biome === 'moonlit') {
        g.fillStyle = 'rgba(255, 232, 148, 0.72)';
        for (let i = 0; i < 24; i++) {
          g.beginPath(); g.arc((i * 113 + 37) % 480 + 16, (i * 179 + 53) % 480 + 16, 4 + (i % 3) * 2, 0, Math.PI * 2); g.fill();
        }
      }
    } else if (biome === 'sakura_tatami') {
      g.fillStyle = '#f2ceda'; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = '#d4829e'; g.lineWidth = 24; g.strokeRect(18, 18, 476, 476);
      g.strokeStyle = 'rgba(255,255,255,0.62)'; g.lineWidth = 4; g.strokeRect(36, 36, 440, 440);
      for (let i = 0; i < 16; i++) {
        const bx = (i * 131 + 60) % 400 + 56, by = (i * 197 + 70) % 400 + 56;
        g.fillStyle = i % 2 === 0 ? 'rgba(232, 130, 165, 0.45)' : 'rgba(255, 255, 255, 0.55)';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          g.beginPath(); g.ellipse(bx + Math.cos(a) * 10, by + Math.sin(a) * 10, 8, 5, a, 0, Math.PI * 2); g.fill();
        }
      }
    } else if (biome === 'bakery_cafe') {
      g.fillStyle = '#f5e4ca'; g.fillRect(0, 0, 512, 512);
      g.fillStyle = 'rgba(209, 132, 74, 0.36)';
      for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 32, 512);
      for (let y = 0; y < 512; y += 64) g.fillRect(0, y, 512, 32);
      g.strokeStyle = '#bf733b'; g.lineWidth = 18; g.strokeRect(14, 14, 484, 484);
    } else if (biome === 'autumn_study') {
      // Rich deep cozy cinnamon-burgundy & sage woven plaid rug (never glaring!)
      g.fillStyle = '#a84f3b'; g.fillRect(0, 0, 512, 512);
      g.fillStyle = 'rgba(232, 192, 128, 0.30)';
      for (let x = 24; x < 512; x += 96) g.fillRect(x, 0, 22, 512);
      for (let y = 24; y < 512; y += 96) g.fillRect(0, y, 512, 22);
      g.fillStyle = 'rgba(62, 84, 56, 0.44)';
      for (let x = 68; x < 512; x += 96) g.fillRect(x, 0, 14, 512);
      for (let y = 68; y < 512; y += 96) g.fillRect(0, y, 512, 14);
      g.strokeStyle = '#e8cba0'; g.lineWidth = 16; g.strokeRect(14, 14, 484, 484);
      g.strokeStyle = '#6e3022'; g.lineWidth = 4; g.strokeRect(26, 26, 460, 460);
    } else if (biome === 'garden_greenhouse') {
      g.fillStyle = '#7bb88a'; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(236, 248, 232, 0.65)'; g.lineWidth = 16; g.strokeRect(20, 20, 472, 472);
      g.fillStyle = 'rgba(225, 246, 218, 0.30)';
      for (let y = 64; y < 480; y += 84) {
        for (let x = 64; x < 480; x += 84) {
          g.beginPath(); g.ellipse(x, y, 22, 10, (x + y) % 168 === 0 ? 0.55 : -0.55, 0, Math.PI * 2); g.fill();
        }
      }
    } else if (biome === 'bathroom') {
      g.fillStyle = '#e5b342'; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(255,244,198,0.62)'; g.lineWidth = 9;
      for (let r = 24; r < 240; r += 34) g.strokeRect(r, r, 512 - r * 2, 512 - r * 2);
    } else {
      g.fillStyle = '#e0644e'; g.fillRect(0, 0, 512, 512);
      g.fillStyle = '#f7ead8';
      for (let x = 22; x < 512; x += 68) g.fillRect(x, 0, 30, 512);
    }

    for (let i = 0; i < 2400; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(70,30,20,0.06)';
      g.fillRect((i * 173) % 512, (i * 257) % 512, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    rugTexCache.set(biome, tex);
    return tex;
  }

  const iconTexCache = new Map();
  function makeIconSpriteTexture(kind, opts = {}) {
    if (kind !== 'bubble' && iconTexCache.has(kind)) return iconTexCache.get(kind);
    const c = document.createElement('canvas'); c.width = 160; c.height = 160;
    const g = c.getContext('2d');

    if (kind === 'zzz') {
      g.font = '700 74px "MeowNum", "Fredoka", "Trebuchet MS", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 14; g.strokeStyle = '#5a3d4d'; g.strokeText('z', 80, 84);
      g.fillStyle = '#ffffff'; g.fillText('z', 80, 84);
    } else if (kind === 'note') {
      g.font = '900 76px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.strokeText('♪', 80, 82);
      g.fillStyle = '#ff6175'; g.fillText('♪', 80, 82);
    } else if (kind === 'heart') {
      g.translate(80, 86); g.fillStyle = '#ff6b98'; g.strokeStyle = '#ffffff'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(0, 36);
      g.bezierCurveTo(-56, -4, -56, -54, -22, -54);
      g.bezierCurveTo(-4, -54, 0, -34, 0, -34);
      g.bezierCurveTo(0, -34, 4, -54, 22, -54);
      g.bezierCurveTo(56, -54, 56, -4, 0, 36);
      g.closePath(); g.stroke(); g.fill();
    } else if (kind === 'sparkle') {
      g.translate(80, 80); g.fillStyle = '#ffe066'; g.strokeStyle = '#ffffff'; g.lineWidth = 8;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, r = i % 2 === 0 ? 48 : 16;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.stroke(); g.fill();
    } else if (kind === 'bubble') {
      const icons = opts.icons || [], grumpy = !!opts.grumpy;
      const w = Math.min(152, Math.max(76, icons.length * 48 + 30)), h = 64, bx = (160 - w) / 2, by = 46;
      g.shadowColor = 'rgba(55,26,12,0.32)'; g.shadowBlur = 12; g.shadowOffsetY = 5;
      g.fillStyle = grumpy ? '#fff2f4' : '#ffffff';
      g.strokeStyle = grumpy ? '#ff5266' : '#45c76e'; g.lineWidth = 6;
      g.beginPath(); g.roundRect(bx, by, w, h, 32); g.fill();
      g.shadowBlur = 0; g.shadowOffsetY = 0; g.stroke();
      g.beginPath(); g.moveTo(70, by + h - 2); g.lineTo(80, by + h + 15); g.lineTo(90, by + h - 2); g.closePath();
      g.fillStyle = grumpy ? '#fff2f4' : '#ffffff'; g.fill();
      g.font = '34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      icons.forEach((item, i) => {
        const ix = bx + 36 + i * 48, iy = by + h / 2 + 2;
        g.fillText(item.icon, ix, iy);
        g.fillStyle = item.ok ? '#34c462' : '#ff4558';
        g.beginPath(); g.arc(ix + 18, by + 13, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.font = '900 15px sans-serif'; g.fillText(item.ok ? '✓' : '!', ix + 18, by + 14);
        g.font = '34px sans-serif';
      });
    } else if (kind === 'sun' || kind === 'moon') {
      g.translate(80, 80);
      if (kind === 'moon') {
        g.fillStyle = 'rgba(220,240,255,0.92)';
        g.beginPath(); g.arc(0, 0, 42, 0.35, Math.PI * 1.72); g.arc(18, -8, 34, Math.PI * 1.52, 0.55, true); g.closePath(); g.fill();
      } else {
        g.fillStyle = 'rgba(255,212,72,0.94)';
        g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,212,72,0.94)'; g.lineWidth = 9; g.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.beginPath(); g.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); g.lineTo(Math.cos(a) * 54, Math.sin(a) * 54); g.stroke();
        }
      }
    } else if (kind === 'expand_badge') {
      g.fillStyle = 'rgba(255, 249, 240, 0.96)'; g.strokeStyle = 'rgba(130, 82, 46, 0.38)'; g.lineWidth = 5;
      g.beginPath(); g.roundRect(14, 52, 132, 54, 27); g.fill(); g.stroke();
      g.fillStyle = '#472d1e'; g.font = '32px "MeowNum", "MeowFont", "YouYuan", cursive, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+ 拼边', 80, 82);
    }

    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    if (kind !== 'bubble') iconTexCache.set(kind, tex);
    return tex;
  }

  function createRoundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2, rad = Math.min(r, w / 2, h / 2);
    s.moveTo(x + rad, y); s.lineTo(x + w - rad, y); s.quadraticCurveTo(x + w, y, x + w, y + rad);
    s.lineTo(x + w, y + h - rad); s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    s.lineTo(x + rad, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rad);
    s.lineTo(x, y + rad); s.quadraticCurveTo(x, y, x + rad, y);
    return s;
  }

  function createBeveledBox(w, h, d, r = 0.08, bevel = 0.03) {
    const geo = new THREE.ExtrudeGeometry(createRoundedRectShape(w - bevel * 2, d - bevel * 2, Math.max(0.02, r)), {
      depth: Math.max(0.02, h - bevel * 2),
      bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4
    });
    geo.rotateX(-Math.PI / 2);
    geo.center();
    return geo;
  }

  function createRoundedFrameMesh(size, thickness, radius, hexColor, opacity = 0.88) {
    const outer = createRoundedRectShape(size, size, radius);
    const inner = createRoundedRectShape(size - thickness * 2, size - thickness * 2, Math.max(0.02, radius - thickness));
    outer.holes.push(inner);
    const geo = new THREE.ShapeGeometry(outer, 10);
    geo.rotateX(-Math.PI / 2);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: linColor(hexColor), transparent: true, opacity, depthWrite: false }));
  }

  /* ============================================================
   * MULTI-SEGMENT SOFT-BODY JELLY 3D CAT BUILDER (POLISHED!)
   * ============================================================ */
  function buildCat3D(cat, rot) {
    const root = new THREE.Group();
    root.userData = { type: 'cat', id: cat.id };

    const shape = Engine.rotateCells(cat.cells, rot);
    const bounds = Engine.getShapeBounds(shape);
    const headCoord = Engine.rotateCellCoord(cat.cells, cat.headCell, rot);
    const tailCoord = Engine.rotateCellCoord(cat.cells, cat.tailCell, rot);
    const p = cat.palette;

    const shadowGroup = new THREE.Group();
    root.add(shadowGroup);
    const contactMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(), transparent: true, opacity: 0.78, depthWrite: false
    });

    const pivot = new THREE.Group();
    root.add(pivot);

    const cxOff = bounds.w / 2, czOff = bounds.h / 2;
    const furTex = getFurCoatTexture(p);
    const furBump = getFurBumpTexture();

    const darkFurCoat = p.base === '#28252c' || p.base === '#2e2e36' || p.base === '#544d4b';
    const velvetSheen = linColor(darkFurCoat ? '#b8a6c4' : (p.highlight || '#fff5e4'));

    const baseMat = new THREE.MeshPhysicalMaterial({
      map: furTex, bumpMap: furBump, bumpScale: 0.011, roughness: 0.88, metalness: 0.0,
      sheen: 0.78, sheenRoughness: 0.62, sheenColor: velvetSheen, envMapIntensity: 0.24
    });
    const bellyMat = new THREE.MeshPhysicalMaterial({
      color: linColor(p.belly || p.highlight), bumpMap: furBump, bumpScale: 0.008, roughness: 0.90, metalness: 0.0,
      sheen: 0.68, sheenRoughness: 0.65, sheenColor: linColor('#fff7eb'), envMapIntensity: 0.22
    });
    const maskMat = new THREE.MeshPhysicalMaterial({
      color: linColor(p.mask || p.shadow), bumpMap: furBump, bumpScale: 0.01, roughness: 0.88, metalness: 0.0,
      sheen: 0.74, sheenRoughness: 0.64, sheenColor: linColor('#d4c2b2'), envMapIntensity: 0.24
    });
    const outlineMat = new THREE.MeshBasicMaterial({ color: linColor('#ffffff'), side: THREE.BackSide, transparent: true, opacity: 0.96 });

    const bodyGroup = new THREE.Group();
    const outlineGroup = new THREE.Group();
    outlineGroup.visible = false;
    pivot.add(bodyGroup);
    pivot.add(outlineGroup);

    const cellSet = new Set(shape.map(([x, y]) => Engine.keyOf(x, y)));
    const isSolid2x2 = shape.length === 4 && bounds.w === 2 && bounds.h === 2;

    const BODY_R = 0.445, BODY_SY = 0.66, BODY_Y = 0.285;
    const segments = [], bridges = [];
    let headSegIdx = 0, tailSegIdx = 0;

    if (isSolid2x2) {
      const loafShape = createRoundedRectShape(1.86, 1.86, 0.56);
      const loafGeo = new THREE.ExtrudeGeometry(loafShape, {
        depth: 0.26, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.12, bevelSegments: 8
      });
      loafGeo.rotateX(-Math.PI / 2);
      const loafMesh = new THREE.Mesh(loafGeo, baseMat);
      loafMesh.position.set(0, 0.14, 0); loafMesh.castShadow = true; loafMesh.receiveShadow = true;
      bodyGroup.add(loafMesh);

      const loafOut = new THREE.Mesh(loafGeo, outlineMat);
      loafOut.position.set(0, 0.135, 0); loafOut.scale.set(1.06, 1.08, 1.06);
      outlineGroup.add(loafOut);

      const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 2.38), contactMat);
      sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.02, 0.05);
      shadowGroup.add(sh);

      // Cute subtle tucked chest bib under the chin for 2x2 tuxedo (NO floating egg on top of back!)
      if (p.pattern === 'tuxedo') {
        const bib = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), bellyMat);
        bib.position.set(-0.32, 0.36, 0.14);
        bib.scale.set(0.92, 0.62, 0.85);
        bodyGroup.add(bib);
      }
    } else {
      const cushionGeo = new THREE.SphereGeometry(BODY_R, 28, 20);
      const bridgeGeo = new THREE.CylinderGeometry(BODY_R * 1.015, BODY_R * 1.015, 1.0, 26, 1, true);
      const shadowGeo = new THREE.PlaneGeometry(1.18, 1.18);
      const coordToIdx = new Map();

      shape.forEach(([gx, gz], idx) => {
        coordToIdx.set(Engine.keyOf(gx, gz), idx);
        if (gx === headCoord[0] && gz === headCoord[1]) headSegIdx = idx;
        if (gx === tailCoord[0] && gz === tailCoord[1]) tailSegIdx = idx;

        const lx = gx + 0.5 - cxOff, lz = gz + 0.5 - czOff;
        const dist = Math.hypot(gx - headCoord[0], gz - headCoord[1]);

        const segGroup = new THREE.Group();
        segGroup.position.set(lx, BODY_Y, lz);
        const m = new THREE.Mesh(cushionGeo, baseMat);
        m.scale.set(1.0, BODY_SY, 1.0); m.castShadow = true; m.receiveShadow = true;
        segGroup.add(m);

        const segShadow = new THREE.Mesh(shadowGeo, contactMat);
        segShadow.rotation.x = -Math.PI / 2; segShadow.position.set(lx, 0.02, lz + 0.04);
        shadowGroup.add(segShadow);

        if (p.pattern === 'calico' && idx > 0) {
          const pMat = new THREE.MeshStandardMaterial({
            color: linColor(idx % 2 === 1 ? p.patch1 : p.patch2), bumpMap: furBump, bumpScale: 0.01, roughness: 0.86, envMapIntensity: 0.25
          });
          const patch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), pMat);
          patch.position.set(idx % 2 ? 0.12 : -0.1, 0.12, idx % 2 ? -0.05 : 0.08);
          patch.scale.set(0.95, 0.42, 0.85);
          segGroup.add(patch);
        } else if (p.pattern === 'siamese' && gx === tailCoord[0] && gz === tailCoord[1]) {
          const rump = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), maskMat);
          rump.position.set(0, 0.08, 0); rump.scale.set(0.96, 0.52, 0.96);
          segGroup.add(rump);
        } else if (p.pattern === 'tuxedo' && gx === headCoord[0] && gz === headCoord[1]) {
          const bib = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), bellyMat);
          bib.position.set(0, 0.08, 0.24); bib.scale.set(0.92, 0.45, 0.78);
          segGroup.add(bib);
        } else if (cat.breed === 'long_black' && gx === headCoord[0] && gz === headCoord[1]) {
          const locket = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshStandardMaterial({ color: linColor('#fff7eb'), roughness: 0.9, envMapIntensity: 0.2 }));
          locket.position.set(0, 0.16, 0.34); locket.scale.set(1.0, 0.65, 0.65);
          segGroup.add(locket);
        }

        bodyGroup.add(segGroup);
        const om = new THREE.Mesh(cushionGeo, outlineMat);
        om.position.set(lx, BODY_Y, lz); om.scale.set(1.085, BODY_SY * 1.12, 1.085);
        outlineGroup.add(om);

        segments.push({ gx, gz, baseX: lx, baseZ: lz, distFromHead: dist, group: segGroup, outMesh: om, shadowMesh: segShadow, offX: 0, offY: 0, offZ: 0, vx: 0, vy: 0, vz: 0 });
      });

      for (const [gx, gz] of shape) {
        const idxA = coordToIdx.get(Engine.keyOf(gx, gz));
        for (const [ox, oz] of [[1, 0], [0, 1]]) {
          const kB = Engine.keyOf(gx + ox, gz + oz);
          if (coordToIdx.has(kB)) {
            const idxB = coordToIdx.get(kB);
            const b = new THREE.Mesh(bridgeGeo, baseMat);
            b.castShadow = true; b.receiveShadow = true; bodyGroup.add(b);
            const ob = new THREE.Mesh(bridgeGeo, outlineMat); outlineGroup.add(ob);
            bridges.push({ idxA, idxB, mesh: b, outMesh: ob });
          }
        }
      }
    }

    // 3. Kawaii Sculpted 3D Cat Head
    const hx = isSolid2x2 ? -0.34 : (headCoord[0] + 0.5 - cxOff);
    const hz = isSolid2x2 ? -0.24 : (headCoord[1] + 0.5 - czOff);
    const headBaseY = isSolid2x2 ? 0.59 : 0.51;
    const headGroup = new THREE.Group();
    headGroup.position.set(hx, headBaseY, hz);
    headGroup.rotation.x = -0.74;
    pivot.add(headGroup);

    const headScale = isSolid2x2 ? 1.24 : (shape.length === 1 ? 1.06 : 1.02);
    const headGeo = new THREE.SphereGeometry(0.37, 28, 22);
    const headMesh = new THREE.Mesh(headGeo, baseMat);
    headMesh.scale.set(1.14 * headScale, 0.92 * headScale, 0.96 * headScale);
    headMesh.castShadow = true; headMesh.receiveShadow = true;
    headGroup.add(headMesh);

    const headOut = new THREE.Mesh(headGeo, outlineMat);
    headOut.position.copy(headGroup.position); headOut.rotation.copy(headGroup.rotation);
    headOut.scale.set(1.23 * headScale, 1.01 * headScale, 1.05 * headScale);
    outlineGroup.add(headOut);

    const faceRig = new THREE.Group(); faceRig.scale.setScalar(headScale); headGroup.add(faceRig);
    const hatMount = new THREE.Group(); faceRig.add(hatMount);

    const tuftGeo = new THREE.ConeGeometry(0.075, 0.16, 8);
    for (const side of [-1, 1]) {
      for (let t = 0; t < 2; t++) {
        const ct = new THREE.Mesh(tuftGeo, baseMat);
        ct.position.set(side * 0.39, -0.04 - t * 0.075, 0.06);
        ct.rotation.z = -side * (1.28 + t * 0.25); ct.scale.set(0.8, 1.0, 0.65);
        faceRig.add(ct);
      }
    }
    const crownTuft = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 8), baseMat);
    crownTuft.position.set(0.02, 0.34, 0.06); crownTuft.rotation.z = -0.28; crownTuft.rotation.x = 0.2;
    faceRig.add(crownTuft);

    if (p.pattern === 'calico') {
      const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), new THREE.MeshStandardMaterial({ color: linColor(p.patch2), bumpMap: furBump, bumpScale: 0.01, roughness: 0.86, envMapIntensity: 0.25 }));
      p1.position.set(-0.22, 0.14, 0.08); faceRig.add(p1);
      const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), new THREE.MeshStandardMaterial({ color: linColor(p.patch1), bumpMap: furBump, bumpScale: 0.01, roughness: 0.86, envMapIntensity: 0.25 }));
      p2.position.set(0.22, 0.12, 0.1); faceRig.add(p2);
    } else if (p.pattern === 'siamese') {
      const fMask = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), maskMat);
      fMask.position.set(0, -0.02, 0.19); fMask.scale.set(1.08, 0.84, 0.65); faceRig.add(fMask);
    } else if (p.pattern === 'tabby') {
      const sMat = new THREE.MeshStandardMaterial({ color: linColor(p.stripe || p.shadow), roughness: 0.86, envMapIntensity: 0.22 });
      for (const ox of [-0.075, 0, 0.075]) {
        const fStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.075, 5, 8), sMat);
        fStripe.position.set(ox, 0.21, 0.28); fStripe.rotation.x = -0.35; faceRig.add(fStripe);
      }
    }

    const cheekMat = p.pattern === 'tuxedo' ? bellyMat : (p.pattern === 'siamese' ? maskMat : bellyMat);
    for (const side of [-1, 1]) {
      const ck = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), cheekMat);
      ck.position.set(side * 0.115, -0.085, 0.30); ck.scale.set(1.15, 0.82, 0.68); faceRig.add(ck);
    }

    const blushMat = new THREE.MeshBasicMaterial({ color: linColor('#ff7b9c'), transparent: true, opacity: 0.45 });
    const blushes = [];
    for (const side of [-1, 1]) {
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), blushMat);
      bl.position.set(side * 0.255, -0.065, 0.255); bl.scale.set(1.15, 0.62, 0.35); faceRig.add(bl); blushes.push(bl);
    }

    const earMat = p.pattern === 'siamese' ? maskMat : baseMat;
    const innerEarMat = new THREE.MeshStandardMaterial({ color: linColor(p.earInner), roughness: 0.85, envMapIntensity: 0.22 });
    const earFluffMat = new THREE.MeshStandardMaterial({ color: linColor('#fff8ee'), roughness: 0.9, envMapIntensity: 0.2 });
    const earOuterGeo = new THREE.ConeGeometry(0.15, 0.28, 16);
    const earInnerGeo = new THREE.ConeGeometry(0.088, 0.19, 14);
    const ears = [];
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.24, 0.23, 0.02); earPivot.rotation.z = -side * 0.32; earPivot.rotation.x = 0.25;
      const outer = new THREE.Mesh(earOuterGeo, earMat); outer.position.y = 0.09; outer.scale.set(1.0, 1.0, 0.7); outer.castShadow = true; earPivot.add(outer);
      const inner = new THREE.Mesh(earInnerGeo, innerEarMat); inner.position.set(0, 0.07, 0.052); inner.scale.set(1.0, 1.0, 0.5); earPivot.add(inner);
      const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), earFluffMat); wisp.position.set(-side * 0.03, 0.02, 0.075); wisp.scale.set(1.2, 0.65, 0.55); earPivot.add(wisp);
      faceRig.add(earPivot); ears.push(earPivot);
    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), new THREE.MeshStandardMaterial({ color: linColor(p.nose), roughness: 0.26, envMapIntensity: 0.8 }));
    nose.position.set(0, -0.045, 0.365); nose.scale.set(1.25, 0.82, 0.68); faceRig.add(nose);

    const darkFur = p.base === '#28252c' || p.base === '#2e2e36' || p.base === '#544d4b';
    const whiskerMat = new THREE.MeshBasicMaterial({ color: linColor(darkFur ? '#f0e2d2' : '#573c30'), transparent: true, opacity: 0.58 });
    const whiskerGeo = new THREE.CylinderGeometry(0.0085, 0.005, 0.24, 6);
    for (const side of [-1, 1]) {
      for (const ang of [-0.15, 0.15]) {
        const wMesh = new THREE.Mesh(whiskerGeo, whiskerMat);
        wMesh.position.set(side * 0.33, -0.07 + ang * 0.14, 0.24);
        wMesh.rotation.z = Math.PI / 2 + side * ang; wMesh.rotation.y = -side * 0.24; faceRig.add(wMesh);
      }
    }

    const faces = { open: new THREE.Group(), lifted: new THREE.Group(), happy: new THREE.Group(), grumpy: new THREE.Group(), blink: new THREE.Group(), yawn: new THREE.Group() };
    Object.values(faces).forEach(fg => faceRig.add(fg));

    const eyeColorMat = new THREE.MeshStandardMaterial({ color: linColor(p.eye), roughness: 0.08, metalness: 0.08, envMapIntensity: 1.4 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: linColor('#141013'), roughness: 0.04, metalness: 0.12, envMapIntensity: 1.5 });
    const shineMat = new THREE.MeshBasicMaterial({ color: linColor('#ffffff') });
    const lineMat = new THREE.MeshBasicMaterial({ color: linColor(darkFur ? '#ffe28c' : '#2d1e18') });
    const browMat = new THREE.MeshStandardMaterial({ color: linColor(darkFur ? '#e0cbb8' : '#3b241c'), roughness: 0.78 });

    const addCuteSmile = parent => {
      const arcGeo = new THREE.TorusGeometry(0.036, 0.011, 8, 12, Math.PI);
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(arcGeo, lineMat); m.position.set(side * 0.036, -0.105, 0.358); m.rotation.z = Math.PI; parent.add(m);
      }
    };

    for (const side of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(side * 0.16, 0.05, 0.325);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), eyeColorMat); iris.scale.set(1.0, 1.06, 0.56); eg.add(iris);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), pupilMat); pupil.position.set(0, 0, 0.025); pupil.scale.set(0.88, 1.06, 0.5); eg.add(pupil);
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), shineMat); s1.position.set(-0.026, 0.03, 0.052); eg.add(s1);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), shineMat); s2.position.set(0.024, -0.024, 0.050); eg.add(s2);
      faces.open.add(eg);
    }
    addCuteSmile(faces.open);
    if (p.pattern === 'grumpy_brow') {
      for (const side of [-1, 1]) {
        const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.105, 6, 10), browMat);
        br.position.set(side * 0.16, 0.155, 0.35); br.rotation.z = Math.PI / 2 + side * 0.38; faces.open.add(br);
      }
    }

    for (const side of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(side * 0.165, 0.055, 0.325);
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 14), shineMat); sclera.scale.set(1.0, 1.0, 0.52); eg.add(sclera);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), pupilMat); pup.position.set(0, 0, 0.034); pup.scale.set(1, 1, 0.5); eg.add(pup);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), shineMat); sp.position.set(-0.02, 0.024, 0.056); eg.add(sp);
      faces.lifted.add(eg);
    }
    const openMouth = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), new THREE.MeshBasicMaterial({ color: linColor('#eb6d82') }));
    openMouth.position.set(0, -0.125, 0.355); openMouth.scale.set(0.95, 1.15, 0.45); faces.lifted.add(openMouth);

    const happyArcGeo = new THREE.TorusGeometry(0.068, 0.018, 8, 16, Math.PI);
    for (const side of [-1, 1]) {
      const arc = new THREE.Mesh(happyArcGeo, lineMat); arc.position.set(side * 0.16, 0.035, 0.35); faces.happy.add(arc);
    }
    addCuteSmile(faces.happy);

    for (const side of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.095, 6, 10), lineMat);
      bar.position.set(side * 0.16, 0.045, 0.355); bar.rotation.z = Math.PI / 2; faces.blink.add(bar);
    }
    addCuteSmile(faces.blink);

    for (const side of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(side * 0.16, 0.045, 0.33);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), eyeColorMat); iris.scale.set(1.0, 0.84, 0.54); eg.add(iris);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), pupilMat); pup.position.set(0, 0, 0.025); pup.scale.set(0.85, 0.9, 0.5); eg.add(pup);
      faces.grumpy.add(eg);
      const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.115, 6, 10), browMat);
      br.position.set(side * 0.16, 0.145, 0.36); br.rotation.z = Math.PI / 2 + side * 0.44; faces.grumpy.add(br);
    }
    const frown = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.015, 8, 12, Math.PI), lineMat);
    frown.position.set(0, -0.14, 0.355); faces.grumpy.add(frown);

    // Adorable sleepy Big Yawn expression!
    for (const side of [-1, 1]) {
      const arc = new THREE.Mesh(happyArcGeo, lineMat); arc.position.set(side * 0.16, 0.04, 0.35); faces.yawn.add(arc);
    }
    const yawnMouth = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), new THREE.MeshBasicMaterial({ color: linColor('#e65c78') }));
    yawnMouth.position.set(0, -0.13, 0.355); yawnMouth.scale.set(0.95, 1.28, 0.45); faces.yawn.add(yawnMouth);
    const yawnTongue = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: linColor('#ff9eb5') }));
    yawnTongue.position.set(0, -0.165, 0.372); yawnTongue.scale.set(1.0, 0.72, 0.45); faces.yawn.add(yawnTongue);

    // 4. Bean Paws with Pink Toe-Bean Pads
    const pawCol = p.pattern === 'tuxedo' ? '#ffffff' : (p.pattern === 'siamese' ? p.mask : p.highlight);
    const pawMat = new THREE.MeshPhysicalMaterial({ color: linColor(pawCol), bumpMap: furBump, bumpScale: 0.008, roughness: 0.86, sheen: 0.65, sheenRoughness: 0.65, sheenColor: linColor('#fff7eb'), envMapIntensity: 0.22 });
    const beanMat = new THREE.MeshStandardMaterial({ color: linColor('#f5a3b5'), roughness: 0.5 });
    const paws = [];
    for (const side of [-1, 1]) {
      const pawG = new THREE.Group();
      pawG.position.set(hx + side * 0.23, 0.12, hz + 0.32);
      const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), pawMat);
      mitt.scale.set(1.0, 0.72, 1.2); mitt.castShadow = true; pawG.add(mitt);
      const padMain = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), beanMat); padMain.position.set(0, -0.02, 0.11); pawG.add(padMain);
      for (const b of [-0.04, 0, 0.04]) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), beanMat); toe.position.set(b, 0.025, 0.125); pawG.add(toe);
      }
      pivot.add(pawG); paws.push(pawG);
    }

    // 5. Animated 3D Curled Plush Tail
    const tailPivot = new THREE.Group();
    const tx = isSolid2x2 ? 0.62 : (tailCoord[0] + 0.5 - cxOff);
    const tz = isSolid2x2 ? 0.62 : (tailCoord[1] + 0.5 - czOff);
    let tDir = [1, 0];
    for (const cand of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      if (!cellSet.has(Engine.keyOf(tailCoord[0] + cand[0], tailCoord[1] + cand[1]))) { tDir = cand; break; }
    }
    const tailBasePos = { x: tx + tDir[0] * 0.30, y: 0.25, z: tz + tDir[1] * 0.30 };
    tailPivot.position.set(tailBasePos.x, tailBasePos.y, tailBasePos.z);
    tailPivot.rotation.y = Math.atan2(-tDir[1], tDir[0]);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.22, 0.15, 0.08),
      new THREE.Vector3(0.35, 0.28, -0.04), new THREE.Vector3(0.26, 0.40, -0.14)
    ]);
    const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.082, 10, false), p.pattern === 'siamese' ? maskMat : baseMat);
    tailMesh.castShadow = true; tailPivot.add(tailMesh);
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), p.pattern === 'siamese' ? maskMat : baseMat);
    tailTip.position.set(0.26, 0.40, -0.14); tailPivot.add(tailTip);
    pivot.add(tailPivot);

    // 6. Signature 3D Accessories
    const accessoryGroup = new THREE.Group();
    pivot.add(accessoryGroup);

    if (p.collar) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.042, 10, 22), new THREE.MeshStandardMaterial({ color: linColor(p.collar), roughness: 0.48 }));
      collar.position.set(hx, 0.36, hz + 0.24); collar.rotation.x = Math.PI * 0.26; accessoryGroup.add(collar);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), new THREE.MeshStandardMaterial({ color: linColor('#ffd54f'), roughness: 0.16, metalness: 0.85, envMapIntensity: 1.4 }));
      bell.position.set(hx, 0.34, hz + 0.42); accessoryGroup.add(bell);
    }

    if (p.prop === 'blue_fish' && shape.length >= 2) {
      const second = shape.find(([x, y]) => x !== headCoord[0] || y !== headCoord[1]) || headCoord;
      const fx = headCoord[0] * 0.22 + second[0] * 0.78 + 0.5 - cxOff;
      const fz = headCoord[1] * 0.22 + second[1] * 0.78 + 0.5 - czOff;
      const fish = buildBlueFish3D(0.72); fish.position.set(fx, 0.54, fz); fish.rotation.y = 0.32; accessoryGroup.add(fish);
    } else if (p.prop === 'red_tie') {
      const tieGroup = new THREE.Group();
      tieGroup.position.set(hx + 0.02, 0.40, hz + 0.56);
      tieGroup.rotation.x = -0.42;
      const tieMat = new THREE.MeshStandardMaterial({ color: linColor('#e82e42'), roughness: 0.36 });
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), tieMat);
      tieGroup.add(knot);
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.18, 6), tieMat);
        wing.position.set(s * 0.11, 0, 0.01);
        wing.rotation.z = s * Math.PI * 0.5; wing.scale.set(0.95, 1, 0.48);
        tieGroup.add(wing);
      }
      accessoryGroup.add(tieGroup);
    } else if (p.prop === 'blue_slipper' && shape.length >= 2) {
      const second = shape.find(([x, y]) => x !== headCoord[0] || y !== headCoord[1]) || headCoord;
      const sx = headCoord[0] * 0.22 + second[0] * 0.78 + 0.5 - cxOff;
      const sz = headCoord[1] * 0.22 + second[1] * 0.78 + 0.5 - czOff;
      const sl = buildSlipper3D('#44a2e6', 0.66); sl.position.set(sx, 0.52, sz); accessoryGroup.add(sl);
    }

    const zzzSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeIconSpriteTexture('zzz'), transparent: true, opacity: 0, depthTest: false }));
    zzzSprite.scale.set(0.38, 0.38, 1); zzzSprite.position.set(hx + 0.28, 1.12, hz - 0.12); root.add(zzzSprite);

    const noteSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeIconSpriteTexture('note'), transparent: true, opacity: 0, depthTest: false }));
    noteSprite.scale.set(0.38, 0.38, 1); noteSprite.position.set(hx - 0.28, 1.12, hz - 0.12); root.add(noteSprite);

    const bubbleSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 1, depthTest: false }));
    bubbleSprite.scale.set(1.18, 1.18, 1); bubbleSprite.position.set(0, 1.32, -bounds.h * 0.26); bubbleSprite.visible = false; root.add(bubbleSprite);

    root.traverse(obj => { if (obj.isMesh && obj !== outlineGroup && obj.parent !== shadowGroup) obj.userData = { type: 'cat', id: cat.id }; });

    const cv = {
      root, pivot, shadowGroup, contactMat, headGroup, headOut, faceRig, hatMount, ears, faces, blushes, paws, tailPivot, accessoryGroup,
      outlineGroup, outlineMat, zzzSprite, noteSprite, bubbleSprite, lastBubbleSig: '', bounds, rot, hatId: 'none',
      baseHeadPos: { x: hx, y: headBaseY, z: hz },
      basePawPos: paws.map(pw => ({ x: pw.position.x, y: pw.position.y, z: pw.position.z })),
      tailBasePos, segments, bridges, headSegIdx, tailSegIdx, BODY_Y, BODY_SY
    };
    updateSoftBridges(cv);
    return cv;
  }

  /** Build 5 adorable wearable 3D cat dress-up hats & accessories mounted onto faceRig! */
  function buildCatHat3D(hatId) {
    const g = new THREE.Group();
    if (!hatId || hatId === 'none') return g;

    if (hatId === 'straw_hat') {
      const strawMat = new THREE.MeshStandardMaterial({ color: linColor('#f0cf84'), bumpMap: getRugBumpTexture(), bumpScale: 0.018, roughness: 0.82, envMapIntensity: 0.22 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 22), strawMat);
      brim.position.set(0, 0.31, 0.02); brim.castShadow = true; g.add(brim);
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.17, 20), strawMat);
      dome.position.set(0, 0.40, 0.02); dome.castShadow = true; g.add(dome);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.196, 0.048, 20), new THREE.MeshStandardMaterial({ color: linColor('#e04b5a'), roughness: 0.55 }));
      band.position.set(0, 0.345, 0.02); g.add(band);
      g.rotation.z = -0.10;
    } else if (hatId === 'crown') {
      const goldMat = new THREE.MeshStandardMaterial({ color: linColor('#ffd24a'), metalness: 0.78, roughness: 0.20, envMapIntensity: 1.45 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.11, 16), goldMat);
      base.position.set(0, 0.35, 0.04); base.castShadow = true; g.add(base);
      const rubyMat = new THREE.MeshStandardMaterial({ color: linColor('#ff4268'), roughness: 0.15, metalness: 0.15, envMapIntensity: 1.4 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const pt = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 8), goldMat);
        pt.position.set(Math.cos(a) * 0.11, 0.44, 0.04 + Math.sin(a) * 0.11); g.add(pt);
        const gem = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), rubyMat);
        gem.position.set(Math.cos(a) * 0.11, 0.50, 0.04 + Math.sin(a) * 0.11); g.add(gem);
      }
      g.rotation.z = 0.08;
    } else if (hatId === 'sunglasses') {
      const lensMat = new THREE.MeshStandardMaterial({ color: linColor('#1a1c28'), roughness: 0.06, metalness: 0.35, envMapIntensity: 1.6 });
      const rimMat = new THREE.MeshStandardMaterial({ color: linColor('#f2c85b'), metalness: 0.8, roughness: 0.22, envMapIntensity: 1.3 });
      for (const s of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.028, 18), lensMat);
        lens.rotation.x = Math.PI / 2; lens.scale.set(1.15, 1, 0.82); lens.position.set(s * 0.16, 0.055, 0.395); g.add(lens);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.015, 8, 20), rimMat);
        rim.scale.set(1.15, 0.82, 1); rim.position.set(s * 0.16, 0.055, 0.405); g.add(rim);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.02), rimMat);
      bridge.position.set(0, 0.075, 0.405); g.add(bridge);
    } else if (hatId === 'ribbon') {
      const bowMat = new THREE.MeshStandardMaterial({ color: linColor('#ff7ca8'), roughness: 0.52, envMapIntensity: 0.35 });
      const grp = new THREE.Group();
      grp.position.set(-0.22, 0.32, 0.15); grp.rotation.z = 0.36;
      grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), bowMat));
      for (const s of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), bowMat);
        loop.position.set(s * 0.10, 0.01, 0); loop.scale.set(1.25, 0.82, 0.48); loop.castShadow = true; grp.add(loop);
      }
      g.add(grp);
    } else if (hatId === 'flower') {
      const grp = new THREE.Group();
      grp.position.set(0.15, 0.35, 0.12); grp.rotation.z = -0.25; grp.rotation.x = 0.25;
      const petMat = new THREE.MeshStandardMaterial({ color: linColor('#fffaf2'), roughness: 0.55 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const pt = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), petMat);
        pt.position.set(Math.cos(a) * 0.085, 0, Math.sin(a) * 0.085); pt.scale.set(1.2, 0.45, 0.85); pt.rotation.y = -a; grp.add(pt);
      }
      const mid = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshStandardMaterial({ color: linColor('#ffd447'), roughness: 0.4 }));
      mid.position.y = 0.02; grp.add(mid);
      g.add(grp);
    }
    return g;
  }

  const _vA = new THREE.Vector3(), _vB = new THREE.Vector3(), _vDir = new THREE.Vector3(), _upY = new THREE.Vector3(0, 1, 0), _quat = new THREE.Quaternion();
  function updateSoftBridges(cv) {
    if (!cv.segments.length) return;
    for (const seg of cv.segments) {
      seg.group.position.set(seg.baseX + seg.offX, cv.BODY_Y + seg.offY, seg.baseZ + seg.offZ);
      seg.outMesh.position.copy(seg.group.position);
      if (seg.shadowMesh) seg.shadowMesh.position.set(seg.baseX + seg.offX, 0.02, seg.baseZ + seg.offZ + 0.04);
    }
    for (const br of cv.bridges) {
      const a = cv.segments[br.idxA], b = cv.segments[br.idxB];
      _vA.copy(a.group.position); _vB.copy(b.group.position); _vDir.subVectors(_vB, _vA);
      const len = Math.max(0.05, _vDir.length());
      br.mesh.position.addVectors(_vA, _vB).multiplyScalar(0.5);
      _vDir.normalize(); _quat.setFromUnitVectors(_upY, _vDir); br.mesh.quaternion.copy(_quat);
      const isX = Math.abs(_vDir.x) > Math.abs(_vDir.z);
      if (isX) br.mesh.scale.set(cv.BODY_SY, len, 1.0); else br.mesh.scale.set(1.0, len, cv.BODY_SY);
      br.outMesh.position.copy(br.mesh.position); br.outMesh.quaternion.copy(br.mesh.quaternion);
      br.outMesh.scale.copy(br.mesh.scale).multiplyScalar(1.085);
    }
    const hSeg = cv.segments[cv.headSegIdx];
    if (hSeg) {
      cv.headGroup.position.set(cv.baseHeadPos.x + hSeg.offX, cv.baseHeadPos.y + hSeg.offY, cv.baseHeadPos.z + hSeg.offZ);
      cv.headOut.position.copy(cv.headGroup.position);
      cv.accessoryGroup.position.set(hSeg.offX * 0.85, hSeg.offY * 0.85, hSeg.offZ * 0.85);
    }
    const tSeg = cv.segments[cv.tailSegIdx];
    if (tSeg) cv.tailPivot.position.set(cv.tailBasePos.x + tSeg.offX, cv.tailBasePos.y + tSeg.offY, cv.tailBasePos.z + tSeg.offZ);
  }

  /* ============================================================
   * HAND-CRAFTED SCULPTED 3D PROPS (ZERO RAW PRIMITIVE BOXES!)
   * ============================================================ */
  function tagProp(group, propId, propKind) {
    group.userData = { type: 'prop', id: propId, propKind, bounce: 0 };
    group.traverse(o => { if (o.isMesh) o.userData = { type: 'prop', id: propId, propKind }; });
    return group;
  }

  function addPropShadow(g, w, d) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, opacity: 0.56, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.014;
    g.add(sh);
  }

  function buildFeatherWand3D() {
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 1.85, 10), new THREE.MeshStandardMaterial({ color: linColor('#c98648'), roughness: 0.5 }));
    stick.position.set(0.65, 0.85, 0.45); stick.rotation.z = 0.72; stick.rotation.x = -0.4; g.add(stick);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), new THREE.MeshStandardMaterial({ color: linColor('#ffd74f'), roughness: 0.16, metalness: 0.82, envMapIntensity: 1.4 }));
    bell.position.set(0, 0.24, 0); g.add(bell);
    const plume = new THREE.Group(); plume.position.set(0, 0.16, 0);
    ['#ff7fa8', '#ffd966', '#8de0c8'].forEach((col, i) => {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshStandardMaterial({ color: linColor(col), roughness: 0.65, envMapIntensity: 0.2 }));
      f.scale.set(0.42, 1.45, 0.24); f.position.set((i - 1) * 0.08, -0.14, (i - 1) * 0.03); f.rotation.z = (i - 1) * 0.35; f.castShadow = true; plume.add(f);
    });
    g.add(plume); g.visible = false;
    return { group: g, plume };
  }

  function buildFishTreat3D() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: linColor('#f2a544'), roughness: 0.72, envMapIntensity: 0.25 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), mat); body.scale.set(1.4, 0.45, 0.82); body.castShadow = true; g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 4), mat); tail.position.set(0.2, 0, 0); tail.rotation.z = Math.PI / 2; tail.scale.set(1, 1, 0.35); g.add(tail);
    return g;
  }

  function buildBlueFish3D(scale = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), new THREE.MeshStandardMaterial({ color: linColor('#42a8f5'), roughness: 0.55, envMapIntensity: 0.3 }));
    body.scale.set(1.42, 0.72, 0.85); body.castShadow = true; g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.25, 4), new THREE.MeshStandardMaterial({ color: linColor('#2684d4'), roughness: 0.55 }));
    tail.position.set(0.34, 0, 0); tail.rotation.z = Math.PI / 2; tail.scale.set(1.0, 1.0, 0.45); g.add(tail);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: linColor('#ffffff') })); eye.position.set(-0.18, 0.1, 0.12); g.add(eye);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), new THREE.MeshBasicMaterial({ color: linColor('#1c2838') })); pup.position.set(-0.2, 0.12, 0.16); g.add(pup);
    g.scale.setScalar(scale);
    return g;
  }

  function buildSlipper3D(hex = '#e35b4f', scale = 1) {
    const g = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.26, 8, 14), new THREE.MeshStandardMaterial({ color: linColor(hex), roughness: 0.78, envMapIntensity: 0.2 }));
    sole.rotation.z = Math.PI / 2; sole.scale.set(1.0, 1.0, 0.48); sole.rotation.x = Math.PI / 2; sole.position.y = 0.08; sole.castShadow = true; g.add(sole);
    const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: linColor('#fff1e0'), roughness: 0.86, envMapIntensity: 0.2 }));
    cuff.position.set(-0.08, 0.15, 0); cuff.scale.set(1.1, 0.65, 0.92); g.add(cuff);
    g.scale.setScalar(scale);
    return g;
  }

  function buildClutter3D(cl) {
    const g = new THREE.Group();
    if (cl.kind === 'slipper') g.add(buildSlipper3D('#e35b4f', 1.15));
    else if (cl.kind === 'yarn') {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), new THREE.MeshStandardMaterial({ color: linColor('#eb678b'), roughness: 0.88, envMapIntensity: 0.2 }));
      ball.position.y = 0.24; ball.castShadow = true; g.add(ball);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 6, 20), new THREE.MeshStandardMaterial({ color: linColor('#ffc0d2'), roughness: 0.9 }));
        ring.position.y = 0.24; ring.rotation.set(i * 0.9, i * 1.1, 0); g.add(ring);
      }
    } else if (cl.kind === 'mouse') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: linColor('#929ba8'), roughness: 0.8, envMapIntensity: 0.25 }));
      body.position.y = 0.16; body.scale.set(1.3, 0.78, 0.88); body.castShadow = true; g.add(body);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshStandardMaterial({ color: linColor('#f2a7b8'), roughness: 0.85 }));
        ear.position.set(-0.08, 0.26, s * 0.14); ear.scale.set(0.5, 1, 1); g.add(ear);
      }
    } else if (cl.kind === 'duck') {
      const yMat = new THREE.MeshStandardMaterial({ color: linColor('#ffcf2e'), roughness: 0.22, metalness: 0.05, envMapIntensity: 1.0 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14), yMat); body.position.y = 0.18; body.scale.set(1.2, 0.85, 0.95); body.castShadow = true; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), yMat); head.position.set(-0.14, 0.36, 0); head.castShadow = true; g.add(head);
      const beak = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshStandardMaterial({ color: linColor('#ef761a'), roughness: 0.35 }));
      beak.position.set(-0.28, 0.35, 0); beak.scale.set(1.2, 0.55, 0.95); g.add(beak);
    } else {
      const shell = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.24, 9), new THREE.MeshStandardMaterial({ color: linColor('#f58ca6'), roughness: 0.38 }));
      shell.position.y = 0.13; shell.castShadow = true; g.add(shell);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.37, 24), new THREE.MeshBasicMaterial({ color: linColor('#ffffff'), transparent: true, opacity: 0.68, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.095; g.add(ring);
    g.traverse(o => { if (o.isMesh) o.userData = { type: 'clutter', id: cl.id }; });
    return g;
  }

  function buildExpansionMat3D(exp, rot) {
    const g = new THREE.Group();
    const shape = Engine.rotateCells(exp.cells, rot);
    const b = Engine.getShapeBounds(shape);
    const w = b.w + 0.08, h = b.h + 0.08;
    const geo = new THREE.ExtrudeGeometry(createRoundedRectShape(w, h, 0.22), {
      depth: 0.08, bevelEnabled: true, bevelThickness: 0.032, bevelSize: 0.032, bevelSegments: 4
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: linColor(exp.color || '#f5cc82'), bumpMap: getRugBumpTexture(), bumpScale: 0.014, roughness: 0.88, envMapIntensity: 0.22
    }));
    mesh.position.y = 0.02; mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    const stitch = createRoundedFrameMesh(Math.min(w, h) - 0.14, 0.025, 0.14, '#ffffff', 0.68);
    stitch.position.y = 0.14;
    stitch.scale.set((w - 0.14) / (Math.min(w, h) - 0.14), 1, (h - 0.14) / (Math.min(w, h) - 0.14));
    g.add(stitch);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeIconSpriteTexture('expand_badge'), transparent: true, depthTest: false }));
    badge.scale.set(0.9, 0.9, 1); badge.position.set(0, 0.56, h * 0.45); g.add(badge);
    g.traverse(o => { if (o.isMesh) o.userData = { type: 'mat', id: exp.id }; });
    return { group: g, mesh, badge, bounds: b, rot };
  }

  /** Rounded Beveled Retro Radio with Woven Speaker Cloth & Illuminated Tuning Dial! */
  function buildVintageRadio3D(colorHex = '#8c5332') {
    const g = new THREE.Group();
    addPropShadow(g, 1.35, 0.95);
    const cab = new THREE.Mesh(
      createBeveledBox(0.96, 0.54, 0.50, 0.12, 0.045),
      new THREE.MeshStandardMaterial({ color: linColor(colorHex), roughness: 0.48, envMapIntensity: 0.35 })
    );
    cab.position.y = 0.29; cab.castShadow = true; cab.receiveShadow = true; g.add(cab);
    // Brass little feet
    const footMat = new THREE.MeshStandardMaterial({ color: linColor('#d9b15f'), metalness: 0.72, roughness: 0.28, envMapIntensity: 1.2 });
    for (const fx of [-0.34, 0.34]) for (const fz of [-0.15, 0.15]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.06, 10), footMat);
      f.position.set(fx, 0.03, fz); g.add(f);
    }
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.40),
      new THREE.MeshStandardMaterial({ map: getRadioFrontTexture(), roughness: 0.65, emissive: linColor('#ffcf70'), emissiveIntensity: 0.12 })
    );
    face.position.set(0, 0.29, 0.256); g.add(face);
    for (let i = 0; i < 2; i++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.06, 14), footMat);
      knob.rotation.x = Math.PI / 2; knob.position.set(0.14 + i * 0.16, 0.19, 0.265); g.add(knob);
    }
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 8, 18, Math.PI), footMat);
    handle.position.set(0, 0.55, 0); g.add(handle);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.62, 8), footMat);
    ant.position.set(0.32, 0.68, -0.10); ant.rotation.z = -0.32; g.add(ant);
    return tagProp(g, 'prop_radio', 'radio');
  }

  /** Rounded Beveled Mid-Century Vinyl Turntable with Grooved LP Record & Chrome Tonearm! */
  function buildVinylTurntable3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.45, 1.25);
    const woodMat = new THREE.MeshStandardMaterial({ color: linColor('#7a4826'), roughness: 0.42, envMapIntensity: 0.38 });
    const brassMat = new THREE.MeshStandardMaterial({ color: linColor('#e0ba68'), metalness: 0.78, roughness: 0.24, envMapIntensity: 1.3 });
    const plinth = new THREE.Mesh(createBeveledBox(1.06, 0.24, 0.88, 0.10, 0.035), woodMat);
    plinth.position.y = 0.26; plinth.castShadow = true; plinth.receiveShadow = true; g.add(plinth);
    // Mid-century tapered wooden legs!
    for (const sx of [-0.38, 0.38]) for (const sz of [-0.30, 0.30]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.022, 0.22, 10), woodMat);
      leg.position.set(sx, 0.11, sz); leg.rotation.z = sx > 0 ? 0.14 : -0.14; leg.castShadow = true; g.add(leg);
    }
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.04, 28), brassMat);
    platter.position.set(-0.08, 0.39, 0); g.add(platter);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.025, 32), new THREE.MeshStandardMaterial({ map: getVinylTexture(), roughness: 0.18, metalness: 0.18, envMapIntensity: 1.2 }));
    disc.position.set(-0.08, 0.415, 0); g.add(disc);
    const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 14), brassMat);
    armBase.position.set(0.34, 0.42, -0.24); g.add(armBase);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8), brassMat);
    arm.position.set(0.24, 0.46, -0.02); arm.rotation.x = Math.PI / 2; arm.rotation.z = 0.35; g.add(arm);
    tagProp(g, 'prop_radio', 'radio');
    return { group: g, disc };
  }

  /** Sculpted Cozy Floor Lamp / Lantern / Moon Lamp with Warm Localized Glow! */
  function buildFloorLamp3D(style = 'classic') {
    const g = new THREE.Group();
    addPropShadow(g, 1.05, 1.05);
    const shadeMat = new THREE.MeshStandardMaterial({
      color: linColor(style === 'lantern' ? '#fff3d6' : style === 'moon' ? '#ffea96' : '#fae8c8'),
      emissive: linColor(style === 'moon' ? '#ffc940' : '#ffad42'),
      emissiveIntensity: 0.38,
      roughness: 0.65,
      envMapIntensity: 0.25
    });
    if (style === 'lantern') {
      const frameMat = new THREE.MeshStandardMaterial({ color: linColor('#6b4124'), roughness: 0.55 });
      const base = new THREE.Mesh(createBeveledBox(0.62, 0.09, 0.62, 0.08, 0.025), frameMat);
      base.position.y = 0.045; base.castShadow = true; g.add(base);
      const paper = new THREE.Mesh(createBeveledBox(0.46, 0.84, 0.46, 0.06, 0.02), shadeMat);
      paper.position.y = 0.50; paper.castShadow = true; g.add(paper);
      const cap = new THREE.Mesh(createBeveledBox(0.64, 0.08, 0.64, 0.08, 0.025), frameMat);
      cap.position.y = 0.96; cap.castShadow = true; g.add(cap);
      for (const sx of [-0.24, 0.24]) for (const sz of [-0.24, 0.24]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.94, 8), frameMat);
        post.position.set(sx, 0.50, sz); g.add(post);
      }
    } else if (style === 'moon') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.08, 20), new THREE.MeshStandardMaterial({ color: linColor('#3a3e5e'), roughness: 0.38 }));
      base.position.y = 0.04; base.castShadow = true; g.add(base);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.42, 10), new THREE.MeshStandardMaterial({ color: linColor('#e2be68'), metalness: 0.78, roughness: 0.24, envMapIntensity: 1.3 }));
      stem.position.y = 0.26; g.add(stem);
      const orb = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.095, 14, 28, Math.PI * 1.42), shadeMat);
      orb.position.set(0, 0.78, 0); orb.rotation.z = 0.65; orb.castShadow = true; g.add(orb);
    } else {
      const woodMat = new THREE.MeshStandardMaterial({ color: linColor('#73462a'), roughness: 0.48 });
      const brassMat = new THREE.MeshStandardMaterial({ color: linColor('#dbb062'), metalness: 0.7, roughness: 0.28, envMapIntensity: 1.2 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 0.09, 22), woodMat);
      base.position.y = 0.045; base.castShadow = true; g.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1.12, 12), brassMat);
      pole.position.y = 0.60; g.add(pole);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 0.44, 24), shadeMat);
      shade.position.y = 1.22; shade.castShadow = true; g.add(shade);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.018, 8, 24), brassMat);
      rim.rotation.x = Math.PI / 2; rim.position.y = 1.00; g.add(rim);
    }
    const light = new THREE.PointLight(linColor('#ffc062'), 0.45, 8.5, 1.8);
    light.position.set(0, 1.1, 0);
    g.add(light);
    tagProp(g, 'prop_lamp', 'lamp');
    return { group: g, shadeMat, light, isOn: true };
  }

  /** Sculpted Arched Weathered-Brick Hearth Fireplace with Candles & Soft Painterly Flame Glow! */
  function buildFireplace3D() {
    const g = new THREE.Group();
    addPropShadow(g, 3.1, 1.45);
    const brickMat = new THREE.MeshStandardMaterial({
      map: getBrickTexture(), bumpMap: getRugBumpTexture(), bumpScale: 0.025, roughness: 0.85, envMapIntensity: 0.18
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: linColor('#59331c'), roughness: 0.48, envMapIntensity: 0.35 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: linColor('#8e8377'), roughness: 0.78, envMapIntensity: 0.2 });

    // Beveled stone hearth slab
    const hearth = new THREE.Mesh(createBeveledBox(2.68, 0.16, 1.06, 0.10, 0.035), stoneMat);
    hearth.position.set(0, 0.08, 0.14); hearth.castShadow = true; hearth.receiveShadow = true; g.add(hearth);

    // Arched Brick Surround extruded with true semicircular firebox arch cutout!
    const surroundShape = createRoundedRectShape(2.36, 1.62, 0.12);
    const archHole = new THREE.Path();
    archHole.moveTo(-0.56, -0.81);
    archHole.lineTo(-0.56, -0.18);
    archHole.absarc(0, -0.18, 0.56, Math.PI, 0, true);
    archHole.lineTo(0.56, -0.81);
    archHole.closePath();
    surroundShape.holes.push(archHole);
    const surGeo = new THREE.ExtrudeGeometry(surroundShape, {
      depth: 0.56, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4
    });
    const pos = surGeo.attributes.position;
    const uvs = [];
    for (let i = 0; i < pos.count; i++) uvs.push((pos.getX(i) + 1.2) / 2.4, (pos.getY(i) + 0.82) / 1.65);
    surGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const surround = new THREE.Mesh(surGeo, brickMat);
    surround.position.set(0, 0.95, -0.22); surround.castShadow = true; surround.receiveShadow = true;
    g.add(surround);

    // Dark recessed firebox interior backing
    const backBox = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.26, 0.14), new THREE.MeshStandardMaterial({ color: linColor('#26140c'), roughness: 0.95 }));
    backBox.position.set(0, 0.76, -0.14); g.add(backBox);

    // Carved beveled oak mantel shelf!
    const mantel = new THREE.Mesh(createBeveledBox(2.64, 0.16, 0.88, 0.09, 0.04), woodMat);
    mantel.position.set(0, 1.84, 0.06); mantel.castShadow = true; mantel.receiveShadow = true; g.add(mantel);

    // Cozy Mantel Decor: 2 Cream Pillar Candles with tiny glowing flames + Mini Plant!
    const waxMat = new THREE.MeshStandardMaterial({ color: linColor('#fff4df'), roughness: 0.45 });
    const flameTex = getSoftFlameTexture();
    [[-0.86, 0.24], [-0.66, 0.17]].forEach(([cx, ch]) => {
      const cnd = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, ch, 12), waxMat);
      cnd.position.set(cx, 1.92 + ch / 2, 0.12); cnd.castShadow = true; g.add(cnd);
      const cf = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      cf.scale.set(0.14, 0.18, 1); cf.position.set(cx, 1.95 + ch, 0.12); g.add(cf);
    });
    const miniPot = buildSucculent3D('#4f9446', 0.56, 'prop_fireplace');
    miniPot.position.set(0.84, 1.92, 0.12); g.add(miniPot);

    // Charred firewood logs + glowing ember bed
    const logMat = new THREE.MeshStandardMaterial({ color: linColor('#422414'), roughness: 0.92 });
    for (const [lx, ang] of [[-0.08, -0.34], [0.10, 0.38]]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.72, 10), logMat);
      log.position.set(lx, 0.24, 0.10); log.rotation.z = Math.PI / 2; log.rotation.y = ang; g.add(log);
    }
    const emberBed = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshBasicMaterial({ color: linColor('#ff6a1f'), transparent: true, opacity: 0.75 }));
    emberBed.position.set(0, 0.22, 0.12); emberBed.scale.set(1.2, 0.25, 0.7); g.add(emberBed);

    // Soft Painterly Dancing Flame Sprites (zero sharp geometric cones!)
    const flames = [];
    [[-0.14, 0.50, 0.46], [0, 0.56, 0.58], [0.14, 0.48, 0.42]].forEach(([fx, fy, sz]) => {
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95 }));
      fl.position.set(fx, fy, 0.16);
      fl.scale.set(sz * 0.85, sz * 1.15, 1);
      g.add(fl);
      flames.push({ sprite: fl, baseW: sz * 0.85, baseH: sz * 1.15 });
    });

    const fireLight = new THREE.PointLight(linColor('#ff8e36'), 0.78, 9.5, 1.8);
    fireLight.position.set(0, 0.72, 0.65);
    g.add(fireLight);

    tagProp(g, 'prop_fireplace', 'fireplace');
    return { group: g, flames, fireLight, stokeUntil: 0 };
  }

  function buildCatTree3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.35, 1.35);
    const plushMat = new THREE.MeshStandardMaterial({ color: linColor('#f2e2cd'), bumpMap: getRugBumpTexture(), bumpScale: 0.015, roughness: 0.9, envMapIntensity: 0.2 });
    const sisalMat = new THREE.MeshStandardMaterial({ color: linColor('#cc9b5c'), bumpMap: getRugBumpTexture(), bumpScale: 0.025, roughness: 0.92, envMapIntensity: 0.2 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.12, 24), plushMat);
    base.position.y = 0.06; base.castShadow = true; base.receiveShadow = true; g.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 1.10, 18), sisalMat);
    post.position.y = 0.65; post.castShadow = true; g.add(post);
    const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.13, 24), plushMat);
    perch.position.y = 1.24; perch.castShadow = true; perch.receiveShadow = true; g.add(perch);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.072, 10, 24), new THREE.MeshStandardMaterial({ color: linColor('#eb9bb4'), roughness: 0.88, envMapIntensity: 0.2 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 1.34; g.add(rim);

    const pomPivot = new THREE.Group(); pomPivot.position.set(0.34, 1.18, 0.18);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.40, 6), new THREE.MeshBasicMaterial({ color: linColor('#d6b892') }));
    str.position.y = -0.20; pomPivot.add(str);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), new THREE.MeshStandardMaterial({ color: linColor('#ff7ea6'), roughness: 0.85, envMapIntensity: 0.22 }));
    pom.position.y = -0.43; pom.castShadow = true; pomPivot.add(pom);
    g.add(pomPivot);
    tagProp(g, 'prop_cattree', 'cattree');
    return { group: g, pomPivot, swingVel: 0 };
  }

  function buildManekiNeko3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.05, 0.95);
    const cushion = new THREE.Mesh(createBeveledBox(0.74, 0.14, 0.68, 0.14, 0.04), new THREE.MeshStandardMaterial({ color: linColor('#c93b3b'), roughness: 0.84, envMapIntensity: 0.2 }));
    cushion.position.y = 0.07; cushion.castShadow = true; g.add(cushion);
    const whiteMat = new THREE.MeshStandardMaterial({ color: linColor('#fffaf2'), roughness: 0.18, metalness: 0.04, envMapIntensity: 1.0 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), whiteMat); body.position.y = 0.36; body.scale.set(0.95, 1.15, 0.88); body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), whiteMat); head.position.y = 0.70; head.scale.set(1.12, 0.94, 0.95); head.castShadow = true; g.add(head);
    const earMat = new THREE.MeshStandardMaterial({ color: linColor('#d94b42'), roughness: 0.3 });
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 10), earMat);
      ear.position.set(s * 0.15, 0.89, 0); ear.rotation.z = -s * 0.25; g.add(ear);
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 18), earMat);
    collar.rotation.x = Math.PI / 2; collar.position.y = 0.53; g.add(collar);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshStandardMaterial({ color: linColor('#ffd24a'), roughness: 0.15, metalness: 0.85, envMapIntensity: 1.4 }));
    bell.position.set(0, 0.51, 0.18); g.add(bell);
    const pawPivot = new THREE.Group(); pawPivot.position.set(0.22, 0.56, 0.06);
    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.16, 6, 10), whiteMat); paw.position.y = 0.12; paw.castShadow = true; pawPivot.add(paw);
    g.add(pawPivot);
    // Cute ceramic happy eyes & rosy cheeks on Maneki-neko!
    const inkMat = new THREE.MeshBasicMaterial({ color: linColor('#3a251d') });
    const cheekMat = new THREE.MeshBasicMaterial({ color: linColor('#ff94ae') });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 6, 12, Math.PI), inkMat);
      eye.position.set(s * 0.082, 0.72, 0.195); g.add(eye);
      const ck = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), cheekMat);
      ck.position.set(s * 0.135, 0.67, 0.185); ck.scale.set(1.1, 0.7, 0.4); g.add(ck);
    }
    tagProp(g, 'prop_luckycat', 'luckycat');
    return { group: g, pawPivot, boostUntil: 0 };
  }

  function buildMatchaTeaSet3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.5, 1.15);
    const tray = new THREE.Mesh(createBeveledBox(1.22, 0.14, 0.86, 0.10, 0.03), new THREE.MeshStandardMaterial({ color: linColor('#6e3f22'), roughness: 0.48, envMapIntensity: 0.35 }));
    tray.position.y = 0.07; tray.castShadow = true; tray.receiveShadow = true; g.add(tray);
    const potMat = new THREE.MeshStandardMaterial({ color: linColor('#42634d'), roughness: 0.22, metalness: 0.06, envMapIntensity: 1.0 });
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), potMat); pot.position.set(-0.24, 0.29, -0.05); pot.scale.set(1.05, 0.85, 1.05); pot.castShadow = true; g.add(pot);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 8), potMat); spout.position.set(-0.02, 0.31, -0.05); spout.rotation.z = -0.95; g.add(spout);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.16, 16), new THREE.MeshStandardMaterial({ color: linColor('#f2ebd9'), roughness: 0.18, envMapIntensity: 0.9 }));
    cup.position.set(0.16, 0.23, 0.14); cup.castShadow = true; g.add(cup);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 14), new THREE.MeshStandardMaterial({ color: linColor('#72a34c'), roughness: 0.1, envMapIntensity: 1.2 }));
    tea.position.set(0.16, 0.305, 0.14); g.add(tea);
    ['#ffb3c8', '#fff8ee', '#98d482'].forEach((col, i) => {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), new THREE.MeshStandardMaterial({ color: linColor(col), roughness: 0.42, envMapIntensity: 0.35 }));
      d.position.set(0.30 + i * 0.12, 0.23, -0.14); d.castShadow = true; g.add(d);
    });
    const steams = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: linColor('#ffffff'), transparent: true, opacity: 0.32 }));
      s.position.set(-0.24, 0.45 + i * 0.2, -0.05); g.add(s); steams.push(s);
    }
    tagProp(g, 'prop_mug', 'mug');
    return { group: g, steams, steamAnchorX: -0.24 };
  }

  function buildPastryStand3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.3, 1.3);
    const woodMat = new THREE.MeshStandardMaterial({ color: linColor('#ba7d46'), roughness: 0.46, envMapIntensity: 0.35 });
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.30, 0.26, 20), woodMat); foot.position.y = 0.13; foot.castShadow = true; g.add(foot);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.50, 0.07, 26), new THREE.MeshStandardMaterial({ color: linColor('#fff8ed'), roughness: 0.18, envMapIntensity: 1.0 }));
    plate.position.y = 0.28; plate.castShadow = true; plate.receiveShadow = true; g.add(plate);
    const crois = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.085, 12, 20, Math.PI * 1.15), new THREE.MeshStandardMaterial({ color: linColor('#de8e33'), roughness: 0.52, envMapIntensity: 0.3 }));
    crois.rotation.x = Math.PI / 2; crois.position.set(-0.18, 0.38, 0.05); crois.castShadow = true; g.add(crois);
    const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 18), new THREE.MeshStandardMaterial({ color: linColor('#fff4e4'), roughness: 0.62, envMapIntensity: 0.25 }));
    cake.position.set(0.20, 0.42, -0.05); cake.castShadow = true; g.add(cake);
    const jam = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.04, 18), new THREE.MeshStandardMaterial({ color: linColor('#f27a94'), roughness: 0.35 }));
    jam.position.set(0.20, 0.42, -0.05); g.add(jam);
    const berry = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 10), new THREE.MeshStandardMaterial({ color: linColor('#e03248'), roughness: 0.22, envMapIntensity: 0.9 }));
    berry.position.set(0.20, 0.58, -0.05); g.add(berry);
    return tagProp(g, 'prop_pastry', 'pastry');
  }

  function buildWateringCan3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.1, 0.9);
    const copperMat = new THREE.MeshStandardMaterial({ color: linColor('#cf7642'), metalness: 0.62, roughness: 0.28, envMapIntensity: 1.25 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 20), copperMat); body.position.y = 0.22; body.castShadow = true; g.add(body);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.52, 10), copperMat); spout.position.set(0.32, 0.34, 0); spout.rotation.z = -0.82; spout.castShadow = true; g.add(spout);
    const rose = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.08, 12), copperMat); rose.position.set(0.54, 0.52, 0); rose.rotation.z = 0.72; g.add(rose);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.028, 8, 18, Math.PI * 1.25), copperMat); handle.position.set(-0.18, 0.32, 0); handle.rotation.z = 1.2; g.add(handle);
    return tagProp(g, 'prop_watering', 'watering');
  }

  function buildSandcastle3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.5, 1.5);
    const sandMat = new THREE.MeshStandardMaterial({ color: linColor('#deb26b'), bumpMap: getRugBumpTexture(), bumpScale: 0.022, roughness: 0.9, envMapIntensity: 0.18 });
    const keep = new THREE.Mesh(createBeveledBox(0.86, 0.52, 0.86, 0.10, 0.04), sandMat);
    keep.position.y = 0.26; keep.castShadow = true; keep.receiveShadow = true; g.add(keep);
    for (const sx of [-0.38, 0.38]) for (const sz of [-0.38, 0.38]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.76, 14), sandMat); tw.position.set(sx, 0.38, sz); tw.castShadow = true; g.add(tw);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.26, 14), sandMat); roof.position.set(sx, 0.88, sz); roof.castShadow = true; g.add(roof);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), new THREE.MeshStandardMaterial({ color: linColor('#7d4f28'), roughness: 0.7 }));
    pole.position.set(0, 0.76, 0); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), new THREE.MeshBasicMaterial({ color: linColor('#ff5768'), side: THREE.DoubleSide }));
    flag.position.set(0.16, 0.94, 0); g.add(flag);
    tagProp(g, 'prop_sandcastle', 'sandcastle');
    return { group: g, flag };
  }

  function buildTelescope3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.0, 1.0);
    const brassMat = new THREE.MeshStandardMaterial({ color: linColor('#e0b862'), metalness: 0.76, roughness: 0.24, envMapIntensity: 1.35 });
    const legMat = new THREE.MeshStandardMaterial({ color: linColor('#5e3d28'), roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.92, 8), legMat);
      leg.position.set(Math.cos(a) * 0.22, 0.44, Math.sin(a) * 0.22);
      leg.rotation.z = Math.cos(a) * 0.28; leg.rotation.x = -Math.sin(a) * 0.28; leg.castShadow = true; g.add(leg);
    }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.065, 1.05, 16), brassMat);
    tube.position.set(0, 0.98, 0); tube.rotation.z = 0.85; tube.rotation.y = 0.45; tube.castShadow = true; g.add(tube);
    return tagProp(g, 'prop_telescope', 'starfish');
  }

  function buildCoffeeMug3D(colorHex = '#fff5e6', liquidHex = '#6e4022') {
    const g = new THREE.Group();
    addPropShadow(g, 0.85, 0.85);
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.32, 0.045, 20), new THREE.MeshStandardMaterial({ color: linColor('#a86c3d'), roughness: 0.8, envMapIntensity: 0.2 }));
    coaster.position.y = 0.022; coaster.receiveShadow = true; g.add(coaster);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.36, 20), new THREE.MeshStandardMaterial({ color: linColor(colorHex), roughness: 0.16, metalness: 0.04, envMapIntensity: 1.15 }));
    mug.position.y = 0.22; mug.castShadow = true; g.add(mug);
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 18), new THREE.MeshStandardMaterial({ color: linColor(liquidHex), roughness: 0.08, envMapIntensity: 1.3 }));
    coffee.position.y = 0.39; g.add(coffee);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.026, 8, 16, Math.PI), new THREE.MeshStandardMaterial({ color: linColor(colorHex), roughness: 0.16, envMapIntensity: 1.1 }));
    handle.position.set(0.21, 0.23, 0); handle.rotation.z = -Math.PI / 2; g.add(handle);
    const steams = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), new THREE.MeshBasicMaterial({ color: linColor('#ffffff'), transparent: true, opacity: 0.32 }));
      s.position.set((i - 1) * 0.04, 0.5 + i * 0.2, 0); g.add(s); steams.push(s);
    }
    tagProp(g, 'prop_mug', 'mug');
    return { group: g, steams, steamAnchorX: 0 };
  }

  function buildYarnBasket3D() {
    const g = new THREE.Group();
    addPropShadow(g, 1.15, 1.15);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.32, 20), new THREE.MeshStandardMaterial({ color: linColor('#c98e54'), bumpMap: getRugBumpTexture(), bumpScale: 0.022, roughness: 0.86, envMapIntensity: 0.2 }));
    basket.position.y = 0.16; basket.castShadow = true; g.add(basket);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.042, 8, 22), new THREE.MeshStandardMaterial({ color: linColor('#b57940'), roughness: 0.85 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.32; g.add(rim);
    ['#eb7599', '#82ccb8', '#f5c55d'].forEach((col, i) => {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), new THREE.MeshStandardMaterial({ color: linColor(col), roughness: 0.88, envMapIntensity: 0.2 }));
      b.position.set(Math.cos(a) * 0.16, 0.35 + (i === 0 ? 0.04 : 0), Math.sin(a) * 0.16); b.castShadow = true; g.add(b);
    });
    tagProp(g, 'prop_yarn', 'yarn_basket');
    return { group: g };
  }

  function buildRoomba3D() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.14, 28), new THREE.MeshStandardMaterial({ color: linColor('#2c3242'), roughness: 0.22, metalness: 0.35, envMapIntensity: 1.1 }));
    body.position.y = 0.11; body.castShadow = true; g.add(body);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.03, 24), new THREE.MeshStandardMaterial({ color: linColor('#434c63'), roughness: 0.2, metalness: 0.4, envMapIntensity: 1.2 }));
    lid.position.y = 0.19; g.add(lid);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 22), new THREE.MeshBasicMaterial({ color: linColor('#ff5568') }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.21; g.add(ring);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: linColor('#6cf2ff') }));
    led.position.y = 0.21; g.add(led);
    const brushPivot = new THREE.Group(); brushPivot.position.y = 0.06;
    const wMat = new THREE.MeshBasicMaterial({ color: linColor('#ffffff'), transparent: true, opacity: 0.72 });
    for (let i = 0; i < 3; i++) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.015, 0.025), wMat); br.rotation.y = (i / 3) * Math.PI; brushPivot.add(br);
    }
    g.add(brushPivot);
    tagProp(g, 'prop_roomba', 'roomba');
    return { group: g, brushPivot, ring };
  }

  function buildCrab3D() {
    const g = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({ color: linColor('#e33d32'), roughness: 0.26, metalness: 0.06, envMapIntensity: 0.9 });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), shellMat); shell.position.y = 0.2; shell.scale.set(1.05, 0.65, 1.2); shell.castShadow = true; g.add(shell);
    const claws = [];
    for (const s of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8), shellMat); stalk.position.set(0.14, 0.36, s * 0.11); g.add(stalk);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), new THREE.MeshBasicMaterial({ color: linColor('#ffffff') })); eye.position.set(0.16, 0.45, s * 0.11); g.add(eye);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), new THREE.MeshBasicMaterial({ color: linColor('#1a1414') })); pup.position.set(0.21, 0.46, s * 0.11); g.add(pup);
      const clawPivot = new THREE.Group(); clawPivot.position.set(0.2, 0.2, s * 0.22);
      const pincer = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), shellMat); pincer.position.set(0.16, 0, 0); pincer.scale.set(1.25, 0.72, 0.9); pincer.castShadow = true;
      clawPivot.add(pincer); g.add(clawPivot); claws.push(clawPivot);
    }
    tagProp(g, 'prop_crab', 'crab');
    return { group: g, claws };
  }

  function buildSucculent3D(leafHex, scale = 1, propId = 'prop_plant_1', flowerHex = null) {
    const g = new THREE.Group();
    const potMat = new THREE.MeshStandardMaterial({ color: linColor('#bd5d36'), roughness: 0.76, envMapIntensity: 0.25 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.30, 18), potMat); pot.position.y = 0.15; pot.castShadow = true; g.add(pot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.032, 8, 20), potMat); rim.rotation.x = Math.PI / 2; rim.position.y = 0.30; g.add(rim);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 16), new THREE.MeshStandardMaterial({ color: linColor('#473020'), roughness: 0.95 })); soil.position.y = 0.29; g.add(soil);
    const lMat = new THREE.MeshStandardMaterial({ color: linColor(leafHex), roughness: 0.52, envMapIntensity: 0.3 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), lMat);
      lf.position.set(Math.cos(a) * 0.16, 0.35, Math.sin(a) * 0.16);
      lf.scale.set(1.22, 0.42, 0.62); lf.rotation.y = -a; lf.castShadow = true; g.add(lf);
    }
    if (flowerHex) {
      const fMat = new THREE.MeshStandardMaterial({ color: linColor(flowerHex), roughness: 0.55, envMapIntensity: 0.25 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), fMat);
        fl.position.set(Math.cos(a) * 0.11, 0.44 + (i % 2) * 0.05, Math.sin(a) * 0.11); g.add(fl);
      }
    }
    g.scale.setScalar(scale);
    return tagProp(g, propId, 'plant');
  }

  function buildLeafyPlant3D(leafHex, propId = 'prop_monstera', blossomHex = null) {
    const g = new THREE.Group();
    addPropShadow(g, 1.3, 1.3);
    const potMat = new THREE.MeshStandardMaterial({ color: linColor('#c2683e'), roughness: 0.76, envMapIntensity: 0.25 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.27, 0.42, 18), potMat); pot.position.y = 0.21; pot.castShadow = true; g.add(pot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 8, 22), potMat); rim.rotation.x = Math.PI / 2; rim.position.y = 0.42; g.add(rim);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 16), new THREE.MeshStandardMaterial({ color: linColor('#422b1c'), roughness: 0.95 })); soil.position.y = 0.40; g.add(soil);
    const lMat = new THREE.MeshStandardMaterial({ color: linColor(leafHex), roughness: 0.46, envMapIntensity: 0.35 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), lMat);
      lf.position.set(Math.cos(a) * 0.42, 0.56 + (i % 2) * 0.14, Math.sin(a) * 0.42);
      lf.scale.set(1.42, 0.15, 0.65); lf.rotation.y = -a; lf.rotation.z = 0.26; lf.castShadow = true; g.add(lf);
    }
    if (blossomHex) {
      const bMat = new THREE.MeshStandardMaterial({ color: linColor(blossomHex), roughness: 0.6, envMapIntensity: 0.25 });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bMat);
        bl.position.set(Math.cos(a) * 0.32, 0.74 + (i % 3) * 0.11, Math.sin(a) * 0.32); bl.castShadow = true; g.add(bl);
      }
    }
    return tagProp(g, propId, 'plant');
  }

  function buildStarfish3D(hex, propId = 'prop_starfish') {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: linColor(hex), roughness: 0.68, envMapIntensity: 0.25 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 8), mat);
      arm.position.set(Math.cos(a) * 0.18, 0.04, Math.sin(a) * 0.18);
      arm.rotation.z = -Math.PI / 2; arm.rotation.y = -a; arm.scale.set(0.55, 1, 1); arm.castShadow = true; g.add(arm);
    }
    return tagProp(g, propId, 'starfish');
  }

  /** Cozy Patterned 3D Architectural Wall + Windows + Framed Art / Fairy Lights / Bunting! */
  function buildArchitecturalBackdrop3D(biome, cx, wallZ) {
    const g = new THREE.Group();
    const windowGlowMats = [], fairyLightMats = [];
    g.position.set(cx, 0, wallZ);
    if (biome === 'beach') return { group: g, windowGlowMats, fairyLightMats };

    const trims = {
      living_sun: '#a86e3e', sakura_tatami: '#6b4225', bakery_cafe: '#94552e',
      autumn_study: '#4d2b18', garden_greenhouse: '#4b7355', bathroom: '#f2f0ea', moonlit: '#354066'
    };
    const trimCol = trims[biome] || '#a86e3e';
    const frameMat = new THREE.MeshStandardMaterial({ color: linColor(trimCol), roughness: 0.48, envMapIntensity: 0.3 });

    // Rich hand-painted patterned wall plane + structural backing (includes floor-wall AO crease!)
    const wallMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 3.2),
      new THREE.MeshStandardMaterial({ map: getWallTexture(biome), roughness: biome === 'bathroom' ? 0.32 : 0.86, envMapIntensity: 0.2 })
    );
    wallMesh.position.set(0, 1.6, 0); wallMesh.receiveShadow = true; g.add(wallMesh);

    const chairRail = new THREE.Mesh(createBeveledBox(34, 0.10, 0.14, 0.03, 0.02), frameMat);
    chairRail.position.set(0, 1.12, 0.04); chairRail.castShadow = true; g.add(chairRail);

    const baseboard = new THREE.Mesh(createBeveledBox(34, 0.18, 0.12, 0.03, 0.02), frameMat);
    baseboard.position.set(0, 0.09, 0.03); g.add(baseboard);

    const winGlowMat = new THREE.MeshStandardMaterial({
      color: linColor('#ffefc2'), emissive: linColor('#ffe6a6'), emissiveIntensity: 0.55, roughness: 0.22
    });
    windowGlowMats.push(winGlowMat);

    if (biome === 'sakura_tatami') {
      const shoji = new THREE.Group(); shoji.position.set(0, 1.68, 0.03);
      shoji.add(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.45), winGlowMat));
      const sill = new THREE.Mesh(createBeveledBox(5.9, 0.11, 0.24, 0.04, 0.02), frameMat);
      sill.position.set(0, -0.74, 0.08); sill.castShadow = true; shoji.add(sill);
      for (let ix = -2.8; ix <= 2.81; ix += 0.7) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.48, 0.07), frameMat); bar.position.set(ix, 0, 0.03); shoji.add(bar);
      }
      for (let iy = -0.70; iy <= 0.72; iy += 0.36) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.05, 0.07), frameMat); bar.position.set(0, iy, 0.03); shoji.add(bar);
      }
      g.add(shoji);
    } else if (biome === 'garden_greenhouse') {
      const gh = new THREE.Group(); gh.position.set(0, 1.68, 0.03);
      gh.add(new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.7), winGlowMat));
      for (let ix = -4.2; ix <= 4.21; ix += 1.4) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.75, 0.14), frameMat); post.position.set(ix, 0, 0.04); post.castShadow = true; gh.add(post);
      }
      const rail = new THREE.Mesh(createBeveledBox(8.6, 0.11, 0.20, 0.04, 0.02), frameMat);
      rail.position.set(0, -0.85, 0.06); gh.add(rail);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.07, 0.12), frameMat); midRail.position.set(0, 0.04, 0.04); gh.add(midRail);
      g.add(gh);
    } else if (biome === 'bathroom') {
      const mirrorRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.055, 10, 32), new THREE.MeshStandardMaterial({ color: linColor('#dfb85e'), metalness: 0.78, roughness: 0.24, envMapIntensity: 1.35 }));
      mirrorRing.position.set(0, 1.62, 0.06); g.add(mirrorRing);
      const mirrorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.79, 28), new THREE.MeshStandardMaterial({ color: linColor('#cde8f5'), roughness: 0.05, metalness: 0.72, envMapIntensity: 1.4 }));
      mirrorGlass.position.set(0, 1.62, 0.04); g.add(mirrorGlass);
      const shelf = new THREE.Mesh(createBeveledBox(2.4, 0.09, 0.40, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: linColor('#c9945e'), roughness: 0.52 }));
      shelf.position.set(2.3, 1.15, 0.18); shelf.castShadow = true; g.add(shelf);
      ['#ff9eb8', '#8ad0eb', '#ffd978'].forEach((col, i) => {
        const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.34 + i * 0.04, 14), new THREE.MeshStandardMaterial({ color: linColor(col), roughness: 0.2, envMapIntensity: 1.0 }));
        bt.position.set(1.75 + i * 0.36, 1.36, 0.20); bt.castShadow = true; g.add(bt);
      });
    } else if (biome === 'bakery_cafe') {
      const win = new THREE.Group(); win.position.set(-1.3, 1.68, 0.03);
      win.add(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.25), winGlowMat));
      const sill = new THREE.Mesh(createBeveledBox(3.7, 0.11, 0.26, 0.04, 0.02), frameMat); sill.position.set(0, -0.64, 0.08); sill.castShadow = true; win.add(sill);
      win.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.28, 0.09), frameMat));
      const hb = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.07, 0.09), frameMat); hb.position.set(0, 0.05, 0.03); win.add(hb);
      g.add(win);

      const flagCols = ['#e87493', '#f2c55c', '#7ec7a9', '#eb9657', '#9ab8f2'];
      for (let i = 0; i < 11; i++) {
        const fx = -3.8 + i * 0.76, fy = 1.32 - Math.sin((i / 10) * Math.PI) * 0.24;
        const pen = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.24, 3), new THREE.MeshStandardMaterial({ color: linColor(flagCols[i % flagCols.length]), roughness: 0.78, envMapIntensity: 0.2 }));
        pen.position.set(fx, fy, 0.12); pen.rotation.z = Math.PI; pen.scale.set(1, 1, 0.2); g.add(pen);
      }
    } else if (biome === 'autumn_study') {
      // Cozy framed botanical art positioned cleanly below top HUD bar!
      for (const sx of [-2.95, 2.95]) {
        const frame = new THREE.Mesh(createBeveledBox(1.14, 0.88, 0.08, 0.05, 0.02), frameMat);
        frame.position.set(sx, 1.44, 0.05); frame.castShadow = true; g.add(frame);
        const canvas = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.66), new THREE.MeshStandardMaterial({ color: linColor('#f5e8cf'), roughness: 0.85 }));
        canvas.position.set(sx, 1.44, 0.095); g.add(canvas);
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.50), new THREE.MeshBasicMaterial({ map: getFoliageTexture('maple', sx < 0 ? '#d95830' : '#e69b32'), transparent: true }));
        leaf.position.set(sx, 1.44, 0.105); g.add(leaf);
      }
    } else {
      const win = new THREE.Group(); win.position.set(biome === 'moonlit' ? 0 : -1.2, 1.62, 0.03);
      win.add(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.32), winGlowMat));
      const sill = new THREE.Mesh(createBeveledBox(3.9, 0.11, 0.26, 0.04, 0.02), frameMat); sill.position.set(0, -0.66, 0.08); sill.castShadow = true; win.add(sill);
      for (const ox of [-1.8, 0, 1.8]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.36, 0.10), frameMat); b.position.set(ox, 0, 0.03); win.add(b);
      }
      for (const oy of [-0.66, 0.02, 0.66]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.08, 0.10), frameMat); b.position.set(0, oy, 0.03); win.add(b);
      }
      g.add(win);

      if (biome === 'living_sun') {
        const artFrame = new THREE.Mesh(createBeveledBox(1.10, 0.86, 0.08, 0.05, 0.02), frameMat);
        artFrame.position.set(2.3, 1.46, 0.05); artFrame.castShadow = true; g.add(artFrame);
        const artCanvas = new THREE.Mesh(new THREE.PlaneGeometry(0.90, 0.66), new THREE.MeshStandardMaterial({ color: linColor('#fff7eb'), roughness: 0.85 }));
        artCanvas.position.set(2.3, 1.46, 0.095); g.add(artCanvas);
        const artHeart = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ map: makeIconSpriteTexture('heart'), transparent: true }));
        artHeart.position.set(2.3, 1.46, 0.105); g.add(artHeart);
      } else if (biome === 'moonlit') {
        for (let i = 0; i < 13; i++) {
          const fx = -4.2 + i * 0.7, fy = 1.32 - Math.sin((i / 12) * Math.PI) * 0.26;
          const bulbMat = new THREE.MeshStandardMaterial({ color: linColor('#ffe89e'), emissive: linColor('#ffbe4a'), emissiveIntensity: 1.25 });
          fairyLightMats.push(bulbMat);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bulbMat); bulb.position.set(fx, fy, 0.12); g.add(bulb);
        }
      }
    }

    return { group: g, windowGlowMats, fairyLightMats };
  }

  /** Build bespoke 3D interactive room props & hand-painted drifting foliage (pulled cleanly inside viewport!) */
  function buildRoomProps3D(biome, boardBox) {
    const props = new THREE.Group();
    const interactiveProps = {};
    const animRefs = {
      leaves: null, waveMesh: null, lampRef: null, mugRef: null,
      catTreeRef: null, luckyCatRef: null, fireRef: null, turntableRef: null,
      sandcastleRef: null, bubbles: [], butterflies: [], petals: [],
      windowGlowMats: [], fairyLightMats: []
    };
    const cx = (boardBox.minX + boardBox.maxX) / 2;
    const cz = (boardBox.minZ + boardBox.maxZ) / 2;
    const halfX = (boardBox.maxX - boardBox.minX) / 2;
    const halfZ = (boardBox.maxZ - boardBox.minZ) / 2;
    const wallZ = boardBox.minZ - 1.98;

    const arch = buildArchitecturalBackdrop3D(biome, cx, wallZ);
    props.add(arch.group);
    animRefs.windowGlowMats.push(...arch.windowGlowMats);
    animRefs.fairyLightMats.push(...arch.fairyLightMats);

    const addGuitarCorner = (dark = false) => {
      const corner = new THREE.Group();
      corner.position.set(cx - halfX - 2.65, 0, cz + halfZ + 0.72);
      addPropShadow(corner, 2.0, 1.4);
      const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 14), new THREE.MeshStandardMaterial({ color: linColor(dark ? '#2d5246' : '#4a8536'), roughness: 0.9, envMapIntensity: 0.2 }));
      pillow.position.set(-0.20, 0.19, 0.08); pillow.scale.set(1.08, 0.36, 0.96); pillow.castShadow = true; corner.add(pillow);

      const guitar = new THREE.Group();
      guitar.position.set(0.28, 0.25, 0.06); guitar.rotation.y = 0.26;
      const woodMat = new THREE.MeshStandardMaterial({ color: linColor(dark ? '#7c5334' : '#c47533'), roughness: 0.42, envMapIntensity: 0.4 });
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.16, 24), woodMat); b1.position.x = -0.25; b1.castShadow = true; guitar.add(b1);
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.16, 22), woodMat); b2.position.x = 0.19; b2.castShadow = true; guitar.add(b2);
      const rosette = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.17, 20), new THREE.MeshBasicMaterial({ color: linColor('#f2d6a2'), side: THREE.DoubleSide }));
      rosette.rotation.x = -Math.PI / 2; rosette.position.set(0.07, 0.085, 0); guitar.add(rosette);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.17, 18), new THREE.MeshStandardMaterial({ color: linColor('#2b170b'), roughness: 0.95 }));
      hole.position.x = 0.07; guitar.add(hole);
      const neck = new THREE.Mesh(createBeveledBox(0.96, 0.085, 0.135, 0.02, 0.012), new THREE.MeshStandardMaterial({ color: linColor('#523019'), roughness: 0.52 }));
      neck.position.set(0.84, 0.04, 0); neck.castShadow = true; guitar.add(neck);
      tagProp(guitar, 'prop_guitar', 'guitar');
      corner.add(guitar); props.add(corner);
      interactiveProps.prop_guitar = guitar;
    };

    if (biome === 'living_sun') {
      addGuitarCorner(false);

      const runner = new THREE.Mesh(createBeveledBox(3.5, 0.07, 0.88, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: linColor('#b0462a'), roughness: 0.88, envMapIntensity: 0.18 }));
      runner.position.set(cx - 0.45, 0.035, wallZ + 0.72); runner.receiveShadow = true; props.add(runner);

      const radio = buildVintageRadio3D('#8c5332');
      radio.position.set(runner.position.x - 1.12, 0.07, runner.position.z); radio.rotation.y = 0.16;
      props.add(radio); interactiveProps.prop_radio = radio;

      const suc1 = buildSucculent3D('#428f3b', 0.96, 'prop_suc1');
      suc1.position.set(runner.position.x + 0.18, 0.07, runner.position.z + 0.04);
      props.add(suc1); interactiveProps.prop_suc1 = suc1;

      const suc2 = buildSucculent3D('#5ca846', 0.78, 'prop_suc2', '#ffd966');
      suc2.position.set(runner.position.x + 0.95, 0.07, runner.position.z + 0.04);
      props.add(suc2); interactiveProps.prop_suc2 = suc2;

      const catTreeRef = buildCatTree3D();
      catTreeRef.group.position.set(cx - halfX - 2.65, 0, wallZ + 0.78);
      props.add(catTreeRef.group); interactiveProps.prop_cattree = catTreeRef.group;
      animRefs.catTreeRef = catTreeRef;

      const lampRef = buildFloorLamp3D('classic');
      lampRef.group.position.set(cx + halfX + 2.55, 0, wallZ + 0.78);
      props.add(lampRef.group); interactiveProps.prop_lamp = lampRef.group;
      animRefs.lampRef = lampRef;

      const mugRef = buildCoffeeMug3D('#fff5e6', '#6e4022');
      mugRef.group.position.set(cx + halfX + 1.48, 0, wallZ + 0.86);
      props.add(mugRef.group); interactiveProps.prop_mug = mugRef.group;
      animRefs.mugRef = mugRef;

      const yarnRef = buildYarnBasket3D();
      yarnRef.group.position.set(cx - 0.55, 0, cz + halfZ + 0.96);
      props.add(yarnRef.group); interactiveProps.prop_yarn = yarnRef.group;

      const plant = buildLeafyPlant3D('#38993e', 'prop_monstera');
      plant.position.set(cx + halfX + 2.85, 0, cz + halfZ + 0.78);
      props.add(plant); interactiveProps.prop_monstera = plant;
      animRefs.leaves = plant;
    } else if (biome === 'sakura_tatami') {
      const luckyRef = buildManekiNeko3D();
      luckyRef.group.position.set(cx - 1.45, 0, wallZ + 0.74); luckyRef.group.rotation.y = 0.22;
      props.add(luckyRef.group); interactiveProps.prop_luckycat = luckyRef.group;
      animRefs.luckyCatRef = luckyRef;

      const teaRef = buildMatchaTeaSet3D();
      teaRef.group.position.set(cx + 0.55, 0, wallZ + 0.78);
      props.add(teaRef.group); interactiveProps.prop_mug = teaRef.group;
      animRefs.mugRef = teaRef;

      const lampRef = buildFloorLamp3D('lantern');
      lampRef.group.position.set(cx + halfX + 2.55, 0, wallZ + 0.80);
      props.add(lampRef.group); interactiveProps.prop_lamp = lampRef.group;
      animRefs.lampRef = lampRef;

      const radio = buildVintageRadio3D('#6e4128');
      radio.position.set(cx - halfX - 2.55, 0, wallZ + 0.78); radio.rotation.y = 0.28;
      props.add(radio); interactiveProps.prop_radio = radio;

      const sakuraPlant = buildLeafyPlant3D('#528744', 'prop_monstera', '#ffaec8');
      sakuraPlant.position.set(cx + halfX + 2.85, 0, cz + halfZ + 0.78);
      props.add(sakuraPlant); interactiveProps.prop_monstera = sakuraPlant;
      animRefs.leaves = sakuraPlant;

      const cushion = new THREE.Mesh(createBeveledBox(1.04, 0.15, 1.04, 0.16, 0.045), new THREE.MeshStandardMaterial({ color: linColor('#d96884'), roughness: 0.88, envMapIntensity: 0.2 }));
      cushion.position.set(cx - halfX - 2.65, 0.075, cz + halfZ + 0.78); cushion.rotation.y = 0.2; cushion.castShadow = true; props.add(cushion);

      // Hand-painted Sakura Petals (curved notched petal alpha texture!)
      const petalGeo = new THREE.PlaneGeometry(0.24, 0.24);
      const petalMats = [
        new THREE.MeshBasicMaterial({ map: getFoliageTexture('sakura', '#ffb5cc'), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.9 }),
        new THREE.MeshBasicMaterial({ map: getFoliageTexture('sakura', '#ffd4e2'), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.88 })
      ];
      for (let i = 0; i < 20; i++) {
        const pt = new THREE.Mesh(petalGeo, petalMats[i % 2]);
        pt.position.set(cx + (Math.random() - 0.5) * 10, 0.5 + Math.random() * 3.0, cz + (Math.random() - 0.5) * 6.8);
        pt.userData = { phase: Math.random() * Math.PI * 2, spd: 0.30 + Math.random() * 0.28 };
        props.add(pt); animRefs.petals.push(pt);
      }
    } else if (biome === 'bakery_cafe') {
      const pastry = buildPastryStand3D();
      pastry.position.set(cx - 0.50, 0, wallZ + 0.76);
      props.add(pastry); interactiveProps.prop_pastry = pastry;

      const mugRef = buildCoffeeMug3D('#b0decc', '#63381e');
      mugRef.group.position.set(cx + 0.85, 0, wallZ + 0.80);
      props.add(mugRef.group); interactiveProps.prop_mug = mugRef.group;
      animRefs.mugRef = mugRef;

      const radio = buildVintageRadio3D('#cc724e');
      radio.position.set(cx - halfX - 2.55, 0, wallZ + 0.78); radio.rotation.y = 0.22;
      props.add(radio); interactiveProps.prop_radio = radio;

      const lampRef = buildFloorLamp3D('classic');
      lampRef.group.position.set(cx + halfX + 2.55, 0, wallZ + 0.78);
      props.add(lampRef.group); interactiveProps.prop_lamp = lampRef.group;
      animRefs.lampRef = lampRef;

      const catTreeRef = buildCatTree3D();
      catTreeRef.group.position.set(cx - halfX - 2.75, 0, cz + halfZ + 0.72);
      props.add(catTreeRef.group); interactiveProps.prop_cattree = catTreeRef.group;
      animRefs.catTreeRef = catTreeRef;

      const herb = buildSucculent3D('#55994c', 1.10, 'prop_suc1', '#ffd670');
      herb.position.set(cx + halfX + 2.80, 0, cz + halfZ + 0.78);
      props.add(herb); interactiveProps.prop_suc1 = herb;
      animRefs.leaves = herb;

      const basket = buildYarnBasket3D();
      basket.group.position.set(cx - 0.45, 0, cz + halfZ + 0.96);
      props.add(basket.group); interactiveProps.prop_yarn = basket.group;
    } else if (biome === 'autumn_study') {
      const fireRef = buildFireplace3D();
      fireRef.group.position.set(cx, 0, wallZ + 0.34);
      props.add(fireRef.group); interactiveProps.prop_fireplace = fireRef.group;
      animRefs.fireRef = fireRef;

      const ttRef = buildVinylTurntable3D();
      ttRef.group.position.set(cx - halfX - 2.05, 0, wallZ + 0.78); ttRef.group.rotation.y = 0.22;
      props.add(ttRef.group); interactiveProps.prop_radio = ttRef.group;
      animRefs.turntableRef = ttRef;

      const lampRef = buildFloorLamp3D('classic');
      lampRef.group.position.set(cx + halfX + 2.35, 0, wallZ + 0.78);
      props.add(lampRef.group); interactiveProps.prop_lamp = lampRef.group;
      animRefs.lampRef = lampRef;

      const mugRef = buildCoffeeMug3D('#e38b5b', '#522c16');
      mugRef.group.position.set(cx + halfX + 1.25, 0, wallZ + 0.86);
      props.add(mugRef.group); interactiveProps.prop_mug = mugRef.group;
      animRefs.mugRef = mugRef;

      addGuitarCorner(false);

      const autumnPlant = buildLeafyPlant3D('#bf5e2c', 'prop_monstera', '#eba834');
      autumnPlant.position.set(cx + halfX + 2.75, 0, cz + halfZ + 0.72);
      props.add(autumnPlant); interactiveProps.prop_monstera = autumnPlant;
      animRefs.leaves = autumnPlant;

      // Hand-painted 5-pointed Autumn Maple Leaves (ZERO ugly pentagons!)
      const leafGeo = new THREE.PlaneGeometry(0.32, 0.32);
      const leafMats = [
        new THREE.MeshBasicMaterial({ map: getFoliageTexture('maple', '#d9542b'), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.88 }),
        new THREE.MeshBasicMaterial({ map: getFoliageTexture('maple', '#e6982e'), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.88 }),
        new THREE.MeshBasicMaterial({ map: getFoliageTexture('maple', '#bf3a2b'), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.86 })
      ];
      for (let i = 0; i < 14; i++) {
        const lm = new THREE.Mesh(leafGeo, leafMats[i % 3]);
        lm.position.set(cx + (Math.random() - 0.5) * 10, 0.6 + Math.random() * 2.8, cz + (Math.random() - 0.5) * 6.8);
        lm.userData = { phase: Math.random() * Math.PI * 2, spd: 0.26 + Math.random() * 0.25 };
        props.add(lm); animRefs.petals.push(lm);
      }
    } else if (biome === 'garden_greenhouse') {
      const waterCan = buildWateringCan3D();
      waterCan.position.set(cx + 1.55, 0, wallZ + 0.76); waterCan.rotation.y = -0.35;
      props.add(waterCan); interactiveProps.prop_watering = waterCan;

      const fl1 = buildSucculent3D('#46964e', 1.12, 'prop_suc1', '#be8eed');
      fl1.position.set(cx - 1.40, 0, wallZ + 0.74); props.add(fl1); interactiveProps.prop_suc1 = fl1;

      const fl2 = buildSucculent3D('#58a65a', 1.02, 'prop_suc2', '#fa96ba');
      fl2.position.set(cx - 0.15, 0, wallZ + 0.74); props.add(fl2); interactiveProps.prop_suc2 = fl2;

      const radio = buildVintageRadio3D('#528562');
      radio.position.set(cx - halfX - 2.35, 0, wallZ + 0.78); radio.rotation.y = 0.22;
      props.add(radio); interactiveProps.prop_radio = radio;

      const lampRef = buildFloorLamp3D('lantern');
      lampRef.group.position.set(cx + halfX + 2.45, 0, wallZ + 0.78);
      props.add(lampRef.group); interactiveProps.prop_lamp = lampRef.group;
      animRefs.lampRef = lampRef;

      const monstera = buildLeafyPlant3D('#399e4d', 'prop_monstera', '#ffd966');
      monstera.position.set(cx + halfX + 2.80, 0, cz + halfZ + 0.72);
      props.add(monstera); interactiveProps.prop_monstera = monstera; animRefs.leaves = monstera;

      const leftPlant = buildLeafyPlant3D('#46ab5a', 'prop_suc3', '#8cd2fa');
      leftPlant.position.set(cx - halfX - 2.75, 0, cz + halfZ + 0.72);
      props.add(leftPlant); interactiveProps.prop_suc3 = leftPlant;

      const bCols = ['#ffd659', '#8cd4ff', '#ffa8ca'];
      for (let i = 0; i < 3; i++) {
        const bf = new THREE.Group();
        const wMat = new THREE.MeshBasicMaterial({ map: getFoliageTexture('butterfly', bCols[i]), transparent: true, side: THREE.DoubleSide, depthWrite: false });
        const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), wMat); wL.position.x = -0.10; wL.rotation.x = -Math.PI / 2;
        const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), wMat); wR.position.x = 0.10; wR.rotation.x = -Math.PI / 2; wR.scale.x = -1;
        bf.add(wL, wR); props.add(bf);
        animRefs.butterflies.push({ group: bf, wL, wR, phase: i * 2.1, radX: 2.2 + i * 0.6, radZ: 1.4 + i * 0.4, baseY: 1.15 + i * 0.26 });
      }
    } else if (biome === 'bathroom') {
      const tub = new THREE.Group(); tub.position.set(cx - halfX - 2.25, 0, wallZ + 0.92);
      addPropShadow(tub, 3.3, 2.3);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.14, 0.54, 28), new THREE.MeshStandardMaterial({ color: linColor('#faf8f5'), roughness: 0.14, metalness: 0.05, envMapIntensity: 1.15 }));
      rim.position.y = 0.27; rim.scale.set(1.32, 1, 0.84); rim.castShadow = true; tub.add(rim);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(1.10, 1.10, 0.04, 24), new THREE.MeshStandardMaterial({ color: linColor('#8cdcf7'), roughness: 0.06, metalness: 0.14, envMapIntensity: 1.35 }));
      water.position.y = 0.52; water.scale.set(1.28, 1, 0.80); tub.add(water);
      const bMat = new THREE.MeshStandardMaterial({ color: linColor('#e2f9ff'), roughness: 0.05, metalness: 0.18, envMapIntensity: 1.5, transparent: true, opacity: 0.72 });
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.13 + (i % 3) * 0.045, 14, 12), bMat);
        b.position.set(-0.55 + i * 0.23, 0.64 + (i % 2) * 0.14, (i % 2 ? 0.18 : -0.14)); tub.add(b); animRefs.bubbles.push(b);
      }
      tagProp(tub, 'prop_tub', 'tub_bubbles'); props.add(tub); interactiveProps.prop_tub = tub;

      const radio = buildVintageRadio3D('#6baabf'); radio.position.set(cx + halfX + 1.30, 0.02, wallZ + 0.80);
      props.add(radio); interactiveProps.prop_radio = radio;

      const lampRef = buildFloorLamp3D('lantern'); lampRef.group.position.set(cx + halfX + 2.45, 0, wallZ + 0.80);
      props.add(lampRef.group); interactiveProps.prop_lamp = lampRef.group; animRefs.lampRef = lampRef;

      const fern = buildSucculent3D('#3f9656', 1.32, 'prop_fern'); fern.position.set(cx + halfX + 2.75, 0.02, cz + halfZ + 0.72);
      props.add(fern); interactiveProps.prop_fern = fern; animRefs.leaves = fern;
    } else if (biome === 'moonlit') {
      addGuitarCorner(true);

      const lampRef = buildFloorLamp3D('moon'); lampRef.group.position.set(cx + halfX + 2.45, 0, wallZ + 0.80);
      props.add(lampRef.group); interactiveProps.prop_lamp = lampRef.group; animRefs.lampRef = lampRef;

      const tele = buildTelescope3D(); tele.position.set(cx - halfX - 2.25, 0, wallZ + 0.86);
      props.add(tele); interactiveProps.prop_telescope = tele;

      const radio = buildVintageRadio3D('#4b4875'); radio.position.set(cx - 1.20, 0.02, wallZ + 0.76); radio.rotation.y = 0.15;
      props.add(radio); interactiveProps.prop_radio = radio;

      const mugRef = buildCoffeeMug3D('#dcd8f7', '#5c3c28'); mugRef.group.position.set(cx + 1.40, 0, wallZ + 0.84);
      props.add(mugRef.group); interactiveProps.prop_mug = mugRef.group; animRefs.mugRef = mugRef;

      const plant = buildLeafyPlant3D('#2b6e54', 'prop_monstera'); plant.position.set(cx + halfX + 2.75, 0, cz + halfZ + 0.72);
      props.add(plant); interactiveProps.prop_monstera = plant; animRefs.leaves = plant;
    } else if (biome === 'beach') {
      const waveGeo = new THREE.PlaneGeometry(6.8, 26, 12, 24); waveGeo.rotateX(-Math.PI / 2);
      const waveMesh = new THREE.Mesh(waveGeo, new THREE.MeshStandardMaterial({ color: linColor('#30b6cc'), roughness: 0.12, metalness: 0.16, envMapIntensity: 1.3, transparent: true, opacity: 0.92 }));
      waveMesh.position.set(cx - halfX - 5.85, 0.04, cz); waveMesh.receiveShadow = true; props.add(waveMesh); animRefs.waveMesh = waveMesh;
      const foam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 26), new THREE.MeshBasicMaterial({ color: linColor('#ffffff'), transparent: true, opacity: 0.85 }));
      foam.position.set(3.32, 0.02, 0); waveMesh.add(foam);

      const scRef = buildSandcastle3D(); scRef.group.position.set(cx - 1.55, 0, wallZ + 0.78);
      props.add(scRef.group); interactiveProps.prop_sandcastle = scRef.group; animRefs.sandcastleRef = scRef;

      const radio = buildVintageRadio3D('#de7b56'); radio.position.set(cx + 0.45, 0.02, wallZ + 0.80);
      props.add(radio); interactiveProps.prop_radio = radio;

      const umb = new THREE.Group(); umb.position.set(cx + halfX + 2.45, 0, wallZ + 0.80);
      addPropShadow(umb, 2.4, 2.4);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.30, 0.52, 12), new THREE.MeshStandardMaterial({ color: linColor('#f58ca6'), roughness: 0.65, envMapIntensity: 0.22 }));
      canopy.position.y = 1.32; canopy.castShadow = true; umb.add(canopy);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 1.32, 8), new THREE.MeshStandardMaterial({ color: linColor('#f0d8b6'), roughness: 0.65 }));
      pole.position.y = 0.66; umb.add(pole);
      tagProp(umb, 'prop_umbrella', 'plant'); props.add(umb); interactiveProps.prop_umbrella = umb;

      const palm = buildLeafyPlant3D('#39a852', 'prop_monstera'); palm.position.set(cx + halfX + 2.80, 0, cz + halfZ + 0.72); palm.scale.setScalar(1.08);
      props.add(palm); interactiveProps.prop_monstera = palm; animRefs.leaves = palm;

      const star = buildStarfish3D('#e36348', 'prop_starfish'); star.position.set(cx + halfX + 1.45, 0.05, cz + halfZ + 0.96);
      props.add(star); interactiveProps.prop_starfish = star;
    }

    return { group: props, interactiveProps, animRefs };
  }

  /* ============================================================
   * MAIN 3D DIORAMA SCENE CONTROLLER v5 (VELVET COZY CALIBRATION!)
   * ============================================================ */
  const CAMERA_PRESETS = {
    diorama: { label: '立体视角', hMul: 0.80, zMul: 0.55, fov: 34, headPitch: -0.74 },
    closeup: { label: '微距斜角', hMul: 0.65, zMul: 0.67, fov: 30, headPitch: -0.54 },
    topdown: { label: '正俯视',   hMul: 0.96, zMul: 0.24, fov: 34, headPitch: -1.02 }
  };

  // Calibrated cozy cinema exposure & rich light-shadow contrast (ZERO overexposure!)
  const MOOD_PRESETS = {
    day:    { label: '午后暖阳', hemiSky: '#fff5e2', hemiGround: '#9e6434', hemiInt: 0.48, sunCol: '#ffeed2', sunInt: 0.94, sunOff: [-6.0, 13.5, -4.5], rimCol: '#ffd0de', rimInt: 0.22, lampMul: 0.55, beamOp: 0.20, beamCol: '#fff0bd', exp: 0.91 },
    sunset: { label: '落日黄昏', hemiSky: '#ffc494', hemiGround: '#6e3a24', hemiInt: 0.42, sunCol: '#ffa358', sunInt: 0.98, sunOff: [-9.2, 8.2, -3.2],  rimCol: '#ff8cb0', rimInt: 0.26, lampMul: 0.95, beamOp: 0.24, beamCol: '#ffbc70', exp: 0.90 },
    night:  { label: '暖灯夜色', hemiSky: '#88acf2', hemiGround: '#1d2645', hemiInt: 0.40, sunCol: '#a6c4f5', sunInt: 0.56, sunOff: [-5.5, 11.5, -5.0], rimCol: '#ffc478', rimInt: 0.26, lampMul: 1.38, beamOp: 0.14, beamCol: '#a4ccff', exp: 0.87 }
  };

  class Scene3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.88;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.5, 80);
      this.raycaster = new THREE.Raycaster();
      this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.09);

      this.envMaps = {
        day: createStudioEnvTexture(this.renderer, 'day'),
        sunset: createStudioEnvTexture(this.renderer, 'sunset'),
        night: createStudioEnvTexture(this.renderer, 'night')
      };
      this.scene.environment = this.envMaps.day;

      this.hemi = new THREE.HemisphereLight(linColor('#fff4df'), linColor('#996030'), 0.44);
      this.scene.add(this.hemi);

      this.sunLight = new THREE.DirectionalLight(linColor('#ffedd0'), 0.92);
      this.sunLight.position.set(-6.0, 13.5, -4.5);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 42;
      const sCam = 16;
      this.sunLight.shadow.camera.left = -sCam; this.sunLight.shadow.camera.right = sCam;
      this.sunLight.shadow.camera.top = sCam; this.sunLight.shadow.camera.bottom = -sCam;
      this.sunLight.shadow.bias = -0.00045;
      this.sunLight.shadow.radius = 2.8;
      this.scene.add(this.sunLight);

      this.rimLight = new THREE.DirectionalLight(linColor('#ffd0de'), 0.20);
      this.rimLight.position.set(6.5, 5.5, 7.0);
      this.scene.add(this.rimLight);

      this.levelGroup = new THREE.Group();
      this.scene.add(this.levelGroup);

      this.wandRef = buildFeatherWand3D();
      this.scene.add(this.wandRef.group);

      this.cameraMode = 'diorama';
      this.mood = 'day';
      this.weather = 'clear';
      this.orbit = { yaw: 0, pitch: 0, zoom: 1.0, curYaw: 0, curPitch: 0, curZoom: 1.0 };
      this.winZoom = 0;
      this.camCur = { x: 2, y: 10, z: 7, lx: 2, ly: 0.16, lz: 1.5, fov: 34, headPitch: -0.74 };
      this.camTarget = { ...this.camCur };
      this.parallax = { tx: 0, tz: 0, cx: 0, cz: 0 };

      this.catViews = {}; this.catHats = {}; this.matViews = {}; this.clutterViews = {}; this.interactiveProps = {};
      this.particles = []; this.spriteParticles = []; this.treats = []; this.yarnBalls = [];
      this.sunDust = []; this.lightBeams = []; this.weatherParticles = [];
      this.weatherGroup = new THREE.Group();
      this.scene.add(this.weatherGroup);
      this.roombaRef = null; this.roombaPausedUntil = 0; this.crabRef = null; this.crabDanceUntil = 0; this.propAnims = null;
      this.boardCenter = { x: 2, z: 1.5 }; this.boardSpan = { w: 4, h: 3 }; this.isNarrow = false;
    }

    setPointerNDC(ndcX, ndcY) {
      this.parallax.tx = Math.max(-1, Math.min(1, ndcX));
      this.parallax.tz = Math.max(-1, Math.min(1, ndcY));
    }

    orbitDelta(dYaw, dPitch) {
      this.orbit.yaw = Math.max(-0.68, Math.min(0.68, this.orbit.yaw + dYaw));
      this.orbit.pitch = Math.max(-0.24, Math.min(0.34, this.orbit.pitch + dPitch));
    }

    zoomDelta(delta) {
      this.orbit.zoom = Math.max(0.66, Math.min(1.24, this.orbit.zoom + delta));
    }

    resetOrbit() {
      this.orbit.yaw = 0;
      this.orbit.pitch = 0;
      this.orbit.zoom = 1.0;
    }

    setWinZoom(active) {
      this.winZoom = active ? 1 : 0;
    }

    setCameraMode(mode) {
      if (!CAMERA_PRESETS[mode]) return;
      this.cameraMode = mode;
      this.resetOrbit();
      this.fitCamera(false);
      return CAMERA_PRESETS[mode];
    }

    cycleCameraMode() {
      const order = ['diorama', 'closeup', 'topdown'];
      const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
      return { id: next, ...this.setCameraMode(next) };
    }

    setMood(mood) {
      if (!MOOD_PRESETS[mood]) return;
      this.mood = mood; this.applyAtmosphere();
      return MOOD_PRESETS[mood];
    }

    cycleMood() {
      const order = ['day', 'sunset', 'night'];
      const next = order[(order.indexOf(this.mood) + 1) % order.length];
      return { id: next, ...this.setMood(next) };
    }

    setWeather(weather) {
      this.weather = weather || 'clear';
      while (this.weatherGroup.children.length > 0) this.weatherGroup.remove(this.weatherGroup.children[0]);
      this.weatherParticles = [];
      const cx = this.boardCenter.x, cz = this.boardCenter.z;

      if (this.weather === 'rain') {
        const dropGeo = new THREE.PlaneGeometry(0.025, 0.56);
        const dropMat = new THREE.MeshBasicMaterial({ color: linColor('#c9e6ff'), transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
        for (let i = 0; i < 65; i++) {
          const m = new THREE.Mesh(dropGeo, dropMat);
          m.rotation.z = -0.18;
          m.position.set(cx + (Math.random() - 0.5) * 14, 0.5 + Math.random() * 6.5, cz + (Math.random() - 0.5) * 9.5);
          m.userData = { spd: 9.5 + Math.random() * 4.0 };
          this.weatherGroup.add(m);
          this.weatherParticles.push(m);
        }
      } else if (this.weather === 'snow') {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const g = c.getContext('2d');
        const grd = g.createRadialGradient(32, 32, 4, 32, 32, 28);
        grd.addColorStop(0, 'rgba(255,255,255,0.95)');
        grd.addColorStop(0.55, 'rgba(235,246,255,0.55)');
        grd.addColorStop(1, 'rgba(235,246,255,0)');
        g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
        const snowTex = new THREE.CanvasTexture(c);
        const snowMat = new THREE.SpriteMaterial({ map: snowTex, transparent: true, opacity: 0.85, depthWrite: false });
        for (let i = 0; i < 55; i++) {
          const sp = new THREE.Sprite(snowMat);
          const sz = 0.14 + Math.random() * 0.12;
          sp.scale.set(sz, sz, 1);
          sp.position.set(cx + (Math.random() - 0.5) * 14, 0.5 + Math.random() * 6.0, cz + (Math.random() - 0.5) * 9.5);
          sp.userData = { spd: 0.9 + Math.random() * 0.65, phase: Math.random() * Math.PI * 2 };
          this.weatherGroup.add(sp);
          this.weatherParticles.push(sp);
        }
      }
      this.applyAtmosphere();
      return { id: this.weather, label: this.weather === 'rain' ? '窗外细雨' : this.weather === 'snow' ? '冬日飘雪' : '晴朗微风' };
    }

    cycleWeather() {
      const order = ['clear', 'rain', 'snow'];
      const next = order[(order.indexOf(this.weather) + 1) % order.length];
      return this.setWeather(next);
    }

    setCatHat(catId, hatId) {
      this.catHats[catId] = hatId || 'none';
      const cv = this.catViews[catId];
      if (!cv) return;
      while (cv.hatMount.children.length > 0) cv.hatMount.remove(cv.hatMount.children[0]);
      cv.hatId = this.catHats[catId];
      if (cv.hatId && cv.hatId !== 'none') {
        const hat = buildCatHat3D(cv.hatId);
        hat.traverse(o => { if (o.isMesh) o.userData = { type: 'cat', id: catId }; });
        cv.hatMount.add(hat);
      }
    }

    getCatTreePerchWorld() {
      if (!this.propAnims?.catTreeRef) return null;
      const wp = new THREE.Vector3();
      this.propAnims.catTreeRef.group.getWorldPosition(wp);
      return { x: wp.x, y: 1.36, z: wp.z };
    }

    getFireplaceWarmWorld() {
      if (!this.propAnims?.fireRef) return null;
      const wp = new THREE.Vector3();
      this.propAnims.fireRef.group.getWorldPosition(wp);
      return { x: wp.x, z: wp.z + 1.15 };
    }

    captureSnapshotDataURL() {
      this.renderer.render(this.scene, this.camera);
      return this.canvas.toDataURL('image/png');
    }

    spawnRollingYarnBall(wx, wz) {
      const colors = ['#f27ca3', '#7dd4bc', '#ffd062'];
      const col = colors[Math.floor(Math.random() * colors.length)];
      const g = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), new THREE.MeshPhysicalMaterial({ color: linColor(col), roughness: 0.88, sheen: 0.7, sheenColor: linColor('#ffffff'), envMapIntensity: 0.2 }));
      ball.castShadow = true; g.add(ball);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.02, 6, 18), new THREE.MeshStandardMaterial({ color: linColor('#fff4ea'), roughness: 0.9 }));
        ring.rotation.set(i * 0.9, i * 1.2, 0); g.add(ring);
      }
      g.position.set(wx, 0.42, wz);
      this.treatGroup.add(g);
      const ang = (Math.random() - 0.5) * 1.4 - Math.PI * 0.5;
      const spd = 2.6 + Math.random() * 1.4;
      this.yarnBalls.push({ mesh: g, vx: Math.cos(ang) * spd, vy: 2.2, vz: Math.sin(ang) * spd, life: 6.5 });
      if (this.yarnBalls.length > 4) {
        const old = this.yarnBalls.shift();
        this.treatGroup.remove(old.mesh);
      }
    }

    applyAtmosphere() {
      const mp = MOOD_PRESETS[this.mood] || MOOD_PRESETS.day;
      const biome = this.level?.biome || 'living_sun';

      this.scene.environment = this.envMaps[this.mood] || this.envMaps.day;
      this.renderer.toneMappingExposure = mp.exp;

      const bgByBiome = {
        living_sun: this.mood === 'night' ? '#1c2440' : this.mood === 'sunset' ? '#9e5c32' : '#bd7f3a',
        sakura_tatami: this.mood === 'night' ? '#20263d' : this.mood === 'sunset' ? '#9c6c52' : '#b2ac7a',
        bakery_cafe: this.mood === 'night' ? '#241f33' : this.mood === 'sunset' ? '#a6653e' : '#c9a17b',
        autumn_study: this.mood === 'night' ? '#1d192b' : this.mood === 'sunset' ? '#5e341d' : '#6e452a',
        garden_greenhouse: this.mood === 'night' ? '#1a2930' : this.mood === 'sunset' ? '#856749' : '#a4b28c',
        bathroom: this.mood === 'night' ? '#202b3d' : this.mood === 'sunset' ? '#bda086' : '#d6cec0',
        moonlit: this.mood === 'day' ? '#435078' : this.mood === 'sunset' ? '#332d4f' : '#192038',
        beach: this.mood === 'night' ? '#1c2840' : this.mood === 'sunset' ? '#bf7745' : '#d6ae68'
      };
      this.scene.background = linColor(bgByBiome[biome] || '#bd7f3a');

      this.hemi.color.copy(linColor(mp.hemiSky));
      this.hemi.groundColor.copy(linColor(biome === 'bathroom' && this.mood === 'day' ? '#bfb6a4' : mp.hemiGround));
      this.hemi.intensity = mp.hemiInt;

      this.sunLight.color.copy(linColor(mp.sunCol));
      this.sunLight.intensity = mp.sunInt * (this.weather === 'rain' ? 0.80 : this.weather === 'snow' ? 0.88 : 1.0);
      this.sunLight.position.set(this.boardCenter.x + mp.sunOff[0], mp.sunOff[1], this.boardCenter.z + mp.sunOff[2]);

      this.rimLight.color.copy(linColor(mp.rimCol));
      this.rimLight.intensity = mp.rimInt;

      for (const bm of this.lightBeams) {
        bm.material.color.copy(linColor(mp.beamCol));
        bm.material.opacity = mp.beamOp * (this.weather === 'rain' ? 0.45 : 1.0);
      }
      if (this.propAnims?.lampRef && this.propAnims.lampRef.isOn) {
        const wBoost = this.weather === 'rain' ? 1.25 : 1.0;
        this.propAnims.lampRef.light.intensity = 0.58 * mp.lampMul * wBoost;
        this.propAnims.lampRef.shadeMat.emissiveIntensity = 0.36 * mp.lampMul * wBoost;
      }
      if (this.propAnims?.windowGlowMats) {
        const wCol = this.mood === 'night' ? '#8eb6f5' : this.mood === 'sunset' ? '#ffb05e' : '#ffefc0';
        for (const wm of this.propAnims.windowGlowMats) {
          wm.color.copy(linColor(wCol)); wm.emissive.copy(linColor(wCol));
          wm.emissiveIntensity = this.mood === 'night' ? 0.38 : 0.62;
        }
      }
      if (this.propAnims?.fairyLightMats) {
        for (const fm of this.propAnims.fairyLightMats) {
          fm.emissiveIntensity = this.mood === 'night' ? 1.55 : this.mood === 'sunset' ? 1.05 : 0.40;
        }
      }
    }

    resize(w, h) {
      this.viewW = w; this.viewH = h; this.isNarrow = w < 760;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
      this.fitCamera(true);
    }

    fitCamera(snap = false) {
      const preset = CAMERA_PRESETS[this.cameraMode] || CAMERA_PRESETS.diorama;
      const aspect = this.viewW / Math.max(1, this.viewH);
      const scaleZoom = this.cameraMode === 'closeup' ? 0.86 : 1.0;
      const needW = (this.isNarrow ? Math.max(this.boardSpan.w + 2.4, 5.6) : Math.max(this.boardSpan.w + 7.6, 12.0)) * scaleZoom;
      const needH = (this.isNarrow ? Math.max(this.boardSpan.h + 5.0, 8.8) : Math.max(this.boardSpan.h + 4.4, 8.0)) * scaleZoom;
      const vFovRad = (preset.fov * Math.PI) / 180;
      const dist = Math.max((needH / 2) / Math.tan(vFovRad / 2), (needW / 2) / (Math.tan(vFovRad / 2) * aspect), 8.6);
      const zOffsetCenter = this.isNarrow ? 1.15 : (this.cameraMode === 'topdown' ? 0.04 : -0.26);
      const targetZ = this.boardCenter.z + zOffsetCenter;

      this.camTarget = {
        x: this.boardCenter.x, y: dist * preset.hMul, z: targetZ + dist * preset.zMul,
        lx: this.boardCenter.x, ly: 0.16, lz: targetZ, fov: preset.fov, headPitch: preset.headPitch
      };

      if (snap) {
        this.camCur = { ...this.camTarget };
        this.camera.fov = this.camCur.fov; this.camera.updateProjectionMatrix();
        this.camera.position.set(this.camCur.x, this.camCur.y, this.camCur.z);
        this.camera.lookAt(this.camCur.lx, this.camCur.ly, this.camCur.lz);
      }
    }

    loadLevel(level) {
      this.level = level;
      while (this.levelGroup.children.length > 0) this.levelGroup.remove(this.levelGroup.children[0]);
      this.catViews = {}; this.matViews = {}; this.clutterViews = {}; this.interactiveProps = {};
      this.particles = []; this.spriteParticles = []; this.treats = []; this.yarnBalls = []; this.sunDust = []; this.lightBeams = [];
      this.winZoom = 0;
      this.resetOrbit();
      this.roombaRef = null; this.crabRef = null;

      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      const pts = [...level.gridCells];
      if (level.hazardVisual?.type === 'crab') pts.push([level.hazardVisual.gx, level.hazardVisual.gy]);
      if (level.solvedExpansions && level.expansions) {
        for (const exp of level.expansions) {
          const sp = level.solvedExpansions[exp.id];
          if (sp) Engine.rotateCells(exp.cells, sp.rot || 0).forEach(([dx, dy]) => pts.push([sp.gx + dx, sp.gy + dy]));
        }
      }
      for (const [x, y] of pts) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minZ) minZ = y; if (y > maxZ) maxZ = y;
      }
      this.boardBox = { minX, maxX: maxX + 1, minZ, maxZ: maxZ + 1 };
      this.boardCenter = { x: (minX + maxX + 1) / 2, z: (minZ + maxZ + 1) / 2 };
      this.boardSpan = { w: maxX - minX + 1, h: maxZ - minZ + 1 };

      this.mood = level.defaultMood || (level.biome === 'moonlit' ? 'night' : level.biome === 'autumn_study' ? 'sunset' : 'day');
      this.sunLight.target.position.set(this.boardCenter.x, 0, this.boardCenter.z);
      this.scene.add(this.sunLight.target);

      // 1. Tactile PBR Floor (controlled envMapIntensity so wood/stone stays rich & deep!)
      const fProps = getFloorMaterialProps(level.biome);
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(54, 54),
        new THREE.MeshStandardMaterial({
          map: fProps.map, bumpMap: fProps.bumpMap, bumpScale: fProps.bumpScale,
          roughness: fProps.roughness, metalness: fProps.metalness,
          envMapIntensity: (level.biome === 'bathroom' || level.biome === 'bakery_cafe') ? 0.55 : 0.22
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(this.boardCenter.x, 0, this.boardCenter.z);
      floor.receiveShadow = true;
      this.levelGroup.add(floor);

      // 2. Plush Beveled 3D Rug + Contact Drop Shadow Skirt!
      let rMinX = Infinity, rMaxX = -Infinity, rMinZ = Infinity, rMaxZ = -Infinity;
      for (const [x, y] of level.gridCells) {
        if (x < rMinX) rMinX = x; if (x > rMaxX) rMaxX = x;
        if (y < rMinZ) rMinZ = y; if (y > rMaxZ) rMaxZ = y;
      }
      const rugW = (rMaxX - rMinX + 1) + 0.62, rugH = (rMaxZ - rMinZ + 1) + 0.62;
      const rugCx = (rMinX + rMaxX + 1) / 2, rugCz = (rMinZ + rMaxZ + 1) / 2;

      const rugAO = new THREE.Mesh(
        new THREE.PlaneGeometry(rugW + 0.55, rugH + 0.55),
        new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, opacity: 0.52, depthWrite: false })
      );
      rugAO.rotation.x = -Math.PI / 2; rugAO.position.set(rugCx, 0.008, rugCz + 0.08);
      this.levelGroup.add(rugAO);

      const rugGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(rugW, rugH, level.biome === 'bathroom' ? 0.54 : 0.34), {
        depth: 0.075, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 5
      });
      rugGeo.rotateX(-Math.PI / 2);
      const posAttr = rugGeo.attributes.position, uvs = [];
      for (let i = 0; i < posAttr.count; i++) uvs.push((posAttr.getX(i) + rugW / 2) / rugW, (posAttr.getZ(i) + rugH / 2) / rugH);
      rugGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

      const rugMesh = new THREE.Mesh(rugGeo, new THREE.MeshStandardMaterial({
        map: makeRugTexture(level.biome), bumpMap: getRugBumpTexture(), bumpScale: 0.015,
        roughness: 0.92, metalness: 0.0, envMapIntensity: 0.18
      }));
      rugMesh.position.set(rugCx, 0.018, rugCz); rugMesh.castShadow = true; rugMesh.receiveShadow = true;
      this.levelGroup.add(rugMesh);

      // Soft cozy rounded cord fringe ONLY on Beach Towel (no stiff comb teeth on indoor rugs!)
      if (level.biome === 'beach') {
        const cordMat = new THREE.MeshStandardMaterial({ color: linColor('#f2e2c8'), roughness: 0.9, envMapIntensity: 0.15 });
        const beadGeo = new THREE.SphereGeometry(0.052, 8, 8);
        for (let tx = -rugW / 2 + 0.26; tx <= rugW / 2 - 0.24; tx += 0.26) {
          for (const side of [-1, 1]) {
            const b = new THREE.Mesh(beadGeo, cordMat);
            b.scale.set(0.85, 0.55, 1.5);
            b.position.set(rugCx + tx, 0.036, rugCz + side * (rugH / 2 + 0.06));
            this.levelGroup.add(b);
          }
        }
      }

      // 3. Architectural Wall & Hand-Crafted Biome Props
      const propsRes = buildRoomProps3D(level.biome, this.boardBox);
      this.levelGroup.add(propsRes.group);
      this.interactiveProps = propsRes.interactiveProps;
      this.propAnims = propsRes.animRefs;

      // 4. Ultra-Soft Feathered Window Sunlight Gobo + Gentle Golden Dust Motes!
      if (level.biome !== 'bathroom') {
        const beamMat = new THREE.MeshBasicMaterial({
          map: getSoftSunbeamTexture(), color: linColor('#fff0bd'),
          transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false
        });
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 10.5), beamMat);
        beam.rotation.x = -Math.PI / 2;
        beam.rotation.z = -0.32;
        beam.position.set(this.boardCenter.x - 0.3, 0.145, this.boardCenter.z + 0.2);
        this.levelGroup.add(beam);
        this.lightBeams.push(beam);

        const dustGeo = new THREE.SphereGeometry(0.028, 6, 6);
        const dustMat = new THREE.MeshBasicMaterial({ color: linColor(level.biome === 'moonlit' ? '#ffe58f' : '#fff5c8'), transparent: true, opacity: 0.52 });
        for (let i = 0; i < 14; i++) {
          const d = new THREE.Mesh(dustGeo, dustMat);
          d.position.set(this.boardCenter.x + (Math.random() - 0.5) * 9, 0.6 + Math.random() * 2.2, this.boardCenter.z + (Math.random() - 0.5) * 6);
          d.userData.phase = Math.random() * Math.PI * 2;
          this.levelGroup.add(d); this.sunDust.push(d);
        }
      }

      // 5. Toys, Clutter, Hazards, Expansion Mats & Soft-Body Cats
      for (const toy of level.toys || []) {
        const f = buildBlueFish3D(1.02); f.position.set(toy.gx + 0.5, 0.26, toy.gy + 0.5); f.rotation.y = 0.25; this.levelGroup.add(f);
      }
      for (const cl of level.clutter || []) {
        const mesh = buildClutter3D(cl); mesh.position.set(cl.gx + 0.5, 0.09, cl.gy + 0.5); this.levelGroup.add(mesh); this.clutterViews[cl.id] = mesh;
      }
      if (level.hazardVisual?.type === 'roomba') {
        this.roombaRef = buildRoomba3D(); this.levelGroup.add(this.roombaRef.group); this.interactiveProps.prop_roomba = this.roombaRef.group;
      } else if (level.hazardVisual?.type === 'crab') {
        this.crabRef = buildCrab3D(); this.crabRef.group.position.set(level.hazardVisual.gx + 0.55, 0.02, level.hazardVisual.gy + 0.5);
        this.levelGroup.add(this.crabRef.group); this.interactiveProps.prop_crab = this.crabRef.group;
      }
      for (const exp of level.expansions || []) {
        const mv = buildExpansionMat3D(exp, 0); this.levelGroup.add(mv.group); this.matViews[exp.id] = mv;
      }
      for (const cat of level.cats) {
        const cv = buildCat3D(cat, cat.initialRot || 0); this.levelGroup.add(cv.root); this.catViews[cat.id] = cv;
        if (this.catHats[cat.id] && this.catHats[cat.id] !== 'none') this.setCatHat(cat.id, this.catHats[cat.id]);
      }

      this.cellsGroup = new THREE.Group(); this.previewGroup = new THREE.Group(); this.hintGroup = new THREE.Group();
      this.linkGroup = new THREE.Group(); this.particleGroup = new THREE.Group(); this.treatGroup = new THREE.Group();
      this.levelGroup.add(this.cellsGroup, this.previewGroup, this.hintGroup, this.linkGroup, this.particleGroup, this.treatGroup);

      this.setWeather(this.weather);
      this.fitCamera(true);
    }

    impulseCatJelly(catId, ix, iy, iz) {
      const cv = this.catViews[catId]; if (!cv) return;
      for (const seg of cv.segments) {
        const lag = 0.5 + seg.distFromHead * 0.45;
        seg.vx += ix * lag; seg.vy += iy * lag; seg.vz += iz * lag;
      }
    }

    triggerPropReaction(propId, propKind) {
      const obj = this.interactiveProps[propId]; if (!obj) return null;
      obj.userData.bounce = 1.0;
      const wp = new THREE.Vector3(); obj.getWorldPosition(wp);
      if (propKind === 'guitar') this.spawnSpriteParticles(wp.x, wp.y + 0.65, wp.z, 'note', 4);
      else if (propKind === 'radio') this.spawnSpriteParticles(wp.x, wp.y + 0.75, wp.z, 'note', 5);
      else if (propKind === 'lamp' && this.propAnims?.lampRef) {
        const lr = this.propAnims.lampRef; lr.isOn = !lr.isOn;
        const mul = (MOOD_PRESETS[this.mood] || MOOD_PRESETS.day).lampMul;
        lr.light.intensity = lr.isOn ? 0.58 * mul : 0;
        lr.shadeMat.emissiveIntensity = lr.isOn ? 0.36 * mul : 0.04;
        this.spawnSpriteParticles(wp.x, wp.y + 1.15, wp.z, 'sparkle', lr.isOn ? 5 : 2);
        return { lampOn: lr.isOn };
      } else if (propKind === 'cattree' && this.propAnims?.catTreeRef) {
        this.propAnims.catTreeRef.swingVel = 7.5; this.spawnSpriteParticles(wp.x, wp.y + 1.35, wp.z, 'heart', 3);
      } else if (propKind === 'luckycat' && this.propAnims?.luckyCatRef) {
        this.propAnims.luckyCatRef.boostUntil = performance.now() / 1000 + 2.5; this.spawnSpriteParticles(wp.x, wp.y + 0.95, wp.z, 'sparkle', 6);
      } else if (propKind === 'fireplace' && this.propAnims?.fireRef) {
        this.propAnims.fireRef.stokeUntil = performance.now() / 1000 + 2.2;
        this.spawnParticles(wp.x, wp.y + 0.65, wp.z + 0.35, 14, ['#ff7e30', '#ffd452', '#fff2a6']);
      } else if (propKind === 'pastry') this.spawnSpriteParticles(wp.x, wp.y + 0.65, wp.z, 'heart', 4);
      else if (propKind === 'watering') this.spawnParticles(wp.x + 0.45, wp.y + 0.52, wp.z, 12, ['#7ad8ff', '#c9f2ff', '#ffffff']);
      else if (propKind === 'sandcastle') this.spawnSpriteParticles(wp.x, wp.y + 0.95, wp.z, 'sparkle', 5);
      else if (propKind === 'mug') this.spawnSpriteParticles(wp.x, wp.y + 0.65, wp.z, 'heart', 3);
      else if (propKind === 'plant') this.spawnParticles(wp.x, wp.y + 0.65, wp.z, 8, ['#8ae673', '#ffe278', '#ffb3cb']);
      else if (propKind === 'yarn_basket') {
        this.spawnRollingYarnBall(wp.x, wp.z - 0.35);
        this.spawnParticles(wp.x, wp.y + 0.55, wp.z, 8, ['#f282a4', '#8fd6c2', '#ffd26b']);
      }
      else if (propKind === 'tub_bubbles') this.spawnParticles(wp.x, wp.y + 0.75, wp.z, 12, ['#ffffff', '#aeeeff', '#ffd4ec']);
      else if (propKind === 'crab') { this.crabDanceUntil = performance.now() / 1000 + 2.0; this.spawnSpriteParticles(wp.x, wp.y + 0.65, wp.z, 'note', 3); }
      else if (propKind === 'roomba') { this.roombaPausedUntil = performance.now() / 1000 + 3.5; this.spawnSpriteParticles(wp.x, wp.y + 0.55, wp.z, 'zzz', 2); }
      else if (propKind === 'starfish') this.spawnSpriteParticles(wp.x, wp.y + 0.45, wp.z, 'sparkle', 5);
      return {};
    }

    dropFishTreat(wx, wz) {
      const m = buildFishTreat3D(); m.position.set(wx, 1.4, wz); this.treatGroup.add(m);
      this.treats.push({ mesh: m, wx, wz, vy: 0, life: 2.2 });
      this.spawnSpriteParticles(wx, 0.55, wz, 'sparkle', 4);
    }

    spawnSpriteParticles(wx, wy, wz, kind, count = 4) {
      const tex = makeIconSpriteTexture(kind);
      for (let i = 0; i < count; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1, depthTest: false }));
        const sz = 0.28 + Math.random() * 0.14; sp.scale.set(sz, sz, 1);
        sp.position.set(wx + (Math.random() - 0.5) * 0.45, wy, wz + (Math.random() - 0.5) * 0.45);
        this.particleGroup.add(sp);
        this.spriteParticles.push({ sprite: sp, vx: (Math.random() - 0.5) * 0.55, vy: 0.7 + Math.random() * 0.55, vz: (Math.random() - 0.5) * 0.35, life: 0.9 + Math.random() * 0.45, maxLife: 1.3 });
      }
    }

    rebuildCatForRotation(cat, rot) {
      const old = this.catViews[cat.id]; if (old && old.rot === rot) return;
      const pos = old ? old.root.position.clone() : new THREE.Vector3();
      if (old) this.levelGroup.remove(old.root);
      const cv = buildCat3D(cat, rot); cv.root.position.copy(pos);
      this.levelGroup.add(cv.root); this.catViews[cat.id] = cv;
      if (this.catHats[cat.id] && this.catHats[cat.id] !== 'none') this.setCatHat(cat.id, this.catHats[cat.id]);
    }

    rebuildMatForRotation(exp, rot) {
      const old = this.matViews[exp.id]; if (old && old.rot === rot) return;
      const pos = old ? old.group.position.clone() : new THREE.Vector3();
      if (old) this.levelGroup.remove(old.group);
      const mv = buildExpansionMat3D(exp, rot); mv.group.position.copy(pos);
      this.levelGroup.add(mv.group); this.matViews[exp.id] = mv;
    }

    computeInitialTrayHomes(level) {
      const catHomes = {}, matHomes = {}, mats = level.expansions || [], cats = level.cats;
      const cx = this.boardCenter.x, cz = this.boardCenter.z;
      const entries = [...mats.map(m => ({ type: 'mat', item: m })), ...cats.map(c => ({ type: 'cat', item: c }))].map(e => {
        const rot = e.type === 'cat' ? (e.item.initialRot || 0) : 0;
        const b = Engine.getShapeBounds(Engine.rotateCells(e.item.cells, rot));
        return { ...e, b, hUnits: Math.max(b.h, Math.min(b.w, 2.2)) + (e.type === 'mat' ? 0.55 : 0.48) };
      });
      if (!this.isNarrow) {
        const left = [], right = []; let lSum = 0, rSum = 0;
        entries.sort((a, b) => b.hUnits - a.hUnits);
        for (const e of entries) { if (lSum <= rSum) { left.push(e); lSum += e.hUnits; } else { right.push(e); rSum += e.hUnits; } }
        const placeSide = (list, dir) => {
          if (!list.length) return;
          const totalH = list.reduce((s, e) => s + e.hUnits, 0) + (list.length - 1) * 0.25;
          const maxSpanZ = Math.max(this.boardSpan.h + 1.2, 5.0);
          const trayScale = Math.min(0.84, maxSpanZ / Math.max(1, totalH));
          let zCursor = cz - (totalH * trayScale) / 2;
          const anchorX = dir < 0 ? this.boardBox.minX - 1.78 : this.boardBox.maxX + 1.78;
          for (const e of list) {
            const slotZ = e.hUnits * trayScale;
            const pos = { x: anchorX, z: zCursor + slotZ * 0.5, scale: trayScale };
            zCursor += slotZ + 0.25 * trayScale;
            if (e.type === 'cat') catHomes[e.item.id] = pos; else matHomes[e.item.id] = pos;
          }
        };
        placeSide(left, -1); placeSide(right, 1);
      } else {
        const cols = Math.min(4, entries.length), startZ = this.boardBox.maxZ + 1.45, trayScale = 0.68;
        entries.forEach((e, i) => {
          const col = i % cols, row = Math.floor(i / cols), rowCount = Math.min(cols, entries.length - row * cols);
          const pos = { x: cx + (col - (rowCount - 1) / 2) * 1.45, z: startZ + row * 1.65, scale: trayScale };
          if (e.type === 'cat') catHomes[e.item.id] = pos; else matHomes[e.item.id] = pos;
        });
      }
      return { catHomes, matHomes };
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1, ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
      const hit = new THREE.Vector3(); this.raycaster.ray.intersectPlane(this.groundPlane, hit);
      return hit;
    }

    pickObject(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1, ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
      for (const h of this.raycaster.intersectObjects(Object.values(this.catViews).map(cv => cv.root), true)) {
        if (h.object.visible && h.object.userData?.type === 'cat') return { type: 'cat', id: h.object.userData.id, point: h.point };
      }
      for (const h of this.raycaster.intersectObjects(Object.values(this.clutterViews).filter(m => m.visible), true)) {
        if (h.object.userData?.type === 'clutter') return { type: 'clutter', id: h.object.userData.id };
      }
      for (const h of this.raycaster.intersectObjects(Object.values(this.matViews).map(mv => mv.group), true)) {
        if (h.object.userData?.type === 'mat') return { type: 'mat', id: h.object.userData.id };
      }
      for (const h of this.raycaster.intersectObjects(Object.values(this.interactiveProps), true)) {
        if (h.object.userData?.type === 'prop') return { type: 'prop', id: h.object.userData.id, propKind: h.object.userData.propKind };
      }
      return null;
    }

    syncBoardCells(level, state, evalRes) {
      while (this.cellsGroup.children.length > 0) this.cellsGroup.remove(this.cellsGroup.children[0]);
      const occOk = new Set(), occWarn = new Set();
      for (const cat of level.cats) {
        const p = state.placedCats[cat.id]; if (!p || !p.placed) continue;
        const ok = level.sandbox || evalRes.catResults[cat.id]?.happy;
        for (const [dx, dy] of Engine.rotateCells(cat.cells, p.rot)) {
          const k = Engine.keyOf(p.gx + dx, p.gy + dy);
          if (ok) occOk.add(k); else occWarn.add(k);
        }
      }
      const sunTex = makeIconSpriteTexture(level.biome === 'moonlit' ? 'moon' : 'sun');
      const lightRugBorder = level.biome === 'sakura_tatami' ? '#cf88a2' : level.biome === 'bakery_cafe' ? '#c98856' : '#fff8ee';
      for (const tile of evalRes.board.values()) {
        const k = Engine.keyOf(tile.x, tile.y), isOk = occOk.has(k), isWarn = occWarn.has(k);
        const cx = tile.x + 0.5, cz = tile.y + 0.5;
        let fillHex = '#ffffff', fillOp = 0.12, borderHex = lightRugBorder, borderOp = 0.76;
        if (tile.wet) { fillHex = '#4abdf7'; fillOp = 0.42; borderHex = '#38aae8'; borderOp = 0.9; }
        else if (tile.hazard) { fillHex = '#ff4d5f'; fillOp = 0.28; borderHex = '#ff4558'; borderOp = 0.9; }
        else if (tile.sun) { fillHex = level.biome === 'moonlit' ? '#add8ff' : '#ffd859'; fillOp = 0.28; borderHex = level.biome === 'moonlit' ? '#cce8ff' : '#ffe896'; borderOp = 0.85; }
        else if (isOk) { fillHex = '#5ce67e'; fillOp = 0.24; borderHex = '#42db6a'; borderOp = 0.96; }
        else if (isWarn) { fillHex = '#ffb442'; fillOp = 0.22; borderHex = '#ffa229'; borderOp = 0.9; }

        const padGeo = new THREE.ShapeGeometry(createRoundedRectShape(0.88, 0.88, 0.14), 8); padGeo.rotateX(-Math.PI / 2);
        const pad = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ color: linColor(fillHex), transparent: true, opacity: fillOp, depthWrite: false }));
        pad.position.set(cx, 0.136, cz); this.cellsGroup.add(pad);

        const frame = createRoundedFrameMesh(0.90, isOk ? 0.048 : 0.032, 0.14, borderHex, borderOp);
        frame.position.set(cx, 0.142, cz); this.cellsGroup.add(frame);

        if (tile.sun && !isOk && !isWarn) {
          const ico = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, opacity: 0.86, depthWrite: false }));
          ico.rotation.x = -Math.PI / 2; ico.position.set(cx, 0.146, cz); this.cellsGroup.add(ico);
        }
        if (tile.wet) {
          const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.025, 20), new THREE.MeshStandardMaterial({ color: linColor('#4ac2ff'), roughness: 0.06, metalness: 0.18, envMapIntensity: 1.4, transparent: true, opacity: 0.82 }));
          puddle.position.set(cx, 0.145, cz); puddle.scale.set(1.05, 1, 0.82); this.cellsGroup.add(puddle);
        }
      }
    }

    syncPreviewAndHint(preview, hintTarget, time) {
      while (this.previewGroup.children.length > 0) this.previewGroup.remove(this.previewGroup.children[0]);
      if (preview && preview.cells) {
        const hex = preview.valid ? '#45db6d' : '#ff4558';
        for (const [cx, cz] of preview.cells) {
          const f = createRoundedFrameMesh(0.92, 0.056, 0.14, hex, 0.96); f.position.set(cx + 0.5, 0.155, cz + 0.5); this.previewGroup.add(f);
          const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), new THREE.MeshBasicMaterial({ color: linColor(hex), transparent: true, opacity: 0.28, depthWrite: false }));
          pad.rotation.x = -Math.PI / 2; pad.position.set(cx + 0.5, 0.15, cz + 0.5); this.previewGroup.add(pad);
        }
      }
      while (this.hintGroup.children.length > 0) this.hintGroup.remove(this.hintGroup.children[0]);
      if (hintTarget && hintTarget.cells) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 5.5);
        for (const [cx, cz] of hintTarget.cells) {
          const f = createRoundedFrameMesh(0.92, 0.058, 0.14, '#ffc229', 0.65 + pulse * 0.35); f.position.set(cx + 0.5, 0.16, cz + 0.5); this.hintGroup.add(f);
        }
      }
    }

    spawnParticles(wx, wy, wz, count, colors) {
      const geo = new THREE.SphereGeometry(0.065, 8, 8);
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: linColor(colors[i % colors.length]), transparent: true, opacity: 1 });
        const m = new THREE.Mesh(geo, mat); m.position.set(wx, wy, wz);
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5, spd = 1.2 + Math.random() * 1.8;
        this.particleGroup.add(m);
        this.particles.push({ mesh: m, vx: Math.cos(ang) * spd, vy: 1.8 + Math.random() * 2.2, vz: Math.sin(ang) * spd, life: 0.55 + Math.random() * 0.35, maxLife: 0.85 });
      }
    }

    render(level, state, evalRes, drag, hovered, selected, preview, wandState, pointerWorld, time, dt) {
      const camK = Math.min(1, dt * 6.5);
      this.camCur.x += (this.camTarget.x - this.camCur.x) * camK;
      this.camCur.y += (this.camTarget.y - this.camCur.y) * camK;
      this.camCur.z += (this.camTarget.z - this.camCur.z) * camK;
      this.camCur.lx += (this.camTarget.lx - this.camCur.lx) * camK;
      this.camCur.ly += (this.camTarget.ly - this.camCur.ly) * camK;
      this.camCur.lz += (this.camTarget.lz - this.camCur.lz) * camK;
      this.camCur.headPitch += (this.camTarget.headPitch - this.camCur.headPitch) * camK;

      // Smooth Free 3D Orbit + Zoom + Celebratory Win Zoom!
      const orbK = Math.min(1, dt * 8.5);
      this.orbit.curYaw += (this.orbit.yaw - this.orbit.curYaw) * orbK;
      this.orbit.curPitch += (this.orbit.pitch - this.orbit.curPitch) * orbK;
      const targetZoom = this.orbit.zoom * (this.winZoom ? 0.87 : 1.0);
      this.orbit.curZoom += (targetZoom - this.orbit.curZoom) * orbK;

      if (Math.abs(this.camTarget.fov - this.camCur.fov) > 0.02) {
        this.camCur.fov += (this.camTarget.fov - this.camCur.fov) * camK;
        this.camera.fov = this.camCur.fov; this.camera.updateProjectionMatrix();
      }
      const pStrength = drag ? 0.0 : (this.cameraMode === 'topdown' ? 0.08 : 0.22);
      this.parallax.cx += (this.parallax.tx * pStrength - this.parallax.cx) * Math.min(1, dt * 3.5);
      this.parallax.cz += (-this.parallax.tz * pStrength * 0.5 - this.parallax.cz) * Math.min(1, dt * 3.5);

      // Apply spherical orbit around lookAt pivot!
      const baseDx = this.camCur.x - this.camCur.lx;
      const baseDy = this.camCur.y - this.camCur.ly;
      const baseDz = this.camCur.z - this.camCur.lz;
      const baseR = Math.hypot(baseDx, baseDy, baseDz) * this.orbit.curZoom;
      const baseElev = Math.asin(Math.max(-0.99, Math.min(0.99, baseDy / Math.max(0.1, Math.hypot(baseDx, baseDy, baseDz)))));
      const elev = Math.max(0.46, Math.min(1.42, baseElev + this.orbit.curPitch));
      const azim = Math.atan2(baseDx, baseDz) + this.orbit.curYaw;
      const horiz = baseR * Math.cos(elev);
      this.camera.position.set(
        this.camCur.lx + Math.sin(azim) * horiz + this.parallax.cx,
        this.camCur.ly + baseR * Math.sin(elev),
        this.camCur.lz + Math.cos(azim) * horiz + this.parallax.cz
      );
      this.camera.lookAt(this.camCur.lx, this.camCur.ly, this.camCur.lz);

      // Dynamic 3D Weather Particles (Rain Streaks / Drifting Snowflakes!)
      if (this.weather === 'rain') {
        for (const m of this.weatherParticles) {
          m.position.y -= dt * m.userData.spd;
          m.position.x -= dt * 1.7;
          if (m.position.y < 0.1) {
            m.position.y = 5.5 + Math.random() * 2.0;
            m.position.x = this.boardCenter.x + (Math.random() - 0.5) * 14;
            m.position.z = this.boardCenter.z + (Math.random() - 0.5) * 9.5;
          }
        }
      } else if (this.weather === 'snow') {
        for (const sp of this.weatherParticles) {
          sp.position.y -= dt * sp.userData.spd;
          sp.position.x += Math.sin(time * 1.4 + sp.userData.phase) * dt * 0.45;
          if (sp.position.y < 0.1) {
            sp.position.y = 5.5 + Math.random() * 1.5;
            sp.position.x = this.boardCenter.x + (Math.random() - 0.5) * 14;
            sp.position.z = this.boardCenter.z + (Math.random() - 0.5) * 9.5;
          }
        }
      }

      // Live Rolling 3D Yarn Balls bouncing gently across the floor!
      let activeYarn = null;
      for (let i = this.yarnBalls.length - 1; i >= 0; i--) {
        const yb = this.yarnBalls[i];
        yb.life -= dt;
        yb.vy -= 12.0 * dt;
        yb.mesh.position.x += yb.vx * dt;
        yb.mesh.position.y += yb.vy * dt;
        yb.mesh.position.z += yb.vz * dt;
        if (yb.mesh.position.y < 0.22) {
          yb.mesh.position.y = 0.22;
          yb.vy = Math.abs(yb.vy) > 0.6 ? -yb.vy * 0.48 : 0;
        }
        yb.vx *= Math.pow(0.55, dt);
        yb.vz *= Math.pow(0.55, dt);
        yb.mesh.rotation.x += yb.vz * dt * 4.2;
        yb.mesh.rotation.z -= yb.vx * dt * 4.2;
        const limX = this.boardSpan.w * 0.5 + 3.2;
        if (Math.abs(yb.mesh.position.x - this.boardCenter.x) > limX) yb.vx *= -0.75;
        if (yb.mesh.position.z < this.boardBox.minZ - 1.5 || yb.mesh.position.z > this.boardBox.maxZ + 1.5) yb.vz *= -0.75;
        if (yb.life < 0.6) yb.mesh.scale.setScalar(Math.max(0.05, yb.life / 0.6));
        if (yb.life <= 0) { this.treatGroup.remove(yb.mesh); this.yarnBalls.splice(i, 1); }
        else activeYarn = yb.mesh.position;
      }

      for (const d of this.sunDust) {
        d.position.x += dt * 0.14; d.position.y += Math.sin(time * 1.2 + d.userData.phase) * dt * 0.10;
        if (d.position.x > this.boardCenter.x + 5.0) d.position.x = this.boardCenter.x - 5.0;
      }

      for (const obj of Object.values(this.interactiveProps)) {
        if (obj.userData.bounce > 0.01) {
          obj.userData.bounce = Math.max(0, obj.userData.bounce - dt * 3.2);
          const s = 1 + Math.sin(obj.userData.bounce * Math.PI * 2) * 0.14 * obj.userData.bounce;
          obj.scale.set(s, 2 - s, s);
        } else obj.scale.set(1, 1, 1);
      }

      if (this.propAnims?.leaves) this.propAnims.leaves.rotation.z = Math.sin(time * 1.3) * 0.045;
      if (this.propAnims?.waveMesh) {
        const baseWaveX = this.boardCenter.x - this.boardSpan.w * 0.5 - 5.85;
        this.propAnims.waveMesh.position.x = baseWaveX + Math.sin(time * 1.45) * 0.36;
      }
      if (this.propAnims?.mugRef) {
        const ax = this.propAnims.mugRef.steamAnchorX || 0;
        this.propAnims.mugRef.steams.forEach((s, i) => {
          const p = (time * 0.38 + i * 0.33) % 1;
          s.position.y = 0.48 + p * 0.56; s.position.x = ax + Math.sin(time * 2 + i * 2) * 0.06;
          s.scale.setScalar(0.6 + p * 0.85); s.material.opacity = Math.sin(p * Math.PI) * 0.34;
        });
      }
      if (this.propAnims?.catTreeRef) {
        const ct = this.propAnims.catTreeRef; ct.swingVel *= Math.pow(0.18, dt);
        ct.pomPivot.rotation.z = Math.sin(time * 2.8) * 0.14 + Math.sin(time * 10) * ct.swingVel * 0.08;
      }
      if (this.propAnims?.luckyCatRef) {
        const lc = this.propAnims.luckyCatRef; const speed = time < lc.boostUntil ? 12.0 : 3.2;
        lc.pawPivot.rotation.x = Math.sin(time * speed) * 0.45 - 0.15;
      }
      if (this.propAnims?.fireRef) {
        const fr = this.propAnims.fireRef; const stoked = time < fr.stokeUntil ? 1.4 : 1.0;
        const flick = 0.88 + Math.sin(time * 12.5) * 0.09 + Math.cos(time * 19.3) * 0.06;
        fr.fireLight.intensity = 0.78 * stoked * flick * (this.mood === 'night' ? 1.45 : 1.0);
        fr.flames.forEach((fl, i) => {
          const sy = (0.86 + Math.sin(time * (10 + i * 3.1) + i) * 0.18) * stoked;
          const sx = (0.94 + Math.cos(time * (8 + i * 2.3) + i) * 0.08);
          fl.sprite.scale.set(fl.baseW * sx, fl.baseH * sy, 1);
        });
      }
      if (this.propAnims?.turntableRef) this.propAnims.turntableRef.disc.rotation.y += dt * 2.2;
      if (this.propAnims?.sandcastleRef) this.propAnims.sandcastleRef.flag.rotation.y = Math.sin(time * 4.5) * 0.28;
      if (this.propAnims?.bubbles) this.propAnims.bubbles.forEach((b, i) => { b.position.y = 0.64 + Math.sin(time * 1.8 + i * 1.4) * 0.12; });
      if (this.propAnims?.petals) {
        for (const pt of this.propAnims.petals) {
          pt.position.y -= dt * pt.userData.spd;
          pt.position.x += Math.sin(time * 1.5 + pt.userData.phase) * dt * 0.40 + dt * 0.18;
          pt.rotation.x += dt * 1.2; pt.rotation.z += dt * 0.9;
          if (pt.position.y < 0.08) {
            pt.position.y = 3.2 + Math.random() * 0.6;
            pt.position.x = this.boardCenter.x + (Math.random() - 0.5) * 10;
            pt.position.z = this.boardCenter.z + (Math.random() - 0.5) * 6.8;
          }
        }
      }
      if (this.propAnims?.butterflies) {
        for (const bf of this.propAnims.butterflies) {
          const a = time * 0.72 + bf.phase;
          const nx = this.boardCenter.x + Math.sin(a) * bf.radX, nz = this.boardCenter.z + Math.sin(a * 2) * bf.radZ * 0.55;
          const dx = nx - bf.group.position.x, dz = nz - bf.group.position.z;
          bf.group.position.set(nx, bf.baseY + Math.sin(time * 3.1 + bf.phase) * 0.20, nz);
          bf.group.rotation.y = Math.atan2(dx, dz);
          const flap = Math.sin(time * 19 + bf.phase) * 0.72;
          bf.wL.rotation.y = flap; bf.wR.rotation.y = -flap;
        }
      }

      if (this.roombaRef && level.hazardVisual?.path) {
        const paused = time < this.roombaPausedUntil;
        if (!paused) {
          const path = level.hazardVisual.path, p0 = path[0], p1 = path[path.length - 1];
          const osc = (Math.sin(time * 1.45) + 1) * 0.5;
          this.roombaRef.group.position.set(p0[0] + (p1[0] - p0[0]) * osc + 0.5, 0.02, p0[1] + (p1[1] - p0[1]) * osc + 0.5);
          this.roombaRef.brushPivot.rotation.y += dt * 9.0;
        }
        this.roombaRef.ring.material.color.copy(linColor(paused ? '#6cf2ff' : (Math.sin(time * 7) > 0 ? '#ff4d60' : '#ff99a6')));
      }
      if (this.crabRef) {
        const dancing = time < this.crabDanceUntil;
        this.crabRef.group.position.x = level.hazardVisual.gx + 0.55 + Math.sin(time * (dancing ? 14 : 2.4)) * (dancing ? 0.14 : 0.06);
        this.crabRef.group.position.y = dancing ? 0.02 + Math.abs(Math.sin(time * 12)) * 0.16 : 0.02;
        const snap = Math.sin(time * (dancing ? 15 : 5.0)) * 0.3;
        this.crabRef.claws[0].rotation.y = 0.2 + snap; this.crabRef.claws[1].rotation.y = -0.2 - snap;
      }

      if (wandState?.active) {
        this.wandRef.group.visible = true;
        this.wandRef.group.position.set(wandState.wx, 0.62 + Math.sin(time * 5.2) * 0.06, wandState.wz);
        this.wandRef.plume.rotation.z = Math.sin(time * 9.5) * 0.28 - (wandState.vx || 0) * 0.8;
        this.wandRef.plume.rotation.x = Math.cos(time * 7.5) * 0.18;
      } else this.wandRef.group.visible = false;

      for (let i = this.treats.length - 1; i >= 0; i--) {
        const tr = this.treats[i]; tr.life -= dt;
        if (tr.mesh.position.y > 0.19) { tr.vy -= 9.5 * dt; tr.mesh.position.y = Math.max(0.19, tr.mesh.position.y + tr.vy * dt); }
        tr.mesh.rotation.y += dt * 1.4;
        if (tr.life < 0.45) tr.mesh.scale.setScalar(Math.max(0.05, tr.life / 0.45));
        if (tr.life <= 0) { this.treatGroup.remove(tr.mesh); this.treats.splice(i, 1); }
      }

      for (const cl of level.clutter || []) {
        const st = state.clutter[cl.id], m = this.clutterViews[cl.id]; if (!m) continue;
        if (st.cleared && st.alpha <= 0.02) { m.visible = false; continue; }
        m.visible = true; m.position.set(st.wx, st.wy, st.wz);
        const hov = hovered?.type === 'clutter' && hovered.id === cl.id;
        m.scale.setScalar(st.scale * (hov ? 1.14 : 1.0));
        m.rotation.y = hov ? Math.sin(time * 10) * 0.18 : Math.sin(time * 2.0 + cl.gx) * 0.08;
      }

      for (const exp of level.expansions || []) {
        const pm = state.placedMats[exp.id], am = state.animMats[exp.id];
        this.rebuildMatForRotation(exp, pm.rot);
        const mv = this.matViews[exp.id];
        mv.group.position.set(am.wx, 0.01 + am.lift * 0.35, am.wz);
        mv.group.scale.setScalar(am.scale);
        mv.badge.visible = !pm.placed && !(drag?.type === 'mat' && drag.id === exp.id);
      }

      for (const cat of level.cats) {
        const p = state.placedCats[cat.id], a = state.animCats[cat.id], res = evalRes.catResults[cat.id];
        this.rebuildCatForRotation(cat, p.rot);
        const cv = this.catViews[cat.id];

        const isDragged = drag?.type === 'cat' && drag.id === cat.id;
        const isHovered = hovered?.type === 'cat' && hovered.id === cat.id;
        const isSelected = selected?.type === 'cat' && selected.id === cat.id;
        const petAmt = Math.min(1, a.petMelt || 0), isPetted = petAmt > 0.08;

        const isWandFocus = !!(wandState?.active && wandState.focusCatId === cat.id);
        let mood = isDragged ? 'lifted' : isPetted ? 'happy' : (level.sandbox && p.placed ? 'happy' : (res?.mood || 'waiting'));
        if (isWandFocus && !isDragged && !isPetted) mood = 'waiting';

        const velX = a.velX || 0, velZ = a.velZ || 0;
        for (const seg of cv.segments) {
          const flexibility = seg.distFromHead;
          const targetOffX = Math.max(-0.38, Math.min(0.38, -velX * 0.055 * flexibility));
          const targetOffZ = Math.max(-0.38, Math.min(0.38, -velZ * 0.055 * flexibility));
          const targetOffY = -a.lift * 0.085 * flexibility - petAmt * 0.055;
          const kSpring = isDragged ? 95 : 130, kDamp = isDragged ? 10.5 : 12.0;
          seg.vx += ((targetOffX - seg.offX) * kSpring - seg.vx * kDamp) * dt;
          seg.vy += ((targetOffY - seg.offY) * kSpring - seg.vy * kDamp) * dt;
          seg.vz += ((targetOffZ - seg.offZ) * kSpring - seg.vz * kDamp) * dt;
          seg.offX += seg.vx * dt; seg.offY += seg.vy * dt; seg.offZ += seg.vz * dt;
        }
        updateSoftBridges(cv);

        const phase = time * 2.1 + cat.id.charCodeAt(cat.id.length - 1);
        const breath = Math.sin(phase) * (mood === 'happy' ? 0.028 : 0.015);
        const grumpySway = mood === 'grumpy' ? Math.sin(time * 5.2) * 0.035 : 0;

        cv.root.position.set(a.wx, (a.perchY || 0) + (p.placed ? 0.12 : 0.02), a.wz);
        cv.root.scale.setScalar(a.baseScale);

        cv.pivot.position.y = a.lift * 0.62;
        cv.contactMat.opacity = a.perchY > 0.2 ? 0.25 : Math.max(0.20, 0.78 * (1 - a.lift * 0.62));
        cv.shadowGroup.scale.setScalar(1 + a.lift * 0.14);

        // Organic idle micro-behaviors (Yawn, Groom Paw-Lick, Loaf Stretch) + Neighbor Squish!
        const idleAction = (!isDragged && !isPetted && mood !== 'grumpy') ? (a.idleAction || 'none') : 'none';
        const idleProg = a.idleProg || 0; // 0..1 smooth curve
        const idleWave = Math.sin(idleProg * Math.PI);
        const stretchX = idleAction === 'stretch' ? (1 + idleWave * 0.11) : 1;
        const stretchY = idleAction === 'stretch' ? (1 - idleWave * 0.10) : (idleAction === 'yawn' ? (1 + idleWave * 0.06) : 1);

        const sqX = 1 - (a.squishX || 0) * 0.045;
        const sqZ = 1 - (a.squishZ || 0) * 0.045;
        const sqY = 1 + ((a.squishX || 0) + (a.squishZ || 0)) * 0.028;

        const meltXZ = 1 + petAmt * 0.10, meltY = 1 - petAmt * 0.16;
        cv.pivot.scale.set(
          a.scaleX * meltXZ * stretchX * sqX * (1 + breath),
          a.scaleY * meltY * stretchY * sqY * (1 - breath * 0.7),
          a.scaleX * meltXZ * sqZ * (1 + breath)
        );
        cv.pivot.rotation.y = a.visualRotDelta + grumpySway;
        cv.pivot.rotation.z = -a.tiltX; cv.pivot.rotation.x = a.tiltZ;

        const yawnTilt = idleAction === 'yawn' ? -idleWave * 0.28 : (idleAction === 'groom' ? Math.sin(idleProg * Math.PI * 6) * 0.12 + 0.12 : 0);
        const dynHeadPitch = this.camCur.headPitch - this.orbit.curPitch * 0.7 + yawnTilt;
        cv.headGroup.rotation.x = dynHeadPitch;
        cv.headOut.rotation.x = dynHeadPitch;

        let targetYaw = 0, targetRoll = Math.sin(phase * 0.65) * 0.035;
        if (isWandFocus) {
          const dx = wandState.wx - (a.wx + cv.baseHeadPos.x), dz = wandState.wz - (a.wz + cv.baseHeadPos.z);
          targetYaw = Math.max(-0.55, Math.min(0.55, Math.atan2(dx, Math.abs(dz) + 1.4)));
        } else if (wandState?.active && !isDragged && !isPetted) {
          const dx = wandState.wx - (a.wx + cv.baseHeadPos.x), dz = wandState.wz - (a.wz + cv.baseHeadPos.z);
          if (Math.hypot(dx, dz) < 2.2) targetYaw = Math.max(-0.22, Math.min(0.22, Math.atan2(dx, Math.abs(dz) + 1.8)));
        } else if (activeYarn && !isDragged && !isPetted) {
          const dx = activeYarn.x - (a.wx + cv.baseHeadPos.x), dz = activeYarn.z - (a.wz + cv.baseHeadPos.z);
          targetYaw = Math.max(-0.55, Math.min(0.55, Math.atan2(dx, Math.abs(dz) + 1.2)));
        } else if (isPetted) {
          targetRoll = Math.sin(time * 2.4) * 0.14;
        } else if (idleAction === 'groom') {
          targetYaw = 0.22; targetRoll = -0.14;
        } else if (pointerWorld && !isDragged) {
          const dx = pointerWorld.x - (a.wx + cv.baseHeadPos.x), dz = pointerWorld.z - (a.wz + cv.baseHeadPos.z);
          if (Math.hypot(dx, dz) < 3.4) targetYaw = Math.max(-0.36, Math.min(0.36, Math.atan2(dx, Math.abs(dz) + 1.8)));
        }
        cv.headGroup.rotation.y += (targetYaw - cv.headGroup.rotation.y) * Math.min(1, dt * 7);
        cv.headGroup.rotation.z += (targetRoll - cv.headGroup.rotation.z) * Math.min(1, dt * 6);
        cv.headOut.rotation.y = cv.headGroup.rotation.y; cv.headOut.rotation.z = cv.headGroup.rotation.z;

        const targetEar = mood === 'grumpy' ? 0.58 : (isPetted || idleAction === 'yawn') ? 0.50 : (isWandFocus || isHovered || activeYarn) ? 0.20 : mood === 'lifted' ? 0.18 : 0.32;
        cv.ears[0].rotation.z += (targetEar - cv.ears[0].rotation.z) * Math.min(1, dt * 8);
        cv.ears[1].rotation.z += (-targetEar - cv.ears[1].rotation.z) * Math.min(1, dt * 8);

        cv.paws.forEach((paw, i) => {
          const bp = cv.basePawPos[i];
          const groomLift = (idleAction === 'groom' && i === 1) ? (idleWave * 0.22 + Math.sin(idleProg * Math.PI * 6) * 0.04) : 0;
          const targetPawY = bp.y - a.lift * 0.13 + groomLift + (a.lift > 0.2 ? Math.sin(time * 7.5 + i * 2) * 0.025 : 0);
          paw.position.y += (targetPawY - paw.position.y) * Math.min(1, dt * 12);
        });

        cv.tailPivot.rotation.z = Math.sin(time * (isPetted ? 3.8 : (isWandFocus || activeYarn) ? 5.6 : 2.3) + phase) * 0.26;
        cv.blushes.forEach(bl => { bl.material.opacity = isPetted ? 0.80 : mood === 'happy' ? 0.62 : mood === 'lifted' ? 0.50 : 0.28; });

        const isYawning = idleAction === 'yawn' && idleWave > 0.22;
        const showBlink = !isYawning && mood === 'waiting' && a.blinking && !isWandFocus;
        cv.faces.yawn.visible = isYawning;
        cv.faces.open.visible = !isYawning && mood === 'waiting' && !showBlink;
        cv.faces.blink.visible = showBlink;
        cv.faces.lifted.visible = !isYawning && mood === 'lifted';
        cv.faces.happy.visible = !isYawning && mood === 'happy';
        cv.faces.grumpy.visible = !isYawning && mood === 'grumpy';

        if (isDragged) {
          cv.outlineGroup.visible = true; cv.outlineMat.color.copy(linColor(preview && !preview.valid ? '#ff4558' : '#ffffff'));
        } else if (isHovered || isSelected) {
          cv.outlineGroup.visible = true; cv.outlineMat.color.copy(linColor(isPetted ? '#ffb5ce' : '#ffffff'));
        } else cv.outlineGroup.visible = false;

        if (mood === 'happy' && !isPetted && p.placed) {
          const zp = (time * 0.45 + cat.id.length * 0.3) % 1;
          cv.zzzSprite.material.opacity = Math.sin(zp * Math.PI) * 0.92;
          cv.zzzSprite.position.y = 0.98 + a.lift * 0.62 + zp * 0.42;
        } else cv.zzzSprite.material.opacity = 0;

        if (cat.traits?.includes('noisy') && p.placed) {
          const np = (time * 0.65) % 1;
          cv.noteSprite.material.opacity = Math.sin(np * Math.PI) * 0.92;
          cv.noteSprite.position.y = 0.98 + a.lift * 0.62 + np * 0.4;
        } else cv.noteSprite.material.opacity = 0;

        const rules = (res?.rules || []).map(rs => ({
          icon: rs.icon || (
            rs.rule.type === 'sun' ? '☀️' : rs.rule.type === 'shade' ? '🌙' : rs.rule.type === 'avoid_trait' ? '🔇' :
            rs.rule.type === 'buddy' ? '💕' : rs.rule.type === 'surface' ? '🧶' : rs.rule.type === 'near_toy' ? '🐟' : '🛋️'
          ),
          ok: rs.ok
        }));
        const wantBubble = !level.sandbox && rules.length > 0 && (mood === 'grumpy' || isHovered || isDragged) && !isPetted;
        if (wantBubble) {
          const sig = mood + '|' + rules.map(r => r.icon + (r.ok ? '1' : '0')).join(',');
          if (sig !== cv.lastBubbleSig) {
            cv.lastBubbleSig = sig;
            if (cv.bubbleSprite.material.map) cv.bubbleSprite.material.map.dispose();
            cv.bubbleSprite.material.map = makeIconSpriteTexture('bubble', { icons: rules, grumpy: mood === 'grumpy' });
            cv.bubbleSprite.material.needsUpdate = true;
          }
          cv.bubbleSprite.visible = true;
          cv.bubbleSprite.position.y = 1.32 + a.lift * 0.62 + Math.sin(time * 3.2) * 0.035;
        } else cv.bubbleSprite.visible = false;
      }

      this.syncPreviewAndHint(preview, state.hintTarget, time);

      while (this.linkGroup.children.length > 0) this.linkGroup.remove(this.linkGroup.children[0]);
      if (!level.sandbox) {
        for (const link of evalRes.links || []) {
          const a = state.animCats[link.from], b = state.animCats[link.to]; if (!a || !b) continue;
          const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a.wx, 0.58, a.wz), new THREE.Vector3((a.wx + b.wx) / 2, 1.08, (a.wz + b.wz) / 2), new THREE.Vector3(b.wx, 0.58, b.wz));
          const hex = link.type === 'conflict' ? '#ff4558' : link.type === 'buddy_ok' ? '#f570a0' : '#f2b0c6';
          this.linkGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(16)), new THREE.LineBasicMaterial({ color: linColor(hex), transparent: true, opacity: 0.88 })));
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.mesh.position.x += pt.vx * dt; pt.mesh.position.y += pt.vy * dt; pt.mesh.position.z += pt.vz * dt;
        pt.vy -= 5.8 * dt; pt.life -= dt;
        pt.mesh.material.opacity = Math.max(0, pt.life / pt.maxLife);
        pt.mesh.scale.setScalar(Math.max(0.1, pt.life / pt.maxLife));
        if (pt.life <= 0) { this.particleGroup.remove(pt.mesh); this.particles.splice(i, 1); }
      }
      for (let i = this.spriteParticles.length - 1; i >= 0; i--) {
        const sp = this.spriteParticles[i];
        sp.sprite.position.x += sp.vx * dt; sp.sprite.position.y += sp.vy * dt; sp.sprite.position.z += sp.vz * dt;
        sp.life -= dt; sp.sprite.material.opacity = Math.max(0, sp.life / sp.maxLife);
        if (sp.life <= 0) { this.particleGroup.remove(sp.sprite); this.spriteParticles.splice(i, 1); }
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  return { Scene3D, CAMERA_PRESETS, MOOD_PRESETS };
});
