/**
 * Muybridge Dot-Matrix & Video Dot-Field Engine
 *
 * 严格遵循品牌手册第 04 页（Construction）与第 14 页（Dot field）规范：
 * - 网格采样：默认 110 × 72（比例 160 : 105）
 * - Rec.709 亮度采样：(0.2126R + 0.7152G + 0.0722B) / 255
 * - 主体圆点：v > cut (默认 0.55)，半径 0.10–0.32 cell，不透明度 0.95
 * - 放映机浮尘场点：v <= cut 且 field 开启，半径 0.045–0.075 cell，不透明度 0.22
 * - 柔光：同画布在底层模糊 0.45 cell、不透明度 0.90，再叠加清晰圆点
 * - 11 帧麦布里奇奔马以 12 fps（zoopraxiscope 速度）循环播放
 */

import { BRAND, REDUCED_MOTION } from './config.js';

export const PLATE_COUNT = 11;
export const PLATE_W = 160;
export const PLATE_H = 105;
export const DEFAULT_COLS = 110;
export const DEFAULT_CUT = 0.55;
export const GALLOP_FPS = 12;

let cachedPlatesPromise = null;
const sampleScratch = document.createElement('canvas');
const sampleCtx = sampleScratch.getContext('2d', { willReadFrequently: true });

export function loadMuybridgePlates(url = BRAND.platesUrl) {
  if (!cachedPlatesPromise) {
    cachedPlatesPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = url;
    });
  }
  return cachedPlatesPromise;
}

/**
 * Sample any image, canvas, or video into a normalized luminance/darkness grid.
 */
export function sampleSource(source, cols = DEFAULT_COLS, opts = {}) {
  const {
    sx = 0,
    sy = 0,
    sw = source.videoWidth || source.naturalWidth || source.width,
    sh = source.videoHeight || source.naturalHeight || source.height,
    invert = true,
  } = opts;

  const safeCols = Math.max(16, Math.min(200, Math.round(cols)));
  const rows = Math.max(10, Math.round((safeCols * sh) / Math.max(1, sw)));

  sampleScratch.width = safeCols;
  sampleScratch.height = rows;
  sampleCtx.clearRect(0, 0, safeCols, rows);
  sampleCtx.drawImage(source, sx, sy, sw, sh, 0, 0, safeCols, rows);

  const imgData = sampleCtx.getImageData(0, 0, safeCols, rows).data;
  const values = new Float32Array(safeCols * rows);

  for (let i = 0, p = 0; i < values.length; i++, p += 4) {
    const lum = (0.2126 * imgData[p] + 0.7152 * imgData[p + 1] + 0.0722 * imgData[p + 2]) / 255;
    values[i] = invert ? 1 - lum : lum;
  }

  return { cols: safeCols, rows, values };
}

/**
 * Sample a specific Muybridge plate (0-indexed: 0..10; Plate 6 is index 5).
 */
export function samplePlate(platesImg, plateIndex = 5, cols = DEFAULT_COLS) {
  const idx = ((plateIndex % PLATE_COUNT) + PLATE_COUNT) % PLATE_COUNT;
  return sampleSource(platesImg, cols, {
    sx: idx * PLATE_W,
    sy: 0,
    sw: PLATE_W,
    sh: PLATE_H,
    invert: true,
  });
}

/**
 * Convert sampled grid into dot primitives.
 */
export function computeDots(grid, opts = {}) {
  const {
    cut = DEFAULT_CUT,
    field = true,
    solid = false,
  } = opts;

  const { cols, rows, values } = grid;
  const dots = [];

  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const v = values[rowOff + c];
      if (v > cut) {
        const radius = solid
          ? 0.62
          : 0.10 + 0.22 * Math.min(1, (v - cut) / 0.35);
        dots.push({
          x: c + 0.5,
          y: r + 0.5,
          r: radius,
          a: solid ? 1.0 : 0.95,
          subject: true,
        });
      } else if (field && !solid) {
        const radius = v > cut - 0.2 ? 0.075 : 0.045;
        dots.push({
          x: c + 0.5,
          y: r + 0.5,
          r: radius,
          a: 0.22,
          subject: false,
        });
      }
    }
  }
  return dots;
}

/**
 * Render a sampled grid onto a target HTMLCanvasElement with HiDPI, optional glow, grid, solid/outline misuse modes.
 */
export function renderDotCanvas(canvas, grid, opts = {}) {
  const {
    color = '#fff8ec',
    cut = DEFAULT_CUT,
    field = true,
    glow = true,
    showGrid = false,
    solid = false,
    outline = false,
    gridColor = 'rgba(180, 71, 47, 0.35)',
    logicalWidth = null,
    logicalHeight = null,
  } = opts;

  const { cols, rows } = grid;
  const rect = canvas.getBoundingClientRect();
  const cssW = logicalWidth || Math.max(1, Math.round(rect.width)) || 640;
  const cssH = logicalHeight || Math.max(1, Math.round(rect.height || (cssW * rows) / cols));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const pxW = Math.max(1, Math.round(cssW * dpr));
  const pxH = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, pxW, pxH);

  // Fit cols x rows centered cleanly inside canvas
  const cell = Math.min(pxW / cols, pxH / rows);
  const drawW = cell * cols;
  const drawH = cell * rows;
  const offX = (pxW - drawW) * 0.5;
  const offY = (pxH - drawH) * 0.5;

  const dots = computeDots(grid, { cut, field, solid });

  // Draw dots onto offscreen buffer first so glow can blur it once cleanly
  const buf = document.createElement('canvas');
  buf.width = pxW;
  buf.height = pxH;
  const bctx = buf.getContext('2d');
  bctx.fillStyle = color;
  bctx.strokeStyle = color;

  const lineW = Math.max(1, cell * 0.14);
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const cx = offX + d.x * cell;
    const cy = offY + d.y * cell;
    const rad = Math.max(0.45, d.r * cell);
    bctx.globalAlpha = d.a;
    bctx.beginPath();
    bctx.arc(cx, cy, rad, 0, Math.PI * 2);
    if (outline) {
      bctx.lineWidth = lineW;
      bctx.stroke();
    } else {
      bctx.fill();
    }
  }

  // Optional grid overlay underneath dots (Construction page)
  if (showGrid) {
    ctx.save();
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = Math.max(0.75, dpr * 0.55);
    ctx.beginPath();
    for (let c = 0; c <= cols; c++) {
      const x = Math.round(offX + c * cell) + 0.5;
      ctx.moveTo(x, offY);
      ctx.lineTo(x, offY + drawH);
    }
    for (let r = 0; r <= rows; r++) {
      const y = Math.round(offY + r * cell) + 0.5;
      ctx.moveTo(offX, y);
      ctx.lineTo(offX + drawW, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Glow pass (same drawing blurred once at 0.45 * cell, 90% alpha)
  if (glow && !solid && !outline) {
    ctx.save();
    const blurPx = Math.max(0.6, 0.45 * cell);
    ctx.filter = `blur(${blurPx.toFixed(2)}px)`;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(buf, 0, 0);
    ctx.restore();
  }

  // Crisp top pass
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.drawImage(buf, 0, 0);
  ctx.restore();
}

/**
 * Export clean, minimal vector SVG matching the current dot-matrix state.
 */
export function exportDotSvg(grid, opts = {}) {
  const {
    color = '#2b2b29',
    cut = DEFAULT_CUT,
    field = true,
    background = null,
    title = 'Dot-matrix mark',
  } = opts;

  const { cols, rows } = grid;
  const dots = computeDots(grid, { cut, field, solid: false });
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols} ${rows}" fill="${color}" role="img" aria-label="${title}">`,
  ];

  if (background) {
    parts.push(`  <rect width="${cols}" height="${rows}" fill="${background}" />`);
  }

  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const cx = d.x.toFixed(2);
    const cy = d.y.toFixed(2);
    const r = d.r.toFixed(3);
    if (d.a >= 0.9) {
      parts.push(`  <circle cx="${cx}" cy="${cy}" r="${r}" />`);
    } else {
      parts.push(`  <circle cx="${cx}" cy="${cy}" r="${r}" opacity="${d.a.toFixed(2)}" />`);
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}

/**
 * Animated 11-plate Muybridge dot-matrix controller (pre-rendered offscreen frame cache for zero-jank 12 fps playback).
 */
export function createGallopingHorse(canvas, initialOpts = {}) {
  const opts = {
    src: BRAND.platesUrl,
    frameCount: PLATE_COUNT,
    frameWidth: PLATE_W,
    frameHeight: PLATE_H,
    fps: GALLOP_FPS,
    cols: DEFAULT_COLS,
    cut: DEFAULT_CUT,
    invert: true,
    color: '#fff8ec',
    field: true,
    glow: true,
    playing: !REDUCED_MOTION(),
    initialPlate: 5, // Plate 6 (0-indexed 5)
    onPlateChange: null,
    ...initialOpts,
  };

  let platesImg = null;
  let frameBuffers = [];
  let currentPlate = opts.initialPlate % opts.frameCount;
  let playing = Boolean(opts.playing);
  let destroyed = false;
  let rafId = 0;
  let lastTick = 0;
  let lastW = 0;
  let lastH = 0;

  function buildCache() {
    if (!platesImg || destroyed) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width)) || 640;
    const cssH = Math.max(1, Math.round(rect.height || (cssW * opts.frameHeight) / opts.frameWidth));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    if (pxW <= 1 || pxH <= 1) return;

    lastW = pxW;
    lastH = pxH;
    canvas.width = pxW;
    canvas.height = pxH;

    frameBuffers = [];
    for (let i = 0; i < opts.frameCount; i++) {
      const off = document.createElement('canvas');
      off.width = pxW;
      off.height = pxH;
      const grid = sampleSource(platesImg, opts.cols, {
        sx: i * opts.frameWidth,
        sy: 0,
        sw: opts.frameWidth,
        sh: opts.frameHeight,
        invert: opts.invert,
      });
      renderDotCanvas(off, grid, {
        color: opts.color,
        cut: opts.cut,
        field: opts.field,
        glow: opts.glow,
        logicalWidth: cssW,
        logicalHeight: cssH,
      });
      frameBuffers.push(off);
    }
    paint(currentPlate);
  }

  function paint(index) {
    if (!frameBuffers.length || destroyed) return;
    const i = ((index % opts.frameCount) + opts.frameCount) % opts.frameCount;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frameBuffers[i], 0, 0);
  }

  function loop(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(loop);
    if (!playing || !frameBuffers.length) return;
    if (now - lastTick >= 1000 / opts.fps) {
      lastTick = now;
      currentPlate = (currentPlate + 1) % opts.frameCount;
      paint(currentPlate);
      if (opts.onPlateChange) opts.onPlateChange(currentPlate);
    }
  }

  const ro = new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.round(Math.max(1, rect.width) * dpr);
    const pxH = Math.round(Math.max(1, rect.height) * dpr);
    if (Math.abs(pxW - lastW) > 4 || Math.abs(pxH - lastH) > 4) {
      buildCache();
    }
  });
  ro.observe(canvas);

  const imgPromise = opts.src === BRAND.platesUrl
    ? loadMuybridgePlates(opts.src)
    : new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = opts.src;
      });

  imgPromise
    .then((img) => {
      if (destroyed) return;
      platesImg = img;
      buildCache();
      if (opts.onPlateChange) opts.onPlateChange(currentPlate);
      lastTick = performance.now();
      rafId = requestAnimationFrame(loop);
    })
    .catch((err) => {
      console.error('Failed to load spritesheet plates:', err);
    });

  return {
    setPlaying(next) {
      playing = Boolean(next) && !REDUCED_MOTION();
      if (playing) lastTick = performance.now();
    },
    isPlaying() {
      return playing;
    },
    setPlate(idx) {
      currentPlate = ((idx % opts.frameCount) + opts.frameCount) % opts.frameCount;
      paint(currentPlate);
      if (opts.onPlateChange) opts.onPlateChange(currentPlate);
    },
    getPlate() {
      return currentPlate;
    },
    setOptions(patch) {
      Object.assign(opts, patch);
      buildCache();
    },
    getSvg(overrideOpts = {}) {
      if (!platesImg) return '';
      const grid = sampleSource(platesImg, overrideOpts.cols || opts.cols, {
        sx: currentPlate * opts.frameWidth,
        sy: 0,
        sw: opts.frameWidth,
        sh: opts.frameHeight,
        invert: opts.invert,
      });
      return exportDotSvg(grid, {
        color: overrideOpts.color || opts.color,
        cut: overrideOpts.cut ?? opts.cut,
        field: overrideOpts.field ?? opts.field,
        title: `Dot-matrix frame ${String(currentPlate + 1).padStart(2, '0')}`,
      });
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      frameBuffers = [];
    },
  };
}

/**
 * Universal Hero Dot-Matrix Controller supporting:
 * - type: 'spritesheet' (default Muybridge 11-plate horse or custom horizontal strip)
 * - type: 'image'       (any single PNG/WebP/JPG silhouette or photo)
 * - type: 'video'       (any short looping MP4/WebM converted live at `fps` into glowing dots)
 */
export function createHeroDotMedia(canvas, heroConfig = {}, extraOpts = {}) {
  const cfg = {
    type: 'spritesheet',
    src: BRAND.platesUrl,
    frameCount: PLATE_COUNT,
    frameWidth: PLATE_W,
    frameHeight: PLATE_H,
    fps: GALLOP_FPS,
    cols: DEFAULT_COLS,
    cut: DEFAULT_CUT,
    invert: true,
    color: '#fff8ec',
    field: true,
    glow: true,
    playing: !REDUCED_MOTION(),
    ...heroConfig,
    ...extraOpts,
  };

  if (cfg.type === 'spritesheet') {
    if (cfg.frameWidth && cfg.frameHeight) {
      canvas.style.aspectRatio = `${cfg.frameWidth} / ${cfg.frameHeight}`;
    }
    return createGallopingHorse(canvas, cfg);
  }

  if (cfg.type === 'image') {
    let destroyed = false;
    let loadedImg = null;

    function draw() {
      if (!loadedImg || destroyed) return;
      const grid = sampleSource(loadedImg, cfg.cols, { invert: cfg.invert });
      renderDotCanvas(canvas, grid, {
        color: cfg.color,
        cut: cfg.cut,
        field: cfg.field,
        glow: cfg.glow,
      });
    }

    const ro = new ResizeObserver(draw);
    ro.observe(canvas);

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (destroyed) return;
      loadedImg = img;
      if (img.naturalWidth && img.naturalHeight) {
        canvas.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
      }
      draw();
    };
    img.src = cfg.src;

    return {
      setPlaying() {},
      isPlaying: () => false,
      destroy() {
        destroyed = true;
        ro.disconnect();
      },
    };
  }

  // type === 'video'
  let destroyed = false;
  let playing = Boolean(cfg.playing);
  let rafId = 0;
  let lastTick = 0;

  const video = document.createElement('video');
  video.src = cfg.src;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';

  function sampleAndDraw() {
    if (destroyed || video.readyState < 2) return;
    const grid = sampleSource(video, cfg.cols, { invert: cfg.invert });
    renderDotCanvas(canvas, grid, {
      color: cfg.color,
      cut: cfg.cut,
      field: cfg.field,
      glow: cfg.glow,
    });
  }

  function loop(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(loop);
    if (!playing || video.readyState < 2) return;
    if (now - lastTick >= 1000 / cfg.fps) {
      lastTick = now;
      sampleAndDraw();
    }
  }

  video.addEventListener('loadedmetadata', () => {
    if (video.videoWidth && video.videoHeight) {
      canvas.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    }
  });
  video.addEventListener('loadeddata', () => {
    sampleAndDraw();
    if (playing) video.play().catch(() => {});
  });

  const ro = new ResizeObserver(sampleAndDraw);
  ro.observe(canvas);
  rafId = requestAnimationFrame(loop);

  return {
    setPlaying(next) {
      playing = Boolean(next) && !REDUCED_MOTION();
      if (playing) {
        lastTick = performance.now();
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    },
    isPlaying: () => playing,
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
  };
}
