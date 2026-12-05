/**
 * /films 主展示页入口逻辑
 *
 * 统筹：
 * 1. Hero 11 帧麦布里奇点阵奔马（12 fps）；
 * 2. 6 部电影网格槽（Chip + 36px 引导细线 + 动态模糊光晕层 + 降级静态封面）；
 * 3. 单 Canvas Three.js 3D 狭缝扫描时间块舞台（支持滚动/空闲延迟激活、IntersectionObserver 视口播停、WebGL 降级）；
 * 4. 全局 pause / play 开关与原生 <dialog> 播放器联动暂停。
 */

import { BRAND, HERO_MARK, FILMS, REDUCED_MOTION } from './config.js';
import { createHeroDotMedia } from './dot-matrix.js';
import { FilmSource, getFilmStillUrl } from './film-synth.js';
import { FilmBlocksStage } from './film-blocks-3d.js';
import { createFilmPlayer } from './film-player.js';

document.title = BRAND.siteTitle;

const pageEl = document.querySelector('.films-page');
const heroEl = document.querySelector('.films-hero');
const horseCanvas = document.getElementById('hero-horse');
const gridEl = document.getElementById('films-grid');
const canvas3d = document.getElementById('films-canvas-3d');
const pauseBtn = document.getElementById('pause-toggle');
const wordmarkName = document.getElementById('hero-wordmark-name');
const wordmarkRole = document.getElementById('hero-wordmark-role');
const backLink = document.getElementById('back-link');
const brandLink = document.getElementById('brand-link');

if (wordmarkName) wordmarkName.textContent = BRAND.name;
if (wordmarkRole) wordmarkRole.textContent = BRAND.role;
if (backLink) {
  backLink.href = BRAND.backHref;
  backLink.textContent = `← ${BRAND.backLabel}`;
}
if (brandLink) {
  brandLink.href = BRAND.brandHref;
}

const reduced = REDUCED_MOTION();
let userPaused = false;
let modalOpen = false;
let stage3d = null;
const sources = [];
const slotRecords = [];

// 1. Hero Dot-Matrix Visual (Muybridge horse by default, or custom image / MP4 video via HERO_MARK)
const horse = createHeroDotMedia(horseCanvas, HERO_MARK, {
  color: '#fff8ec',
  playing: !reduced,
  initialPlate: 5,
});

function computeRunning() {
  return !reduced && !userPaused && !modalOpen;
}

function syncPlaybackState() {
  const running = computeRunning();
  horse.setPlaying(running);
  if (stage3d) stage3d.setRunning(running);
  pauseBtn.setAttribute('aria-pressed', String(userPaused));
  pauseBtn.textContent = userPaused ? 'play' : 'pause';
}

pauseBtn.addEventListener('click', () => {
  userPaused = !userPaused;
  syncPlaybackState();
});

// 2. Native Dialog Player
const player = createFilmPlayer({
  onOpen() {
    modalOpen = true;
    syncPlaybackState();
  },
  onClose() {
    modalOpen = false;
    syncPlaybackState();
  },
});

// 3. Build 6 Film Cells
FILMS.forEach((film, index) => {
  const cell = document.createElement('figure');
  cell.className = 'film-cell';

  const label = document.createElement('figcaption');
  label.className = 'film-label';
  label.innerHTML = `
    <span class="film-chip">${film.place} &middot; ${film.song}</span>
    <span class="film-leader" aria-hidden="true"></span>
  `;

  const slot = document.createElement('button');
  slot.type = 'button';
  slot.className = 'film-slot';
  slot.setAttribute('aria-label', `Play ${film.place} · ${film.song}`);

  const source = new FilmSource(film, { width: 480, height: 270 });
  sources.push(source);

  // Dynamic CSS ambient glow element behind the 3D block
  let glowEl;
  if (source.isVideo) {
    glowEl = source.getElement();
    glowEl.className = 'film-glow';
    glowEl.setAttribute('aria-hidden', 'true');
  } else {
    glowEl = document.createElement('canvas');
    glowEl.width = 160;
    glowEl.height = 90;
    glowEl.className = 'film-glow';
    glowEl.setAttribute('aria-hidden', 'true');
    const gctx = glowEl.getContext('2d');
    source.drawTo(gctx, 160, 90);
  }
  slot.appendChild(glowEl);

  // Fallback crisp still (active only if WebGL is unavailable or prefers-reduced-motion)
  const fallbackImg = document.createElement('img');
  fallbackImg.className = 'film-still-fallback';
  fallbackImg.alt = `${film.place} · ${film.song}`;
  fallbackImg.loading = 'lazy';
  fallbackImg.src = getFilmStillUrl(film, 640, 360);
  slot.appendChild(fallbackImg);

  slot.addEventListener('click', () => player.open(film));

  cell.appendChild(label);
  cell.appendChild(slot);
  gridEl.appendChild(cell);

  slotRecords.push({ slotEl: slot, glowEl, source, index });
});

// 4. WebGL2 Support Check + 3D Stage Initialization
function supportsWebGL2() {
  try {
    const test = document.createElement('canvas');
    return Boolean(test.getContext('webgl2'));
  } catch {
    return false;
  }
}

let stageActivated = false;
function activate3DStage() {
  if (stageActivated) return;
  stageActivated = true;

  if (reduced || !supportsWebGL2()) {
    slotRecords.forEach((r) => r.slotEl.classList.add('is-fallback'));
    canvas3d.style.display = 'none';
    return;
  }

  try {
    stage3d = new FilmBlocksStage(canvas3d, slotRecords);
    stage3d.setRunning(computeRunning());

    // Viewport IntersectionObserver (200px margin) — play only when near viewport
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number(entry.target.dataset.filmIndex);
          if (stage3d) stage3d.setSlotVisibility(idx, entry.isIntersecting);
        }
      },
      { rootMargin: '200px 0px 200px 0px' }
    );

    slotRecords.forEach((r) => {
      r.slotEl.dataset.filmIndex = String(r.index);
      io.observe(r.slotEl);
    });
  } catch (err) {
    console.warn('WebGL fallback activated:', err);
    slotRecords.forEach((r) => r.slotEl.classList.add('is-fallback'));
    canvas3d.style.display = 'none';
  }
}

// Activate 3D immediately on scroll (>40px) or shortly after idle so hero stays ultra-snappy
function onFirstScroll() {
  if (window.scrollY > 40) {
    activate3DStage();
    window.removeEventListener('scroll', onFirstScroll);
  }
}
window.addEventListener('scroll', onFirstScroll, { passive: true });
if ('requestIdleCallback' in window) {
  window.requestIdleCallback(() => activate3DStage(), { timeout: 1200 });
} else {
  setTimeout(() => activate3DStage(), 600);
}

// 5. Switch fixed topbar pill theme once scrolled past the sunset hero
const heroObserver = new IntersectionObserver(
  (entries) => {
    const pastHero = !entries[0].isIntersecting;
    pageEl.classList.toggle('is-past-hero', pastHero);
  },
  { threshold: 0.08 }
);
heroObserver.observe(heroEl);

// Pause cleanly when browser tab goes hidden
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    horse.setPlaying(false);
    if (stage3d) stage3d.setRunning(false);
  } else {
    syncPlaybackState();
  }
});
