/**
 * 18-Page Interactive Films Brand Guidelines Engine
 *
 * 完整复刻 /films/brand 的全部 18 页交互式活体品牌手册：
 * - 左侧固定目录（实时关键词搜索 + 章节展开折叠 + IntersectionObserver 滚动高亮 + Copy mark SVG）
 * - 顶部吸顶导航栏（面包屑 + p. XX / 18 翻页器 + Sunset 进度条）
 * - 18 张圆角纸页卡片及所有实时可交互组件（Logomark 调帧/奔跑、Construction 列数/网格/浮尘、
 *   Wordmark、8 张 Misuse 禁用反例、Typography 试打面板、Labels 拼装与磨砂药丸、Palette 复制色板、
 *   WCAG 2.2 实时对比度、The block 悬停播放、Dot field 任意视频帧转点阵 SVG、Imagery 分屏模糊滑杆、
 *   In use 原生灯箱与 Credits）
 */

import { BRAND, FILMS, REDUCED_MOTION } from './config.js';
import {
  PLATE_COUNT,
  DEFAULT_COLS,
  DEFAULT_CUT,
  GALLOP_FPS,
  loadMuybridgePlates,
  samplePlate,
  sampleSource,
  renderDotCanvas,
  exportDotSvg,
  createGallopingHorse,
} from './dot-matrix.js';
import { renderFilmFrame, getFilmStillUrl } from './film-synth.js';

document.title = BRAND.guideTitle;

const pad2 = (n) => String(n).padStart(2, '0');

async function copyText(text, btn, defaultLabel) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (btn) {
      btn.textContent = 'Copied ✓';
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(() => {
        btn.textContent = defaultLabel;
      }, 1400);
    }
  } catch {
    if (btn) btn.textContent = 'Copy failed';
  }
}

/* ============================================================================
   Chapter & 18-Page Metadata Schema (for TOC, Search, Breadcrumb, Stepper)
   ============================================================================ */
const CHAPTERS = [
  {
    code: '00',
    title: 'Cover',
    pages: [
      { id: 'cover', num: 1, title: 'Cover', sub: 'Brand guidelines', keywords: 'cover overview horse muybridge sunset' },
    ],
  },
  {
    code: '01',
    title: 'Mark',
    pages: [
      { id: 'chapter-01', num: 2, title: '01 Mark', sub: 'Chapter opener', keywords: 'mark logo plate 6' },
      { id: 'logomark', num: 3, title: 'Logomark', sub: 'The horse in dots', keywords: 'logomark horse dots gallop 12fps plate svg' },
      { id: 'construction', num: 4, title: 'Construction', sub: 'Grid, dots, glow', keywords: 'construction grid columns 110 72 field dots glow blur cut 0.55' },
      { id: 'wordmark', num: 5, title: 'Wordmark', sub: `${BRAND.name}, ${BRAND.role}`, keywords: 'wordmark lockup filmmaker geist mono' },
      { id: 'misuse', num: 6, title: 'Misuse', sub: 'What not to do', keywords: 'misuse rules stretch rotate flip recolour fill outline shadow busy' },
    ],
  },
  {
    code: '02',
    title: 'Type & Colour',
    pages: [
      { id: 'chapter-02', num: 7, title: '02 Type & Colour', sub: 'Chapter opener', keywords: 'type typography colour color' },
      { id: 'typography', num: 8, title: 'Typography', sub: 'Geist and Geist Mono', keywords: 'typography geist mono font scale tracking lowercase capitals' },
      { id: 'labels', num: 9, title: 'Labels', sub: 'Place · song', keywords: 'labels chip leader hairline glass pills controls' },
      { id: 'palette', num: 10, title: 'Colour palette', sub: 'Paper, ink, one sunset', keywords: 'palette paper ink dot sunset hex f3f3f1 2b2b29 fff8ec 8c6a43' },
      { id: 'pairings', num: 11, title: 'Pairings', sub: 'Accessibility', keywords: 'pairings accessibility wcag contrast ratio aa aaa' },
    ],
  },
  {
    code: '03',
    title: 'Films',
    pages: [
      { id: 'chapter-03', num: 12, title: '03 Films', sub: 'Chapter opener', keywords: 'films blocks frames time' },
      { id: 'block', num: 13, title: 'The block', sub: 'A block of time', keywords: 'block 3d slit-scan cube glow hover continuous shot' },
      { id: 'dot-field', num: 14, title: 'Dot field', sub: 'Any frame, in the horse’s dots', keywords: 'dot field video halftone frame svg generator threshold' },
      { id: 'imagery', num: 15, title: 'Imagery', sub: 'Only real frames', keywords: 'imagery split slider blur ground frame do avoid photography' },
    ],
  },
  {
    code: '04',
    title: 'In use',
    pages: [
      { id: 'chapter-04', num: 16, title: '04 In use', sub: 'Chapter opener', keywords: 'in use applications credits' },
      { id: 'in-use', num: 17, title: 'In use', sub: 'Where it lives', keywords: 'in use live site deck blender card lightbox' },
      { id: 'credits', num: 18, title: 'Credits', sub: 'Who made what', keywords: 'credits muybridge 1878 public domain palo alto' },
    ],
  },
];

const ALL_PAGES = CHAPTERS.flatMap((ch) =>
  ch.pages.map((p) => ({ ...p, chapterCode: ch.code, chapterTitle: ch.title }))
);

/* ============================================================================
   Sidebar Branding, Mini Horse & Copy Mark SVG
   ============================================================================ */
document.getElementById('sidebar-brand-name').textContent = BRAND.brandTag;
document.getElementById('sidebar-version').textContent = BRAND.version;
document.getElementById('sidebar-films-link').href = BRAND.filmsHref;
document.getElementById('sidebar-work-link').href = BRAND.backHref;
document.getElementById('sidebar-colophon').textContent = `${BRAND.creditLine}`;

const platesPromise = loadMuybridgePlates();

platesPromise.then((platesImg) => {
  const miniCanvas = document.getElementById('sidebar-mini-horse');
  const grid = samplePlate(platesImg, 5, 44);
  renderDotCanvas(miniCanvas, grid, {
    color: '#2b2b29',
    field: false,
    glow: false,
    logicalWidth: 34,
    logicalHeight: 22,
  });
});

const copyMarkBtn = document.getElementById('copy-mark-svg');
copyMarkBtn.addEventListener('click', async () => {
  const platesImg = await platesPromise;
  const grid = samplePlate(platesImg, 5, DEFAULT_COLS);
  const svg = exportDotSvg(grid, {
    color: '#2b2b29',
    field: false,
    title: 'The Horse in Motion — Plate 06',
  });
  copyText(svg, copyMarkBtn, 'Copy mark SVG');
});

/* ============================================================================
   Sheet Helper Builders
   ============================================================================ */
function makeFooterHtml(sub, pageNum) {
  const pct = (pageNum / ALL_PAGES.length) * 100;
  return `
    <footer class="sheet-footer">
      <span>${sub}</span>
      <div class="footer-right">
        <div class="footer-bar"><div class="footer-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
        <span class="page-pill">p. ${pad2(pageNum)}</span>
      </div>
    </footer>
  `;
}

function makeStandardSheet({ id, num, title, sub, notes, hint, bodyHtml }) {
  const sec = document.createElement('section');
  sec.id = id;
  sec.className = 'sheet';
  sec.dataset.pageIndex = String(num - 1);
  sec.innerHTML = `
    <header class="sheet-header">
      <div>
        <h2 class="sheet-title">${title}</h2>
        <p class="sheet-sub">${sub}</p>
      </div>
      <div class="sheet-stamp">
        <div>Created ${BRAND.createdLabel}</div>
        <div>From the live site</div>
      </div>
    </header>
    <div class="page-grid">
      <aside class="note-rail">
        <span class="note-kicker"><span class="note-dot"></span>NOTE</span>
        ${notes.map((p) => `<p>${p}</p>`).join('')}
        ${hint ? `<div class="hint-box">${hint}</div>` : ''}
      </aside>
      <div class="demo-col">${bodyHtml}</div>
    </div>
    ${makeFooterHtml(sub, num)}
  `;
  return sec;
}

/* ============================================================================
   Build All 18 Sheets into #sheets-stack
   ============================================================================ */
const stack = document.getElementById('sheets-stack');
const filmStills = FILMS.map((f) => getFilmStillUrl(f, 640, 360));

// p. 01 — Cover
{
  const s = document.createElement('section');
  s.id = 'cover';
  s.className = 'sheet cover-sheet ground-sunset';
  s.dataset.pageIndex = '0';
  s.innerHTML = `
    <div class="cover-bar">
      <span>${BRAND.brandTag}</span>
      <span>brand guidelines &middot; ${BRAND.year}</span>
    </div>
    <div>
      <h1 class="cover-title">Brand guidelines</h1>
    </div>
    <div class="cover-horse-wrap">
      <canvas id="cover-horse" class="cover-horse-canvas" role="img" aria-label="Animated Muybridge dot-matrix horse"></canvas>
      <div id="cover-caption" class="cover-caption">plate 06 / 11 &middot; the horse in motion &middot; eadweard muybridge &middot; palo alto, 1878</div>
    </div>
    <nav class="contents-grid" aria-label="Chapters">
      <a class="contents-card" href="#chapter-01"><span class="contents-card-num">01 &middot; p. 02</span><span class="contents-card-title">Mark</span></a>
      <a class="contents-card" href="#chapter-02"><span class="contents-card-num">02 &middot; p. 07</span><span class="contents-card-title">Type &amp; Colour</span></a>
      <a class="contents-card" href="#chapter-03"><span class="contents-card-num">03 &middot; p. 12</span><span class="contents-card-title">Films</span></a>
      <a class="contents-card" href="#chapter-04"><span class="contents-card-num">04 &middot; p. 16</span><span class="contents-card-title">In use</span></a>
    </nav>
    ${makeFooterHtml('Brand guidelines', 1)}
  `;
  stack.appendChild(s);

  const captionEl = s.querySelector('#cover-caption');
  createGallopingHorse(s.querySelector('#cover-horse'), {
    cols: 110,
    color: '#fff8ec',
    field: true,
    glow: true,
    playing: !REDUCED_MOTION(),
    initialPlate: 5,
    onPlateChange(idx) {
      captionEl.textContent = `plate ${pad2(idx + 1)} / 11 · the horse in motion · eadweard muybridge · palo alto, 1878`;
    },
  });
}

// p. 02 — Chapter 01 Mark
{
  const s = document.createElement('section');
  s.id = 'chapter-01';
  s.className = 'sheet chapter-sheet ground-sunset';
  s.dataset.pageIndex = '1';
  s.innerHTML = `
    <canvas id="ch01-horse" class="chapter-bg-horse" aria-hidden="true"></canvas>
    <div>
      <div class="chapter-meta">Chapter 01</div>
      <h2 class="chapter-heading">01 Mark</h2>
      <p class="chapter-lead">Plate 6 of The Horse in Motion, drawn in dots. The first film ever made, held still in one stride.</p>
    </div>
    <div class="chapter-chips">
      <a class="jump-chip" href="#logomark">03 Logomark</a>
      <a class="jump-chip" href="#construction">04 Construction</a>
      <a class="jump-chip" href="#wordmark">05 Wordmark</a>
      <a class="jump-chip" href="#misuse">06 Misuse</a>
    </div>
    ${makeFooterHtml('01 Mark', 2)}
  `;
  stack.appendChild(s);
  createGallopingHorse(s.querySelector('#ch01-horse'), {
    cols: 96,
    color: '#fff8ec',
    field: true,
    glow: true,
    playing: !REDUCED_MOTION(),
    initialPlate: 5,
  });
}

// p. 03 — Logomark
{
  const s = makeStandardSheet({
    id: 'logomark',
    num: 3,
    title: 'Logomark',
    sub: 'The horse in dots',
    notes: [
      'In 1878 on Leland Stanford’s farm in Palo Alto, Eadweard Muybridge photographed a running horse in 11 frames — the first time motion was caught and played back.',
      'The mark is Plate 6 (full stride). On the live site all 11 plates run at 12 fps, the speed of a zoopraxiscope; everywhere else it holds still.',
    ],
    hint: 'Switch grounds, scrub all 11 plates, press Gallop, or export the current stride as SVG.',
    bodyHtml: `
      <div id="lm-stage" class="stage-box" data-ground="sunset">
        <canvas id="lm-canvas" class="specimen-canvas"></canvas>
        <div id="lm-caption" class="ctrl-label" style="color:inherit;opacity:0.82;">plate 06 / 11</div>
      </div>
      <div class="controls-bar">
        <div class="ctrl-group">
          <span class="ctrl-label">Ground</span>
          <div class="seg-group" id="lm-grounds">
            <button type="button" class="seg-btn" data-g="sunset" aria-pressed="true">Sunset</button>
            <button type="button" class="seg-btn" data-g="ink" aria-pressed="false">Ink</button>
            <button type="button" class="seg-btn" data-g="paper" aria-pressed="false">Paper</button>
          </div>
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Plate</span>
          <input id="lm-plate" class="range-input" type="range" min="1" max="11" value="6" aria-label="Plate number" />
        </div>
        <button id="lm-gallop" type="button" class="tool-btn" aria-pressed="false">Gallop</button>
        <button id="lm-reset" type="button" class="tool-btn">Back to plate 06</button>
        <button id="lm-svg" type="button" class="tool-btn is-primary">Copy SVG</button>
      </div>
    `,
  });
  stack.appendChild(s);

  const stage = s.querySelector('#lm-stage');
  const canvas = s.querySelector('#lm-canvas');
  const caption = s.querySelector('#lm-caption');
  const plateRange = s.querySelector('#lm-plate');
  const gallopBtn = s.querySelector('#lm-gallop');
  const resetBtn = s.querySelector('#lm-reset');
  const svgBtn = s.querySelector('#lm-svg');
  const groundBtns = s.querySelectorAll('#lm-grounds .seg-btn');

  if (REDUCED_MOTION()) gallopBtn.style.display = 'none';

  let ground = 'sunset';
  let plateIdx = 5;
  let gallopTimer = 0;
  let platesImg = null;

  function drawLogomark() {
    if (!platesImg) return;
    const isPaper = ground === 'paper';
    stage.dataset.ground = ground;
    const grid = samplePlate(platesImg, plateIdx, DEFAULT_COLS);
    renderDotCanvas(canvas, grid, {
      color: isPaper ? '#2b2b29' : '#fff8ec',
      field: true,
      glow: !isPaper,
    });
    caption.textContent = `plate ${pad2(plateIdx + 1)} / 11`;
    plateRange.value = String(plateIdx + 1);
  }

  function setGallop(on) {
    clearInterval(gallopTimer);
    gallopTimer = 0;
    gallopBtn.setAttribute('aria-pressed', String(on));
    gallopBtn.textContent = on ? 'Pause' : 'Gallop';
    if (on) {
      gallopTimer = window.setInterval(() => {
        plateIdx = (plateIdx + 1) % PLATE_COUNT;
        drawLogomark();
      }, 1000 / GALLOP_FPS);
    }
  }

  groundBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      ground = btn.dataset.g;
      groundBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      drawLogomark();
    });
  });

  plateRange.addEventListener('input', () => {
    setGallop(false);
    plateIdx = Number(plateRange.value) - 1;
    drawLogomark();
  });

  gallopBtn.addEventListener('click', () => setGallop(gallopBtn.getAttribute('aria-pressed') !== 'true'));

  resetBtn.addEventListener('click', () => {
    setGallop(false);
    plateIdx = 5;
    drawLogomark();
  });

  svgBtn.addEventListener('click', () => {
    if (!platesImg) return;
    const isPaper = ground === 'paper';
    const grid = samplePlate(platesImg, plateIdx, DEFAULT_COLS);
    const svg = exportDotSvg(grid, {
      color: isPaper ? '#2b2b29' : '#fff8ec',
      field: true,
      title: `The Horse in Motion — Plate ${pad2(plateIdx + 1)}`,
    });
    copyText(svg, svgBtn, 'Copy SVG');
  });

  platesPromise.then((img) => {
    platesImg = img;
    drawLogomark();
    new ResizeObserver(drawLogomark).observe(canvas);
  });
}

// p. 04 — Construction
{
  const s = makeStandardSheet({
    id: 'construction',
    num: 4,
    title: 'Construction',
    sub: 'Grid, dots, glow',
    notes: [
      'Each plate is sampled into 110 columns; every cell becomes one dot. Dark areas become large bright dots; the rest keeps a faint field like dust in a projector beam.',
      'The glow is the same drawing blurred once underneath it; nothing else is added.',
    ],
    hint: 'Drag the column count, reveal the sampling grid, or toggle projector field dots.',
    bodyHtml: `
      <div class="stage-box" data-ground="paper">
        <canvas id="con-canvas" class="specimen-canvas"></canvas>
      </div>
      <div class="controls-bar">
        <div class="ctrl-group">
          <span class="ctrl-label">Columns <strong id="con-cols-val" style="font-weight:400;color:var(--films-ink)">110</strong></span>
          <input id="con-cols" class="range-input" type="range" min="36" max="160" value="110" aria-label="Grid columns" />
        </div>
        <button id="con-grid" type="button" class="tool-btn" aria-pressed="false">Grid</button>
        <button id="con-field" type="button" class="tool-btn" aria-pressed="true">Field dots</button>
        <button id="con-reset" type="button" class="tool-btn">Reset to 110</button>
      </div>
      <dl class="spec-dl">
        <div class="spec-item"><dt>Grid</dt><dd id="con-spec-grid">110 &times; 72 cells</dd></div>
        <div class="spec-item"><dt>On the site</dt><dd>110 &times; 72</dd></div>
        <div class="spec-item"><dt>Subject dot</dt><dd>r 0.10–0.32 cell, 95%</dd></div>
        <div class="spec-item"><dt>Field dot</dt><dd>r 0.045–0.075 cell, 22%</dd></div>
        <div class="spec-item"><dt>Cut</dt><dd>0.55 darkness</dd></div>
        <div class="spec-item"><dt>Glow</dt><dd>blur 0.45 cell, 90%</dd></div>
        <div class="spec-item"><dt>Gallop</dt><dd>11 plates, 12 fps</dd></div>
      </dl>
    `,
  });
  stack.appendChild(s);

  const canvas = s.querySelector('#con-canvas');
  const colsInput = s.querySelector('#con-cols');
  const colsVal = s.querySelector('#con-cols-val');
  const gridBtn = s.querySelector('#con-grid');
  const fieldBtn = s.querySelector('#con-field');
  const resetBtn = s.querySelector('#con-reset');
  const specGrid = s.querySelector('#con-spec-grid');

  let cols = 110;
  let showGrid = false;
  let showField = true;
  let platesImg = null;

  function drawConstruction() {
    if (!platesImg) return;
    const grid = samplePlate(platesImg, 5, cols);
    renderDotCanvas(canvas, grid, {
      color: '#2b2b29',
      field: showField,
      glow: false,
      showGrid,
    });
    colsVal.textContent = String(grid.cols);
    specGrid.textContent = `${grid.cols} × ${grid.rows} cells`;
  }

  colsInput.addEventListener('input', () => {
    cols = Number(colsInput.value);
    drawConstruction();
  });
  gridBtn.addEventListener('click', () => {
    showGrid = !showGrid;
    gridBtn.setAttribute('aria-pressed', String(showGrid));
    drawConstruction();
  });
  fieldBtn.addEventListener('click', () => {
    showField = !showField;
    fieldBtn.setAttribute('aria-pressed', String(showField));
    drawConstruction();
  });
  resetBtn.addEventListener('click', () => {
    cols = 110;
    colsInput.value = '110';
    drawConstruction();
  });

  platesPromise.then((img) => {
    platesImg = img;
    drawConstruction();
    new ResizeObserver(drawConstruction).observe(canvas);
  });
}

// p. 05 — Wordmark
{
  const s = makeStandardSheet({
    id: 'wordmark',
    num: 5,
    title: 'Wordmark',
    sub: `${BRAND.name}, ${BRAND.role}`,
    notes: [
      `“${BRAND.name}” set in Geist Regular lowercase, with “${BRAND.role.toUpperCase()}” in Geist Mono beneath it.`,
      'Centered under the horse on the site, or alone where the horse would be too small to read. Warm white on Sunset or Ink; Ink on Paper.',
    ],
    hint: 'Compare the standalone wordmark against the centered lockup with Plate 6.',
    bodyHtml: `
      <div id="wm-stage" class="stage-box" data-ground="sunset">
        <div class="wordmark-lockup">
          <canvas id="wm-horse" class="wordmark-horse-slot" hidden></canvas>
          <div>
            <div class="wordmark-main">${BRAND.name}</div>
            <div class="wordmark-sub">${BRAND.role}</div>
          </div>
        </div>
      </div>
      <div class="controls-bar">
        <div class="ctrl-group">
          <span class="ctrl-label">Ground</span>
          <div class="seg-group" id="wm-grounds">
            <button type="button" class="seg-btn" data-g="sunset" aria-pressed="true">Sunset</button>
            <button type="button" class="seg-btn" data-g="ink" aria-pressed="false">Ink</button>
            <button type="button" class="seg-btn" data-g="paper" aria-pressed="false">Paper</button>
          </div>
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Lockup</span>
          <div class="seg-group" id="wm-lockups">
            <button type="button" class="seg-btn" data-l="alone" aria-pressed="true">Wordmark</button>
            <button type="button" class="seg-btn" data-l="horse" aria-pressed="false">With the horse</button>
          </div>
        </div>
      </div>
    `,
  });
  stack.appendChild(s);

  const stage = s.querySelector('#wm-stage');
  const horseCanvas = s.querySelector('#wm-horse');
  const groundBtns = s.querySelectorAll('#wm-grounds .seg-btn');
  const lockupBtns = s.querySelectorAll('#wm-lockups .seg-btn');

  let ground = 'sunset';
  let withHorse = false;
  let platesImg = null;

  function drawWordmark() {
    stage.dataset.ground = ground;
    horseCanvas.hidden = !withHorse;
    if (!withHorse || !platesImg) return;
    const isPaper = ground === 'paper';
    const grid = samplePlate(platesImg, 5, 76);
    renderDotCanvas(horseCanvas, grid, {
      color: isPaper ? '#2b2b29' : '#fff8ec',
      field: true,
      glow: !isPaper,
      logicalWidth: 220,
      logicalHeight: 144,
    });
  }

  groundBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      ground = btn.dataset.g;
      groundBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      drawWordmark();
    });
  });

  lockupBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      withHorse = btn.dataset.l === 'horse';
      lockupBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      drawWordmark();
    });
  });

  platesPromise.then((img) => {
    platesImg = img;
    drawWordmark();
  });
}

// p. 06 — Misuse (8 interactive cards)
{
  const MISUSES = [
    {
      title: 'Don’t stretch it',
      reason: 'Dots are round because the plates are; scale the whole mark uniformly, never one axis.',
      style: 'transform: scale(1.35, 0.75);',
      opts: { color: '#2b2b29', field: true, glow: false },
    },
    {
      title: 'Don’t rotate it',
      reason: 'The horse runs on level ground; tilting it reads like a fall.',
      style: 'transform: rotate(-14deg);',
      opts: { color: '#2b2b29', field: true, glow: false },
    },
    {
      title: 'Don’t turn it around',
      reason: 'Runs left-to-right, the direction the plates were shot and read.',
      style: 'transform: scaleX(-1);',
      opts: { color: '#2b2b29', field: true, glow: false },
    },
    {
      title: 'Don’t recolour it',
      reason: 'Dots are warm white or ink only; colour belongs to the films.',
      style: '',
      opts: { color: '#b4472f', field: true, glow: false },
    },
    {
      title: 'Don’t fill it in',
      reason: 'Fusing dots into a solid silhouette turns the mark into clip-art.',
      style: '',
      opts: { color: '#2b2b29', field: false, glow: false, solid: true },
    },
    {
      title: 'Don’t outline it',
      reason: 'Hollow rings lose the soft glow and turn the stride into a noisy pattern.',
      style: '',
      opts: { color: '#2b2b29', field: false, glow: false, outline: true },
    },
    {
      title: 'Don’t add a shadow',
      reason: 'Glow is the only permitted effect; a drop shadow lifts the dots off the light.',
      style: 'filter: drop-shadow(4px 6px 3px rgba(43, 43, 41, 0.55));',
      opts: { color: '#2b2b29', field: false, glow: false },
    },
    {
      title: 'Don’t set it on a sharp frame',
      reason: 'Dots vanish over high-frequency detail; blur the frame into a ground first.',
      style: '',
      busyBg: filmStills[3], // little-freak crisp skyline
      opts: { color: '#fff8ec', field: true, glow: false },
    },
  ];

  const s = makeStandardSheet({
    id: 'misuse',
    num: 6,
    title: 'Misuse',
    sub: 'What not to do',
    notes: [
      'The mark only works as dots, upright, running forward, in one of two colours.',
      'If a layout needs one of these exceptions, change the layout.',
    ],
    hint: 'Click any card to read why that treatment breaks the system.',
    bodyHtml: `
      <div class="misuse-grid">
        ${MISUSES.map((m, i) => `
          <button type="button" class="misuse-card" aria-expanded="false" data-misuse="${i}">
            <div class="misuse-preview ${m.busyBg ? 'is-busy-frame' : ''}" ${m.busyBg ? `style="background-image:url('${m.busyBg}')"` : ''}>
              <span class="misuse-badge" aria-hidden="true">&times;</span>
              <canvas class="misuse-canvas" style="${m.style}"></canvas>
            </div>
            <div class="misuse-meta">
              <span class="misuse-title">${m.title}</span>
              <span class="misuse-reason">${m.reason}</span>
            </div>
          </button>
        `).join('')}
      </div>
    `,
  });
  stack.appendChild(s);

  const cards = s.querySelectorAll('.misuse-card');
  cards.forEach((card) => {
    card.addEventListener('click', () => {
      const open = card.getAttribute('aria-expanded') === 'true';
      card.setAttribute('aria-expanded', String(!open));
    });
  });

  platesPromise.then((platesImg) => {
    const grid = samplePlate(platesImg, 5, 58);
    cards.forEach((card, i) => {
      const c = card.querySelector('.misuse-canvas');
      renderDotCanvas(c, grid, {
        ...MISUSES[i].opts,
        logicalWidth: 180,
        logicalHeight: 118,
      });
    });
  });
}

// p. 07 — Chapter 02 Type & Colour
{
  const s = document.createElement('section');
  s.id = 'chapter-02';
  s.className = 'sheet chapter-sheet ground-ink';
  s.dataset.pageIndex = '6';
  s.innerHTML = `
    <div>
      <div class="chapter-meta">Chapter 02</div>
      <h2 class="chapter-heading">02 Type &amp; Colour</h2>
      <p class="chapter-lead">Quiet type and almost no colour, so the films do the talking.</p>
    </div>
    <div class="chapter-chips">
      <a class="jump-chip" href="#typography">08 Typography</a>
      <a class="jump-chip" href="#labels">09 Labels</a>
      <a class="jump-chip" href="#palette">10 Colour palette</a>
      <a class="jump-chip" href="#pairings">11 Pairings</a>
    </div>
    ${makeFooterHtml('02 Type & Colour', 7)}
  `;
  stack.appendChild(s);
}

// p. 08 — Typography
{
  const s = makeStandardSheet({
    id: 'typography',
    num: 8,
    title: 'Typography',
    sub: 'Geist and Geist Mono',
    notes: [
      'Geist Regular for names and words that speak — always lowercase, tracked −1%.',
      'Geist Mono in capitals at 11 px, tracked +4%, for everything that names or counts: places, songs, plates, controls. Two faces, one weight each — no bold, no italics.',
    ],
    hint: 'Type your own line, switch faces, and test size limits (Geist Mono caps at 40 px).',
    bodyHtml: `
      <div class="type-stage">
        <div id="ty-sample" class="type-live-sample" style="font-family:var(--font-geist);font-size:48px;letter-spacing:-0.01em;">each film is a block of time</div>
        <div id="ty-readout" class="type-readout">Geist &middot; 48 px &middot; lowercase &middot; &minus;1%</div>
      </div>
      <div class="controls-bar">
        <div class="ctrl-group" style="flex:1 1 200px;">
          <span class="ctrl-label">Try a line</span>
          <input id="ty-input" class="text-input" type="text" maxlength="60" value="each film is a block of time" style="flex:1;min-width:140px;" />
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Face</span>
          <div class="seg-group" id="ty-faces">
            <button type="button" class="seg-btn" data-f="sans" aria-pressed="true">Geist</button>
            <button type="button" class="seg-btn" data-f="mono" aria-pressed="false">Geist Mono</button>
          </div>
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Size <span id="ty-size-val">48</span>px</span>
          <input id="ty-size" class="range-input" type="range" min="11" max="96" value="48" aria-label="Font size" />
        </div>
      </div>
      <div class="scale-table">
        <div class="scale-row">
          <span class="scale-role">Page name</span>
          <span style="font-family:var(--font-geist);font-size:clamp(32px,5vw,56px);letter-spacing:-0.01em;line-height:1.05;">the block</span>
          <span class="scale-spec">Geist 64 &middot; &minus;1%</span>
        </div>
        <div class="scale-row">
          <span class="scale-role">Film title</span>
          <span style="font-family:var(--font-geist);font-size:28px;letter-spacing:-0.01em;">new york &middot; hell of a night</span>
          <span class="scale-spec">Geist 28 &middot; &minus;1%</span>
        </div>
        <div class="scale-row">
          <span class="scale-role">Body</span>
          <span style="font-family:var(--font-geist);font-size:15px;line-height:1.5;">Each film is a block of time.</span>
          <span class="scale-spec">Geist 15 / 1.5</span>
        </div>
        <div class="scale-row">
          <span class="scale-role">Label</span>
          <span style="font-family:var(--films-mono);font-size:11px;letter-spacing:0.04em;text-transform:uppercase;">plate 06 / 11</span>
          <span class="scale-spec">Geist Mono 11 &middot; caps &middot; +4%</span>
        </div>
      </div>
    `,
  });
  stack.appendChild(s);

  const sample = s.querySelector('#ty-sample');
  const readout = s.querySelector('#ty-readout');
  const input = s.querySelector('#ty-input');
  const sizeInput = s.querySelector('#ty-size');
  const sizeVal = s.querySelector('#ty-size-val');
  const faceBtns = s.querySelectorAll('#ty-faces .seg-btn');

  let face = 'sans';
  let size = 48;

  function syncType() {
    const effective = face === 'mono' ? Math.min(40, size) : size;
    if (face === 'mono') {
      sizeInput.max = '40';
      if (Number(sizeInput.value) > 40) sizeInput.value = '40';
      sample.style.fontFamily = 'var(--films-mono)';
      sample.style.textTransform = 'uppercase';
      sample.style.letterSpacing = '0.04em';
      readout.textContent = `Geist Mono · ${effective} px · capitals · +4%`;
    } else {
      sizeInput.max = '96';
      sample.style.fontFamily = 'var(--font-geist)';
      sample.style.textTransform = 'lowercase';
      sample.style.letterSpacing = '-0.01em';
      readout.textContent = `Geist · ${effective} px · lowercase · −1%`;
    }
    sample.style.fontSize = `${effective}px`;
    sample.textContent = input.value || ' ';
    sizeVal.textContent = String(effective);
  }

  input.addEventListener('input', syncType);
  sizeInput.addEventListener('input', () => {
    size = Number(sizeInput.value);
    syncType();
  });
  faceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      face = btn.dataset.f;
      faceBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      syncType();
    });
  });
}

// p. 09 — Labels
{
  const s = makeStandardSheet({
    id: 'labels',
    num: 9,
    title: 'Labels',
    sub: 'Place · song',
    notes: [
      'Every film is named like a credit: place shot, then song cut to, in small capitals inside a thin outline, with a hairline tying the label to its block.',
      'Controls over the sunset use the same pill proportions set on frosted glass.',
    ],
    hint: 'Pick any film thumbnail or type your own place and song to compose a label.',
    bodyHtml: `
      <div class="label-preview-stage">
        <span id="lb-chip" class="guide-chip">new york &middot; after you</span>
        <span class="guide-leader" aria-hidden="true"></span>
        <img id="lb-still" class="label-still" src="${filmStills[0]}" alt="Film preview" />
      </div>
      <div class="controls-bar">
        <div class="ctrl-group">
          <span class="ctrl-label">Place</span>
          <input id="lb-place" class="text-input" type="text" maxlength="20" value="new york" style="width:120px;" />
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Song</span>
          <input id="lb-song" class="text-input" type="text" maxlength="24" value="after you" style="width:150px;" />
        </div>
      </div>
      <div class="thumb-strip" id="lb-thumbs">
        ${FILMS.map((f, i) => `
          <button type="button" class="thumb-btn" data-idx="${i}" aria-pressed="${i === 0}" aria-label="${f.place} · ${f.song}">
            <img src="${filmStills[i]}" alt="${f.place} · ${f.song}" />
          </button>
        `).join('')}
      </div>
      <div class="glass-showcase" aria-label="Control pills on frosted glass">
        <span class="control-pill-sample">&larr; ${BRAND.backLabel}</span>
        <span class="control-pill-sample">pause</span>
        <span class="control-pill-sample">play again</span>
        <span class="control-pill-sample">sound on</span>
      </div>
    `,
  });
  stack.appendChild(s);

  const chip = s.querySelector('#lb-chip');
  const still = s.querySelector('#lb-still');
  const placeIn = s.querySelector('#lb-place');
  const songIn = s.querySelector('#lb-song');
  const thumbs = s.querySelectorAll('#lb-thumbs .thumb-btn');

  function syncLabel() {
    const p = placeIn.value.trim() || 'place';
    const sg = songIn.value.trim() || 'song';
    chip.textContent = `${p} · ${sg}`;
  }

  placeIn.addEventListener('input', syncLabel);
  songIn.addEventListener('input', syncLabel);

  thumbs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const film = FILMS[idx];
      placeIn.value = film.place;
      songIn.value = film.song;
      still.src = filmStills[idx];
      thumbs.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      syncLabel();
    });
  });
}

// p. 10 — Colour palette
{
  const SWATCHES = [
    { name: 'Paper', hex: '#F3F3F1', role: 'Pages, film grid, light ground', bg: 'var(--films-paper)', fg: 'var(--films-ink)' },
    { name: 'Ink', hex: '#2B2B29', role: 'Type, labels, dark ground', bg: 'var(--films-ink)', fg: 'var(--films-dot)' },
    { name: 'Dot', hex: '#FFF8EC', role: 'Horse dots and type on dark', bg: 'var(--films-dot)', fg: 'var(--films-ink)' },
    { name: 'Sunset', hex: null, meanHex: '#8C6A43', role: 'From the film, blurred into light', bg: `url('${BRAND.sunsetUrl}') center / cover no-repeat`, fg: 'var(--films-dot)' },
  ];

  const s = makeStandardSheet({
    id: 'palette',
    num: 10,
    title: 'Colour palette',
    sub: 'Paper, ink, one sunset',
    notes: [
      'Paper, ink, and warm white for dots. The only colour is the sunset, taken from the films and blurred until it is light rather than a picture.',
      'Nothing is tinted to match the brand — the films bring every other colour.',
    ],
    hint: 'Click Copy on any fixed token to copy its hex value.',
    bodyHtml: `
      <div class="palette-grid">
        ${SWATCHES.map((sw) => `
          <div class="swatch-card" style="background:${sw.bg};color:${sw.fg};">
            <div class="swatch-top">
              <span class="swatch-name">${sw.name}</span>
              ${sw.hex ? `<button type="button" class="swatch-copy" data-hex="${sw.hex}">Copy</button>` : `<span class="ctrl-label" style="color:inherit;opacity:0.8">from film</span>`}
            </div>
            <div class="swatch-meta">
              <div>${sw.hex || `Mean ${sw.meanHex}`}</div>
              <div>${sw.role}</div>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="still-strip-169">
        ${filmStills.map((url, i) => `<img src="${url}" alt="${FILMS[i].place} · ${FILMS[i].song}" />`).join('')}
      </div>
    `,
  });
  stack.appendChild(s);

  s.querySelectorAll('.swatch-copy').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.hex, btn, 'Copy'));
  });
}

// p. 11 — Pairings (WCAG 2.2 real-time contrast checker)
{
  const s = makeStandardSheet({
    id: 'pairings',
    num: 11,
    title: 'Pairings',
    sub: 'Accessibility',
    notes: [
      'Approved pairs pass WCAG 2.2 (4.5 : 1 for body copy, 3 : 1 for large type and labels). Ink on Paper and Dot on Ink pass AAA.',
      'Never set Dot on Paper (~1.05 : 1) — warm white disappears on warm off-white.',
    ],
    hint: 'Test any Ground and Text combination to inspect live WCAG 2.2 contrast ratios.',
    bodyHtml: `
      <div id="pr-preview" class="pairings-preview">
        <div class="pairings-headline">films about how things feel</div>
        <div class="pairings-label">new york &middot; after you</div>
      </div>
      <div class="controls-bar">
        <div class="ctrl-group">
          <span class="ctrl-label">Ground</span>
          <div class="seg-group" id="pr-grounds">
            <button type="button" class="seg-btn" data-c="paper" aria-pressed="true">Paper</button>
            <button type="button" class="seg-btn" data-c="ink" aria-pressed="false">Ink</button>
            <button type="button" class="seg-btn" data-c="dot" aria-pressed="false">Dot</button>
            <button type="button" class="seg-btn" data-c="sunset" aria-pressed="false">Sunset</button>
          </div>
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Text</span>
          <div class="seg-group" id="pr-texts">
            <button type="button" class="seg-btn" data-c="paper" aria-pressed="false">Paper</button>
            <button type="button" class="seg-btn" data-c="ink" aria-pressed="true">Ink</button>
            <button type="button" class="seg-btn" data-c="dot" aria-pressed="false">Dot</button>
            <button type="button" class="seg-btn" data-c="sunset" aria-pressed="false">Sunset</button>
          </div>
        </div>
      </div>
      <div class="wcag-bar">
        <span id="pr-ratio" class="wcag-ratio">12.90 : 1</span>
        <div class="wcag-badges">
          <span id="pr-aa-lg" class="wcag-pill" data-pass="true">&check; AA large</span>
          <span id="pr-aa" class="wcag-pill" data-pass="true">&check; AA</span>
          <span id="pr-aaa" class="wcag-pill" data-pass="true">&check; AAA</span>
        </div>
      </div>
      <div id="pr-verdict" class="wcag-verdict">Approved primary pairing — passes AAA for all text sizes.</div>
    `,
  });
  stack.appendChild(s);

  const TOKENS = {
    paper: '--films-paper',
    ink: '--films-ink',
    dot: '--films-dot',
    sunset: '--films-sunset',
  };

  function hexToRelLum(hex) {
    const clean = hex.trim().replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function contrastRatio(hexA, hexB) {
    const l1 = hexToRelLum(hexA);
    const l2 = hexToRelLum(hexB);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  const preview = s.querySelector('#pr-preview');
  const ratioEl = s.querySelector('#pr-ratio');
  const aaLg = s.querySelector('#pr-aa-lg');
  const aa = s.querySelector('#pr-aa');
  const aaa = s.querySelector('#pr-aaa');
  const verdict = s.querySelector('#pr-verdict');
  const groundBtns = s.querySelectorAll('#pr-grounds .seg-btn');
  const textBtns = s.querySelectorAll('#pr-texts .seg-btn');

  let bgKey = 'paper';
  let fgKey = 'ink';

  function updateContrast() {
    const cs = getComputedStyle(document.documentElement);
    const bgHex = cs.getPropertyValue(TOKENS[bgKey]).trim();
    const fgHex = cs.getPropertyValue(TOKENS[fgKey]).trim();

    if (bgKey === 'sunset') {
      preview.style.backgroundImage = `url('${BRAND.sunsetUrl}')`;
      preview.style.backgroundColor = bgHex;
    } else {
      preview.style.backgroundImage = 'none';
      preview.style.backgroundColor = bgHex;
    }
    preview.style.color = fgHex;

    const r = contrastRatio(bgHex, fgHex);
    const pLg = r >= 3.0;
    const pAA = r >= 4.5;
    const pAAA = r >= 7.0;

    ratioEl.textContent = `${r.toFixed(2)} : 1`;
    aaLg.dataset.pass = String(pLg);
    aaLg.textContent = `${pLg ? '✓' : '×'} AA large`;
    aa.dataset.pass = String(pAA);
    aa.textContent = `${pAA ? '✓' : '×'} AA`;
    aaa.dataset.pass = String(pAAA);
    aaa.textContent = `${pAAA ? '✓' : '×'} AAA`;

    if (!pLg) {
      verdict.textContent = 'Not a pair. Use it for nothing that has to be read.';
    } else if (bgKey === 'sunset' || fgKey === 'sunset') {
      verdict.textContent = pAA
        ? `Measured against Sunset’s mean colour (${bgKey === 'sunset' ? bgHex : fgHex}). Approved for display, dots, and glass controls.`
        : 'Only passes large text against Sunset’s mean tone — avoid for small body copy.';
    } else if (pAAA) {
      verdict.textContent = 'Approved primary pairing — passes WCAG 2.2 AAA at every size.';
    } else if (pAA) {
      verdict.textContent = 'Passes WCAG 2.2 AA for body copy and labels.';
    } else {
      verdict.textContent = 'Passes AA large only — avoid for small labels or body text.';
    }
  }

  groundBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      bgKey = btn.dataset.c;
      groundBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      updateContrast();
    });
  });

  textBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      fgKey = btn.dataset.c;
      textBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      updateContrast();
    });
  });

  updateContrast();
}

// p. 12 — Chapter 03 Films
{
  const s = document.createElement('section');
  s.id = 'chapter-03';
  s.className = 'sheet chapter-sheet ground-paper';
  s.dataset.pageIndex = '11';
  s.innerHTML = `
    <div>
      <div class="chapter-meta">Chapter 03</div>
      <h2 class="chapter-heading">03 Films</h2>
      <p class="chapter-lead">Each film is a block of time, named by place and song, shown only in its own frames.</p>
    </div>
    <div class="chapter-strip">
      ${filmStills.map((url, i) => `<img src="${url}" alt="${FILMS[i].place} · ${FILMS[i].song}" />`).join('')}
    </div>
    <div class="chapter-chips">
      <a class="jump-chip" href="#block">13 The block</a>
      <a class="jump-chip" href="#dot-field">14 Dot field</a>
      <a class="jump-chip" href="#imagery">15 Imagery</a>
    </div>
    ${makeFooterHtml('03 Films', 12)}
  `;
  stack.appendChild(s);
}

// p. 13 — The block (2D CSS hover specimen grid linking to live 3D /films)
{
  const s = makeStandardSheet({
    id: 'block',
    num: 13,
    title: 'The block',
    sub: 'A block of time',
    notes: [
      'A rounded block: the shot plays on the front while the same clip is pressed frame-by-frame into the sides, so depth is time.',
      'Use one continuous shot per block — mixing multiple cuts turns the sides milky. Each block glows only with its own colours, never a brand colour.',
    ],
    hint: 'Hover or focus any block to play its loop; click to open the live 3D WebGL grid.',
    bodyHtml: `
      <div class="blocks-preview-grid">
        ${FILMS.map((f, i) => `
          <a class="block-specimen" href="${BRAND.filmsHref}#films-section" data-film-idx="${i}" data-on="false">
            <span class="guide-chip">${f.place} &middot; ${f.song}</span>
            <span class="guide-leader" aria-hidden="true"></span>
            <div class="block-pill-wrap">
              <img class="block-glow-img" src="${filmStills[i]}" alt="" aria-hidden="true" />
              <div class="block-card">
                <img class="block-still-img" src="${filmStills[i]}" alt="${f.place} · ${f.song}" />
                <canvas class="block-live-canvas" width="320" height="180" aria-hidden="true"></canvas>
              </div>
            </div>
          </a>
        `).join('')}
      </div>
    `,
  });
  stack.appendChild(s);

  const blockEls = s.querySelectorAll('.block-specimen');
  blockEls.forEach((el) => {
    const idx = Number(el.dataset.filmIdx);
    const film = FILMS[idx];
    const liveCanvas = el.querySelector('.block-live-canvas');
    const lctx = liveCanvas.getContext('2d');
    let rafId = 0;
    let t = film.stillTime;
    let last = 0;

    function tick(now) {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      t = (t + dt) % film.duration;
      renderFilmFrame(film.synthPreset, lctx, liveCanvas.width, liveCanvas.height, t);
    }

    function start() {
      el.dataset.on = 'true';
      if (REDUCED_MOTION()) return;
      last = performance.now();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    }

    function stop() {
      el.dataset.on = 'false';
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    el.addEventListener('pointerenter', start);
    el.addEventListener('pointerleave', stop);
    el.addEventListener('focus', start);
    el.addEventListener('blur', stop);
  });
}

// p. 14 — Dot field (Any video frame in the horse's dots + SVG export)
{
  const s = makeStandardSheet({
    id: 'dot-field',
    num: 14,
    title: 'Dot field',
    sub: 'Any frame, in the horse’s dots',
    notes: [
      'The same rule that draws the horse can draw any video frame. On Sunset or Ink the light of the shot becomes dots; on Paper, its shadows do.',
      'Use for covers, posters, and title cards — never over the playing film itself. Keep columns between 60 and 120.',
    ],
    hint: 'Pick a film, tap Another frame to scrub to a new moment, adjust Columns & Cut, and copy SVG.',
    bodyHtml: `
      <div id="df-stage" class="stage-box" data-ground="sunset" style="padding:16px;">
        <canvas id="df-canvas" class="dotfield-canvas"></canvas>
      </div>
      <div class="thumb-strip" id="df-thumbs">
        ${FILMS.map((f, i) => `
          <button type="button" class="thumb-btn" data-idx="${i}" aria-pressed="${i === 3}" aria-label="${f.place} · ${f.song}">
            <img src="${filmStills[i]}" alt="${f.place} · ${f.song}" />
          </button>
        `).join('')}
      </div>
      <div class="controls-bar">
        <div class="ctrl-group">
          <span class="ctrl-label">Ground</span>
          <div class="seg-group" id="df-grounds">
            <button type="button" class="seg-btn" data-g="sunset" aria-pressed="true">Sunset</button>
            <button type="button" class="seg-btn" data-g="ink" aria-pressed="false">Ink</button>
            <button type="button" class="seg-btn" data-g="paper" aria-pressed="false">Paper</button>
          </div>
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Cols <span id="df-cols-val">96</span></span>
          <input id="df-cols" class="range-input" type="range" min="40" max="160" value="96" aria-label="Dot field columns" />
        </div>
        <div class="ctrl-group">
          <span class="ctrl-label">Cut <span id="df-cut-val">0.55</span></span>
          <input id="df-cut" class="range-input" type="range" min="0.30" max="0.80" step="0.01" value="0.55" aria-label="Luminance cut threshold" />
        </div>
        <button id="df-field" type="button" class="tool-btn" aria-pressed="true">Field dots</button>
        <button id="df-frame" type="button" class="tool-btn">Another frame</button>
        <button id="df-svg" type="button" class="tool-btn is-primary">Copy SVG</button>
      </div>
    `,
  });
  stack.appendChild(s);

  const stage = s.querySelector('#df-stage');
  const canvas = s.querySelector('#df-canvas');
  const thumbs = s.querySelectorAll('#df-thumbs .thumb-btn');
  const groundBtns = s.querySelectorAll('#df-grounds .seg-btn');
  const colsInput = s.querySelector('#df-cols');
  const colsVal = s.querySelector('#df-cols-val');
  const cutInput = s.querySelector('#df-cut');
  const cutVal = s.querySelector('#df-cut-val');
  const fieldBtn = s.querySelector('#df-field');
  const frameBtn = s.querySelector('#df-frame');
  const svgBtn = s.querySelector('#df-svg');

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = 480;
  srcCanvas.height = 270;
  const srcCtx = srcCanvas.getContext('2d');

  let filmIdx = 3; // little-freak default
  let ground = 'sunset';
  let cols = 96;
  let cut = DEFAULT_CUT;
  let field = true;
  let frameTime = FILMS[filmIdx].stillTime;

  function drawDotField() {
    const film = FILMS[filmIdx];
    renderFilmFrame(film.synthPreset, srcCtx, srcCanvas.width, srcCanvas.height, frameTime);
    const isPaper = ground === 'paper';
    stage.dataset.ground = ground;
    const grid = sampleSource(srcCanvas, cols, { invert: isPaper });
    renderDotCanvas(canvas, grid, {
      color: isPaper ? '#2b2b29' : '#fff8ec',
      cut,
      field,
      glow: !isPaper,
    });
    colsVal.textContent = String(cols);
    cutVal.textContent = cut.toFixed(2);
    return grid;
  }

  thumbs.forEach((btn) => {
    btn.addEventListener('click', () => {
      filmIdx = Number(btn.dataset.idx);
      frameTime = FILMS[filmIdx].stillTime;
      thumbs.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      drawDotField();
    });
  });

  groundBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      ground = btn.dataset.g;
      groundBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      drawDotField();
    });
  });

  colsInput.addEventListener('input', () => {
    cols = Number(colsInput.value);
    drawDotField();
  });

  cutInput.addEventListener('input', () => {
    cut = Number(cutInput.value);
    drawDotField();
  });

  fieldBtn.addEventListener('click', () => {
    field = !field;
    fieldBtn.setAttribute('aria-pressed', String(field));
    drawDotField();
  });

  frameBtn.addEventListener('click', () => {
    const dur = FILMS[filmIdx].duration;
    frameTime = (frameTime + 2.3 + Math.random() * 4.5) % dur;
    drawDotField();
  });

  svgBtn.addEventListener('click', () => {
    const isPaper = ground === 'paper';
    const grid = drawDotField();
    const bg = ground === 'ink' ? '#2b2b29' : ground === 'paper' ? '#f3f3f1' : '#8c6a43';
    const svg = exportDotSvg(grid, {
      color: isPaper ? '#2b2b29' : '#fff8ec',
      cut,
      field,
      background: bg,
      title: `${FILMS[filmIdx].place} · ${FILMS[filmIdx].song} dot field`,
    });
    copyText(svg, svgBtn, 'Copy SVG');
  });

  drawDotField();
  new ResizeObserver(drawDotField).observe(canvas);
}

// p. 15 — Imagery (Frame -> Ground split slider + Do/Avoid + 6-still gallery)
{
  const s = makeStandardSheet({
    id: 'imagery',
    num: 15,
    title: 'Imagery',
    sub: 'Only real frames',
    notes: [
      'Every image is a real frame pulled straight from the films — low sun, real light, often out of focus; nothing staged, nothing generated.',
      'When sitting behind type, blur the frame until it turns into light rather than a picture, just like the Sunset ground.',
    ],
    hint: 'Drag Frame → ground to watch a sharp film still melt into a soft atmospheric ground.',
    bodyHtml: `
      <div id="im-split" class="split-compare" style="--split:52%;">
        <img class="split-img-base" src="${filmStills[5]}" alt="new york · hell of a night sharp frame" />
        <img class="split-img-blur" src="${filmStills[5]}" alt="" aria-hidden="true" />
        <div class="split-divider" aria-hidden="true"></div>
        <span class="split-tag left">FRAME</span>
        <span class="split-tag right">GROUND</span>
      </div>
      <div class="controls-bar">
        <div class="ctrl-group" style="flex:1;">
          <span class="ctrl-label">Frame &rarr; ground <span id="im-split-val">52%</span></span>
          <input id="im-range" class="range-input" type="range" min="0" max="100" value="52" style="flex:1;" aria-label="Split position between frame and blurred ground" />
        </div>
      </div>
      <div class="do-avoid-grid">
        <div class="rule-card">
          <div class="rule-card-label">Do</div>
          <div>Low sun, water, city light, people from behind, natural grain and lens flare left intact.</div>
        </div>
        <div class="rule-card is-avoid">
          <div class="rule-card-label">Avoid</div>
          <div>Stock footage, posed portraits, generated images, or filters that tint a frame’s true colour.</div>
        </div>
      </div>
      <div class="imagery-gallery">
        ${FILMS.map((f, i) => `
          <div class="imagery-tile">
            <img src="${filmStills[i]}" alt="${f.place} · ${f.song}" />
            <span class="imagery-corner">${f.place} &middot; ${f.song}</span>
          </div>
        `).join('')}
      </div>
    `,
  });
  stack.appendChild(s);

  const splitEl = s.querySelector('#im-split');
  const rangeEl = s.querySelector('#im-range');
  const valEl = s.querySelector('#im-split-val');
  rangeEl.addEventListener('input', () => {
    const pct = `${rangeEl.value}%`;
    splitEl.style.setProperty('--split', pct);
    valEl.textContent = pct;
  });
}

// p. 16 — Chapter 04 In use
{
  const s = document.createElement('section');
  s.id = 'chapter-04';
  s.className = 'sheet chapter-sheet ground-well';
  s.dataset.pageIndex = '15';
  s.innerHTML = `
    <div>
      <div class="chapter-meta">Chapter 04</div>
      <h2 class="chapter-heading">04 In use</h2>
      <p class="chapter-lead">Where the system lives now, and who made what.</p>
    </div>
    <div class="chapter-chips">
      <a class="jump-chip" href="#in-use">17 In use</a>
      <a class="jump-chip" href="#credits">18 Credits</a>
    </div>
    ${makeFooterHtml('04 In use', 16)}
  `;
  stack.appendChild(s);
}

// Helper: Generate crisp self-contained high-res specimen posters for p. 17 In use lightbox cards
function buildInUsePoster(kind) {
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 540;
  const ctx = c.getContext('2d');

  if (kind === 'deck') {
    ctx.fillStyle = '#e6e5e1';
    ctx.fillRect(0, 0, 960, 540);
    // Mini 3x2 sheet spread mockup
    const colors = ['#8c6a43', '#2b2b29', '#f3f3f1', '#fbfbf9', '#ecebe7', '#2b2b29'];
    const labels = ['01 COVER', '02 MARK', '08 TYPE', '10 PALETTE', '13 BLOCK', '15 IMAGERY'];
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 56 + col * 290;
      const y = 54 + row * 224;
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.roundRect(x, y, 266, 198, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(43,43,41,0.14)';
      ctx.stroke();
      ctx.fillStyle = i === 0 || i === 1 || i === 5 ? '#fff8ec' : '#2b2b29';
      ctx.font = '14px monospace';
      ctx.fillText(labels[i], x + 20, y + 36);
      ctx.fillRect(x + 20, y + 168, 84, 3);
    }
  } else if (kind === 'blocks') {
    ctx.fillStyle = '#f3f3f1';
    ctx.fillRect(0, 0, 960, 540);
    // Stylized isometric time-block poster composition using our live film renders
    const temp = document.createElement('canvas');
    temp.width = 320;
    temp.height = 180;
    const tctx = temp.getContext('2d');
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = 180 + col * 300;
      const cy = 158 + row * 240;
      renderFilmFrame(FILMS[i].synthPreset, tctx, 320, 180, FILMS[i].stillTime);
      // Soft colored shadow
      ctx.save();
      ctx.filter = 'blur(22px)';
      ctx.globalAlpha = 0.55;
      ctx.drawImage(temp, cx - 95, cy - 35, 190, 98);
      ctx.restore();
      // Extruded time depth slices
      for (let d = 16; d >= 0; d--) {
        ctx.save();
        ctx.globalAlpha = d === 0 ? 0.96 : 0.14;
        ctx.beginPath();
        ctx.roundRect(cx - 104 + d * 2.2, cy - 52 - d * 1.4, 208, 100, 22);
        ctx.clip();
        ctx.drawImage(temp, cx - 104 + d * 2.2, cy - 52 - d * 1.4, 208, 100);
        ctx.restore();
      }
      // Chip & leader
      ctx.strokeStyle = 'rgba(43,43,41,0.38)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 82);
      ctx.lineTo(cx, cy - 58);
      ctx.stroke();
      ctx.fillStyle = '#2b2b29';
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${FILMS[i].place} · ${FILMS[i].song}`.toUpperCase(), cx, cy - 90);
    }
  } else if (kind === 'workcard') {
    const grad = ctx.createLinearGradient(0, 0, 960, 540);
    grad.addColorStop(0, '#5a402c');
    grad.addColorStop(0.5, '#9d7247');
    grad.addColorStop(1, '#3b2c23');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 540);
    // Centered bento card preview
    ctx.fillStyle = 'rgba(255,248,236,0.12)';
    ctx.strokeStyle = 'rgba(255,248,236,0.32)';
    ctx.beginPath();
    ctx.roundRect(140, 92, 680, 356, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff8ec';
    ctx.font = '42px sans-serif';
    ctx.fillText(BRAND.name, 190, 270);
    ctx.font = '15px monospace';
    ctx.fillText('FILMS · 3D TIME BLOCKS · 18-PAGE SYSTEM', 190, 310);
  } else {
    // Imagery contact sheet
    ctx.fillStyle = '#2b2b29';
    ctx.fillRect(0, 0, 960, 540);
    const temp = document.createElement('canvas');
    temp.width = 320;
    temp.height = 180;
    const tctx = temp.getContext('2d');
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 36 + col * 302;
      const y = 66 + row * 212;
      renderFilmFrame(FILMS[i].synthPreset, tctx, 320, 180, FILMS[i].stillTime + 1.2);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, 284, 160, 10);
      ctx.clip();
      ctx.drawImage(temp, x, y, 284, 160);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,248,236,0.75)';
      ctx.font = '11px monospace';
      ctx.fillText(`${pad2(i + 1)}  ${FILMS[i].place} · ${FILMS[i].song}`.toUpperCase(), x, y + 182);
    }
  }
  return c.toDataURL('image/webp', 0.9);
}

// p. 17 — In use
{
  const posterDeck = buildInUsePoster('deck');
  const posterBlocks = buildInUsePoster('blocks');
  const posterCard = buildInUsePoster('workcard');
  const posterImagery = buildInUsePoster('imagery');

  const CARDS = [
    { name: 'The guidelines deck', tag: '18 interactive pages', img: posterDeck },
    { name: 'Film blocks', tag: '3D slit-scan study', img: posterBlocks },
    { name: 'Work page card', tag: 'Portfolio entry', img: posterCard },
    { name: 'Imagery sheet', tag: 'Six real frames', img: posterImagery },
  ];

  const s = makeStandardSheet({
    id: 'in-use',
    num: 17,
    title: 'In use',
    sub: 'Where it lives',
    notes: [
      'The system runs the live /films site, its portfolio entry card, and this guidelines deck itself.',
      'Every touchpoint uses the same two faces, the same three neutral colours, and the same Muybridge dot engine.',
    ],
    hint: 'Click the live site card to visit /films, or click any specimen below to open the lightbox.',
    bodyHtml: `
      <div class="inuse-grid">
        <a class="inuse-card is-featured" href="${BRAND.filmsHref}">
          <div class="inuse-visual">
            <canvas id="inuse-horse" style="width:min(100%, 340px);aspect-ratio:160/105;display:block;"></canvas>
          </div>
          <div class="inuse-caption">
            <span class="inuse-name">The films site &nearr;</span>
            <span class="inuse-tag">Live 3D showcase</span>
          </div>
        </a>
        ${CARDS.map((card, i) => `
          <button type="button" class="inuse-card" data-lb-idx="${i}">
            <div class="inuse-visual">
              <img src="${card.img}" alt="${card.name}" />
            </div>
            <div class="inuse-caption">
              <span class="inuse-name">${card.name}</span>
              <span class="inuse-tag">${card.tag}</span>
            </div>
          </button>
        `).join('')}
      </div>
    `,
  });
  stack.appendChild(s);

  platesPromise.then((platesImg) => {
    const c = s.querySelector('#inuse-horse');
    const grid = samplePlate(platesImg, 5, 92);
    renderDotCanvas(c, grid, {
      color: '#fff8ec',
      field: true,
      glow: true,
    });
    new ResizeObserver(() => {
      renderDotCanvas(c, grid, { color: '#fff8ec', field: true, glow: true });
    }).observe(c);
  });

  const lightbox = document.getElementById('guide-lightbox');
  const lbTitle = document.getElementById('lightbox-title');
  const lbImg = document.getElementById('lightbox-img');
  const lbClose = document.getElementById('lightbox-close');

  s.querySelectorAll('[data-lb-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = CARDS[Number(btn.dataset.lbIdx)];
      lbTitle.textContent = `${item.name} · ${item.tag}`;
      lbImg.src = item.img;
      lbImg.alt = item.name;
      lightbox.showModal();
    });
  });

  lbClose.addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.close();
  });
}

// p. 18 — Credits
{
  const s = makeStandardSheet({
    id: 'credits',
    num: 18,
    title: 'Credits',
    sub: 'Who made what',
    notes: [
      'The Horse in Motion, photographed by Eadweard Muybridge in Palo Alto in 1878, is in the public domain.',
      'Replace the 6 sample film configs in js/config.js with your own MP4 clips and stills to make this system yours.',
    ],
    hint: 'Use “Copy mark SVG” in the sidebar at any time to grab Plate 06.',
    bodyHtml: `
      <div class="credits-stage">
        <canvas id="credits-horse" class="specimen-canvas" style="max-width:360px;"></canvas>
        <div class="credits-lines">
          <span>The Horse in Motion &middot; Eadweard Muybridge &middot; Palo Alto, 1878 &middot; Public Domain</span>
          <span>Typefaces &middot; Geist &amp; Geist Mono (Regular 400)</span>
          <span>Rendering &middot; Three.js r180 &middot; HTML5 2D Canvas &middot; Native Dialog</span>
          <span>${BRAND.brandTag} &middot; ${BRAND.createdLabel}</span>
        </div>
      </div>
    `,
  });
  stack.appendChild(s);

  platesPromise.then((platesImg) => {
    const c = s.querySelector('#credits-horse');
    const grid = samplePlate(platesImg, 5, 100);
    const draw = () => renderDotCanvas(c, grid, { color: '#fff8ec', field: true, glow: true });
    draw();
    new ResizeObserver(draw).observe(c);
  });
}

/* ============================================================================
   Sidebar TOC, Live Search Filter, Active Page Scroll-Spy & Topbar Stepper
   ============================================================================ */
const tocNav = document.getElementById('toc-nav');
const searchInput = document.getElementById('guide-search');
const crumbEl = document.getElementById('topbar-crumb');
const counterEl = document.getElementById('topbar-counter');
const progressEl = document.getElementById('topbar-progress');
const prevBtn = document.getElementById('step-prev');
const nextBtn = document.getElementById('step-next');

let activeIndex = 0;
const collapsedChapters = new Set();

function renderToc(query = '') {
  const q = query.trim().toLowerCase();
  tocNav.innerHTML = '';
  let matchedCount = 0;

  CHAPTERS.forEach((ch) => {
    const chMatches = q && `${ch.code} ${ch.title}`.toLowerCase().includes(q);
    const visiblePages = q
      ? ch.pages.filter((p) =>
          chMatches ||
          `${p.title} ${p.sub} ${p.keywords}`.toLowerCase().includes(q)
        )
      : ch.pages;

    if (!visiblePages.length) return;
    matchedCount += visiblePages.length;

    const wrap = document.createElement('div');
    wrap.className = 'toc-chapter';
    if (!q && collapsedChapters.has(ch.code)) {
      wrap.classList.add('is-collapsed');
    }

    const isChActive = ch.pages.some((p) => p.num - 1 === activeIndex);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toc-chapter-btn';
    btn.setAttribute('aria-current', isChActive ? 'true' : 'false');
    btn.innerHTML = `<span>${ch.code} ${ch.title}</span><span>${wrap.classList.contains('is-collapsed') ? '+' : '−'}</span>`;
    btn.addEventListener('click', () => {
      if (collapsedChapters.has(ch.code)) collapsedChapters.delete(ch.code);
      else collapsedChapters.add(ch.code);
      renderToc(searchInput.value);
    });
    wrap.appendChild(btn);

    const list = document.createElement('div');
    list.className = 'toc-pages';
    visiblePages.forEach((p) => {
      const a = document.createElement('a');
      a.className = 'toc-page-link';
      a.href = `#${p.id}`;
      a.dataset.pageIndex = String(p.num - 1);
      if (p.num - 1 === activeIndex) a.setAttribute('aria-current', 'page');
      a.innerHTML = `
        <span class="toc-page-left">
          <span class="toc-dot" aria-hidden="true"></span>
          <span>${p.title}</span>
        </span>
        <span class="toc-page-num">${pad2(p.num)}</span>
      `;
      list.appendChild(a);
    });
    wrap.appendChild(list);
    tocNav.appendChild(wrap);
  });

  if (matchedCount === 0) {
    const empty = document.createElement('div');
    empty.className = 'toc-empty';
    empty.textContent = `Nothing matches “${query.trim()}”`;
    tocNav.appendChild(empty);
  }
}

function setActivePage(index) {
  const clamped = Math.max(0, Math.min(ALL_PAGES.length - 1, index));
  activeIndex = clamped;
  const page = ALL_PAGES[clamped];

  crumbEl.textContent =
    page.chapterCode === '00' || page.title.startsWith(page.chapterCode)
      ? `${page.chapterCode} ${page.chapterTitle}`.toUpperCase()
      : `${page.chapterCode} ${page.chapterTitle} / ${page.title}`.toUpperCase();

  counterEl.textContent = `p. ${pad2(page.num)} / ${ALL_PAGES.length}`;
  progressEl.style.setProperty('--p', String((page.num) / ALL_PAGES.length));
  prevBtn.disabled = clamped === 0;
  nextBtn.disabled = clamped === ALL_PAGES.length - 1;

  // Update active states cleanly without resetting search scroll
  tocNav.querySelectorAll('.toc-page-link').forEach((link) => {
    const isMatch = Number(link.dataset.pageIndex) === clamped;
    if (isMatch) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  tocNav.querySelectorAll('.toc-chapter').forEach((chEl, i) => {
    const btn = chEl.querySelector('.toc-chapter-btn');
    const links = chEl.querySelectorAll('.toc-page-link');
    const hasActive = Array.from(links).some((l) => Number(l.dataset.pageIndex) === clamped);
    if (btn) btn.setAttribute('aria-current', hasActive ? 'true' : 'false');
  });
}

renderToc();
setActivePage(0);

searchInput.addEventListener('input', () => renderToc(searchInput.value));

prevBtn.addEventListener('click', () => {
  const nextIdx = Math.max(0, activeIndex - 1);
  const el = document.getElementById(ALL_PAGES[nextIdx].id);
  if (el) el.scrollIntoView({ behavior: REDUCED_MOTION() ? 'auto' : 'smooth', block: 'start' });
});

nextBtn.addEventListener('click', () => {
  const nextIdx = Math.min(ALL_PAGES.length - 1, activeIndex + 1);
  const el = document.getElementById(ALL_PAGES[nextIdx].id);
  if (el) el.scrollIntoView({ behavior: REDUCED_MOTION() ? 'auto' : 'smooth', block: 'start' });
});

// Track active sheet via IntersectionObserver (-80px top / -55% bottom)
const sheets = stack.querySelectorAll('.sheet');
const sheetObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        const idx = Number(entry.target.dataset.pageIndex);
        if (!Number.isNaN(idx)) setActivePage(idx);
      }
    }
  },
  { rootMargin: '-80px 0px -55% 0px', threshold: 0.01 }
);
sheets.forEach((el) => sheetObserver.observe(el));
