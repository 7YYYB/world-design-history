/**
 * Cinematic Procedural Film Engine & Unified FilmSource Abstraction
 *
 * 为 6 部短片提供高质感、确定性（给定时间 t 即可渲染任意帧）的电影光影动态画布：
 * 1. after-you       — 哈德逊河渡轮午后：蓝金天空云带 + 远景天际线 + 逆光背影 + 水面波光
 * 2. new-york-nude   — 码头低阳日落：强烈奶油金眩光扫过边缘 + 逆光剪影人群 + 暖紫水面
 * 3. tokyo-nude      — 东京午夜俯瞰：深靛黑夜空 + 透视摩天楼灯海 + 流动车流光轨
 * 4. little-freak    — 曼哈顿琥珀黄昏：橙金紫渐变晚霞 + 帝国大厦天际线剪影 + 栈桥人影
 * 5. dimensions      — 落日碎金海浪：层层推涌的深蓝与暖金海浪 + 随波跳跃的高光柱
 * 6. hell-of-a-night — 暮色海浪剪影：四人背影剪影 + 暖铜晚霞 + 周期性明亮浪花扫过边缘
 *
 * 若 config.js 中为某影片设置了 videoUrl，FilmSource 会自动无缝切换为原生 <video>！
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pre-generated subtle 35mm grain tile for zero-overhead film texture
let grainTile = null;
function getGrainTile() {
  if (grainTile) return grainTile;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  const img = g.createImageData(96, 96);
  const rand = mulberry32(1878);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 20;
  }
  g.putImageData(img, 0, 0);
  grainTile = c;
  return c;
}

// Precomputed deterministic geometry tables per scene
const AFTER_YOU_BUILDINGS = (() => {
  const rand = mulberry32(101);
  const arr = [];
  for (let i = 0; i < 34; i++) {
    arr.push({
      x: i * 0.048 - 0.1,
      w: 0.022 + rand() * 0.036,
      h: 0.08 + rand() * 0.28 + (i % 7 === 0 ? 0.12 : 0),
      tone: rand(),
      spire: rand() > 0.72,
    });
  }
  return arr;
})();

const TOKYO_LIGHTS = (() => {
  const rand = mulberry32(303);
  const pts = [];
  for (let i = 0; i < 240; i++) {
    const depth = Math.pow(rand(), 1.35); // 0 = far horizon, 1 = close foreground
    pts.push({
      x: rand() * 1.4 - 0.2,
      y: 0.22 + depth * 0.78,
      size: 0.6 + depth * 2.4,
      hue: rand() > 0.65 ? 'warm' : rand() > 0.35 ? 'white' : 'violet',
      phase: rand() * Math.PI * 2,
      speed: 0.5 + rand() * 2.2,
      depth,
    });
  }
  return pts;
})();

const LITTLE_FREAK_SKYLINE = (() => {
  const rand = mulberry32(404);
  const arr = [];
  let cursor = -0.05;
  for (let i = 0; i < 42; i++) {
    const w = 0.014 + rand() * 0.03;
    let h = 0.05 + rand() * 0.17;
    let spire = false;
    if (i === 18) { h = 0.30; spire = true; } // Empire-like focal tower
    else if (i === 4 || i === 5 || i === 6) { h = 0.22; } // Smokestacks left
    arr.push({ x: cursor, w, h, spire, thin: i >= 4 && i <= 6 });
    cursor += w * (0.72 + rand() * 0.35);
  }
  return arr;
})();

const NUDE_CROWD = (() => {
  const rand = mulberry32(202);
  const arr = [];
  for (let i = 0; i < 16; i++) {
    arr.push({
      x: 0.14 + i * 0.056 + (rand() - 0.5) * 0.02,
      h: 0.14 + rand() * 0.12,
      w: 0.04 + rand() * 0.026,
      lean: (rand() - 0.5) * 0.015,
      color: rand() > 0.5 ? '#2a3648' : rand() > 0.5 ? '#5b3932' : '#1f232c',
      phase: rand() * Math.PI * 2,
    });
  }
  return arr;
})();

function drawGrain(ctx, w, h, t) {
  const tile = getGrainTile();
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.28;
  const ox = Math.floor((t * 173) % 96);
  const oy = Math.floor((t * 119) % 96);
  for (let y = -oy; y < h; y += 96) {
    for (let x = -ox; x < w; x += 96) {
      ctx.drawImage(tile, x, y);
    }
  }
  ctx.restore();
}

function drawRadialGlow(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/**
 * 1. NEW YORK · AFTER YOU
 * Golden-cyan sunlit river skyline, bright sweeping clouds along top edge, foreground backlit silhouette.
 */
function renderAfterYou(ctx, w, h, t) {
  const swayX = Math.sin(t * 0.62) * w * 0.018;
  const swayY = Math.cos(t * 0.45) * h * 0.012;

  // Sky: luminous warm cream-yellow at upper-left fading into soft coastal cyan-blue
  const sky = ctx.createLinearGradient(0, 0, w * 0.9, h * 0.72);
  sky.addColorStop(0, '#fcf8d6');
  sky.addColorStop(0.32, '#eaf1e4');
  sky.addColorStop(0.68, '#b8d3dd');
  sky.addColorStop(1, '#79a1b8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Drifting bright clouds & diagonal blue-teal sky ribbons crossing top edge (creates iconic top slit-scan bands!)
  for (let i = 0; i < 6; i++) {
    const prog = ((t * 0.09 + i * 0.21) % 1.45) - 0.22;
    const cx = prog * w;
    const cy = h * (0.04 + (i % 3) * 0.09);
    const rw = w * (0.18 + (i % 2) * 0.14);
    const rh = h * 0.11;
    const cg = ctx.createRadialGradient(cx, cy, rw * 0.08, cx, cy, rw);
    if (i % 2 === 0) {
      cg.addColorStop(0, 'rgba(65, 118, 146, 0.55)');
      cg.addColorStop(0.6, 'rgba(115, 165, 186, 0.24)');
      cg.addColorStop(1, 'rgba(180, 210, 220, 0)');
    } else {
      cg.addColorStop(0, 'rgba(255, 252, 224, 0.85)');
      cg.addColorStop(0.55, 'rgba(246, 244, 215, 0.35)');
      cg.addColorStop(1, 'rgba(246, 244, 215, 0)');
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.restore();
  }

  // Horizon water
  const horizonY = h * 0.67 + swayY;
  const water = ctx.createLinearGradient(0, horizonY, 0, h);
  water.addColorStop(0, '#8ba8b4');
  water.addColorStop(0.45, '#b6c9cc');
  water.addColorStop(1, '#7c96a4');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Drifting Manhattan skyline (glides slowly from right to left across frame)
  const pan = ((t * 0.022) % 0.6);
  ctx.save();
  for (const b of AFTER_YOU_BUILDINGS) {
    let bx = (b.x - pan + 1.4) % 1.4 - 0.18;
    const x = bx * w + swayX;
    const bw = b.w * w;
    const bh = b.h * h;
    const by = horizonY - bh + h * 0.015;
    const shade = Math.round(72 + b.tone * 58);
    ctx.fillStyle = `rgb(${shade - 8}, ${shade + 12}, ${shade + 26})`;
    ctx.fillRect(x, by, bw, bh);
    // Sunlit right-facing facade highlight
    ctx.fillStyle = `rgba(255, 248, 215, ${0.14 + b.tone * 0.22})`;
    ctx.fillRect(x, by, bw * 0.24, bh);
    if (b.spire) {
      ctx.fillStyle = `rgb(${shade}, ${shade + 18}, ${shade + 32})`;
      ctx.fillRect(x + bw * 0.44, by - h * 0.08, Math.max(1.2, bw * 0.12), h * 0.08);
    }
  }
  ctx.restore();

  // Sunlit water reflection shimmers
  for (let i = 0; i < 28; i++) {
    const ry = horizonY + (i / 28) * (h - horizonY);
    const waveX = Math.sin(t * 2.2 + i * 0.9) * w * 0.04;
    const rw = w * (0.12 + (i / 28) * 0.35);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 252, 224, 0.34)' : 'rgba(92, 126, 144, 0.22)';
    ctx.fillRect(w * 0.45 + waveX - rw * 0.5, ry, rw, 1.5 + (i / 28) * 2.5);
  }

  // Sun haze bloom near upper-left-center
  const sunPulse = 0.78 + 0.22 * Math.sin(t * 0.85);
  drawRadialGlow(ctx, w * (0.28 + Math.sin(t * 0.3) * 0.06), h * 0.28, 0, w * 0.52, [
    [0, `rgba(255, 253, 226, ${0.62 * sunPulse})`],
    [0.45, `rgba(246, 244, 206, ${0.22 * sunPulse})`],
    [1, 'rgba(246, 244, 206, 0)'],
  ]);

  // Foreground person silhouette from behind (lower-left, gentle breathing sway)
  const px = w * 0.29 + swayX * 1.4;
  const py = h * 0.52 + Math.sin(t * 1.1) * h * 0.015;
  ctx.save();
  // Warm rim halo behind hair/shoulders
  const rim = ctx.createRadialGradient(px, py + h * 0.08, h * 0.04, px, py + h * 0.14, h * 0.34);
  rim.addColorStop(0, 'rgba(255, 242, 198, 0.46)');
  rim.addColorStop(0.55, 'rgba(130, 152, 196, 0.22)');
  rim.addColorStop(1, 'rgba(130, 152, 196, 0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(px, py + h * 0.1, h * 0.34, 0, Math.PI * 2);
  ctx.fill();

  const sil = ctx.createLinearGradient(px - w * 0.1, py - h * 0.1, px + w * 0.15, h);
  sil.addColorStop(0, '#5a6380');
  sil.addColorStop(0.45, '#3b425c');
  sil.addColorStop(1, '#262b3d');
  ctx.fillStyle = sil;
  // Head
  ctx.beginPath();
  ctx.ellipse(px, py, w * 0.068, h * 0.135, -0.08, 0, Math.PI * 2);
  ctx.fill();
  // Hair & shoulders
  ctx.beginPath();
  ctx.moveTo(px - w * 0.18, h + 6);
  ctx.quadraticCurveTo(px - w * 0.13, py + h * 0.18, px - w * 0.055, py + h * 0.06);
  ctx.lineTo(px + w * 0.055, py + h * 0.08);
  ctx.quadraticCurveTo(px + w * 0.16, py + h * 0.24, px + w * 0.22, h + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawGrain(ctx, w, h, t);
}

/**
 * 2. NEW YORK · NUDE
 * Luminous butter-gold low sun washing over pier crowd silhouettes, radiant creamy streaks.
 */
function renderNewYorkNude(ctx, w, h, t) {
  const driftX = Math.sin(t * 0.5) * w * 0.025;
  const driftY = Math.cos(t * 0.38) * h * 0.015;

  // Overexposed golden sky
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#fffce0');
  bg.addColorStop(0.38, '#fff5c2');
  bg.addColorStop(0.72, '#efd69e');
  bg.addColorStop(1, '#9f8b88');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Rolling warm sunbeams sweeping slowly across right edge
  const flareX = w * (0.24 + Math.sin(t * 0.42) * 0.14);
  const flareY = h * (0.48 + Math.cos(t * 0.36) * 0.06);
  for (let i = 0; i < 7; i++) {
    const ang = -0.55 + i * 0.17 + Math.sin(t * 0.55 + i) * 0.05;
    ctx.save();
    ctx.translate(flareX, flareY);
    ctx.rotate(ang);
    const beam = ctx.createLinearGradient(0, 0, w * 1.1, 0);
    beam.addColorStop(0, 'rgba(255, 252, 220, 0.52)');
    beam.addColorStop(0.5, 'rgba(255, 234, 155, 0.22)');
    beam.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, -h * 0.05, w * 1.1, h * 0.1);
    ctx.restore();
  }

  // Sunlit hazy water band
  const waterY = h * 0.62 + driftY;
  const water = ctx.createLinearGradient(0, waterY, 0, h);
  water.addColorStop(0, 'rgba(255, 232, 148, 0.92)');
  water.addColorStop(0.45, 'rgba(218, 172, 120, 0.78)');
  water.addColorStop(1, 'rgba(92, 86, 114, 0.88)');
  ctx.fillStyle = water;
  ctx.fillRect(0, waterY, w, h - waterY);

  // Sparkling sunset water streaks
  for (let i = 0; i < 20; i++) {
    const y = waterY + (i / 20) * (h - waterY);
    const sx = flareX + Math.sin(t * 2.4 + i) * w * 0.06;
    const sw = w * (0.16 + Math.sin(t * 1.5 + i * 0.7) * 0.08);
    ctx.fillStyle = 'rgba(255, 250, 206, 0.55)';
    ctx.fillRect(sx - sw * 0.5, y, sw, 2.2);
  }

  // Silhouetted crowd along pier watching sunset (lower foreground)
  for (const p of NUDE_CROWD) {
    const px = p.x * w + driftX + Math.sin(t * 0.9 + p.phase) * w * 0.004;
    const baseY = h * 1.03;
    const ph = p.h * h;
    const pw = p.w * w;
    ctx.save();
    ctx.fillStyle = p.color;
    // Torso
    ctx.beginPath();
    ctx.ellipse(px, baseY - ph * 0.35, pw * 0.65, ph * 0.55, p.lean, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(px + p.lean * w, baseY - ph * 0.92, pw * 0.34, 0, Math.PI * 2);
    ctx.fill();
    // Warm sunset rim highlight on left side of each person
    ctx.strokeStyle = 'rgba(255, 230, 145, 0.68)';
    ctx.lineWidth = Math.max(1.2, w * 0.004);
    ctx.beginPath();
    ctx.arc(px + p.lean * w, baseY - ph * 0.92, pw * 0.34, Math.PI * 0.75, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  }

  // Intense solar lens flare core + warm pulsing golden haze
  const flarePulse = 0.85 + 0.15 * Math.sin(t * 1.3);
  drawRadialGlow(ctx, flareX, flareY, 0, w * 0.64, [
    [0, `rgba(255, 254, 238, ${0.95 * flarePulse})`],
    [0.2, `rgba(255, 235, 142, ${0.72 * flarePulse})`],
    [0.55, `rgba(255, 214, 128, ${0.28 * flarePulse})`],
    [1, 'rgba(255, 200, 120, 0)'],
  ]);

  // Subtle passing chromatic flare ring drifting toward right edge
  const ringX = w * ((0.5 + t * 0.06) % 1.2);
  drawRadialGlow(ctx, ringX, h * 0.42, 0, w * 0.18, [
    [0, 'rgba(255, 240, 185, 0.36)'],
    [0.7, 'rgba(235, 185, 140, 0.14)'],
    [1, 'rgba(235, 185, 140, 0)'],
  ]);

  drawGrain(ctx, w, h, t);
}

/**
 * 3. TOKYO · NUDE
 * Deep obsidian-indigo night aerial skyline with twinkling window clusters and flowing highway ribbons.
 */
function renderTokyoNude(ctx, w, h, t) {
  // Deep velvety midnight gradient
  const bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
  bg.addColorStop(0, '#141218');
  bg.addColorStop(0.32, '#1c1824');
  bg.addColorStop(0.7, '#221e33');
  bg.addColorStop(1, '#12101d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle purple-indigo atmospheric city glow on horizon
  drawRadialGlow(ctx, w * 0.56, h * 0.44, 0, w * 0.62, [
    [0, 'rgba(92, 76, 134, 0.32)'],
    [0.5, 'rgba(48, 40, 74, 0.18)'],
    [1, 'rgba(18, 16, 28, 0)'],
  ]);

  // Perspective avenues / expressway light ribbons gliding slowly
  const pan = (t * 0.025) % 1;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const y0 = h * (0.28 + i * 0.11);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 212, 164, 0.18)' : 'rgba(170, 168, 255, 0.16)';
    ctx.lineWidth = 1 + i * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, y0 + Math.sin(t * 0.4 + i) * 8);
    ctx.lineTo(w, y0 + h * 0.18 - i * 4);
    ctx.stroke();

    // Moving vehicle headlights/taillights crossing right edge!
    for (let k = 0; k < 4; k++) {
      const carP = (pan * (1.2 + i * 0.25) + k * 0.27 + i * 0.13) % 1.15 - 0.05;
      const cx = carP * w;
      const cy = y0 + carP * (h * 0.18 - i * 4);
      const isRed = (i + k) % 2 === 0;
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 6 + i * 2);
      cg.addColorStop(0, isRed ? 'rgba(255, 140, 120, 0.9)' : 'rgba(255, 245, 220, 0.95)');
      cg.addColorStop(1, 'rgba(255, 200, 180, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, 6 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Dark foreground architectural girder / tower silhouette sweeping subtly
  const beamX = w * (0.38 + Math.sin(t * 0.35) * 0.03);
  ctx.fillStyle = 'rgba(12, 11, 18, 0.88)';
  ctx.fillRect(beamX, h * 0.25, w * 0.075, h * 0.78);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.22);
  ctx.lineTo(w, h * 0.16);
  ctx.lineTo(w, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(15, 13, 20, 0.72)';
  ctx.fill();

  // Glittering city lights field
  for (const pt of TOKYO_LIGHTS) {
    const x = ((pt.x - t * 0.012 * (0.4 + pt.depth) + 1.4) % 1.4 - 0.2) * w;
    const y = pt.y * h + Math.sin(t * 0.4) * h * 0.01;
    const tw = 0.45 + 0.55 * Math.sin(t * pt.speed + pt.phase);
    if (pt.hue === 'warm') {
      ctx.fillStyle = `rgba(255, 218, 152, ${0.85 * tw})`;
    } else if (pt.hue === 'white') {
      ctx.fillStyle = `rgba(232, 236, 255, ${0.9 * tw})`;
    } else {
      ctx.fillStyle = `rgba(176, 158, 255, ${0.78 * tw})`;
    }
    const s = pt.size * (w / 320);
    ctx.fillRect(x, y, s, s * 0.85);
  }

  // Occasional bright skyscraper beacon sweep near upper-right edge
  const sweep = Math.pow(Math.max(0, Math.sin(t * 0.95)), 6);
  if (sweep > 0.05) {
    drawRadialGlow(ctx, w * 0.88, h * 0.32, 0, w * 0.25, [
      [0, `rgba(218, 212, 255, ${0.55 * sweep})`],
      [1, 'rgba(140, 128, 220, 0)'],
    ]);
  }

  drawGrain(ctx, w, h, t);
}

/**
 * 4. NEW YORK · LITTLE FREAK
 * Fiery golden-amber sunset sky melting to dusty purple dusk, crisp black Manhattan skyline & pier silhouettes.
 */
function renderLittleFreak(ctx, w, h, t) {
  const swayX = Math.sin(t * 0.48) * w * 0.014;
  const shift = Math.sin(t * 0.35) * 0.08;

  // Saturated sunset sky transitioning horizontally from lemon-gold left to peach-orange-plum right
  const sky = ctx.createLinearGradient(0, 0, w, h * 0.78);
  sky.addColorStop(0, '#f5eb74');
  sky.addColorStop(0.28 + shift * 0.5, '#f8bf58');
  sky.addColorStop(0.62, '#ec8447');
  sky.addColorStop(0.86, '#9c4e5f');
  sky.addColorStop(1, '#583154');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Drifting warm apricot cloud streaks along top
  for (let i = 0; i < 4; i++) {
    const cx = (((t * 0.05 + i * 0.31) % 1.4) - 0.2) * w;
    const cy = h * (0.08 + i * 0.06);
    drawRadialGlow(ctx, cx, cy, 0, w * 0.32, [
      [0, 'rgba(255, 224, 122, 0.35)'],
      [1, 'rgba(255, 180, 90, 0)'],
    ]);
  }

  const horizonY = h * 0.65;

  // River dusk reflection (deep amber-violet-plum)
  const river = ctx.createLinearGradient(0, horizonY, 0, h);
  river.addColorStop(0, '#4d2b48');
  river.addColorStop(0.45, '#7e4866');
  river.addColorStop(0.82, '#3d2238');
  river.addColorStop(1, '#1c121b');
  ctx.fillStyle = river;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Shimmering sunset ripples on dark water
  for (let i = 0; i < 22; i++) {
    const y = horizonY + (i / 22) * (h - horizonY);
    const rx = w * (0.28 + Math.sin(t * 1.4 + i * 0.8) * 0.14);
    const rw = w * (0.18 + (i / 22) * 0.32);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(248, 168, 110, 0.24)' : 'rgba(182, 108, 152, 0.22)';
    ctx.fillRect(rx - rw * 0.5, y, rw, 1.8);
  }

  // Razor-sharp black Manhattan skyline silhouette
  ctx.fillStyle = '#181314';
  const pan = Math.sin(t * 0.22) * w * 0.03;
  for (const b of LITTLE_FREAK_SKYLINE) {
    const x = b.x * w + pan + swayX;
    const bw = b.thin ? b.w * w * 0.38 : b.w * w;
    const bh = b.h * h;
    ctx.fillRect(x, horizonY - bh, bw, bh + 2);
    if (b.spire) {
      ctx.fillRect(x + bw * 0.2, horizonY - bh - h * 0.05, bw * 0.6, h * 0.05);
      ctx.fillRect(x + bw * 0.44, horizonY - bh - h * 0.13, Math.max(1.4, bw * 0.12), h * 0.13);
    }
  }

  // Foreground waterfront pier & tiny silhouetted spectators watching sunset
  const pierY = h * 0.84;
  ctx.fillStyle = '#141011';
  ctx.fillRect(0, pierY, w, h * 0.025);
  for (let i = 0; i < 14; i++) {
    const px = i * (w / 12) + swayX * 1.3;
    ctx.fillRect(px, pierY, w * 0.008, h - pierY);
  }
  // Tiny human silhouettes along the pier
  const peopleX = [0.22, 0.25, 0.36, 0.39, 0.43, 0.56, 0.61, 0.72];
  for (let i = 0; i < peopleX.length; i++) {
    const px = peopleX[i] * w + swayX * 1.3 + Math.sin(t * 0.7 + i) * 1.5;
    const ph = h * (0.08 + (i % 3) * 0.016);
    ctx.beginPath();
    ctx.arc(px, pierY - ph, w * 0.0085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px - w * 0.009, pierY - ph + h * 0.015, w * 0.018, ph);
  }

  drawGrain(ctx, w, h, t);
}

/**
 * 5. NEW YORK · DIMENSIONS
 * Honey-gold sunlight glittering over rolling layered ocean waves.
 */
function renderDimensions(ctx, w, h, t) {
  // Warm golden haze sky / horizon
  const sky = ctx.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#f4dfb0');
  sky.addColorStop(0.28, '#f0d29c');
  sky.addColorStop(0.65, '#c9aa88');
  sky.addColorStop(1, '#7a7882');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Rolling diagonal wave bands (creates rhythmic stratified bands on the right slit-scan face!)
  const sunColX = w * (0.42 + Math.sin(t * 0.32) * 0.05);
  const bands = 22;
  for (let i = 0; i < bands; i++) {
    const p = i / (bands - 1);
    const yBase = h * (0.04 + p * 0.98);
    const amp = h * (0.014 + p * 0.028);
    const speed = 0.85 + p * 1.1;

    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += Math.max(8, w / 36)) {
      const nx = x / w;
      const crest =
        Math.sin(nx * 7.5 + t * speed + i * 1.15) * amp +
        Math.cos(nx * 14 - t * speed * 0.65 + i * 0.7) * (amp * 0.42);
      ctx.lineTo(x, yBase + crest);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const wg = ctx.createLinearGradient(0, yBase - amp, w, yBase + amp * 2.2);
    const r = Math.round(188 - p * 86);
    const g = Math.round(166 - p * 74);
    const b = Math.round(138 - p * 44);
    wg.addColorStop(0, `rgba(${r + 28}, ${g + 22}, ${b + 12}, 0.86)`);
    wg.addColorStop(0.5, `rgba(${r}, ${g}, ${b + 8}, 0.88)`);
    wg.addColorStop(1, `rgba(${Math.max(40, r - 28)}, ${Math.max(42, g - 24)}, ${Math.max(52, b - 10)}, 0.92)`);
    ctx.fillStyle = wg;
    ctx.fill();

    // Sunlit glitter along wave crest
    for (let s = 0; s < 14; s++) {
      const spread = (s / 13 - 0.5) * w * (0.42 + p * 0.48);
      const sx = sunColX + spread + Math.sin(t * 2.1 + i + s * 1.7) * w * 0.03;
      const dist = Math.abs(sx - sunColX) / (w * 0.36);
      const alpha = Math.max(0, 1 - dist) * (0.45 + 0.55 * Math.sin(t * 4.5 + i * 2.1 + s * 3.3));
      if (alpha > 0.14) {
        ctx.fillStyle = `rgba(255, 248, 208, ${alpha.toFixed(2)})`;
        const sw = (10 + p * 26) * (w / 480);
        const sh = (1.6 + p * 2.4) * (h / 270);
        ctx.fillRect(sx - sw * 0.5, yBase + Math.sin(sx * 0.02 + t * speed) * amp * 0.5, sw, sh);
      }
    }
  }

  // Soft overhead sunlit bloom column
  drawRadialGlow(ctx, sunColX, h * 0.34, 0, w * 0.52, [
    [0, 'rgba(255, 250, 214, 0.52)'],
    [0.45, 'rgba(248, 224, 162, 0.22)'],
    [1, 'rgba(248, 224, 162, 0)'],
  ]);

  drawGrain(ctx, w, h, t);
}

/**
 * 6. NEW YORK · HELL OF A NIGHT
 * Backlit friends watching golden evening ocean surf, with periodic bright rolling foam/flare flashes
 * slicing crisp pale bands across the 3D slit-scan sides!
 */
function renderHellOfANight(ctx, w, h, t) {
  const swayX = Math.sin(t * 0.52) * w * 0.016;
  const swayY = Math.cos(t * 0.41) * h * 0.012;

  // Warm bronze-apricot evening sunset sky
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#f3ca8c');
  bg.addColorStop(0.28, '#d99869');
  bg.addColorStop(0.62, '#997168');
  bg.addColorStop(1, '#58444b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Rolling warm backlit surf layers
  const surfY = h * 0.34 + swayY;
  for (let i = 0; i < 12; i++) {
    const p = i / 11;
    const y = surfY + p * (h - surfY);
    const waveOffset = Math.sin(t * (1.2 + p * 0.8) + i * 1.4) * h * 0.028;

    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += Math.max(10, w / 30)) {
      const nx = x / w;
      const wy = y + waveOffset + Math.sin(nx * 6 + t * 1.4 + i) * h * 0.018;
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const shade = Math.round(132 - p * 48);
    ctx.fillStyle = i % 3 === 0
      ? `rgba(${shade + 62}, ${shade + 32}, ${shade + 12}, 0.72)`
      : `rgba(${shade + 12}, ${shade - 4}, ${shade + 8}, 0.78)`;
    ctx.fill();

    // Glowing sunlit foam rim
    if (i % 2 === 1) {
      ctx.strokeStyle = `rgba(255, 232, 188, ${0.42 - p * 0.15})`;
      ctx.lineWidth = Math.max(1.5, h * 0.012);
      ctx.stroke();
    }
  }

  // Intense backlit sun sitting behind friends
  const sunX = w * (0.40 + Math.sin(t * 0.35) * 0.04);
  const sunY = h * 0.32;
  drawRadialGlow(ctx, sunX, sunY, 0, w * 0.56, [
    [0, 'rgba(255, 250, 224, 0.88)'],
    [0.24, 'rgba(252, 206, 132, 0.52)'],
    [0.6, 'rgba(208, 128, 92, 0.18)'],
    [1, 'rgba(208, 128, 92, 0)'],
  ]);

  // Periodic luminous camera/sun flare flash (paints the crisp white-cream bands across the top/right slit-scan faces!)
  const flashWave = Math.pow(Math.max(0, Math.sin(t * 1.25 - 0.8)), 10);
  if (flashWave > 0.04) {
    ctx.fillStyle = `rgba(255, 248, 224, ${(flashWave * 0.62).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // 4 backlit friends silhouettes standing together in the golden surf
  const friends = [
    { x: 0.21, scale: 0.78, tilt: -0.04, phase: 0.2 },
    { x: 0.34, scale: 0.88, tilt: 0.05, phase: 1.1 },
    { x: 0.47, scale: 0.96, tilt: -0.02, phase: 2.3 },
    { x: 0.62, scale: 0.84, tilt: 0.04, phase: 3.4 },
  ];
  for (const f of friends) {
    const fx = f.x * w + swayX * 1.3 + Math.sin(t * 0.8 + f.phase) * w * 0.008;
    const headY = h * (0.52 + (1 - f.scale) * 0.22) + swayY;
    const headR = w * 0.036 * f.scale;
    const shoulderW = w * 0.088 * f.scale;

    ctx.save();
    // Warm sunlit halo rim around silhouettes
    ctx.fillStyle = 'rgba(255, 224, 156, 0.34)';
    ctx.beginPath();
    ctx.arc(fx, headY, headR * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Silhouette body
    const fg = ctx.createLinearGradient(fx, headY - headR, fx, h);
    fg.addColorStop(0, '#5a3d33');
    fg.addColorStop(0.5, '#3b2824');
    fg.addColorStop(1, '#221717');
    ctx.fillStyle = fg;

    ctx.beginPath();
    ctx.arc(fx, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(fx - shoulderW * 1.15, h + 8);
    ctx.quadraticCurveTo(fx - shoulderW, headY + headR * 1.5, fx - headR * 0.95, headY + headR * 0.9);
    ctx.lineTo(fx + headR * 0.95, headY + headR * 0.9);
    ctx.quadraticCurveTo(fx + shoulderW, headY + headR * 1.5, fx + shoulderW * 1.15, h + 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawGrain(ctx, w, h, t);
}

const PRESETS = {
  'after-you': renderAfterYou,
  'new-york-nude': renderNewYorkNude,
  'tokyo-nude': renderTokyoNude,
  'little-freak': renderLittleFreak,
  dimensions: renderDimensions,
  'hell-of-a-night': renderHellOfANight,
};

export function renderFilmFrame(preset, ctx, w, h, t) {
  const fn = PRESETS[preset] || renderAfterYou;
  fn(ctx, w, h, t);
}

const stillCache = new Map();

/**
 * Lazily generate a crisp dataURL still frame for a film (or return film.stillUrl if configured).
 */
export function getFilmStillUrl(film, w = 640, h = 360) {
  if (film.stillUrl) return film.stillUrl;
  const key = `${film.slug}:${w}x${h}`;
  if (stillCache.has(key)) return stillCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  renderFilmFrame(film.synthPreset, ctx, w, h, film.stillTime || 3.5);
  const url = c.toDataURL('image/jpeg', 0.9);
  stillCache.set(key, url);
  return url;
}

/**
 * Unified FilmSource — seamlessly wraps either a real <video> (when film.videoUrl is set)
 * or our deterministic 16:9 cinematic synth canvas (when film.videoUrl is null).
 */
export class FilmSource {
  constructor(film, opts = {}) {
    this.film = film;
    this.width = opts.width || 480;
    this.height = opts.height || 270;
    this.isVideo = Boolean(film.videoUrl);
    this.playing = false;
    this.time = film.stillTime || 0;
    this.duration = film.duration || 18;
    this._lastUpdateMs = performance.now();
    this._frameTick = 0;

    if (this.isVideo) {
      const v = document.createElement('video');
      v.src = film.videoUrl;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.crossOrigin = 'anonymous';
      this.video = v;
      this.canvas = null;
    } else {
      const c = document.createElement('canvas');
      c.width = this.width;
      c.height = this.height;
      this.canvas = c;
      this.ctx = c.getContext('2d');
      renderFilmFrame(this.film.synthPreset, this.ctx, this.width, this.height, this.time);
    }
  }

  getElement() {
    return this.isVideo ? this.video : this.canvas;
  }

  isReady() {
    return this.isVideo ? this.video.readyState >= 2 : true;
  }

  play() {
    this.playing = true;
    this._lastUpdateMs = performance.now();
    if (this.isVideo) {
      this.video.play().catch(() => {});
    }
  }

  pause() {
    this.playing = false;
    if (this.isVideo) {
      this.video.pause();
    }
  }

  seek(t) {
    const dur = this.getDuration();
    const clamped = Math.max(0, Math.min(dur, t));
    this.time = clamped;
    if (this.isVideo) {
      if (Number.isFinite(this.video.duration) && this.video.duration > 0) {
        this.video.currentTime = clamped;
      }
    } else {
      renderFilmFrame(this.film.synthPreset, this.ctx, this.width, this.height, this.time);
      this._frameTick++;
    }
  }

  getCurrentTime() {
    if (this.isVideo) return this.video.currentTime || 0;
    return this.time;
  }

  getDuration() {
    if (this.isVideo && Number.isFinite(this.video.duration) && this.video.duration > 0) {
      return this.video.duration;
    }
    return this.duration;
  }

  /**
   * Advance procedural film clock (throttled to ~30fps for crisp cinematic cadence & low CPU).
   * Returns true if a new frame is ready to be sampled.
   */
  step(nowMs) {
    if (this.isVideo) {
      if (this.video.readyState < 2) return false;
      const sig = this.video.currentTime;
      if (sig !== this._lastVideoSig) {
        this._lastVideoSig = sig;
        return true;
      }
      return false;
    }

    if (!this.playing) return false;
    const elapsed = (nowMs - this._lastUpdateMs) / 1000;
    if (elapsed < 1 / 32) return false;
    this._lastUpdateMs = nowMs;
    this.time = (this.time + Math.min(elapsed, 0.1)) % this.duration;
    renderFilmFrame(this.film.synthPreset, this.ctx, this.width, this.height, this.time);
    this._frameTick++;
    return true;
  }

  /**
   * Draw current frame into an arbitrary target 2D canvas context.
   */
  drawTo(targetCtx, w, h) {
    if (this.isVideo) {
      if (this.video.readyState >= 2) {
        targetCtx.drawImage(this.video, 0, 0, w, h);
      }
    } else {
      targetCtx.drawImage(this.canvas, 0, 0, w, h);
    }
  }

  /**
   * Render a specific historical timestamp (used to pre-populate slit-scan history on initial load).
   */
  renderAt(targetCtx, w, h, timestamp) {
    if (this.isVideo) {
      this.drawTo(targetCtx, w, h);
    } else {
      const t = ((timestamp % this.duration) + this.duration) % this.duration;
      renderFilmFrame(this.film.synthPreset, targetCtx, w, h, t);
    }
  }

  destroy() {
    this.pause();
    if (this.video) {
      this.video.removeAttribute('src');
      this.video.load();
    }
  }
}

/**
 * Gentle Web Audio warm tape-pad synth for the full-screen film player when using procedural clips.
 */
export function createAmbientSound(freqs = [220, 277.18, 329.63, 440]) {
  let ctx = null;
  let master = null;
  let oscs = [];
  let running = false;

  function start() {
    if (running) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.8);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, ctx.currentTime);
    filter.connect(master);
    master.connect(ctx.destination);

    oscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.5, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 4, ctx.currentTime);
      gain.gain.setValueAtTime(idx === 0 ? 0.35 : 0.2, ctx.currentTime);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      return osc;
    });
    running = true;
  }

  function stop() {
    if (!running || !ctx || !master) return;
    running = false;
    try {
      master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      const oldCtx = ctx;
      const oldOscs = oscs;
      setTimeout(() => {
        oldOscs.forEach((o) => { try { o.stop(); } catch {} });
        try { oldCtx.close(); } catch {}
      }, 300);
    } catch {}
    ctx = null;
    master = null;
    oscs = [];
  }

  return { start, stop, isRunning: () => running };
}
