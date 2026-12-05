/**
 * Native <dialog> Film Player
 * 支持原生 <video>（当配置了 videoUrl）与内置程序化电影画布双模式，
 * 复刻自定义播控条：play/pause/play again、进度拖动、时间码、sound on/off、2200ms 静止自动隐藏。
 */

import { renderFilmFrame, getFilmStillUrl, createAmbientSound } from './film-synth.js';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function createFilmPlayer({ onOpen, onClose }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'film-dialog';
  dialog.setAttribute('aria-label', 'Film player');
  dialog.innerHTML = `
    <div class="player-stage">
      <canvas class="player-media player-canvas" width="960" height="540"></canvas>
      <video class="player-media player-video" playsinline preload="auto" style="display:none"></video>
      <img class="player-poster" alt="" />
      <div class="player-chrome">
        <div class="player-head">
          <span class="player-title-pill"></span>
          <button type="button" class="glass-pill player-close" aria-label="Close player">close ×</button>
        </div>
        <div class="player-controls">
          <button type="button" class="glass-pill player-toggle">pause</button>
          <input type="range" class="player-seek" min="0" max="1000" value="0" aria-label="Seek timeline" />
          <span class="player-time">0:00 / 0:00</span>
          <button type="button" class="glass-pill player-sound">sound off</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(dialog);

  const stage = dialog.querySelector('.player-stage');
  const canvas = dialog.querySelector('.player-canvas');
  const ctx = canvas.getContext('2d');
  const video = dialog.querySelector('.player-video');
  const poster = dialog.querySelector('.player-poster');
  const titleEl = dialog.querySelector('.player-title-pill');
  const closeBtn = dialog.querySelector('.player-close');
  const toggleBtn = dialog.querySelector('.player-toggle');
  const seekInput = dialog.querySelector('.player-seek');
  const timeEl = dialog.querySelector('.player-time');
  const soundBtn = dialog.querySelector('.player-sound');

  let activeFilm = null;
  let playing = false;
  let ended = false;
  let muted = true;
  let currentTime = 0;
  let duration = 18;
  let lastNow = 0;
  let rafId = 0;
  let idleTimer = 0;
  let ambient = null;
  let seeking = false;

  function resetIdle() {
    stage.classList.remove('is-idle');
    clearTimeout(idleTimer);
    if (playing && !ended) {
      idleTimer = window.setTimeout(() => {
        stage.classList.add('is-idle');
      }, 2200);
    }
  }

  function syncUi() {
    toggleBtn.textContent = ended ? 'play again' : playing ? 'pause' : 'play';
    soundBtn.textContent = muted ? 'sound off' : 'sound on';
    soundBtn.setAttribute('aria-pressed', String(!muted));
    timeEl.textContent = `${formatClock(currentTime)} / ${formatClock(duration)}`;
    if (!seeking) {
      const ratio = duration > 0 ? currentTime / duration : 0;
      seekInput.value = String(Math.round(ratio * 1000));
    }
  }

  function startSoundIfNeeded() {
    if (!activeFilm || muted) return;
    if (activeFilm.videoUrl) {
      video.muted = false;
    } else {
      if (!ambient) ambient = createAmbientSound(activeFilm.audioFreqs);
      ambient.start();
    }
  }

  function stopSound() {
    if (activeFilm && activeFilm.videoUrl) {
      video.muted = true;
    }
    if (ambient) {
      ambient.stop();
    }
  }

  function loop(now) {
    if (!activeFilm) return;
    rafId = requestAnimationFrame(loop);

    const dt = Math.min(0.08, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (activeFilm.videoUrl) {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        duration = video.duration;
      }
      currentTime = video.currentTime || 0;
      syncUi();
      return;
    }

    if (playing && !seeking) {
      currentTime += dt;
      if (currentTime >= duration) {
        currentTime = duration;
        playing = false;
        ended = true;
        stopSound();
        stage.classList.remove('is-idle');
      }
      renderFilmFrame(activeFilm.synthPreset, ctx, canvas.width, canvas.height, currentTime);
      syncUi();
    }
  }

  function open(film) {
    activeFilm = film;
    duration = film.duration || 18;
    currentTime = 0;
    ended = false;
    playing = true;
    muted = true;

    titleEl.textContent = `${film.place} · ${film.song}`;
    poster.src = getFilmStillUrl(film, 960, 540);
    poster.classList.remove('is-hidden');

    if (film.videoUrl) {
      canvas.style.display = 'none';
      video.style.display = 'block';
      video.src = film.videoUrl;
      video.currentTime = 0;
      video.muted = true;
      video.play().then(() => {
        poster.classList.add('is-hidden');
      }).catch(() => {});
    } else {
      video.style.display = 'none';
      canvas.style.display = 'block';
      renderFilmFrame(film.synthPreset, ctx, canvas.width, canvas.height, 0);
      setTimeout(() => {
        if (activeFilm === film) poster.classList.add('is-hidden');
      }, 220);
    }

    if (onOpen) onOpen(film);
    dialog.showModal();
    syncUi();
    resetIdle();

    lastNow = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function close() {
    if (!dialog.open) return;
    dialog.close();
  }

  function cleanup() {
    cancelAnimationFrame(rafId);
    clearTimeout(idleTimer);
    stopSound();
    ambient = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    activeFilm = null;
    playing = false;
    if (onClose) onClose();
  }

  dialog.addEventListener('close', cleanup);

  // Close on backdrop click
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });

  closeBtn.addEventListener('click', close);

  toggleBtn.addEventListener('click', () => {
    if (!activeFilm) return;
    if (ended) {
      currentTime = 0;
      ended = false;
      playing = true;
      if (activeFilm.videoUrl) {
        video.currentTime = 0;
        video.play().catch(() => {});
      }
      startSoundIfNeeded();
    } else {
      playing = !playing;
      if (activeFilm.videoUrl) {
        if (playing) video.play().catch(() => {});
        else video.pause();
      }
      if (playing) startSoundIfNeeded();
      else stopSound();
    }
    lastNow = performance.now();
    syncUi();
    resetIdle();
  });

  soundBtn.addEventListener('click', () => {
    if (!activeFilm) return;
    muted = !muted;
    if (!muted && playing) startSoundIfNeeded();
    else stopSound();
    syncUi();
    resetIdle();
  });

  seekInput.addEventListener('pointerdown', () => { seeking = true; });
  seekInput.addEventListener('input', () => {
    if (!activeFilm) return;
    const ratio = Number(seekInput.value) / 1000;
    currentTime = ratio * duration;
    ended = false;
    if (activeFilm.videoUrl) {
      video.currentTime = currentTime;
    } else {
      renderFilmFrame(activeFilm.synthPreset, ctx, canvas.width, canvas.height, currentTime);
    }
    syncUi();
    resetIdle();
  });
  seekInput.addEventListener('change', () => { seeking = false; });

  video.addEventListener('ended', () => {
    playing = false;
    ended = true;
    stopSound();
    stage.classList.remove('is-idle');
    syncUi();
  });

  stage.addEventListener('pointermove', resetIdle, { passive: true });
  stage.addEventListener('click', (e) => {
    if (e.target.closest('button, input')) return;
    toggleBtn.click();
  });

  return { open, close };
}
