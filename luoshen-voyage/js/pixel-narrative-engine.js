// ============================================================================
// ACT 5 PIXEL NARRATIVE ENGINE (Adapted from d6abdb9b luoshen-scroll dotscape)
// Compact Pure-Visual Narrative: 相遇 (Encounter) -> 赠玉佩 (Jade Vow) -> 像素玉佩特写放大
// Zero text, tiny 224x126 grid (~28k px -> <1ms/frame), GPU dot-matrix & bloom!
// ============================================================================

const H = 126;
const VW = 224; // Exact 16:9 low-res dot-matrix grid!
const HOR = 78; // Horizon row inside 126px grid (proportional to 100/160)
const SCALE_Y = H / 160; // 0.7875 proportional scale for vertical world coords

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / Math.max(1e-5, b - a));
  return u * u * (3 - 2 * u);
};

function h2(x, y) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function h3(x, y, z) {
  return h2((x | 0) + Math.imul(z | 0, 7919), (y | 0) - Math.imul(z | 0, 104729));
}

const NOISE_TAB = new Float32Array(65536);
for (let ny = 0; ny < 256; ny++) {
  for (let nx = 0; nx < 256; nx++) {
    NOISE_TAB[(ny << 8) | nx] = h2(nx, ny);
  }
}

function vn(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const x0 = xi & 255;
  const x1 = (xi + 1) & 255;
  const y0 = (yi & 255) << 8;
  const y1 = ((yi + 1) & 255) << 8;
  const a = NOISE_TAB[y0 | x0];
  const b = NOISE_TAB[y0 | x1];
  const c = NOISE_TAB[y1 | x0];
  const d = NOISE_TAB[y1 | x1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2(x, y) {
  let s = 0;
  let a = 0.6666667;
  for (let i = 0; i < 2; i++) {
    s += a * vn(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.3;
    a *= 0.5;
  }
  return s;
}

function vn1(x, seed) {
  const xi = Math.floor(x);
  const f = x - xi;
  const u = f * f * (3 - 2 * f);
  return lerp(h2(xi, seed), h2(xi + 1, seed), u);
}

function ridge(L, seed) {
  let n = 0;
  let a = 0.55;
  let f = 0.0085;
  let norm = 0;
  for (let k = 0; k < 4; k++) {
    const v = 1 - Math.abs(2 * vn1(L * f + k * 13.7, seed + k) - 1);
    n += a * v * v;
    norm += a;
    a *= 0.5;
    f *= 2.13;
  }
  return n / norm;
}

// Palette keyframes for Encounter (Ch1: Emerald Dawn) -> Jade Vow (Ch2: Golden Sunset Peach Grove)
const PK = ['top', 'mid', 'hor', 'wat', 'deep', 'mf', 'mn', 'mist', 'land', 'leaf'];
const SK = ['mi', 'cl', 'wv', 'mt', 'day'];
const K = [
  { x: 140, top: [0.05, 0.11, 0.14], mid: [0.17, 0.28, 0.30], hor: [0.62, 0.58, 0.44], wat: [0.13, 0.29, 0.30], deep: [0.03, 0.10, 0.11], mf: [0.29, 0.43, 0.41], mn: [0.11, 0.25, 0.20], mist: [0.76, 0.78, 0.67], land: [0.15, 0.23, 0.13], leaf: [0.20, 0.38, 0.20], mi: 0.85, cl: 0.22, wv: 0.42, mt: 0.96, day: 0.68 },
  { x: 350, top: [0.08, 0.20, 0.22], mid: [0.30, 0.47, 0.44], hor: [0.90, 0.84, 0.62], wat: [0.18, 0.42, 0.40], deep: [0.04, 0.15, 0.16], mf: [0.42, 0.62, 0.58], mn: [0.15, 0.39, 0.29], mist: [0.94, 0.93, 0.79], land: [0.22, 0.34, 0.17], leaf: [0.33, 0.59, 0.27], mi: 0.95, cl: 0.26, wv: 0.50, mt: 1.00, day: 1.00 },
  { x: 640, top: [0.18, 0.22, 0.31], mid: [0.54, 0.48, 0.38], hor: [0.98, 0.82, 0.52], wat: [0.28, 0.42, 0.36], deep: [0.08, 0.16, 0.15], mf: [0.54, 0.56, 0.44], mn: [0.22, 0.38, 0.24], mist: [0.99, 0.90, 0.68], land: [0.28, 0.35, 0.16], leaf: [0.41, 0.56, 0.22], mi: 0.65, cl: 0.36, wv: 0.52, mt: 0.95, day: 1.00 },
  { x: 920, top: [0.23, 0.23, 0.34], mid: [0.64, 0.48, 0.36], hor: [1.00, 0.78, 0.46], wat: [0.32, 0.42, 0.33], deep: [0.09, 0.16, 0.14], mf: [0.60, 0.53, 0.40], mn: [0.24, 0.37, 0.21], mist: [1.00, 0.88, 0.64], land: [0.30, 0.34, 0.15], leaf: [0.44, 0.54, 0.20], mi: 0.55, cl: 0.42, wv: 0.55, mt: 0.90, day: 1.00 },
];

function newPal() {
  const o = {};
  for (const k of PK) o[k] = [0, 0, 0];
  for (const k of SK) o[k] = 0;
  return o;
}

function palAt(wx, o) {
  let i = 0;
  while (i < K.length - 2 && wx > K[i + 1].x) i++;
  const a = K[i];
  const b = K[i + 1];
  const u = smooth(a.x, b.x, wx);
  for (let p = 0; p < PK.length; p++) {
    const k = PK[p];
    const A = a[k];
    const B = b[k];
    const O = o[k];
    O[0] = A[0] + (B[0] - A[0]) * u;
    O[1] = A[1] + (B[1] - A[1]) * u;
    O[2] = A[2] + (B[2] - A[2]) * u;
  }
  for (let p = 0; p < SK.length; p++) {
    const k = SK[p];
    o[k] = a[k] + (b[k] - a[k]) * u;
  }
  return o;
}

const rgb = (a, m = 1, al = 1) =>
  `rgba(${(clamp01(a[0] * m) * 255) | 0},${(clamp01(a[1] * m) * 255) | 0},${(clamp01(a[2] * m) * 255) | 0},${al})`;

const LIGHTS = [
  { x: 455, y: 47, r: 5.0, c: [1.0, 0.90, 0.66], g: 48, k: 0.55 },
  { x: 830, y: 32, r: 6.5, c: [1.0, 0.82, 0.50], g: 64, k: 0.64 },
];

// Riverbanks for Ch1 (Encounter shore) & Ch2 (Peach Grove Jade Exchange shore)
const SH = [[-40, 335, 38], [565, 735, 34]];
function landTop(wx) {
  let h = 0;
  for (let i = 0; i < SH.length; i++) {
    const s = SH[i];
    const e = smooth(s[0], s[0] + 45, wx) * (1 - smooth(s[1] - 45, s[1], wx));
    const v = s[2] * e;
    if (v > h) h = v;
  }
  if (h <= 0.001) return H + 5;
  h *= 0.78 + 0.30 * vn1(wx * 0.035, 41) + 0.06 * vn1(wx * 0.2, 42);
  return H - h;
}

// Pre-seeded lotuses for Encounter + Jade Vow water zones
const LOTUSES = (() => {
  const arr = [];
  for (let i = 0; i < 20; i++) {
    const zone = i < 13 ? lerp(342, 558, i / 12) : lerp(815, 920, (i - 13) / 6);
    const x = zone + (h2(i, 501) - 0.5) * 14;
    const y = (113 + h2(i, 503) * 34) * SCALE_Y;
    const s = (0.65 + ((y / SCALE_Y - 110) / 40) * 0.58) * SCALE_Y;
    const hasFlower = h2(i, 509) > 0.35;
    arr.push({ x, y, s, hasFlower, ph: h2(i, 513) * 6.28 });
  }
  arr.sort((a, b) => a.y - b.y);
  return arr;
})();

export class PixelNarrativeRenderer {
  constructor() {
    this.width = VW;
    this.height = H;
    this.canvas = document.createElement('canvas');
    this.canvas.width = VW;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.imgData = this.ctx.createImageData(VW, H);
    this.colPal = newPal();
    this.tmpPal = newPal();
    this.activeLights = [];
    this.viewCenter = 300;
  }

  _inView(wx, pad, x0) {
    return wx + pad >= x0 && wx - pad <= x0 + VW;
  }

  _basePass(camX, x0, frac, t) {
    const data = this.imgData.data;
    const p = this.colPal;
    const tCloud = t * 0.014;
    const tMist = t * 0.025;
    const slot = Math.floor(t * 10);

    for (let i = 0; i < VW; i++) {
      const wx = x0 + i;
      const s = i - frac;
      const Lf = camX * 0.35 + s;
      const Ln = camX * 0.62 + s;
      const Lc = camX * 0.85 + s;

      palAt(wx, p);

      const farTop = HOR - (5 + 36 * ridge(Lf, 11)) * p.mt;
      const nearTop = HOR - (2 + 19 * ridge(Ln + 500, 29)) * p.mt;
      const lt = landTop(wx);

      const ridgeHash = h2(Math.floor(Ln * 0.72), 77);
      const nearTuft = ridgeHash > 0.68 ? (1.0 + (ridgeHash - 0.68) * 5.2) * p.mt : 0;
      const nearEff = nearTop - nearTuft;

      this.activeLights.length = 0;
      for (let li = 0; li < LIGHTS.length; li++) {
        const L = LIGHTS[li];
        if (Math.abs(wx - L.x) < L.g * 2.8) this.activeLights.push(L);
      }
      const nLights = this.activeLights.length;

      const topR = p.top[0], topG = p.top[1], topB = p.top[2];
      const midR = p.mid[0], midG = p.mid[1], midB = p.mid[2];
      const horR = p.hor[0], horG = p.hor[1], horB = p.hor[2];
      const watR = p.wat[0], watG = p.wat[1], watB = p.wat[2];
      const depR = p.deep[0], depG = p.deep[1], depB = p.deep[2];
      const mfR = p.mf[0], mfG = p.mf[1], mfB = p.mf[2];
      const mnR = p.mn[0], mnG = p.mn[1], mnB = p.mn[2];
      const miR = p.mist[0], miG = p.mist[1], miB = p.mist[2];
      const lnR = p.land[0], lnG = p.land[1], lnB = p.land[2];
      const lfR = p.leaf[0], lfG = p.leaf[1], lfB = p.leaf[2];
      const pMi = p.mi, pCl = p.cl, pWv = p.wv;

      for (let y = 0; y < H; y++) {
        let r = 0, g = 0, b = 0;

        if (y >= lt + 0.5) {
          // Riverbank terrain
          const lDep = y - lt;
          const soilN = 0.74 + 0.42 * vn(wx * 0.26, y * 0.36) + 0.12 * (h2(wx, y) - 0.5);
          const rim = Math.exp(-lDep * 0.28);
          const shade = lerp(0.58, 1.18, rim);
          r = lerp(lnR * shade, lfR * 1.15, rim * 0.55) * soilN;
          g = lerp(lnG * shade, lfG * 1.18, rim * 0.58) * soilN;
          b = lerp(lnB * shade, lfB * 0.92, rim * 0.45) * soilN;
        } else if (y < HOR) {
          // Sky gradient
          const u = y / HOR;
          if (u < 0.55) {
            const k = u / 0.55;
            r = lerp(topR, midR, k);
            g = lerp(topG, midG, k);
            b = lerp(topB, midB, k);
          } else {
            const k = (u - 0.55) / 0.45;
            r = lerp(midR, horR, k);
            g = lerp(midG, horG, k);
            b = lerp(midB, horB, k);
          }

          // Soft clouds
          if (y < HOR - 10) {
            const cn = fbm2(Lc * 0.025 + tCloud, y * 0.075);
            const clA = smooth(0.56 - pCl * 0.15, 0.82, cn) * (1 - smooth(HOR - 26, HOR - 8, y)) * (0.28 + 0.42 * pCl);
            if (clA > 0.005) {
              r = lerp(r, horR * 1.08 + 0.08, clA);
              g = lerp(g, horG * 1.05 + 0.06, clA);
              b = lerp(b, horB * 1.02 + 0.05, clA);
            }
          }

          // Sun disk & halo
          for (let li = 0; li < nLights; li++) {
            const L = this.activeLights[li];
            const dx = wx - L.x;
            const dy = y - L.y;
            const dist = Math.hypot(dx, dy);
            const halo = Math.exp(-(dist * dist) / (L.g * L.g * 0.45)) * L.k * 0.72;
            r += L.c[0] * halo;
            g += L.c[1] * halo;
            b += L.c[2] * halo;
            if (dist < L.r * 1.25) {
              const dk = 1 - smooth(L.r * 0.65, L.r * 1.25, dist);
              r = lerp(r, 1.0, dk);
              g = lerp(g, 0.96, dk);
              b = lerp(b, 0.84, dk);
            }
          }

          // Far & near mountains
          if (y >= farTop) {
            const md = clamp01((y - farTop) / Math.max(4, HOR - farTop));
            const shade = 0.85 + 0.25 * vn(Lf * 0.11, y * 0.18);
            r = lerp(mfR * shade, miR, md * 0.52 * pMi);
            g = lerp(mfG * shade, miG, md * 0.52 * pMi);
            b = lerp(mfB * shade, miB, md * 0.52 * pMi);
          }
          if (y >= nearEff) {
            const md = clamp01((y - nearEff) / Math.max(4, HOR - nearEff));
            const shade = 0.78 + 0.30 * vn(Ln * 0.16, y * 0.24);
            r = lerp(mnR * shade, miR, md * 0.34 * pMi);
            g = lerp(mnG * shade, miG, md * 0.34 * pMi);
            b = lerp(mnB * shade, miB, md * 0.34 * pMi);
          }

          // Horizon mist veil
          const hm = Math.exp(-Math.pow((HOR - y) / 9.5, 2)) * 0.38 * pMi;
          r = lerp(r, miR, hm);
          g = lerp(g, miG, hm);
          b = lerp(b, miB, hm);
        } else {
          // Luo River water surface + sunlit shimmer ripples
          const wy = (y - HOR) / Math.max(1, H - HOR);
          r = lerp(watR, depR, Math.pow(wy, 0.72));
          g = lerp(watG, depG, Math.pow(wy, 0.72));
          b = lerp(watB, depB, Math.pow(wy, 0.72));

          // Reflected sky near horizon
          const ref = Math.exp(-wy * 5.2) * 0.45;
          r = lerp(r, horR, ref);
          g = lerp(g, horG, ref);
          b = lerp(b, horB, ref);

          // Horizontal glistening water ripples (serene horizontal Luo River shimmer, zero zig-zags!)
          const rip = Math.sin(y * 1.08 + Math.sin(wx * 0.08 + y * 0.12) * 1.6 - t * (1.7 + pWv)) * 0.5 + 0.5;
          const ripBand = smooth(0.74, 0.97, rip) * (0.13 + 0.22 * (1 - wy)) * (0.65 + 0.35 * vn(wx * 0.08, y * 0.25));
          r += horR * ripBand;
          g += horG * ripBand;
          b += horB * ripBand;

          // Sun specular shimmer column on water
          for (let li = 0; li < nLights; li++) {
            const L = this.activeLights[li];
            const dx = Math.abs(wx - L.x);
            const spread = 6.0 + wy * 26.0;
            if (dx < spread * 1.8) {
              const colW = Math.exp(-(dx * dx) / (spread * spread * 0.55));
              const sp = h3(wx >> 1, y, slot);
              const gl = colW * (0.28 + (sp > 0.72 ? 0.58 : 0)) * L.k;
              r += L.c[0] * gl;
              g += L.c[1] * gl;
              b += L.c[2] * gl;
            }
          }

          // River mist wisps
          const wm = fbm2(wx * 0.038 - tMist, y * 0.09) * pMi * 0.22 * (1 - wy * 0.65);
          r = lerp(r, miR, wm);
          g = lerp(g, miG, wm);
          b = lerp(b, miB, wm);
        }

        const o = (y * VW + i) * 4;
        data[o] = (clamp01(r) * 255) | 0;
        data[o + 1] = (clamp01(g) * 255) | 0;
        data[o + 2] = (clamp01(b) * 255) | 0;
        data[o + 3] = 255;
      }
    }
    this.ctx.putImageData(this.imgData, 0, 0);
  }

  _drawWillow(ctx, wx, baseY, scale, lean, t, x0) {
    if (!this._inView(wx, 54 * scale, x0)) return;
    palAt(wx, this.tmpPal);
    const d = this.tmpPal.day;
    const lf = this.tmpPal.leaf;
    ctx.save();
    ctx.translate(wx, baseY);
    ctx.scale(scale, scale);
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgb([0.16 + 0.08 * d, 0.12 + 0.06 * d, 0.08 + 0.04 * d], 1, 0.96);
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(6 * lean, -24, 15 * lean, -48);
    ctx.stroke();

    const crowns = [[-10 * lean, -54, 14, 7], [7 * lean, -62, 18, 9], [22 * lean, -58, 17, 8], [32 * lean, -52, 13, 6]];
    for (const c of crowns) {
      ctx.fillStyle = rgb([lf[0] * 0.52, lf[1] * 0.62, lf[2] * 0.56], 1, 0.90);
      ctx.beginPath();
      ctx.ellipse(c[0], c[1] + 1.5, c[2], c[3], 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgb([lf[0] * 0.95, lf[1] * 1.05, lf[2] * 0.85], 1, 0.82);
      ctx.beginPath();
      ctx.ellipse(c[0] + 2 * lean, c[1] - 1.2, c[2] * 0.76, c[3] * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let k = 0; k < 24; k++) {
      const hk = h2(k + Math.round(wx), 307);
      const sx = lerp(-18, 38, k / 23) * lean;
      const arch = 1 - Math.pow((k / 23) * 2 - 1, 2);
      const sy = -49 - arch * 13;
      const len = 18 + hk * 22 + arch * 7;
      const sway = Math.sin(t * 1.15 + k * 0.7) * (2.8 + len * 0.07);
      ctx.strokeStyle = rgb([lf[0] * 0.85, lf[1] * 0.95, lf[2] * 0.80], 1, 0.68);
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + sway * 0.5, sy + len * 0.52, sx + sway, sy + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPeachTree(ctx, wx, baseY, scale, seed, t, x0) {
    if (!this._inView(wx, 52 * scale, x0)) return;
    palAt(wx, this.tmpPal);
    const d = this.tmpPal.day;
    ctx.save();
    ctx.translate(wx, baseY);
    ctx.scale(scale, scale);
    ctx.lineCap = 'round';
    const blossoms = [];
    const branch = (x, y, ang, len, depth, id) => {
      const sway = Math.sin(t * 1.2 + id * 0.7 + depth) * 0.024 * (6 - depth);
      const a = ang + sway;
      const nx = x + Math.cos(a) * len;
      const ny = y + Math.sin(a) * len;
      ctx.strokeStyle = rgb([0.22 + 0.1 * d, 0.13 + 0.06 * d, 0.11 + 0.05 * d], 1, 0.94);
      ctx.lineWidth = Math.max(0.8, depth * 0.75);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      if (depth <= 2) blossoms.push(nx, ny, depth, id);
      if (depth <= 1) return;
      const r1 = h2(id * 3 + 1, seed);
      const r2 = h2(id * 3 + 2, seed);
      const sp = 0.35 + r1 * 0.25;
      branch(nx, ny, a - sp, len * (0.71 + r1 * 0.1), depth - 1, id * 2 + 1);
      branch(nx, ny, a + sp * (0.8 + r2 * 0.32), len * (0.70 + r2 * 0.11), depth - 1, id * 2 + 2);
    };
    branch(0, 2, -Math.PI * 0.5 + (h2(seed, 5) - 0.5) * 0.22, 16, 5, 1);
    for (let i = 0; i < blossoms.length; i += 4) {
      const bx = blossoms[i], by = blossoms[i + 1], dp = blossoms[i + 2], id = blossoms[i + 3];
      const r = (dp === 1 ? 3.4 : 2.5) + h2(id, seed + 17) * 1.7;
      const h = h2(id + 7, seed + 29);
      ctx.fillStyle = `rgba(${204 + (h * 26) | 0},${88 + (h * 38) | 0},${118 + (h * 32) | 0},0.86)`;
      ctx.beginPath(); ctx.arc(bx, by + 0.5, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(250,${154 + (h * 40) | 0},${174 + (h * 34) | 0},0.90)`;
      ctx.beginPath(); ctx.arc(bx + 0.4, by - 0.4, r * 0.72, 0, Math.PI * 2); ctx.fill();
      if (h > 0.35) {
        ctx.fillStyle = 'rgba(255,222,228,0.88)';
        ctx.beginPath(); ctx.arc(bx + 0.8, by - 0.8, r * 0.36, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawOrchid(ctx, wx, baseY, scale, seed, t, x0) {
    if (!this._inView(wx, 18 * scale, x0)) return;
    palAt(wx, this.tmpPal);
    ctx.save();
    ctx.translate(wx, baseY);
    ctx.scale(scale, scale);
    const lf = this.tmpPal.leaf;
    for (let k = 0; k < 7; k++) {
      const dir = (k - 3) * 0.3;
      const len = 8 + h2(k, seed) * 5;
      const sw = Math.sin(t * 1.6 + k + seed) * 1.0;
      ctx.strokeStyle = rgb([lf[0] * 0.95, lf[1] * 1.25, lf[2] * 1.05], 1, 0.9);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.quadraticCurveTo(dir * len * 0.7, -len * 0.7, dir * len * 1.4 + sw, -len * 0.45);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(218,154,252,0.92)';
    ctx.beginPath(); ctx.arc(0, -10, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawLotus(ctx, lt, t, x0) {
    if (!this._inView(lt.x, 16, x0)) return;
    const bob = Math.sin(t * 1.35 + lt.ph) * 0.65;
    ctx.save();
    ctx.translate(lt.x, lt.y + bob);
    ctx.scale(lt.s, lt.s);
    ctx.fillStyle = 'rgba(42,118,86,0.94)';
    ctx.beginPath(); ctx.ellipse(0, 0, 6.8, 2.1, 0, 0, Math.PI * 2); ctx.fill();
    if (lt.hasFlower) {
      const sw = Math.sin(t * 1.2 + lt.ph) * 0.7;
      ctx.strokeStyle = 'rgba(48,116,68,0.9)';
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(1.2, 0); ctx.lineTo(1.2 + sw, -6.6); ctx.stroke();
      const fx = 1.2 + sw, fy = -7.0;
      ctx.fillStyle = 'rgba(246,136,166,0.95)';
      for (let p = -2; p <= 2; p++) {
        ctx.beginPath();
        ctx.ellipse(fx + p * 1.15, fy + Math.abs(p) * 0.35, 1.45, 2.7, p * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,238,238,0.96)';
      ctx.beginPath(); ctx.ellipse(fx, fy - 0.5, 1.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,232,128,0.96)';
      ctx.fillRect(fx - 0.5, fy - 0.8, 1.2, 1.2);
    }
    ctx.restore();
  }

  _drawGeese(ctx, t, x0) {
    const gx = 290 + (((215 - t * 3.8 + (this.viewCenter - 350) * 0.22) % 310) + 310) % 310;
    if (!this._inView(gx, 48, x0)) return;
    ctx.save();
    for (let k = 0; k < 7; k++) {
      const side = k === 0 ? 0 : (k % 2 === 1 ? 1 : -1);
      const rank = Math.ceil(k / 2);
      const bx = gx + rank * 7.2 + (k % 2) * 1.4;
      const by = 18 + side * rank * 3.1 + Math.sin(t * 2.2 + k) * 0.8;
      const flap = Math.sin(t * 6.5 + k * 0.9) * 2.2;
      ctx.strokeStyle = 'rgba(250,238,208,0.92)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(bx - 2.8, by + flap);
      ctx.quadraticCurveTo(bx - 0.9, by - 0.9, bx, by);
      ctx.quadraticCurveTo(bx + 1.0, by - 0.9, bx + 2.9, by + flap * 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawButterflies(ctx, t, x0) {
    if (!this._inView(660, 120, x0)) return;
    ctx.save();
    for (let k = 0; k < 7; k++) {
      const bx = 592 + h2(k, 611) * 135 + Math.sin(t * (1.1 + k * 0.17) + k * 2.1) * 14;
      const by = (58 + h2(k, 613) * 48) * SCALE_Y + Math.cos(t * (1.5 + k * 0.21) + k * 1.4) * 7;
      if (!this._inView(bx, 8, x0)) continue;
      const w = 1.1 + Math.abs(Math.sin(t * 11 + k * 1.7)) * 1.4;
      ctx.fillStyle = k % 2 === 0 ? 'rgba(255,226,134,0.94)' : 'rgba(255,176,204,0.92)';
      ctx.beginPath();
      ctx.ellipse(bx - w * 0.6, by, w, 1.05, -0.3, 0, Math.PI * 2);
      ctx.ellipse(bx + w * 0.6, by, w, 1.05, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawHorse(ctx, wx, footY, dir, s, coat, grazing, t, seed, x0) {
    if (!this._inView(wx, 26 * s, x0)) return;
    ctx.save();
    ctx.translate(wx, footY);
    ctx.scale(dir * s, s);
    const mainCol = coat === 'white' ? '#e8e2d4' : coat === 'chestnut' ? '#924c2e' : '#322d30';
    const darkCol = coat === 'white' ? '#b8b0a0' : coat === 'chestnut' ? '#582816' : '#181518';
    const maneCol = coat === 'white' ? '#c8c0b2' : '#1b1618';
    const tailSw = Math.sin(t * 2.1 + seed) * 2.0;
    ctx.strokeStyle = maneCol; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-7.5, -10.5); ctx.quadraticCurveTo(-11.5, -7.5, -11.0 + tailSw, -3.0); ctx.stroke();
    ctx.strokeStyle = darkCol; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5.8, -8.5); ctx.lineTo(-6.2, 0);
    ctx.moveTo(4.2, -8.5); ctx.lineTo(4.6, 0);
    ctx.stroke();
    ctx.fillStyle = mainCol;
    ctx.beginPath(); ctx.ellipse(-0.5, -10.2, 8.2, 4.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = mainCol; ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4.4, -8.2); ctx.lineTo(-4.0, 0);
    ctx.moveTo(5.6, -8.2); ctx.lineTo(5.8, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(182,56,42,0.78)';
    ctx.fillRect(-3.5, -13.6, 5.2, 3.2);
    const nod = Math.sin(t * 1.4 + seed) * 0.9;
    ctx.strokeStyle = mainCol; ctx.lineWidth = 3.0;
    ctx.beginPath();
    if (grazing) {
      ctx.moveTo(6.0, -10.8); ctx.quadraticCurveTo(10.5, -8.0, 12.8, -2.6 + nod); ctx.stroke();
      ctx.fillStyle = mainCol; ctx.beginPath(); ctx.ellipse(13.6, -1.6 + nod, 2.4, 1.3, 0.7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.moveTo(5.8, -11.2); ctx.quadraticCurveTo(9.0, -14.8, 10.2, -17.6 + nod * 0.7); ctx.stroke();
      ctx.fillStyle = mainCol; ctx.beginPath(); ctx.ellipse(12.2, -16.8 + nod * 0.7, 2.6, 1.4, 0.25, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  _drawCaoZhi(ctx, wx, footY, dir, s, t, opts, x0) {
    if (!this._inView(wx, 34 * s, x0)) return;
    const pose = opts.pose || 'stand';
    const robeCol = opts.robe || '#485b74';
    const trimCol = opts.trim || '#c44b3b';
    const att = !!opts.attendant;

    ctx.save();
    ctx.translate(wx, footY);
    ctx.scale(dir * s, s);

    if (opts.canopy) {
      const sw = Math.sin(t * 1.4) * 1.4;
      ctx.strokeStyle = '#4e2f20'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(3.5, -4); ctx.lineTo(4.2, -46); ctx.stroke();
      ctx.fillStyle = '#a83328';
      ctx.beginPath();
      ctx.moveTo(-11, -40); ctx.quadraticCurveTo(4, -52, 19, -40); ctx.quadraticCurveTo(4, -37.5, -11, -40);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8c26c'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-11, -40); ctx.quadraticCurveTo(4, -37.8, 19, -40); ctx.stroke();
      ctx.fillStyle = '#f8da7c';
      ctx.beginPath(); ctx.arc(4, -47.2, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(236,184,82,0.85)'; ctx.lineWidth = 0.8;
      for (let k = -2; k <= 2; k++) {
        const tx = 4 + k * 6.5;
        ctx.beginPath(); ctx.moveTo(tx, -39.5); ctx.quadraticCurveTo(tx + sw * 0.5, -36, tx + sw, -32.5); ctx.stroke();
      }
    }

    // Robe
    ctx.fillStyle = robeCol;
    ctx.beginPath();
    ctx.moveTo(-4.0, -24.5); ctx.lineTo(3.8, -24.5); ctx.lineTo(6.6, 0); ctx.lineTo(-6.2, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = trimCol;
    ctx.fillRect(-6.2, -2.0, 12.8, 1.9);
    ctx.fillRect(-4.6, -16.8, 9.2, 1.7);
    ctx.fillStyle = '#e8c674';
    ctx.fillRect(-0.8, -16.9, 1.8, 1.9);
    ctx.strokeStyle = '#f2ede0'; ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-2.0, -24.4); ctx.lineTo(1.8, -19.2);
    ctx.moveTo(2.4, -24.4); ctx.lineTo(-0.4, -20.2);
    ctx.stroke();

    // Sleeves
    ctx.fillStyle = robeCol;
    if (pose === 'jade') {
      const ext = opts.armExt !== undefined ? opts.armExt : 1;
      const ax = lerp(7.4, 12.2, ext);
      const ay = lerp(-20.2, -21.2, ext);
      ctx.beginPath();
      ctx.moveTo(1.5, -23.5); ctx.lineTo(ax, ay); ctx.quadraticCurveTo(ax - 1.5, -14.8, 2.2, -15.5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = trimCol; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(ax - 1.2, -16.8, ax - 3.8, -15.6); ctx.stroke();
      ctx.fillStyle = '#f4d6bc';
      ctx.beginPath(); ctx.arc(ax + 0.8, ay + 0.7, 1.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(1.0, -23.2); ctx.lineTo(7.4, -20.2); ctx.quadraticCurveTo(6.8, -13.2, 0.2, -13.8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = trimCol; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(7.4, -20.2); ctx.quadraticCurveTo(6.8, -15.0, 3.6, -13.9); ctx.stroke();
    }

    // Head + Jin-xian crown
    ctx.fillStyle = '#f4d6bc';
    ctx.beginPath(); ctx.ellipse(0.6, -27.8, 2.5, 2.9, 0, 0, Math.PI * 2); ctx.fill();
    if (!att) {
      ctx.fillStyle = '#201e24';
      ctx.beginPath(); ctx.moveTo(2.0, -25.8); ctx.lineTo(3.4, -23.0); ctx.lineTo(0.8, -24.5); ctx.fill();
    }
    ctx.fillStyle = '#16161e';
    if (att) {
      ctx.beginPath(); ctx.arc(0.4, -29.8, 2.7, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-1.8, -32.2, 3.2, 2.4);
    } else {
      ctx.fillRect(-2.0, -33.2, 5.2, 3.2);
      ctx.fillRect(-2.7, -30.6, 6.6, 1.4);
      ctx.fillStyle = '#ecc872';
      ctx.fillRect(-2.7, -31.2, 6.6, 0.7);
    }
    ctx.restore();
  }

  _drawLuoShen(ctx, wx, footY, dir, s, t, opts, x0) {
    if (!this._inView(wx, 56 * s, x0)) return;
    const alpha = opts.alpha !== undefined ? opts.alpha : 1;
    const bob = Math.sin(t * 0.95 + wx * 0.01) * 1.1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(wx, footY + bob);
    ctx.scale(dir * s, s);

    // Celestial radial halo
    if (opts.halo !== false) {
      const grd = ctx.createRadialGradient(0, -21, 1, 0, -21, 24);
      grd.addColorStop(0, 'rgba(255,244,205,0.62)');
      grd.addColorStop(0.45, 'rgba(220,248,232,0.24)');
      grd.addColorStop(1, 'rgba(200,235,220,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(0, -21, 24, 0, Math.PI * 2); ctx.fill();
    }

    const ribbons = [
      { col: 'rgba(232,84,64,0.94)', sx: -2, sy: -26, dx: -1.48, dy: -0.26, w: 1.55, r: 0.0 },
      { col: 'rgba(242,250,248,0.92)', sx: 1, sy: -25, dx: -1.35, dy: 0.04, w: 1.45, r: 1.2 },
      { col: 'rgba(72,194,204,0.90)', sx: -1, sy: -23, dx: -1.25, dy: 0.26, w: 1.35, r: 2.4 },
      { col: 'rgba(248,218,136,0.92)', sx: 2, sy: -24, dx: -1.12, dy: -0.08, w: 1.25, r: 3.6 },
    ];
    const strokeRibbon = (rb) => {
      ctx.strokeStyle = rb.col; ctx.lineWidth = rb.w; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const u = i / 23;
        const wave = Math.sin(t * 1.8 - i * 0.34 + rb.r * 1.4) * (0.45 + u * u * 5.2);
        const px = rb.sx + rb.dx * i * 1.15 + Math.cos(t * 1.1 + rb.r + i * 0.2) * u * 2.2;
        const py = rb.sy + rb.dy * i * 0.95 + wave - Math.sin(u * Math.PI) * 3.8;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };
    strokeRibbon(ribbons[0]);
    strokeRibbon(ribbons[2]);

    // Flowing sheer skirt
    const skWave = Math.sin(t * 1.35) * 1.8;
    const skGrad = ctx.createLinearGradient(4, -18, -22, 2);
    skGrad.addColorStop(0, 'rgba(232,244,238,0.96)');
    skGrad.addColorStop(0.55, 'rgba(156,214,208,0.90)');
    skGrad.addColorStop(1, 'rgba(195,232,226,0.25)');
    ctx.fillStyle = skGrad;
    ctx.beginPath();
    ctx.moveTo(-3.2, -18.5); ctx.lineTo(3.4, -18.5);
    ctx.quadraticCurveTo(6.2, -7.5, 4.4, -0.5);
    ctx.quadraticCurveTo(-5.0, 2.2, -23.0 + skWave, 0.8);
    ctx.quadraticCurveTo(-13.5 + skWave * 0.6, -7.5, -3.2, -18.5);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(214,68,54,0.90)'; ctx.lineWidth = 1.05;
    ctx.beginPath(); ctx.moveTo(4.4, -0.6); ctx.quadraticCurveTo(-5.0, 2.0, -21.0 + skWave, 0.7); ctx.stroke();

    // Bodice & sash
    ctx.fillStyle = 'rgba(246,246,238,0.97)';
    ctx.beginPath(); ctx.moveTo(-3.6, -27.5); ctx.lineTo(3.6, -27.5); ctx.lineTo(3.3, -18.2); ctx.lineTo(-3.3, -18.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(218,62,48,0.95)';
    ctx.fillRect(-3.6, -19.5, 7.2, 2.0);

    // Outstretched graceful wide sleeve
    const reachX = opts.armPose === 'offer' ? 11.4 : 8.6;
    const reachY = opts.armPose === 'offer' ? -23.5 : -22.8;
    ctx.fillStyle = 'rgba(244,246,240,0.96)';
    ctx.beginPath();
    ctx.moveTo(2.4, -27.0); ctx.quadraticCurveTo(reachX * 0.65, -26.5, reachX, reachY);
    ctx.quadraticCurveTo(reachX * 0.72, reachY + 6.5, 2.2, -20.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fae0cc';
    ctx.beginPath(); ctx.arc(reachX + 0.9, reachY + 0.5, 1.15, 0, Math.PI * 2); ctx.fill();

    // Head + cloud chignon + gold/kingfisher ornaments
    ctx.fillStyle = '#fce2cf';
    ctx.beginPath(); ctx.ellipse(0.6, -32.2, 2.7, 3.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4423a'; ctx.fillRect(2.1, -30.9, 1.0, 0.75);
    ctx.fillStyle = '#1f1a1c'; ctx.fillRect(1.6, -32.6, 0.9, 0.75);
    ctx.fillStyle = '#1a1822';
    ctx.beginPath(); ctx.arc(-0.4, -34.2, 2.9, Math.PI * 0.75, Math.PI * 2.15); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-1.8, -37.8, 2.0, 3.4, -0.25, 0, Math.PI * 2);
    ctx.ellipse(1.2, -38.0, 1.9, 3.5, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe888'; ctx.fillRect(-1.2, -37.0, 1.4, 1.4); ctx.fillRect(1.2, -37.8, 1.3, 1.3);
    ctx.fillStyle = '#52f0d8'; ctx.fillRect(-0.1, -39.5, 1.3, 1.3);

    strokeRibbon(ribbons[1]);
    strokeRibbon(ribbons[3]);
    ctx.restore();
  }

  _drawJadeExchange(ctx, t, x0, p2, arcProg, fadeHandJade = 1.0) {
    if (!this._inView(756, 95, x0)) return;
    const caoFoot = landTop(696);
    const sx = lerp(704.5, 709.5, p2);
    const sy = caoFoot - 20.5 * SCALE_Y;
    const jx = lerp(714.0, 726.0, p2);
    const jy = caoFoot - lerp(17.5, 19.5, p2) * SCALE_Y;
    const ex = 793.0;
    const ey = 123 * SCALE_Y + Math.sin(t * 0.95 + 804 * 0.01) * 1.1 - 24.0 * SCALE_Y;
    const cx = (jx + ex) * 0.5;
    const cy = Math.min(jy, ey) - 9 + Math.sin(t * 1.3) * 1.4;

    ctx.save();
    if (arcProg > 0.02) {
      ctx.strokeStyle = `rgba(180,255,220,${(0.36 * arcProg).toFixed(3)})`;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      for (let s = 0; s <= 20; s++) {
        const u = (s / 20) * arcProg;
        const inv = 1 - u;
        const px = inv * inv * jx + 2 * inv * u * cx + u * u * ex;
        const py = inv * inv * jy + 2 * inv * u * cy + u * u * ey;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 18; k++) {
        const u = (k / 18 + t * 0.16) % 1;
        if (u > arcProg) continue;
        const inv = 1 - u;
        const px = inv * inv * jx + 2 * inv * u * cx + u * u * ex;
        const py = inv * inv * jy + 2 * inv * u * cy + u * u * ey;
        const al = Math.sin(Math.PI * (u / Math.max(0.05, arcProg)));
        ctx.fillStyle = k % 2 === 0
          ? `rgba(175,255,222,${(al * 0.96).toFixed(3)})`
          : `rgba(255,232,162,${(al * 0.92).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(px, py, 0.85 + al * 0.65, 0, Math.PI * 2); ctx.fill();
      }
      if (arcProg >= 0.92) {
        const rp = (t * 0.58) % 1;
        ctx.strokeStyle = `rgba(180,255,224,${((1 - rp) * 0.62).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.arc(ex, ey, 2 + rp * 11, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Luminous Jade Bi halo
    ctx.globalCompositeOperation = 'lighter';
    const pulse = (0.72 + 0.32 * p2) * (0.90 + 0.10 * Math.sin(t * 3.1));
    const jg = ctx.createRadialGradient(jx, jy, 0.5, jx, jy, 13.5 * pulse);
    jg.addColorStop(0, 'rgba(205,255,236,0.96)');
    jg.addColorStop(0.45, 'rgba(96,238,196,0.52)');
    jg.addColorStop(1, 'rgba(80,210,175,0)');
    ctx.fillStyle = jg;
    ctx.beginPath(); ctx.arc(jx, jy, 13.5 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Physical Jade Bi ring + red silk cord & tassel (fades smoothly as Hero Pixel Jade lifts off!)
    if (fadeHandJade > 0.02) {
      ctx.save();
      ctx.globalAlpha = fadeHandJade;
      ctx.strokeStyle = '#d8483c'; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(jx, jy - 2.6); ctx.stroke();
      ctx.strokeStyle = '#8ef8d2'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.arc(jx, jy, 2.3, 0, Math.PI * 2); ctx.stroke();
      const tw = Math.sin(t * 2.2) * 1.4;
      ctx.strokeStyle = '#ea4c3e'; ctx.lineWidth = 1.05;
      ctx.beginPath(); ctx.moveTo(jx, jy + 2.5); ctx.quadraticCurveTo(jx + tw * 0.5, jy + 5.8, jx + tw, jy + 8.6); ctx.stroke();
      ctx.restore();
    }

    return { jx: jx - x0, jy };
  }

  // Hero Pixel Jade Bi Medallion Close-Up Zoom (localP 0.72 -> 1.00 -> Seamless Zoom into Act 6!)
  _drawHeroPixelJade(ctx, t, jadePos, zoomK) {
    if (zoomK <= 0.005) return;
    // Smoothly darken backdrop slightly around the zooming luminous pixel jade so it becomes the unmistakable focal icon
    const veil = smooth(0.0, 0.58, zoomK) * 0.62;
    ctx.save();
    ctx.fillStyle = `rgba(10, 22, 34, ${veil.toFixed(3)})`;
    ctx.fillRect(0, 0, VW, H);

    // Move smoothly from Cao Zhi's jade hand position to dead-center of viewport, scaling up grandly!
    const moveE = smooth(0.0, 0.55, zoomK);
    const cx = lerp(jadePos.jx, VW * 0.5, moveE);
    const cy = lerp(jadePos.jy, H * 0.48, moveE);
    // Scale from tiny hand pendant (r ~ 2.5) to dramatic pixel close-up (r ~ 28 -> 62 during portal zoom!)
    const R = lerp(3.2, 26.5, smooth(0.0, 0.68, zoomK)) + smooth(0.62, 1.0, zoomK) * 42.0;

    ctx.translate(cx, cy);

    // 1. Emerald-gold radiating pixel aura + orbiting starlight motes
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, 0, R * 0.25, 0, 0, R * 2.35);
    aura.addColorStop(0, `rgba(220,255,238,${(0.75 * smooth(0, 0.3, zoomK)).toFixed(3)})`);
    aura.addColorStop(0.35, `rgba(110,238,198,${(0.45 * smooth(0, 0.35, zoomK)).toFixed(3)})`);
    aura.addColorStop(0.7, `rgba(235,204,118,${(0.20 * smooth(0, 0.4, zoomK)).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(60,150,130,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 0, R * 2.35, 0, Math.PI * 2); ctx.fill();

    // Spiraling pixel fireflies around the jade pendant
    for (let k = 0; k < 22; k++) {
      const ang = (k / 22) * Math.PI * 2 + t * (0.65 + (k % 3) * 0.18);
      const rad = R * (1.15 + 0.55 * Math.sin(t * 1.4 + k * 1.7));
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad * 0.92;
      const al = (0.45 + 0.55 * Math.sin(t * 3.8 + k * 2.1)) * smooth(0.05, 0.35, zoomK);
      ctx.fillStyle = k % 2 === 0
        ? `rgba(182,255,226,${al.toFixed(3)})`
        : `rgba(255,232,162,${al.toFixed(3)})`;
      ctx.fillRect(Math.round(px), Math.round(py), 1.4, 1.4);
    }
    ctx.restore();

    // 2. Top vermilion braided silk cord & auspicious Chinese knot (盘长结)
    const cordAlpha = smooth(0.06, 0.35, zoomK);
    ctx.globalAlpha = cordAlpha;
    const sway = Math.sin(t * 2.0) * R * 0.08;
    ctx.strokeStyle = '#d94538';
    ctx.lineWidth = Math.max(1.2, R * 0.085);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -R * 1.85);
    ctx.lineTo(0, -R * 0.96);
    ctx.stroke();
    // Red knot diamond above Bi disc
    ctx.fillStyle = '#e04c3e';
    ctx.beginPath();
    ctx.moveTo(0, -R * 1.38);
    ctx.lineTo(R * 0.22, -R * 1.16);
    ctx.lineTo(0, -R * 0.94);
    ctx.lineTo(-R * 0.22, -R * 1.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5d27a';
    ctx.beginPath(); ctx.arc(0, -R * 1.16, Math.max(1, R * 0.08), 0, Math.PI * 2); ctx.fill();

    // Flowing bottom vermilion silk tassels swaying below the Jade Bi
    for (let s = -2; s <= 2; s++) {
      ctx.strokeStyle = s % 2 === 0 ? '#e64d3f' : '#c8342a';
      ctx.lineWidth = Math.max(0.9, R * 0.06);
      ctx.beginPath();
      ctx.moveTo(s * R * 0.05, R * 0.96);
      ctx.quadraticCurveTo(s * R * 0.14 + sway * 0.6, R * 1.45, s * R * 0.20 + sway * 1.35, R * 1.98);
      ctx.stroke();
    }
    // Gold bead collar for tassel
    ctx.fillStyle = '#f2cc72';
    ctx.beginPath(); ctx.arc(0, R * 0.98, Math.max(1.2, R * 0.11), 0, Math.PI * 2); ctx.fill();

    // 3. Carved Six-Dynasties Celadon-Emerald Jade Bi Disc (玉璧)
    ctx.globalAlpha = 1.0;
    const innerR = R * 0.34;
    const midR = R * 0.67;
    const ringThick = R - innerR;

    // Outer jade body gradient with subtle specular luster sweeping across the disc
    const shimmerAng = t * 1.25;
    const jGrad = ctx.createLinearGradient(
      -Math.cos(shimmerAng) * R, -Math.sin(shimmerAng) * R,
      Math.cos(shimmerAng) * R, Math.sin(shimmerAng) * R
    );
    jGrad.addColorStop(0.0, '#4bb89c');
    jGrad.addColorStop(0.32, '#86ebd0');
    jGrad.addColorStop(0.50, '#dcfff4');
    jGrad.addColorStop(0.70, '#72d9be');
    jGrad.addColorStop(1.0, '#3a9b84');

    ctx.strokeStyle = jGrad;
    ctx.lineWidth = ringThick;
    ctx.beginPath();
    ctx.arc(0, 0, midR, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp outer & inner gold-jade bevel rims
    ctx.strokeStyle = 'rgba(240,255,248,0.85)';
    ctx.lineWidth = Math.max(0.8, R * 0.055);
    ctx.beginPath(); ctx.arc(0, 0, R - ctx.lineWidth * 0.5, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = 'rgba(246,214,132,0.88)';
    ctx.lineWidth = Math.max(0.7, R * 0.045);
    ctx.beginPath(); ctx.arc(0, 0, innerR + ctx.lineWidth * 0.5, 0, Math.PI * 2); ctx.stroke();

    // Carved archaic cloud-scroll grain dots (谷纹玉璧) rotating imperceptibly with jade luster
    if (R > 8) {
      ctx.fillStyle = 'rgba(225,255,244,0.72)';
      const dots = 12;
      for (let k = 0; k < dots; k++) {
        const a = (k / dots) * Math.PI * 2 + t * 0.14;
        const gx = Math.cos(a) * midR;
        const gy = Math.sin(a) * midR;
        ctx.beginPath(); ctx.arc(gx, gy, Math.max(0.8, R * 0.055), 0, Math.PI * 2); ctx.fill();
      }
    }

    // Center luminous golden-silk core portal preview inside the Jade Bi hole as it zooms toward Act 6!
    const coreGlow = smooth(0.45, 0.95, zoomK);
    if (coreGlow > 0.01) {
      const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, innerR * 1.15);
      cg.addColorStop(0, `rgba(250,242,220,${(coreGlow * 0.95).toFixed(3)})`);
      cg.addColorStop(0.7, `rgba(232,196,120,${(coreGlow * 0.65).toFixed(3)})`);
      cg.addColorStop(1, 'rgba(130,235,205,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(0, 0, innerR * 1.15, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }

  renderFrame(elapsed, localP) {
    // Compact Narrative Arc:
    // [0.00..0.10] Entry settle at Encounter shore
    // [0.10..0.44] 相遇 (Encounter: Cao Zhi + Canopy + Horses -> Luo Shen gliding on ripples)
    // [0.44..0.72] 赠玉佩 (Peach Grove + Butterflies + Cao Zhi offering Jade Bi + Glowing Filament to Luo Shen)
    // [0.72..1.00] 像素玉佩特写放大 (Hero Pixel Jade Bi zooms to center -> Seamless zoom into Act 6!)
    const navP = clamp01((localP - 0.07) / 0.58);
    const camX = lerp(188, 636, navP);
    const zoomK = smooth(0.64, 0.88, localP);
    const x0 = Math.floor(camX);
    const frac = camX - x0;
    this.viewCenter = camX + VW * 0.5;

    // 1. Base procedural landscape + river + sun shimmer
    this._basePass(camX, x0, frac, elapsed);

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, -x0, 0);

    // 2. Encounter & Jade Exchange narrative choreography
    const p1 = smooth(250, 385, this.viewCenter);
    const p2 = smooth(610, 745, this.viewCenter);
    const arcProg = smooth(635, 748, this.viewCenter);
    const ls1X = lerp(452, 418, p1);
    const ls1Y = lerp(130, 121, p1) * SCALE_Y;
    const ls1Alpha = lerp(0.38, 1.0, p1);

    // Sky geese
    this._drawGeese(ctx, elapsed, x0);

    // Golden ripples beneath Luo Shen's feet (凌波微步)
    if (this._inView(ls1X, 26, x0)) {
      for (let k = 0; k < 2; k++) {
        const ru = (elapsed * 0.44 + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(248,236,184,${((1 - ru) * 0.45 * ls1Alpha).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.ellipse(ls1X, ls1Y + 2, 5 + ru * 18, 1.5 + ru * 4.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Lotuses
    for (const lt of LOTUSES) this._drawLotus(ctx, lt, elapsed, x0);

    // Ch1 Encounter Shore: Willow, 3 Horses, Canopy Attendants, Cao Zhi, Orchids
    this._drawWillow(ctx, 198, landTop(198) + 2, 0.86, 1, elapsed, x0);
    this._drawHorse(ctx, 210, landTop(210) + 1, 1, 0.72, 'white', true, elapsed, 11, x0);
    this._drawHorse(ctx, 228, landTop(228) + 2, -1, 0.70, 'chestnut', true, elapsed, 23, x0);
    this._drawHorse(ctx, 244, landTop(244) + 1, 1, 0.72, 'dark', false, elapsed, 37, x0);
    this._drawCaoZhi(ctx, 268, landTop(268) + 1, 1, 0.68, elapsed, { attendant: true, canopy: true, robe: '#4a5a52', trim: '#b87644' }, x0);
    this._drawCaoZhi(ctx, 284, landTop(284) + 1, 1, 0.66, elapsed, { attendant: true, robe: '#524e42', trim: '#a86442' }, x0);
    this._drawCaoZhi(ctx, 304, landTop(304) + 1, 1, 0.84, elapsed, { pose: 'stand', robe: '#3d526e', trim: '#cc4e3e' }, x0);
    this._drawOrchid(ctx, 318, landTop(318) + 1, 0.78, 73, elapsed, x0);

    // Ch2 Jade Exchange Shore: Peach Blossom Grove, Butterflies, Attendant, Cao Zhi offering Jade Bi
    this._drawPeachTree(ctx, 602, landTop(602) + 2, 0.86, 101, elapsed, x0);
    this._drawPeachTree(ctx, 650, landTop(650) + 2, 0.78, 211, elapsed, x0);
    this._drawOrchid(ctx, 628, landTop(628) + 1, 0.85, 29, elapsed, x0);
    this._drawOrchid(ctx, 678, landTop(678) + 1, 0.78, 47, elapsed, x0);
    this._drawCaoZhi(ctx, 666, landTop(666) + 1, 1, 0.68, elapsed, { attendant: true, robe: '#5a5040', trim: '#c27a44' }, x0);
    this._drawCaoZhi(ctx, 696, landTop(696) + 1, 1, 0.85, elapsed, { pose: 'jade', armExt: p2, robe: '#475c76', trim: '#d65242' }, x0);
    this._drawButterflies(ctx, elapsed, x0);

    // Foreground Luo Shen (Encounter + Jade Exchange)
    this._drawLuoShen(ctx, ls1X, ls1Y, -1, 0.88, elapsed, { alpha: ls1Alpha, halo: true }, x0);
    this._drawLuoShen(ctx, 804, 123 * SCALE_Y, -1, 0.88, elapsed, { halo: true, armPose: 'offer' }, x0);

    // Luminous Jade Bi & Flowing Silk Filament across Luo River
    const jadePos = this._drawJadeExchange(ctx, elapsed, x0, p2, arcProg, 1 - smooth(0.0, 0.22, zoomK)) || { jx: VW * 0.42, jy: H * 0.56 };

    // Floating warm pollen / jade firefly motes
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 24; k++) {
      const mx = x0 + ((h2(k, 811) * VW + elapsed * (4 + (k % 4) * 1.8)) % VW);
      const my = (20 + h2(k, 817) * 90) + Math.sin(elapsed * 1.5 + k) * 4;
      const al = 0.35 + 0.55 * Math.sin(elapsed * 2.6 + k * 1.9);
      ctx.fillStyle = k % 3 === 0 ? `rgba(170,255,222,${al.toFixed(2)})` : `rgba(255,232,168,${al.toFixed(2)})`;
      ctx.fillRect(Math.floor(mx), Math.floor(my), 1, 1);
    }

    ctx.restore();

    // 3. Climax Pixel Jade Bi Zoom-In (centers & expands cleanly before Act 5 -> Act 6 portal zoom!)
    this._drawHeroPixelJade(ctx, elapsed, jadePos, zoomK);

    return zoomK;
  }
}
