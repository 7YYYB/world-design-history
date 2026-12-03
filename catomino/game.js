/* Catomino 3D Soft-Body Playroom & Puzzle Controller v3
 * - Fixed click/rotate teleport bug: home slots are locked once on level load (zero other-cat jumping!)
 * - Real grab-offset soft-body carrying + fluid velocity feeding multi-segment jelly physics
 * - Neighbor cat squish ripple when settling cats side by side (just like Catomino!)
 * - Silky "warm mochi melt" hover-rub petting (zero frantic shaking!) + curious cursor gaze
 * - 3D Feather Wand, Fish Biscuit Treats, Clickable Room Props & Free Playroom Sandbox
 */
(function () {
  'use strict';

  const Engine = window.CatominoEngine;
  const { LEVELS, SANDBOX_LEVEL, BIOME_LIST } = window.CatominoLevels;
  const { SoundEngine } = window.CatominoAudio;
  const { Scene3D } = window.CatominoRenderer3D;

  const $ = s => document.querySelector(s);
  const canvas = $('#game-canvas');
  const sound = new SoundEngine();
  let sandboxBiomeIdx = 0;

  let scene3d;
  try {
    scene3d = new Scene3D(canvas);
  } catch (err) {
    document.body.innerHTML = `<div style="display:grid;place-items:center;height:100vh;padding:24px;text-align:center;color:#54321e;background:#f7ead8"><div><h2>无法初始化 WebGL 3D</h2><p>请使用支持 WebGL 的现代浏览器打开。</p><a href="../index.html#/" style="color:#54321e">返回主页</a></div></div>`;
    return;
  }

  const STORAGE_KEY = 'qi_catomino_progress_v1';
  let progress = loadProgress();
  let currentLevelIdx = 0;
  let inSandbox = false;
  let level = LEVELS[0];
  let state = null;
  let evalRes = null;

  // Tool Mode: 'hand' | 'wand' | 'treat'
  let toolMode = 'hand';
  let wandState = { active: false, wx: 2, wz: 1.5, prevWx: 2, vx: 0, lastBellTime: 0 };
  let pointerWorld = null;

  // Gentle petting stroke tracker (requires calm continuous stroke — zero jitter!)
  let petTracker = { catId: null, lastX: 0, lastY: 0, dist: 0, strokes: 0, lastHeartTime: 0 };

  let drag = null;
  let hovered = null;
  let selected = null;
  let onboardingDismissed = false;
  let chipTimer = null;
  let winShown = false;
  let winDelay = null;

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  }

  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch { /* ignore */ }
  }

  function showChip(text, ms = 2200) {
    const el = $('#context-chip');
    clearTimeout(chipTimer);
    if (!text) {
      el.classList.remove('show');
      return;
    }
    el.textContent = text;
    el.classList.add('show');
    if (ms > 0) chipTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function describeCatWish(cat) {
    if (level.sandbox) return '';
    const parts = [];
    if (cat.traits?.includes('noisy')) parts.push('很吵闹');
    for (const r of cat.rules || []) {
      if (r.type === 'sun') parts.push(r.allCells ? '全身晒太阳' : '晒太阳');
      else if (r.type === 'shade') parts.push('睡阴凉处');
      else if (r.type === 'avoid_trait') parts.push(r.cn || '远离吵闹猫');
      else if (r.type === 'buddy') parts.push(r.cn || '贴着好朋友');
      else if (r.type === 'surface') parts.push('只睡软垫');
      else if (r.type === 'near_toy') parts.push('挨着小鱼');
      else if (r.type === 'edge') parts.push('贴边睡');
    }
    return parts.length ? `${cat.name} · ${parts.join(' / ')}` : '';
  }

  function setToolMode(mode) {
    toolMode = mode;
    wandState.active = mode === 'wand';
    $('#tool-hand').classList.toggle('active', mode === 'hand');
    $('#tool-wand').classList.toggle('active', mode === 'wand');
    $('#tool-treat').classList.toggle('active', mode === 'treat');
    canvas.classList.toggle('wand-mode', mode === 'wand');
    canvas.classList.toggle('treat-mode', mode === 'treat');
    sound.playPop(mode === 'wand' ? 660 : mode === 'treat' ? 580 : 500);
    if (mode === 'wand') showChip('晃动逗猫棒吸引猫猫', 1800);
    else if (mode === 'treat') showChip('点击地毯投喂小鱼干', 1800);
    else showChip('');
  }

  /* ============================
   * LEVEL & SANDBOX LOADING
   * ============================ */
  function loadLevelData(targetLevel, isSandboxMode) {
    clearTimeout(winDelay);
    inSandbox = !!isSandboxMode;
    level = targetLevel;
    winShown = false;
    drag = null;
    hovered = null;
    selected = null;

    scene3d.loadLevel(level);
    sound.setBiome(level.biome);

    const placedCats = {};
    const animCats = {};
    const placedMats = {};
    const animMats = {};
    const clutter = {};

    for (const exp of level.expansions || []) {
      placedMats[exp.id] = { placed: false, gx: 0, gy: 0, rot: 0 };
      animMats[exp.id] = { wx: 0, wz: 0, scale: 0.8, lift: 0 };
    }

    for (const cl of level.clutter || []) {
      clutter[cl.id] = { cleared: false, wx: cl.gx + 0.5, wy: 0.09, wz: cl.gy + 0.5, vx: 0, vy: 0, vz: 0, alpha: 1, scale: 1 };
    }

    for (const cat of level.cats) {
      placedCats[cat.id] = { placed: false, gx: 0, gy: 0, rot: cat.initialRot || 0 };
      animCats[cat.id] = {
        wx: scene3d.boardCenter.x,
        wz: scene3d.boardCenter.z,
        velX: 0,
        velZ: 0,
        baseScale: 0.82,
        scaleX: 0.78,
        scaleY: 1.20,
        svx: 0,
        svy: 0,
        tiltX: 0,
        tiltZ: 0,
        lift: 0,
        petMelt: 0,
        visualRotDelta: 0,
        blinkTimer: 1.5 + Math.random() * 3.5,
        blinking: false
      };
    }

    if (inSandbox) {
      const cozyDefaults = {
        sb_black: { placed: true, gx: 0, gy: 0, rot: 0 },
        sb_calico: { placed: true, gx: 1, gy: 1, rot: 1 },
        sb_pip: { placed: true, gx: 2, gy: 0, rot: 0 }
      };
      for (const [id, pos] of Object.entries(cozyDefaults)) {
        if (placedCats[id]) placedCats[id] = { ...pos };
      }
    }

    // Lock home slots ONCE per level load so rotating or clicking ONE cat NEVER shifts other cats!
    const homes = scene3d.computeInitialTrayHomes(level);
    state = { placedCats, animCats, placedMats, animMats, clutter, hintTarget: null, homes };

    for (const cat of level.cats) {
      const p = state.placedCats[cat.id];
      const a = state.animCats[cat.id];
      if (p.placed) {
        const b = Engine.getShapeBounds(Engine.rotateCells(cat.cells, p.rot));
        a.wx = p.gx + b.w / 2;
        a.wz = p.gy + b.h / 2;
        a.baseScale = 1.0;
      } else {
        const h = state.homes.catHomes[cat.id];
        a.wx = h.x;
        a.wz = h.z;
        a.baseScale = h.scale;
      }
    }
    for (const exp of level.expansions || []) {
      const h = state.homes.matHomes[exp.id];
      const a = state.animMats[exp.id];
      a.wx = h.x;
      a.wz = h.z;
      a.scale = h.scale;
    }

    recomputeEvaluation(false);
    updateHUD();
    hideModals();

    if (inSandbox) {
      showChip('轻轻来回抚摸猫猫可撸猫 · 点吉他/台灯/收音机有彩蛋', 3000);
    } else if (currentLevelIdx === 0 && !onboardingDismissed) {
      showChip('拖动拼猫 · 轻点旋转 · 轻抚猫背可撸猫', 3000);
    } else {
      showChip('');
    }
  }

  function loadLevel(idx) {
    currentLevelIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    loadLevelData(LEVELS[currentLevelIdx], false);
  }

  function enterSandbox() {
    loadLevelData(SANDBOX_LEVEL, true);
  }

  function recomputeEvaluation(checkWin = true) {
    evalRes = Engine.evaluateState(level, state);
    scene3d.syncBoardCells(level, state, evalRes);
    updatePawDots();

    if (inSandbox) return;

    if (checkWin) {
      if (evalRes.perfect) {
        recordWin(true);
        if (!winShown) {
          winShown = true;
          sound.playWin(true);
          scene3d.spawnParticles(scene3d.boardCenter.x, 0.8, scene3d.boardCenter.z, 22, ['#ffd85e', '#ff94b5', '#6ce892', '#7acaff']);
          scene3d.spawnSpriteParticles(scene3d.boardCenter.x, 0.9, scene3d.boardCenter.z, 'heart', 8);
          clearTimeout(winDelay);
          winDelay = setTimeout(() => openWinModal(true), 680);
        }
      } else if (evalRes.cleared) {
        recordWin(false);
        $('#btn-next-ready').classList.remove('hidden');
      } else {
        $('#btn-next-ready').classList.add('hidden');
        winShown = false;
      }
    }
  }

  function recordWin(perfect) {
    const prev = progress[level.id] || { cleared: false, perfect: false };
    progress[level.id] = { cleared: true, perfect: prev.perfect || perfect };
    saveProgress();
    updateHUD();
  }

  /* ============================
   * HUD & ILLUSTRATED MODALS
   * ============================ */
  function syncMoodIcon() {
    const el = $('#mood-ico');
    if (!el) return;
    if (scene3d.mood === 'night') {
      el.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M16.5 14.8A6.5 6.5 0 0 1 9.2 7.5a6.5 6.5 0 1 0 7.3 7.3z" fill="#ffe07d" stroke="#7d4a26" stroke-width="1.9" stroke-linejoin="round"/><circle cx="17" cy="7" r="1.4" fill="#ffe07d"/></svg>`;
    } else if (scene3d.mood === 'sunset') {
      el.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 16.5h16" stroke="#8c4724" stroke-width="2.2" stroke-linecap="round"/><path d="M7.2 16.5a4.8 4.8 0 0 1 9.6 0" fill="#ff9e4a" stroke="#8c4724" stroke-width="1.9"/><path d="M12 6.5v2.2M6.8 9.2l1.5 1.5M17.2 9.2l-1.5 1.5" stroke="#8c4724" stroke-width="2" stroke-linecap="round"/></svg>`;
    } else {
      el.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="4.3" fill="#ffd44f" stroke="#8c4f24" stroke-width="1.9"/><path d="M12 3.8v2M12 18.2v2M3.8 12h2M18.2 12h2M6.2 6.2l1.4 1.4M16.4 16.4l1.4 1.4M17.8 6.2l-1.4 1.4M7.6 16.4l-1.4 1.4" stroke="#8c4f24" stroke-width="2" stroke-linecap="round"/></svg>`;
    }
  }

  function updateHUD() {
    $('#hud-level-num').textContent = inSandbox ? '∞' : String(level.id).padStart(2, '0');
    $('#hud-level-title').textContent = level.title;
    const st = $('#hud-level-star');
    if (inSandbox) {
      st.textContent = '♥';
      st.style.color = '#f26b94';
    } else {
      const p = progress[level.id];
      st.textContent = p?.perfect ? '★' : p?.cleared ? '✓' : '☆';
      st.style.color = p?.perfect ? '#f2b429' : p?.cleared ? '#4bc976' : '#c5b1a1';
    }
    $('#btn-sandbox').classList.toggle('active', inSandbox);
    $('#sandbox-label').textContent = inSandbox ? '回关卡' : '吸猫乐园';
    $('#btn-theme').classList.toggle('hidden', !inSandbox);
    if (inSandbox && BIOME_LIST?.[sandboxBiomeIdx]) {
      $('#theme-label').textContent = BIOME_LIST[sandboxBiomeIdx].label;
    }
    $('#btn-hint').classList.toggle('hidden', inSandbox);
    $('#paw-dots').classList.toggle('hidden', inSandbox);
    syncMoodIcon();
  }

  function updatePawDots() {
    if (inSandbox) {
      $('#btn-next-ready').classList.add('hidden');
      return;
    }
    const wrap = $('#paw-dots');
    wrap.innerHTML = level.cats.map(cat => {
      const r = evalRes.catResults[cat.id];
      const cls = !r?.placed ? '' : r.happy ? 'happy' : 'grumpy';
      return `<span class="paw-dot ${cls}"></span>`;
    }).join('');
    $('#btn-next-ready').classList.toggle('hidden', !evalRes.cleared);
  }

  function makeBiomeThumbSVG(lv) {
    if (lv.biome === 'living_sun') {
      return `<svg viewBox="0 0 60 52" width="50" height="44">
        <rect width="60" height="52" fill="#dc9a50"/>
        <rect x="8" y="10" width="44" height="32" rx="8" fill="#ef96b2" stroke="#cc6f8e" stroke-width="2"/>
        <path d="M16 10v32M30 10v32M44 10v32" stroke="#ffd8e4" stroke-width="4" stroke-dasharray="6 6" opacity="0.7"/>
        <circle cx="22" cy="24" r="6" fill="#2c2830"/>
        <circle cx="38" cy="28" r="6.5" fill="#f29a38"/>
        <polygon points="0,0 24,0 44,52 20,52" fill="#fff3be" opacity="0.28"/>
      </svg>`;
    }
    if (lv.biome === 'sakura_tatami') {
      return `<svg viewBox="0 0 60 52" width="50" height="44">
        <rect width="60" height="52" fill="#c7c28a"/>
        <rect x="0" y="0" width="60" height="5" fill="#3f5949"/>
        <rect x="8" y="11" width="44" height="31" rx="8" fill="#fae2ea" stroke="#e094ae" stroke-width="2"/>
        <circle cx="22" cy="24" r="5" fill="#f4993a"/>
        <circle cx="42" cy="18" r="3.2" fill="#ff9eb8"/>
        <circle cx="14" cy="36" r="2.6" fill="#ff9eb8"/>
        <circle cx="46" cy="34" r="3" fill="#ff9eb8"/>
      </svg>`;
    }
    if (lv.biome === 'bakery_cafe') {
      return `<svg viewBox="0 0 60 52" width="50" height="44">
        <rect width="60" height="52" fill="#f3e6d0"/>
        <rect x="0" y="0" width="20" height="26" fill="#d99a6c"/><rect x="40" y="0" width="20" height="26" fill="#d99a6c"/>
        <rect x="20" y="26" width="20" height="26" fill="#d99a6c"/>
        <rect x="9" y="11" width="42" height="30" rx="8" fill="#fff3df" stroke="#d98b4c" stroke-width="2"/>
        <circle cx="23" cy="26" r="6" fill="#e69a3e"/>
        <circle cx="39" cy="26" r="5.5" fill="#c7ced6"/>
      </svg>`;
    }
    if (lv.biome === 'autumn_study') {
      return `<svg viewBox="0 0 60 52" width="50" height="44">
        <rect width="60" height="52" fill="#7c4b2b"/>
        <rect x="19" y="2" width="22" height="10" rx="2" fill="#a85038"/>
        <circle cx="30" cy="8" r="4" fill="#ffaa38"/>
        <rect x="9" y="14" width="42" height="29" rx="7" fill="#c96749" stroke="#f0d5a8" stroke-width="2"/>
        <circle cx="24" cy="28" r="6" fill="#2e2e36"/>
        <circle cx="40" cy="29" r="5" fill="#f2a83b"/>
      </svg>`;
    }
    if (lv.biome === 'garden_greenhouse') {
      return `<svg viewBox="0 0 60 52" width="50" height="44">
        <rect width="60" height="52" fill="#cfc6b0"/>
        <rect x="0" y="0" width="60" height="7" fill="#63916e"/>
        <rect x="9" y="11" width="42" height="31" rx="9" fill="#8cc799" stroke="#e4f5e0" stroke-width="2"/>
        <circle cx="17" cy="14" r="4.5" fill="#c294f2"/>
        <circle cx="44" cy="14" r="4" fill="#ff9ec2"/>
        <circle cx="30" cy="28" r="6" fill="#fbf9f5"/>
        <circle cx="41" cy="24" r="2.8" fill="#ffd659"/>
      </svg>`;
    }
    if (lv.biome === 'moonlit') {
      return `<svg viewBox="0 0 60 52" width="50" height="44">
        <rect width="60" height="52" fill="#2b3457"/>
        <rect x="8" y="10" width="44" height="32" rx="8" fill="#9283cc" stroke="#6d5ea8" stroke-width="2"/>
        <circle cx="44" cy="14" r="5" fill="#ffd978"/>
        <circle cx="26" cy="36" r="6" fill="#3a4154" stroke="#ff5c70" stroke-width="1.8"/>
        <circle cx="22" cy="22" r="5.5" fill="#fbf7f0"/>
      </svg>`;
    }
    if (lv.biome === 'bathroom') {
      return `<svg viewBox="0 0 60 52" width="50" height="44">
        <rect width="60" height="52" fill="#eae2d2"/>
        <rect x="9" y="10" width="42" height="32" rx="14" fill="#f2c455" stroke="#cfa036" stroke-width="2"/>
        <circle cx="41" cy="34" r="5.5" fill="#5ac2f7"/>
        <circle cx="24" cy="24" r="7" fill="#30303a"/>
        <circle cx="24" cy="27" r="3" fill="#e03a49"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 60 52" width="50" height="44">
      <rect width="60" height="52" fill="#ecc984"/>
      <rect x="0" y="0" width="13" height="52" fill="#46c4d4"/>
      <rect x="16" y="10" width="38" height="32" rx="6" fill="#ee7962" stroke="#c95b47" stroke-width="2"/>
      <rect x="24" y="10" width="6" height="32" fill="#fff5e9"/>
      <rect x="38" y="10" width="6" height="32" fill="#fff5e9"/>
      <circle cx="15" cy="36" r="5" fill="#e63e32"/>
    </svg>`;
  }

  function openLevelModal() {
    const totalStars = LEVELS.filter(l => progress[l.id]?.perfect).length;
    $('#modal-stars').textContent = `★ ${totalStars}/${LEVELS.length}`;
    const grid = $('#level-grid');
    grid.innerHTML = LEVELS.map((lv, i) => {
      const p = progress[lv.id];
      const sc = p?.perfect ? 'perfect' : p?.cleared ? 'cleared' : '';
      const ch = p?.perfect ? '★' : p?.cleared ? '✓' : '☆';
      return `
        <button class="level-tile biome-${lv.biome} ${!inSandbox && i === currentLevelIdx ? 'active' : ''}" data-idx="${i}">
          <div class="tile-thumb">${makeBiomeThumbSVG(lv)}</div>
          <div class="tile-info">
            <span class="tile-num">ROOM ${String(lv.id).padStart(2, '0')}</span>
            <strong>${lv.title}</strong>
          </div>
          <span class="tile-star ${sc}">${ch}</span>
        </button>
      `;
    }).join('');
    grid.querySelectorAll('[data-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        sound.playPop(540);
        loadLevel(Number(btn.dataset.idx));
      });
    });
    $('#level-modal').classList.remove('hidden');
  }

  function openWinModal(perfect) {
    const badge = $('#win-badge');
    badge.textContent = perfect ? '★' : '✓';
    badge.classList.toggle('clear-only', !perfect);
    $('#win-title').textContent = perfect ? '满分' : '拼好了';
    $('#win-desc').textContent = perfect ? '每只猫都很满意' : '还可以微调拿满星';
    $('#win-tweak').classList.toggle('hidden', perfect);
    $('#win-next').textContent = currentLevelIdx < LEVELS.length - 1 ? '下一关' : '去吸猫乐园';
    $('#win-modal').classList.remove('hidden');
  }

  function hideModals() {
    $('#level-modal').classList.add('hidden');
    $('#win-modal').classList.add('hidden');
  }

  /* ============================
   * SILKY MOCHI-MELT PETTING, NEIGHBOR SQUISH & PROPS
   * ============================ */
  function strokeCatGently(catId, extraBurst = false) {
    const cat = level.cats.find(c => c.id === catId);
    const a = state.animCats[catId];
    if (!cat || !a) return;

    // Smooth warm mochi melt — NO abrupt slamming or electrocution shaking!
    a.petMelt = Math.min(1.0, a.petMelt + (extraBurst ? 0.9 : 0.45));
    a.svx += 0.55;
    a.svy -= 0.48;
    scene3d.impulseCatJelly(catId, 0, -0.45, 0);
    sound.playPurr();

    const now = performance.now();
    if (extraBurst || now - petTracker.lastHeartTime > 480) {
      petTracker.lastHeartTime = now;
      scene3d.spawnSpriteParticles(a.wx, 0.72, a.wz, 'heart', extraBurst ? 3 : 1);
    }
    petTracker.strokes++;
    if (extraBurst || petTracker.strokes % 4 === 0) {
      sound.playTrill(cat.voice);
    }
  }

  /** Softly squish & nudge neighboring settled cats when a cat lands right beside them! */
  function squishNeighborsAround(placedCatId, wx, wz) {
    for (const other of level.cats) {
      if (other.id === placedCatId) continue;
      const op = state.placedCats[other.id];
      if (!op || !op.placed) continue;
      const oa = state.animCats[other.id];
      const dx = oa.wx - wx;
      const dz = oa.wz - wz;
      const d = Math.hypot(dx, dz);
      if (d > 0.05 && d < 2.25) {
        const push = (2.25 - d) / 2.25;
        oa.svx += 1.5 * push;
        oa.svy -= 1.3 * push;
        scene3d.impulseCatJelly(other.id, (dx / d) * 1.4 * push, -0.6 * push, (dz / d) * 1.4 * push);
      }
    }
  }

  function handlePropClick(propId, propKind) {
    const res = scene3d.triggerPropReaction(propId, propKind);
    if (propKind === 'guitar') { sound.playGuitarStrum(); showChip('🎸 弹了一段午后吉他', 1600); }
    else if (propKind === 'radio') { const style = sound.cycleBgmStyle(); showChip(`📻 切换音乐 · ${style.label}`, 2000); }
    else if (propKind === 'lamp') { sound.playLampClick(res?.lampOn); showChip(res?.lampOn ? '💡 暖光台灯已开启' : '💡 暖光台灯已关闭', 1500); }
    else if (propKind === 'cattree') { sound.playWandBell(); showChip('🧶 拨动了猫爬架毛球', 1500); }
    else if (propKind === 'luckycat') { sound.playLuckyChime(); showChip('🐱 招财猫向你招招手！', 1600); }
    else if (propKind === 'fireplace') { sound.playFireplaceCrackle(); showChip('🔥 炉火烧得更暖啦', 1600); }
    else if (propKind === 'pastry') { sound.playPop(660); showChip('🥐 刚出炉的香甜可颂', 1500); }
    else if (propKind === 'watering') { sound.playWaterSparkle(); showChip('💧 给花房浇浇水', 1500); }
    else if (propKind === 'sandcastle') { sound.playPop(600); showChip('🏰 海边小沙堡旗子飘扬', 1500); }
    else if (propKind === 'mug') { sound.playMugClink(); showChip('☕ 热腾腾的午后饮品', 1500); }
    else if (propKind === 'plant') sound.playLeafRustle();
    else if (propKind === 'yarn_basket') sound.playPop(560);
    else if (propKind === 'tub_bubbles') sound.playBubblePop();
    else if (propKind === 'crab') { sound.playBubblePop(); showChip('🦀 红螃蟹跳起了舞', 1600); }
    else if (propKind === 'roomba') { sound.playPop(420); showChip('🤖 扫地机先歇一会儿', 1800); }
    else if (propKind === 'starfish') sound.playPop(720);
  }

  function tossFishTreat(wx, wz) {
    scene3d.dropFishTreat(wx, wz);
    sound.playTreatMunch();
    let cheered = 0;
    for (const cat of level.cats) {
      const a = state.animCats[cat.id];
      const d = Math.hypot(a.wx - wx, a.wz - wz);
      if (d < 3.6) {
        a.petMelt = 1.0;
        a.svx += 1.6;
        a.svy -= 1.3;
        scene3d.impulseCatJelly(cat.id, 0, -0.8, 0);
        scene3d.spawnSpriteParticles(a.wx, 0.78, a.wz, 'heart', 3);
        if (cheered === 0) setTimeout(() => sound.playTrill(cat.voice), 180);
        cheered++;
      }
    }
    showChip(cheered > 0 ? '🐟 猫猫开心地吃掉小鱼干！' : '🐟 抛出一块小鱼干', 1700);
  }

  /* ============================
   * SOLVER HINT
   * ============================ */
  function triggerHint() {
    if (inSandbox) return;
    sound.playPop(580);
    const cl = (level.clutter || []).find(c => !state.clutter[c.id]?.cleared);
    if (cl) { state.hintTarget = { cells: [[cl.gx, cl.gy]], timer: 4.5 }; showChip('先点走杂物', 2200); return; }

    const res = Engine.solveLevel(level, { maxSolutions: 1, onlyHintExpansions: true });
    if (!res.solvable || !res.solution) return;
    const sol = res.solution;

    for (const exp of level.expansions || []) {
      const cur = state.placedMats[exp.id];
      const w = sol.placedMats[exp.id];
      if (w && (!cur?.placed || cur.gx !== w.gx || cur.gy !== w.gy || cur.rot !== w.rot)) {
        const sh = Engine.rotateCells(exp.cells, w.rot);
        state.hintTarget = { cells: sh.map(([dx, dy]) => [w.gx + dx, w.gy + dy]), timer: 5.0 };
        showChip(`把${exp.name}拼到金框`, 2600);
        return;
      }
    }

    const target =
      level.cats.find(c => !state.placedCats[c.id]?.placed) ||
      level.cats.find(c => !evalRes.catResults[c.id]?.happy) ||
      level.cats.find(c => {
        const p = state.placedCats[c.id];
        const w = sol.placedCats[c.id];
        return p.gx !== w.gx || p.gy !== w.gy || p.rot !== w.rot;
      });
    if (target) {
      const w = sol.placedCats[target.id];
      const sh = Engine.rotateCells(target.cells, w.rot);
      state.hintTarget = { cells: sh.map(([dx, dy]) => [w.gx + dx, w.gy + dy]), timer: 5.5 };
      selected = { type: 'cat', id: target.id };
      showChip(`${target.name} → 金框位置`, 2800);
    }
  }

  /* ============================
   * PUZZLE HELPERS
   * ============================ */
  function isMatOccupied(expId) {
    const pm = state.placedMats[expId];
    if (!pm || !pm.placed) return false;
    const exp = (level.expansions || []).find(e => e.id === expId);
    const keys = new Set(Engine.rotateCells(exp.cells, pm.rot).map(([dx, dy]) => Engine.keyOf(pm.gx + dx, pm.gy + dy)));
    for (const cat of level.cats) {
      const p = state.placedCats[cat.id];
      if (!p || !p.placed) continue;
      for (const [dx, dy] of Engine.rotateCells(cat.cells, p.rot)) {
        if (keys.has(Engine.keyOf(p.gx + dx, p.gy + dy))) return true;
      }
    }
    return false;
  }

  function clearClutter(clId) {
    const st = state.clutter[clId];
    if (!st || st.cleared) return;
    st.cleared = true;
    st.vx = (st.wx < scene3d.boardCenter.x ? -1 : 1) * 4.2;
    st.vy = 3.8;
    st.vz = -1.2;
    sound.playPop(560);
    scene3d.spawnParticles(st.wx, 0.35, st.wz, 10, ['#ffffff', '#ffe484', '#ffb3cb']);
    state.hintTarget = null;
    recomputeEvaluation(true);
  }

  function checkHazardOrWet(cat, gx, gy, rot) {
    const board = Engine.buildBoardCells(level, state.placedMats);
    const shape = Engine.rotateCells(cat.cells, rot);
    let wet = false, hazard = false;
    for (const [dx, dy] of shape) {
      const tile = board.get(Engine.keyOf(gx + dx, gy + dy));
      if (tile?.wet) wet = true;
      if (tile?.hazard) hazard = true;
    }
    if (wet || hazard) {
      const p = state.placedCats[cat.id];
      const a = state.animCats[cat.id];
      p.placed = false;
      a.scaleX = 0.78;
      a.scaleY = 1.32;
      a.lift = 1.1;
      sound.playMeow(cat.voice, 'panic');
      scene3d.spawnParticles(gx + 0.5, 0.45, gy + 0.5, 12, wet ? ['#58c6ff', '#ffffff'] : ['#ff5a68', '#ffd278']);
      showChip(wet ? `${cat.name}怕踩水` : (level.hazardVisual?.type === 'crab' ? '红螃蟹会夹尾巴' : '躲开扫地机'), 2000);
      return true;
    }
    return false;
  }

  /** Rotate ONLY the targeted cat/mat cleanly in place — NEVER moves any other cat! */
  function rotateItem(type, id) {
    if (type === 'cat') {
      const cat = level.cats.find(c => c.id === id);
      if (!cat) return;
      const p = state.placedCats[id];
      const a = state.animCats[id];
      const nextRot = (p.rot + 1) % 4;
      if (drag && drag.type === 'cat' && drag.id === id) {
        p.rot = nextRot;
        a.visualRotDelta = -Math.PI / 2;
        a.scaleX = 1.20;
        a.scaleY = 0.80;
        sound.playRotate();
        return;
      }
      if (p.placed) {
        for (const [nx, ny] of [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1]]) {
          if (Engine.canPlaceCat(level, state, id, p.gx + nx, p.gy + ny, nextRot).ok) {
            p.gx += nx;
            p.gy += ny;
            p.rot = nextRot;
            a.visualRotDelta = -Math.PI / 2;
            a.scaleX = 1.22;
            a.scaleY = 0.78;
            sound.playRotate();
            checkHazardOrWet(cat, p.gx, p.gy, p.rot);
            recomputeEvaluation(true);
            return;
          }
        }
        a.svx += 1.6;
        a.svy -= 1.2;
        sound.playBump();
      } else {
        // Rotate right in its own spot — ZERO recomputation of other cats' home positions!
        p.rot = nextRot;
        a.visualRotDelta = -Math.PI / 2;
        a.scaleX = 1.22;
        a.scaleY = 0.78;
        sound.playRotate();
      }
    } else if (type === 'mat') {
      const exp = (level.expansions || []).find(e => e.id === id);
      if (!exp) return;
      const pm = state.placedMats[id];
      const nextRot = (pm.rot + 1) % 4;
      if (drag && drag.type === 'mat' && drag.id === id) {
        pm.rot = nextRot;
        sound.playRotate();
      } else if (!pm.placed) {
        pm.rot = nextRot;
        sound.playRotate();
      } else if (!isMatOccupied(id)) {
        if (Engine.canPlaceExpansion(level, state.placedMats, state.clutter, id, pm.gx, pm.gy, nextRot).ok) {
          pm.rot = nextRot;
          sound.playRotate();
          recomputeEvaluation(true);
        } else sound.playBump();
      }
    }
  }

  function getDragSnapPreview() {
    if (!drag || !drag.moved) return null;
    if (drag.type === 'cat') {
      const cat = level.cats.find(c => c.id === drag.id);
      const p = state.placedCats[drag.id];
      const shape = Engine.rotateCells(cat.cells, p.rot);
      const b = Engine.getShapeBounds(shape);
      const centerWx = drag.wx + drag.offX;
      const centerWz = drag.wz + drag.offZ;
      const gx = Math.round(centerWx - b.w / 2);
      const gy = Math.round(centerWz - b.h / 2);
      const abs = shape.map(([dx, dy]) => [gx + dx, gy + dy]);
      const board = Engine.buildBoardCells(level, state.placedMats);
      if (!abs.some(([cx, cy]) => board.has(Engine.keyOf(cx, cy)))) return null;
      const check = Engine.canPlaceCat(level, state, drag.id, gx, gy, p.rot);
      return { type: 'cat', id: drag.id, gx, gy, cells: abs, valid: check.ok };
    }
    if (drag.type === 'mat') {
      const exp = (level.expansions || []).find(e => e.id === drag.id);
      const pm = state.placedMats[drag.id];
      const shape = Engine.rotateCells(exp.cells, pm.rot);
      const b = Engine.getShapeBounds(shape);
      const gx = Math.round(drag.wx + drag.offX - b.w / 2);
      const gy = Math.round(drag.wz + drag.offZ - b.h / 2);
      const abs = shape.map(([dx, dy]) => [gx + dx, gy + dy]);
      const near = gx >= scene3d.boardBox.minX - 2 && gx <= scene3d.boardBox.maxX + 1 && gy >= scene3d.boardBox.minZ - 2 && gy <= scene3d.boardBox.maxZ + 1;
      if (!near) return null;
      const check = Engine.canPlaceExpansion(level, state.placedMats, state.clutter, drag.id, gx, gy, pm.rot);
      return { type: 'mat', id: drag.id, gx, gy, cells: abs, valid: check.ok };
    }
    return null;
  }

  /* ============================
   * POINTER & KEYBOARD EVENTS
   * ============================ */
  canvas.addEventListener('pointerdown', e => {
    sound.ensureContext();
    onboardingDismissed = true;

    if (e.button === 2) {
      e.preventDefault();
      if (drag) rotateItem(drag.type, drag.id);
      else {
        const hit = scene3d.pickObject(e.clientX, e.clientY);
        if (hit && (hit.type === 'cat' || hit.type === 'mat')) rotateItem(hit.type, hit.id);
      }
      return;
    }
    if (e.button !== 0) return;

    const worldPt = scene3d.screenToWorld(e.clientX, e.clientY);
    const hit = scene3d.pickObject(e.clientX, e.clientY);

    if (hit?.type === 'prop') { handlePropClick(hit.id, hit.propKind); return; }
    if (toolMode === 'treat') { tossFishTreat(worldPt.x, worldPt.z); return; }

    if (toolMode === 'wand') {
      sound.playWandBell();
      scene3d.spawnSpriteParticles(worldPt.x, 0.72, worldPt.z, 'sparkle', 5);
      for (const cat of level.cats) {
        const a = state.animCats[cat.id];
        if (Math.hypot(a.wx - worldPt.x, a.wz - worldPt.z) < 2.8) {
          a.scaleX = 0.85;
          a.scaleY = 1.22;
          a.lift = 0.24;
          strokeCatGently(cat.id, true);
        }
      }
      return;
    }

    if (!hit) { selected = null; return; }
    canvas.setPointerCapture(e.pointerId);

    if (hit.type === 'clutter') {
      const st = state.clutter[hit.id];
      drag = { type: 'clutter', id: hit.id, startX: e.clientX, startY: e.clientY, wx: worldPt.x, wz: worldPt.z, offX: 0, offZ: 0, origWx: st.wx, origWz: st.wz, moved: false, startTime: performance.now() };
      sound.playPop(460);
      canvas.classList.add('dragging');
      return;
    }

    if (hit.type === 'mat') {
      if (isMatOccupied(hit.id)) { sound.playBump(); showChip('先抱起垫子上的猫', 1600); return; }
      const pm = state.placedMats[hit.id];
      const am = state.animMats[hit.id];
      selected = { type: 'mat', id: hit.id };
      drag = { type: 'mat', id: hit.id, startX: e.clientX, startY: e.clientY, wx: worldPt.x, wz: worldPt.z, offX: am.wx - worldPt.x, offZ: am.wz - worldPt.z, origPlaced: pm.placed, origGx: pm.gx, origGy: pm.gy, moved: false, startTime: performance.now() };
      pm.placed = false;
      sound.playPop(480);
      canvas.classList.add('dragging');
      recomputeEvaluation(false);
      return;
    }

    if (hit.type === 'cat') {
      const cat = level.cats.find(c => c.id === hit.id);
      const p = state.placedCats[hit.id];
      const a = state.animCats[hit.id];
      selected = { type: 'cat', id: hit.id };
      state.hintTarget = null;

      // Exact grab-offset so picking up a cat NEVER teleports its center abruptly!
      drag = {
        type: 'cat',
        id: hit.id,
        startX: e.clientX,
        startY: e.clientY,
        wx: worldPt.x,
        wz: worldPt.z,
        offX: Math.max(-0.9, Math.min(0.9, a.wx - worldPt.x)),
        offZ: Math.max(-0.9, Math.min(0.9, a.wz - worldPt.z)),
        origPlaced: p.placed,
        origGx: p.gx,
        origGy: p.gy,
        moved: false,
        startTime: performance.now()
      };
      p.placed = false;
      // Juicy soft plush stretch on pick-up!
      a.scaleX = 0.86;
      a.scaleY = 1.20;
      scene3d.impulseCatJelly(hit.id, 0, -0.9, 0);
      sound.playMeow(cat.voice, 'pickup');
      canvas.classList.add('dragging');
      const wish = describeCatWish(cat);
      if (wish) showChip(wish, 0);
      else showChip('');
      recomputeEvaluation(false);
    }
  });

  canvas.addEventListener('pointermove', e => {
    const rect = canvas.getBoundingClientRect();
    scene3d.setPointerNDC(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1);
    const pt = scene3d.screenToWorld(e.clientX, e.clientY);
    pointerWorld = pt;

    if (toolMode === 'wand') {
      wandState.prevWx = wandState.wx;
      wandState.wx = pt.x;
      wandState.wz = pt.z;
      wandState.vx = Math.max(-1, Math.min(1, (pt.x - wandState.prevWx) * 3));
      const speed = Math.abs(pt.x - wandState.prevWx);
      const now = performance.now();
      if (speed > 0.16 && now - wandState.lastBellTime > 420) {
        wandState.lastBellTime = now;
        sound.playWandBell();
      }
      for (const cat of level.cats) {
        const a = state.animCats[cat.id];
        if (Math.hypot(a.wx - pt.x, a.wz - pt.z) < 0.85 && now - petTracker.lastHeartTime > 450) {
          petTracker.lastHeartTime = now;
          a.svx -= 1.2;
          a.svy += 1.5;
          a.petMelt = 0.7;
          sound.playTrill(cat.voice);
          scene3d.spawnSpriteParticles(a.wx, 0.78, a.wz, 'heart', 2);
        }
      }
      return;
    }

    if (drag) {
      drag.wx = pt.x;
      drag.wz = pt.z;
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 7) drag.moved = true;
      if (drag.type === 'clutter' && drag.moved) {
        const st = state.clutter[drag.id];
        st.wx = pt.x;
        st.wz = pt.z;
        st.wy = 0.35;
      }
      return;
    }

    const hit = scene3d.pickObject(e.clientX, e.clientY);
    const changed = hit?.id !== hovered?.id || hit?.type !== hovered?.type;
    hovered = hit;
    canvas.classList.toggle('pointer', !!hit && hit.type !== 'prop');
    canvas.classList.toggle('petting', hit?.type === 'prop');

    // Gentle calm hover-rub petting (requires deliberate slow stroking ~75px so merely passing mouse NEVER triggers shaking!)
    if (hit?.type === 'cat' && toolMode === 'hand') {
      if (petTracker.catId === hit.id) {
        const step = Math.hypot(e.clientX - petTracker.lastX, e.clientY - petTracker.lastY);
        if (step > 1 && step < 40) {
          petTracker.dist += step;
          if (petTracker.dist > 78) {
            petTracker.dist = 0;
            strokeCatGently(hit.id, false);
          }
        }
      } else {
        petTracker.catId = hit.id;
        petTracker.dist = 0;
        petTracker.strokes = 0;
      }
      petTracker.lastX = e.clientX;
      petTracker.lastY = e.clientY;
    } else {
      petTracker.catId = null;
      petTracker.dist = 0;
    }

    if (changed) {
      if (hit?.type === 'cat') {
        const cat = level.cats.find(c => c.id === hit.id);
        const wish = cat ? describeCatWish(cat) : '';
        if (wish) showChip(wish, 0);
        else if (onboardingDismissed) showChip('');
      } else if (onboardingDismissed) {
        showChip('');
      }
    }
  });

  function finishDrag() {
    if (!drag) return;
    const d = drag;
    drag = null;
    canvas.classList.remove('dragging');
    const quickTap = !d.moved && (performance.now() - d.startTime < 260);
    if (onboardingDismissed) showChip('');

    if (d.type === 'clutter') {
      const st = state.clutter[d.id];
      const board = Engine.buildBoardCells(level, state.placedMats);
      if (quickTap || !board.has(Engine.keyOf(Math.floor(st.wx), Math.floor(st.wz)))) clearClutter(d.id);
      else { st.wx = d.origWx; st.wz = d.origWz; st.wy = 0.09; }
      return;
    }

    if (d.type === 'mat') {
      const exp = (level.expansions || []).find(ex => ex.id === d.id);
      const pm = state.placedMats[d.id];
      if (quickTap) {
        pm.placed = d.origPlaced; pm.gx = d.origGx; pm.gy = d.origGy;
        rotateItem('mat', d.id);
        recomputeEvaluation(true);
        return;
      }
      const b = Engine.getShapeBounds(Engine.rotateCells(exp.cells, pm.rot));
      const gx = Math.round(d.wx + d.offX - b.w / 2);
      const gy = Math.round(d.wz + d.offZ - b.h / 2);
      if (Engine.canPlaceExpansion(level, state.placedMats, state.clutter, d.id, gx, gy, pm.rot).ok) {
        pm.placed = true; pm.gx = gx; pm.gy = gy;
        sound.playPop(620);
        scene3d.spawnParticles(gx + b.w / 2, 0.35, gy + b.h / 2, 10, ['#ffffff', '#ffe49c']);
      } else {
        pm.placed = false;
        sound.playBump();
      }
      recomputeEvaluation(true);
      return;
    }

    if (d.type === 'cat') {
      const cat = level.cats.find(c => c.id === d.id);
      const p = state.placedCats[d.id];
      const a = state.animCats[d.id];
      if (quickTap) {
        p.placed = d.origPlaced; p.gx = d.origGx; p.gy = d.origGy;
        rotateItem('cat', d.id);
        recomputeEvaluation(true);
        return;
      }
      const shape = Engine.rotateCells(cat.cells, p.rot);
      const b = Engine.getShapeBounds(shape);
      const centerWx = d.wx + d.offX;
      const centerWz = d.wz + d.offZ;
      const gx = Math.round(centerWx - b.w / 2);
      const gy = Math.round(centerWz - b.h / 2);

      if (Engine.canPlaceCat(level, state, d.id, gx, gy, p.rot).ok) {
        p.placed = true; p.gx = gx; p.gy = gy;
        // Juicy mochi marshmallow landing squish + jelly wave!
        a.scaleX = 1.26;
        a.scaleY = 0.68;
        scene3d.impulseCatJelly(d.id, 0, -1.6, 0);

        const panicked = checkHazardOrWet(cat, gx, gy, p.rot);
        if (!panicked) {
          const ev = Engine.evaluateState(level, state);
          const happy = inSandbox || ev.catResults[cat.id]?.happy;
          sound.playPlop(happy, Math.max(0, ev.happyCount - 1));
          setTimeout(() => sound.playMeow(cat.voice, happy ? 'happy' : 'grumpy'), 90);
          const landX = gx + b.w / 2, landZ = gy + b.h / 2;
          squishNeighborsAround(d.id, landX, landZ);
          scene3d.spawnParticles(landX, 0.42, landZ, happy ? 10 : 5, happy ? ['#76ec96', '#fff0a6', '#ffa8c6'] : ['#ff98a4', '#ffd099']);
        }
      } else {
        const board = Engine.buildBoardCells(level, state.placedMats);
        const touchedRug = shape.some(([dx, dy]) => board.has(Engine.keyOf(gx + dx, gy + dy)));
        p.placed = false;
        a.scaleX = 1.22;
        a.scaleY = 0.74;
        scene3d.impulseCatJelly(d.id, 0, -1.2, 0);

        if (touchedRug) {
          // Invalid overlap on rug -> soft bump back to its parked floor spot
          sound.playBump();
        } else {
          // Free cozy floor parking! Let the cat lounge right where you set it down on the wooden floor!
          const marginX = scene3d.boardSpan.w * 0.5 + 3.2;
          const marginZ = scene3d.boardSpan.h * 0.5 + 1.8;
          state.homes.catHomes[d.id] = {
            ...state.homes.catHomes[d.id],
            x: Math.max(scene3d.boardCenter.x - marginX, Math.min(scene3d.boardCenter.x + marginX, centerWx)),
            z: Math.max(scene3d.boardCenter.z - marginZ, Math.min(scene3d.boardCenter.z + marginZ, centerWz))
          };
          sound.playPlop(true, 0);
        }
      }
      recomputeEvaluation(true);
    }
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('wheel', e => {
    const t = drag?.type || hovered?.type;
    const id = drag?.id || hovered?.id;
    if (t === 'cat' || t === 'mat') {
      e.preventDefault();
      rotateItem(t, id);
    }
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (e.key === 'r' || e.key === 'R' || e.key === ' ') {
      const target = drag || selected || hovered;
      if (target && (target.type === 'cat' || target.type === 'mat')) {
        e.preventDefault();
        rotateItem(target.type, target.id);
      }
    } else if (e.key === 'v' || e.key === 'V') {
      const cam = scene3d.cycleCameraMode();
      sound.playPop(580);
      showChip(`📐 3D 视角 · ${cam.label}`, 1600);
    } else if (e.key === 't' || e.key === 'T') {
      const m = scene3d.cycleMood();
      syncMoodIcon();
      sound.playPop(620);
      showChip(`${m.id === 'night' ? '🌙' : m.id === 'sunset' ? '🌇' : '☀️'} 光影 · ${m.label}`, 1600);
    } else if (e.key === 'Escape') {
      if (toolMode !== 'hand') setToolMode('hand');
      hideModals();
    }
  });

  /* ============================
   * HUD & TOY DOCK BUTTONS
   * ============================ */
  $('#btn-levels').addEventListener('click', () => { sound.playPop(500); openLevelModal(); });
  $('#close-levels').addEventListener('click', hideModals);
  $('#level-modal').addEventListener('click', e => { if (e.target.id === 'level-modal') hideModals(); });
  $('#win-modal').addEventListener('click', e => { if (e.target.id === 'win-modal') hideModals(); });

  $('#btn-sandbox').addEventListener('click', () => { sound.playPop(580); if (inSandbox) loadLevel(currentLevelIdx); else enterSandbox(); });
  $('#modal-sandbox-btn').addEventListener('click', () => { sound.playPop(600); enterSandbox(); });

  $('#btn-theme').addEventListener('click', () => {
    if (!inSandbox || !BIOME_LIST?.length) return;
    sandboxBiomeIdx = (sandboxBiomeIdx + 1) % BIOME_LIST.length;
    const picked = BIOME_LIST[sandboxBiomeIdx];
    SANDBOX_LEVEL.biome = picked.id;
    SANDBOX_LEVEL.defaultMood = picked.defaultMood;
    scene3d.loadLevel(SANDBOX_LEVEL);
    sound.setBiome(picked.id);
    recomputeEvaluation(false);
    updateHUD();
    sound.playPop(640);
    showChip(`🎨 切换房间 · ${picked.label}`, 1800);
  });

  $('#btn-camera').addEventListener('click', () => {
    sound.ensureContext();
    const cam = scene3d.cycleCameraMode();
    sound.playPop(580);
    showChip(`📐 3D 视角 · ${cam.label}`, 1600);
  });

  $('#btn-mood').addEventListener('click', () => {
    sound.ensureContext();
    const m = scene3d.cycleMood();
    syncMoodIcon();
    sound.playPop(620);
    showChip(`${m.id === 'night' ? '🌙' : m.id === 'sunset' ? '🌇' : '☀️'} 光影 · ${m.label}`, 1600);
  });

  $('#tool-hand').addEventListener('click', () => setToolMode('hand'));
  $('#tool-wand').addEventListener('click', () => setToolMode(toolMode === 'wand' ? 'hand' : 'wand'));
  $('#tool-treat').addEventListener('click', () => setToolMode(toolMode === 'treat' ? 'hand' : 'treat'));

  $('#btn-hint').addEventListener('click', triggerHint);
  $('#btn-reset').addEventListener('click', () => { sound.playPop(440); if (inSandbox) enterSandbox(); else loadLevel(currentLevelIdx); });

  $('#btn-rotate').addEventListener('click', () => {
    sound.ensureContext();
    if (toolMode !== 'hand') setToolMode('hand');
    if (selected && (selected.type === 'cat' || selected.type === 'mat')) {
      rotateItem(selected.type, selected.id);
    } else {
      const first = level.cats.find(c => !state.placedCats[c.id]?.placed) || level.cats[0];
      if (first) { selected = { type: 'cat', id: first.id }; rotateItem('cat', first.id); }
    }
  });

  $('#btn-next-ready').addEventListener('click', () => openWinModal(evalRes.perfect));
  $('#win-tweak').addEventListener('click', hideModals);
  $('#win-replay').addEventListener('click', () => { sound.playPop(460); loadLevel(currentLevelIdx); });
  $('#win-next').addEventListener('click', () => { sound.playPop(600); if (currentLevelIdx < LEVELS.length - 1) loadLevel(currentLevelIdx + 1); else enterSandbox(); });

  $('#btn-bgm').addEventListener('click', () => { sound.setBgmMuted(!sound.bgmMuted); $('#btn-bgm').classList.toggle('muted', sound.bgmMuted); });
  $('#btn-sfx').addEventListener('click', () => { sound.setSfxMuted(!sound.sfxMuted); $('#btn-sfx').classList.toggle('muted', sound.sfxMuted); if (!sound.sfxMuted) sound.playPop(540); });

  /* ============================
   * RESIZE & 60FPS SOFT-BODY LOOP
   * ============================ */
  function onResize() {
    scene3d.resize(window.innerWidth, window.innerHeight);
    if (state) state.homes = scene3d.computeInitialTrayHomes(level);
  }
  window.addEventListener('resize', onResize);

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.04);
    lastTime = now;
    const t = now / 1000;

    if (!document.hidden && state) {
      updatePhysics(dt);
      const preview = getDragSnapPreview();
      scene3d.render(level, state, evalRes, drag, hovered, selected, preview, wandState, pointerWorld, t, dt);
    }
    requestAnimationFrame(loop);
  }

  function updatePhysics(dt) {
    if (state.hintTarget) {
      state.hintTarget.timer -= dt;
      if (state.hintTarget.timer <= 0) state.hintTarget = null;
    }

    for (const cl of level.clutter || []) {
      const st = state.clutter[cl.id];
      if (st.cleared && st.alpha > 0) {
        st.wx += st.vx * dt; st.wy += st.vy * dt; st.wz += st.vz * dt;
        st.vy -= 9.5 * dt;
        st.alpha = Math.max(0, st.alpha - dt * 2.2);
        st.scale = Math.max(0.15, st.scale - dt * 1.4);
      }
    }

    for (const exp of level.expansions || []) {
      const pm = state.placedMats[exp.id];
      const am = state.animMats[exp.id];
      const isDragged = drag?.type === 'mat' && drag.id === exp.id;
      const b = Engine.getShapeBounds(Engine.rotateCells(exp.cells, pm.rot));
      let tx, tz, ts, tl;
      if (isDragged) { tx = drag.wx + drag.offX; tz = drag.wz + drag.offZ; ts = 1.0; tl = 1; }
      else if (pm.placed) { tx = pm.gx + b.w / 2; tz = pm.gy + b.h / 2; ts = 1.0; tl = 0; }
      else { const h = state.homes.matHomes[exp.id]; tx = h.x; tz = h.z; ts = h.scale; tl = 0; }
      const k = Math.min(1, dt * (isDragged ? 22 : 12));
      am.wx += (tx - am.wx) * k; am.wz += (tz - am.wz) * k;
      am.scale += (ts - am.scale) * k; am.lift += (tl - am.lift) * k;
    }

    for (const cat of level.cats) {
      const p = state.placedCats[cat.id];
      const a = state.animCats[cat.id];
      const isDragged = drag?.type === 'cat' && drag.id === cat.id;
      const b = Engine.getShapeBounds(Engine.rotateCells(cat.cells, p.rot));

      // Gentle smooth melt decay when not being stroked
      if (a.petMelt > 0) a.petMelt = Math.max(0, a.petMelt - dt * 0.65);

      let tx, tz, ts, tl;
      if (isDragged) {
        tx = drag.wx + drag.offX;
        tz = drag.wz + drag.offZ;
        ts = 1.02;
        tl = 1;
      } else if (p.placed) {
        tx = p.gx + b.w / 2;
        tz = p.gy + b.h / 2;
        ts = 1.0;
        tl = 0;
      } else {
        const h = state.homes.catHomes[cat.id];
        tx = h.x;
        tz = h.z;
        ts = h.scale;
        tl = 0;
      }

      const prevWx = a.wx;
      const prevWz = a.wz;
      const k = Math.min(1, dt * (isDragged ? 22 : 12));
      a.wx += (tx - a.wx) * k;
      a.wz += (tz - a.wz) * k;

      // Smoothed real world velocity -> drives multi-segment liquid-cat jelly trail & bend!
      const rawVx = (a.wx - prevWx) / Math.max(0.008, dt);
      const rawVz = (a.wz - prevWz) / Math.max(0.008, dt);
      a.velX += (rawVx - a.velX) * Math.min(1, dt * 16);
      a.velZ += (rawVz - a.velZ) * Math.min(1, dt * 16);

      const tTiltX = isDragged ? Math.max(-0.24, Math.min(0.24, a.velX * 0.032)) : 0;
      const tTiltZ = isDragged ? Math.max(-0.20, Math.min(0.20, a.velZ * 0.028)) : 0;

      a.baseScale += (ts - a.baseScale) * k;
      a.lift += (tl - a.lift) * Math.min(1, dt * 14);
      a.tiltX += (tTiltX - a.tiltX) * Math.min(1, dt * 12);
      a.tiltZ += (tTiltZ - a.tiltZ) * Math.min(1, dt * 12);
      a.visualRotDelta *= Math.pow(0.001, dt);
      if (Math.abs(a.visualRotDelta) < 0.005) a.visualRotDelta = 0;

      // Soft plush mochi marshmallow spring constants (juicy gentle jiggle, zero harsh snap!)
      const stiff = 140;
      const damp = 9.2;
      a.svx += ((1 - a.scaleX) * stiff - a.svx * damp) * dt;
      a.svy += ((1 - a.scaleY) * stiff - a.svy * damp) * dt;
      a.scaleX += a.svx * dt;
      a.scaleY += a.svy * dt;

      a.blinkTimer -= dt;
      if (a.blinkTimer <= 0) {
        a.blinking = !a.blinking;
        a.blinkTimer = a.blinking ? 0.13 : (2.4 + Math.random() * 4.2);
      }
    }
  }

  onResize();
  loadLevel(0);
  requestAnimationFrame(loop);
})();
