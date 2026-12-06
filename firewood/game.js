(function () {
  'use strict';

  /**
   * Firewood Splitting Simulator — Main Game Loop:
   * - 10-Minute Real-Time Day-Night Cycle (10-Minute Stepped Digital Clock)
   * - Plan B Front-First Physical Target Selection (non-piercing weapons always hit frontmost slab)
   * - Finer Wood Splitting (~7.5% cross-section / ~12–16 fine sticks per log)
   * - 18-Weapon Blind-Box Gacha System (Roll -> Equip & Replace or Discard, no hoarding)
   * - Pure-Numeric Restrained Score Popups + MISS Combo Breaker + 14 Timber & Meme Objects
   */

  const SAVE_KEY = 'firewood_sim_save_v1';
  const LOG_HEIGHT = 0.45;
  const LOG_BASE_RADIUS = 0.255;
  const MAX_PILE_MESHES = 160;
  const DAY_DURATION_SECONDS = 600.0; // 10 real minutes = 1 full 24h game day

  const STATE = {
    points: 0,
    displayedPoints: 0,
    logsChopped: 0,
    totalPiecesStacked: 10,
    equippedWeaponId: 'classic_axe',
    mastery: { swift: 0, power: 0, harvest: 0, luck: 0 },
    discoveredSpecies: { oak: 1 },
    muted: false,
    comboCount: 0,
    comboTimer: 0,
    comboMaxTime: 3.6,
    dayCount: 1,
    dayHours: 13.5, // Start at sunlit 13:30 afternoon
    hasOrbited: false,
    hasChopped: false
  };

  function fmtNum(n) {
    return Math.round(n || 0).toLocaleString('en-US');
  }

  function migrateTierToWeapon(tier) {
    const map = {
      1: 'classic_axe',
      2: 'hatchet',
      3: 'katana',
      4: 'buster_sword',
      5: 'lightsaber',
      6: 'stormbreaker'
    };
    return map[tier] || 'classic_axe';
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.points === 'number' && parsed.points >= 0) STATE.points = Math.floor(parsed.points);
      STATE.displayedPoints = STATE.points;
      if (typeof parsed.logsChopped === 'number') STATE.logsChopped = Math.max(0, Math.floor(parsed.logsChopped));
      if (typeof parsed.totalPiecesStacked === 'number') {
        STATE.totalPiecesStacked = Math.max(10, Math.floor(parsed.totalPiecesStacked));
      }
      if (typeof parsed.equippedWeaponId === 'string') {
        STATE.equippedWeaponId = window.FirewoodAxes.getWeaponById(parsed.equippedWeaponId).id;
      } else if (typeof parsed.equippedTier === 'number') {
        STATE.equippedWeaponId = migrateTierToWeapon(parsed.equippedTier);
      }
      if (parsed.mastery) {
        ['swift', 'power', 'harvest', 'luck'].forEach(function (k) {
          if (typeof parsed.mastery[k] === 'number') {
            STATE.mastery[k] = Math.max(0, Math.min(20, Math.floor(parsed.mastery[k])));
          }
        });
      }
      if (parsed.discoveredSpecies && typeof parsed.discoveredSpecies === 'object') {
        STATE.discoveredSpecies = Object.assign({ oak: 1 }, parsed.discoveredSpecies);
      }
      if (typeof parsed.muted === 'boolean') STATE.muted = parsed.muted;
      if (typeof parsed.dayCount === 'number' && parsed.dayCount >= 1) STATE.dayCount = Math.floor(parsed.dayCount);
      if (typeof parsed.dayHours === 'number' && parsed.dayHours >= 0 && parsed.dayHours < 24) {
        STATE.dayHours = parsed.dayHours;
      }
    } catch (e) {
      // Ignore storage errors
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          points: STATE.points,
          logsChopped: STATE.logsChopped,
          totalPiecesStacked: STATE.totalPiecesStacked,
          equippedWeaponId: STATE.equippedWeaponId,
          mastery: STATE.mastery,
          discoveredSpecies: STATE.discoveredSpecies,
          muted: STATE.muted,
          dayCount: STATE.dayCount,
          dayHours: STATE.dayHours
        })
      );
    } catch (e) {
      // Ignore storage errors
    }
  }

  function resetSave() {
    STATE.points = 0;
    STATE.displayedPoints = 0;
    STATE.logsChopped = 0;
    STATE.totalPiecesStacked = 10;
    STATE.equippedWeaponId = 'classic_axe';
    STATE.mastery = { swift: 0, power: 0, harvest: 0, luck: 0 };
    STATE.discoveredSpecies = { oak: 1 };
    STATE.comboCount = 0;
    STATE.comboTimer = 0;
    STATE.dayCount = 1;
    STATE.dayHours = 13.5;
    persistSave();
  }

  const dom = {
    canvas: document.getElementById('game-canvas'),
    loading: document.getElementById('loading-screen'),
    loadingBar: document.getElementById('loading-bar-fill'),
    loadingDetail: document.getElementById('loading-detail'),
    hint: document.getElementById('hint-overlay'),
    toast: document.getElementById('toast-banner'),
    floatLayer: document.getElementById('float-layer'),
    hudPoints: document.getElementById('hud-points'),
    hudCombo: document.getElementById('hud-combo'),
    hudComboText: document.getElementById('hud-combo-text'),
    hudComboBar: document.getElementById('hud-combo-bar'),
    hudLogs: document.getElementById('hud-logs'),
    hudPieces: document.getElementById('hud-pieces'),
    clockDay: document.getElementById('clock-day'),
    clockTime: document.getElementById('clock-time'),
    btnWorkshop: document.getElementById('btn-workshop'),
    btnAxeName: document.getElementById('btn-axe-name'),
    affordDot: document.getElementById('workshop-afford-dot'),
    btnSound: document.getElementById('btn-sound'),
    soundSvgOn: document.getElementById('sound-svg-on'),
    soundSvgOff: document.getElementById('sound-svg-off'),
    speciesBadge: document.getElementById('species-badge'),
    axeEffectTag: document.getElementById('axe-effect-tag'),
    drawer: document.getElementById('workshop-drawer'),
    btnCloseWorkshop: document.getElementById('btn-close-workshop'),
    tabAxes: document.getElementById('tab-axes'),
    tabMastery: document.getElementById('tab-mastery'),
    tabCodex: document.getElementById('tab-codex'),
    panelAxes: document.getElementById('panel-axes'),
    panelMastery: document.getElementById('panel-mastery'),
    panelCodex: document.getElementById('panel-codex'),
    equippedCard: document.getElementById('equipped-weapon-card'),
    gachaReelWrap: document.getElementById('gacha-reel-wrap'),
    gachaReelTrack: document.getElementById('gacha-reel-track'),
    btnRollCrate: document.getElementById('btn-roll-crate'),
    cratePerkNote: document.getElementById('crate-perk-note'),
    gachaRevealBox: document.getElementById('gacha-reveal-box'),
    gachaPoolList: document.getElementById('gacha-pool-list'),
    masterySummary: document.getElementById('mastery-summary'),
    masteryList: document.getElementById('mastery-list'),
    codexSummary: document.getElementById('codex-summary'),
    codexList: document.getElementById('codex-list'),
    drawerPoints: document.getElementById('drawer-points'),
    btnResetSave: document.getElementById('btn-reset-save'),
    btnResetConfirm: document.getElementById('btn-reset-confirm'),
    inspectHud: document.getElementById('inspect-hud'),
    inspectRarity: document.getElementById('inspect-rarity'),
    inspectName: document.getElementById('inspect-name'),
    inspectOrigin: document.getElementById('inspect-origin'),
    inspectStats: document.getElementById('inspect-stats'),
    inspectDesc: document.getElementById('inspect-desc'),
    btnExitInspect: document.getElementById('btn-exit-inspect')
  };

  loadSave();
  window.FirewoodAudio.setMuted(STATE.muted);

  async function initGame() {
    const texAssets = await window.FirewoodTextures.createAllAsync(function (pct, label) {
      dom.loadingBar.style.width = Math.round(pct * 100) + '%';
      dom.loadingDetail.textContent = label;
    });

    const sceneApi = window.FirewoodScene;
    const world = new sceneApi.FirewoodScene(dom.canvas, texAssets);
    const axeController = new window.FirewoodAxes.AxeController(world.scene, texAssets.metalNormal);
    axeController.setWeapon(STATE.equippedWeaponId);

    const orbit = {
      target: new THREE.Vector3(0, 0.58, 0),
      yaw: 0.0,
      pitch: 0.72,
      radius: 2.35,
      velYaw: 0,
      velPitch: 0,
      punch: 0,
      shakeAmp: 0,
      camBreathTime: 0,
      dragging: false,
      downButton: 0,
      downX: 0,
      downY: 0,
      lastX: 0,
      lastY: 0,
      dragDist: 0,
      activePointerId: null,
      autoActive: false,
      autoStartYaw: 0,
      autoTargetYaw: 0,
      autoElapsed: 0,
      autoDuration: 0.54
    };

    function shortestAngleDelta(from, to) {
      let diff = (to - from) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return diff;
    }

    function startAutoOrbitTo(targetYaw, notifyToast) {
      const delta = shortestAngleDelta(orbit.yaw, targetYaw);
      if (Math.abs(delta) < 0.25) return false;
      orbit.autoActive = true;
      orbit.autoStartYaw = orbit.yaw;
      orbit.autoTargetYaw = orbit.yaw + delta;
      orbit.autoElapsed = 0;
      orbit.autoDuration = 0.54;
      orbit.velYaw = 0;
      if (notifyToast && !hasShownAutoRotateToast) {
        hasShownAutoRotateToast = true;
        showToast('↻ 当前角度已劈细，自动切换交叉视角');
      }
      return true;
    }

    const camLookTarget = new THREE.Vector3();

    function updateCamera(dt) {
      orbit.camBreathTime += dt;
      if (orbit.autoActive) {
        orbit.autoElapsed += dt;
        const t = Math.min(1, orbit.autoElapsed / orbit.autoDuration);
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        orbit.yaw = orbit.autoStartYaw + (orbit.autoTargetYaw - orbit.autoStartYaw) * ease;
        if (t >= 1) orbit.autoActive = false;
      } else if (!orbit.dragging) {
        orbit.yaw += orbit.velYaw * dt;
        orbit.pitch += orbit.velPitch * dt;
        const damp = Math.pow(0.015, dt);
        orbit.velYaw *= damp;
        orbit.velPitch *= damp;
      }
      orbit.pitch = Math.max(0.48, Math.min(1.06, orbit.pitch));
      orbit.punch *= Math.pow(0.002, dt);
      orbit.shakeAmp *= Math.pow(0.00025, dt);

      // Imperceptible organic handheld breathing so the courtyard feels photographed, not tripod-frozen
      const breathScale = orbit.dragging ? 0.15 : 1.0;
      const breathYaw = (Math.sin(orbit.camBreathTime * 0.52) * 0.0032 + Math.cos(orbit.camBreathTime * 0.21) * 0.0020) * breathScale;
      const breathPitch = Math.sin(orbit.camBreathTime * 0.39 + 1.1) * 0.0018 * breathScale;

      const shakeX = Math.sin(orbit.camBreathTime * 68.0) * orbit.shakeAmp * 0.018;
      const shakeY = Math.cos(orbit.camBreathTime * 83.0) * orbit.shakeAmp * 0.015;

      const effYaw = orbit.yaw + breathYaw;
      const effPitch = orbit.pitch + breathPitch + orbit.punch * 0.018;
      const effRadius = orbit.radius - orbit.punch * 0.035;
      const horiz = Math.cos(effPitch) * effRadius;
      const vert = Math.sin(effPitch) * effRadius;

      world.camera.position.set(
        orbit.target.x + Math.sin(effYaw) * horiz + shakeX,
        orbit.target.y + vert + shakeY,
        orbit.target.z + Math.cos(effYaw) * horiz
      );
      camLookTarget.set(
        orbit.target.x + shakeX * 0.45,
        orbit.target.y + shakeY * 0.45,
        orbit.target.z
      );
      world.camera.lookAt(camLookTarget);
      return orbit.target.distanceTo(world.camera.position);
    }

    let nextPieceId = 1;
    let currentLogSeed = 1001;
    let currentSpecies = 'oak';
    let standingPieces = [];
    let fallenPieces = [];
    let flyingToPile = [];
    let pilePieces = [];
    let pileNextSlotIndex = 0;

    let droppingLog = null;
    let clearWaitTimer = 0;
    let clearElapsed = 0;
    let pendingClearSequence = false;
    let hitstopTimer = 0;
    let queuedChop = null;
    let toastTimer = null;
    let lastAffordAlerted = false;
    let hasShownAutoRotateToast = false;
    let autoRotateTimer = null;
    let lastClockText = '';
    let lastDayText = '';
    let saveClockAccum = 0;
    let pendingGachaWeapon = null;

    function getEquippedWeapon() {
      return window.FirewoodAxes.getWeaponById(STATE.equippedWeaponId);
    }

    function updateClockUI() {
      // Display in clean 10-minute increments (e.g., 13:30 -> 13:40 -> 13:50)
      const totalMins = Math.floor(STATE.dayHours * 60) % 1440;
      const snappedMins = Math.floor(totalMins / 10) * 10;
      const hh = String(Math.floor(snappedMins / 60)).padStart(2, '0');
      const mm = String(snappedMins % 60).padStart(2, '0');
      const timeStr = hh + ':' + mm;
      const dayStr = 'D' + STATE.dayCount;
      if (timeStr !== lastClockText) {
        lastClockText = timeStr;
        dom.clockTime.textContent = timeStr;
      }
      if (dayStr !== lastDayText) {
        lastDayText = dayStr;
        dom.clockDay.textContent = dayStr;
      }
    }

    function getEffectiveHardPower(weapon) {
      const pLv = STATE.mastery.power || 0;
      const bonus = pLv >= 20 ? 2 : pLv >= 5 ? 1 : 0;
      return (weapon.hardPower || 1) + bonus;
    }

    function getCodexDiscoveryCount() {
      const allKeys = Object.keys(window.FirewoodTextures.SPECIES_CONFIG);
      let n = 0;
      for (let i = 0; i < allKeys.length; i++) {
        if ((STATE.discoveredSpecies[allKeys[i]] || 0) > 0) n++;
      }
      return n;
    }

    function getCodexBonusMult() {
      const perItem = STATE.mastery.harvest >= 20 ? 0.08 : 0.04;
      return 1 + getCodexDiscoveryCount() * perItem;
    }

    function chooseLogSpecies() {
      if (STATE.logsChopped < 1) return 'oak';

      const hLv = STATE.mastery.harvest;
      const exp = Math.min(6, Math.floor(STATE.logsChopped / 3));
      const specialBoost = hLv >= 5 ? 1.55 : 1.0;

      // ~55% authentic woods + ~45% iconic game blocks & internet meme objects!
      const weights = {
        oak: Math.max(10, 26 - hLv * 1.1 - exp * 1.6),
        birch: 11 + hLv * 0.4,
        pine: 9 + hLv * 0.4,
        timber_beam: 9 + hLv * 0.7 + exp * 0.6,
        cedar: 7 + hLv * 0.4,
        walnut: 6 + hLv * 0.5 + exp * 0.5,
        sakura: 5.5 + hLv * 0.5 + exp * 0.5,
        bamboo: 6.5 + hLv * 0.5,
        golden: 3 + hLv * 0.6 + (exp >= 2 ? 1.5 : 0),
        tofu: (4.8 + exp * 0.4) * specialBoost,
        watermelon: (4.8 + exp * 0.4) * specialBoost,
        cheese: (4.8 + exp * 0.4) * specialBoost,
        red_brick: (4.5 + exp * 0.4) * specialBoost,
        crystal: (3.6 + hLv * 0.4) * specialBoost,
        obsidian: ((STATE.logsChopped >= 2 ? 3.5 : 1.5) + hLv * 0.4) * specialBoost,
        nokia: ((STATE.logsChopped >= 2 ? 3.2 : 1.2) + hLv * 0.4) * specialBoost,
        goldbar: ((STATE.logsChopped >= 2 ? 3.2 : 1.2) + hLv * 0.4) * specialBoost,
        // New classic game blocks & viral internet memes
        mc_grass: (5.2 + exp * 0.4) * specialBoost,
        mc_crafting: (4.6 + exp * 0.4) * specialBoost,
        mc_tnt: (4.4 + exp * 0.5) * specialBoost,
        mc_diamond_ore: (3.8 + hLv * 0.45) * specialBoost,
        mario_qblock: (4.6 + exp * 0.5) * specialBoost,
        rubik_cube: (4.6 + exp * 0.4) * specialBoost,
        companion_cube: (3.6 + hLv * 0.4) * specialBoost,
        keyboard_block: (4.8 + exp * 0.5) * specialBoost,
        ramen_brick: (5.0 + exp * 0.4) * specialBoost,
        cake_slice: (4.8 + exp * 0.4) * specialBoost,
        mahjong_fa: (4.5 + exp * 0.5) * specialBoost
      };

      let total = 0;
      const keys = Object.keys(weights);
      for (let i = 0; i < keys.length; i++) total += weights[keys[i]];
      let roll = Math.random() * total;
      for (let i = 0; i < keys.length; i++) {
        roll -= weights[keys[i]];
        if (roll <= 0) return keys[i];
      }
      return 'oak';
    }

    function createStandingPieceFromPoly(poly, speciesKey, baseArea, baseRadius, height, offsetX, offsetZ, emberHeat, hp) {
      const specCfg = window.FirewoodTextures.SPECIES_CONFIG[speciesKey] || window.FirewoodTextures.SPECIES_CONFIG.oak;
      const built = window.WoodSlice.buildLogPieceGeometry(poly, height, baseRadius, nextPieceId, {
        smoothOuter: !!specCfg.smoothOuter,
        flatInner: !!specCfg.flatInner,
        sideRepeat: specCfg.sideRepeat,
        tightTopUV: !!specCfg.tightTopUV
      });
      const specMatSet = texAssets.getSpeciesMaterials(speciesKey);
      const mats = [
        specMatSet.materials[0],
        specMatSet.materials[1],
        emberHeat > 0 ? specMatSet.materials[2].clone() : specMatSet.materials[2]
      ];
      if (emberHeat > 0) {
        mats[2].emissive = new THREE.Color(0xff5214);
        mats[2].emissiveIntensity = emberHeat;
      }

      const mesh = new THREE.Mesh(built.geometry, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const cx = built.metrics.centroid.x;
      const cz = built.metrics.centroid.z;
      const targetX = cx + (offsetX || 0);
      const targetZ = cz + (offsetZ || 0);
      const baseY = sceneApi.STUMP_TOP_Y + height * 0.5;

      mesh.position.set(targetX, baseY, targetZ);
      world.scene.add(mesh);

      const weapon = getEquippedWeapon();
      const effHard = getEffectiveHardPower(weapon);
      const defaultHp = specCfg.hardness > 1 && effHard < specCfg.requiredTier ? specCfg.hardness : 1;

      return {
        id: nextPieceId++,
        poly: poly,
        metrics: built.metrics,
        mesh: mesh,
        species: speciesKey,
        baseArea: baseArea,
        baseRadius: baseRadius,
        height: height,
        offsetX: offsetX || 0,
        offsetZ: offsetZ || 0,
        wobbleAmp: 0,
        wobblePhase: Math.random() * 6.28,
        wobbleAxisX: 0,
        wobbleAxisZ: 0,
        emberHeat: emberHeat || 0,
        clonedInnerMat: emberHeat > 0 ? mats[2] : null,
        hp: hp !== undefined ? hp : defaultHp
      };
    }

    function spawnWholeLog(startY) {
      currentSpecies = chooseLogSpecies();
      const specCfg = window.FirewoodTextures.SPECIES_CONFIG[currentSpecies] || window.FirewoodTextures.SPECIES_CONFIG.oak;
      currentLogSeed += 17;

      const baseR = specCfg.radius ? specCfg.radius * 1.15 : LOG_BASE_RADIUS;
      const radius = baseR * (0.95 + Math.random() * 0.10);
      const height = (specCfg.height || LOG_HEIGHT) * (0.96 + Math.random() * 0.08);
      const poly = window.WoodSlice.createShapePolygon(specCfg.shape || 'round', radius, currentLogSeed);
      const metrics = window.WoodSlice.polygonMetrics(poly);

      const piece = createStandingPieceFromPoly(poly, currentSpecies, metrics.area, radius, height, 0, 0, 0);
      standingPieces.push(piece);

      if (typeof startY === 'number' && startY > sceneApi.STUMP_TOP_Y + height * 0.5) {
        piece.mesh.position.y = startY;
        droppingLog = {
          piece: piece,
          velY: -1.5,
          bounced: false
        };
      }

      if (!STATE.discoveredSpecies[currentSpecies]) {
        STATE.discoveredSpecies[currentSpecies] = 0;
      }
      updateBottomStatusPill();
    }

    function seedInitialWoodpile() {
      const seedPoly = window.WoodSlice.createOrganicLogPolygon(0.11, 77);
      const split = window.WoodSlice.slicePolygonByLine(seedPoly, { x: 0, z: 0 }, { x: 1, z: 0.2 });
      const wedgePoly = split ? split.leftPoly : seedPoly;
      const built = window.WoodSlice.buildLogPieceGeometry(wedgePoly, 0.44, 0.11, 999);

      for (let i = 0; i < 10; i++) {
        const slot = sceneApi.getNextPileSlot(pileNextSlotIndex++);
        const mesh = new THREE.Mesh(built.geometry, texAssets.speciesMats.oak.materials);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.position.set(slot.x, slot.y, slot.z);
        mesh.rotation.set(Math.PI / 2, slot.rotY, (i % 3) * 0.6);
        world.scene.add(mesh);
        pilePieces.push(mesh);
      }
    }

    function disposePieceMesh(pieceMesh, clonedMat) {
      world.scene.remove(pieceMesh);
      if (pieceMesh.geometry) pieceMesh.geometry.dispose();
      if (clonedMat) clonedMat.dispose();
    }

    function getComboMultiplier() {
      if (STATE.comboCount <= 1) return 1.0;
      const weapon = getEquippedWeapon();
      const step = weapon.comboStep || 0.20;
      const raw = 1.0 + (STATE.comboCount - 1) * step;
      const damped = raw <= 6.0 ? raw : 6.0 + (raw - 6.0) * 0.55;
      const maxCap = STATE.mastery.swift >= 5 ? 12.0 : 10.0;
      return Math.min(maxCap, damped);
    }

    function spawnFloatingText(worldPos, text, styleClass) {
      const v = worldPos.clone().project(world.camera);
      if (v.z > 1) return;
      const x = (v.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
      spawnFloatingScreenText(x, y, text, styleClass);
    }

    function spawnFloatingScreenText(screenX, screenY, text, styleClass) {
      const el = document.createElement('div');
      el.className = 'score-pop ' + (styleClass || '');
      el.style.left = Math.round(screenX) + 'px';
      el.style.top = Math.round(screenY) + 'px';
      el.textContent = text;
      dom.floatLayer.appendChild(el);
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 940);
    }

    function awardPoints(amount, worldPos, styleClass) {
      if (amount <= 0) return;
      STATE.points += amount;
      dom.hudPoints.classList.remove('bump');
      void dom.hudPoints.offsetWidth;
      dom.hudPoints.classList.add('bump');

      if (worldPos) {
        spawnFloatingText(worldPos, '+' + amount, styleClass || '');
      }
      refreshAffordanceIndicator();
      if (dom.drawer.classList.contains('open')) {
        renderWorkshop();
      }
      persistSave();
    }

    function showToast(msg) {
      dom.toast.textContent = msg;
      dom.toast.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        dom.toast.classList.add('hidden');
      }, 2700);
    }

    function bumpCombo() {
      const weapon = getEquippedWeapon();
      const sLv = STATE.mastery.swift || 0;
      STATE.comboCount++;
      STATE.comboMaxTime = (weapon.comboWindow || 3.6) + sLv * 0.16 + (sLv >= 15 ? 1.5 : 0);
      STATE.comboTimer = STATE.comboMaxTime;
      if (STATE.comboCount >= 2) {
        dom.hudCombo.classList.remove('hidden');
        dom.hudComboText.textContent = 'x' + getComboMultiplier().toFixed(2);
      }
    }

    function triggerMiss(clientX, clientY) {
      STATE.comboCount = 0;
      STATE.comboTimer = 0;
      dom.hudCombo.classList.add('hidden');
      window.FirewoodAudio.playMiss();
      spawnFloatingScreenText(clientX, clientY - 10, 'MISS', 'miss');
    }

    function ejectPieceFromStump(piece, pushDirX, pushDirZ, extraSpeed) {
      const m = piece.mesh;
      const pos = m.position.clone();
      const radialLen = Math.hypot(pos.x, pos.z);
      let outX = pushDirX;
      let outZ = pushDirZ;
      if (radialLen > 0.04) {
        outX = outX * 0.65 + (pos.x / radialLen) * 0.35;
        outZ = outZ * 0.65 + (pos.z / radialLen) * 0.35;
      }
      const nLen = Math.hypot(outX, outZ) || 1;
      outX /= nLen;
      outZ /= nLen;

      const pBoost = 1 + STATE.mastery.power * 0.08;
      const spd = (1.28 + Math.random() * 0.65 + (extraSpeed || 0)) * pBoost;
      const up = 0.52 + Math.random() * 0.42;

      fallenPieces.push({
        mesh: m,
        clonedInnerMat: piece.clonedInnerMat,
        pos: pos,
        vel: new THREE.Vector3(outX * spd, up, outZ * spd),
        quat: m.quaternion.clone(),
        angVel: new THREE.Vector3(
          (Math.random() - 0.5) * 9.5,
          (Math.random() - 0.5) * 6.5,
          (Math.random() - 0.5) * 9.5
        ),
        halfH: Math.max(0.048, Math.min(piece.metrics.minWidth * 0.5, 0.12)),
        settled: false,
        bounceCount: 0
      });
    }

    /**
     * Finer Splitting Threshold:
     * Cuts logs down to ~7.5% cross-section area (~12–16 fine sticks per log)
     * or ~11.5% log diameter thickness before tossing pieces off the stump.
     */
    function shouldEjectPiece(poly, metrics, worldX, worldZ, baseArea, baseRadius) {
      const minAreaFrac = 0.075;
      const minWidthFrac = 0.23;
      const distFromCenter = Math.hypot(worldX, worldZ);

      return (
        metrics.area <= baseArea * minAreaFrac ||
        metrics.minWidth <= baseRadius * minWidthFrac ||
        distFromCenter > sceneApi.STUMP_RADIUS * 0.90
      );
    }

    function splitPieceRecursive(piece, linePointWorld, lineNormal, depth, isCrossTriggered) {
      const localLinePt = {
        x: linePointWorld.x - piece.offsetX,
        z: linePointWorld.z - piece.offsetZ
      };

      const res = window.WoodSlice.slicePolygonByLine(piece.poly, localLinePt, lineNormal);
      if (!res) return null;

      const weapon = getEquippedWeapon();
      const pLv = STATE.mastery.power;
      const emberHeat = weapon.vfxType === 'saber' || weapon.vfxType === 'ember' ? 0.95 : 0;

      const idx = standingPieces.indexOf(piece);
      if (idx !== -1) standingPieces.splice(idx, 1);
      disposePieceMesh(piece.mesh, piece.clonedInnerMat);

      const cutMidWorld = new THREE.Vector3(
        (res.cutP1.x + res.cutP2.x) * 0.5 + piece.offsetX,
        sceneApi.STUMP_TOP_Y + piece.height * 0.65,
        (res.cutP1.z + res.cutP2.z) * 0.5 + piece.offsetZ
      );

      const critThreshold = Math.max(0.30, 0.41 - pLv * 0.014);
      const isSweetCrit = res.balanceRatio >= critThreshold && res.leftMetrics.area > piece.baseArea * 0.12;

      const halves = [
        { poly: res.leftPoly, metrics: res.leftMetrics, side: 1 },
        { poly: res.rightPoly, metrics: res.rightMetrics, side: -1 }
      ];

      let ejectedCount = 0;
      const spawnedStanding = [];

      for (let i = 0; i < halves.length; i++) {
        const h = halves[i];
        const canCross =
          weapon.crossSplit &&
          depth === 0 &&
          !isCrossTriggered &&
          h.metrics.area > piece.baseArea * 0.16 &&
          res.balanceRatio >= 0.28;

        if (canCross) {
          const perpNormal = { x: -lineNormal.z, z: lineNormal.x };
          const subLinePt = { x: h.metrics.centroid.x, z: h.metrics.centroid.z };
          const subRes = window.WoodSlice.slicePolygonByLine(h.poly, subLinePt, perpNormal);
          if (subRes) {
            const quarters = [
              { poly: subRes.leftPoly, metrics: subRes.leftMetrics, s2: 1 },
              { poly: subRes.rightPoly, metrics: subRes.rightMetrics, s2: -1 }
            ];
            for (let q = 0; q < quarters.length; q++) {
              const qItem = quarters[q];
              const ox = piece.offsetX + lineNormal.x * h.side * 0.025 + perpNormal.x * qItem.s2 * 0.025;
              const oz = piece.offsetZ + lineNormal.z * h.side * 0.025 + perpNormal.z * qItem.s2 * 0.025;
              const child = createStandingPieceFromPoly(
                qItem.poly,
                piece.species,
                piece.baseArea,
                piece.baseRadius,
                piece.height,
                ox,
                oz,
                emberHeat,
                1
              );
              const wx = qItem.metrics.centroid.x + ox;
              const wz = qItem.metrics.centroid.z + oz;
              if (shouldEjectPiece(qItem.poly, qItem.metrics, wx, wz, piece.baseArea, piece.baseRadius)) {
                ejectPieceFromStump(
                  child,
                  lineNormal.x * h.side + perpNormal.x * qItem.s2 * 0.7,
                  lineNormal.z * h.side + perpNormal.z * qItem.s2 * 0.7,
                  0.35
                );
                ejectedCount++;
              } else {
                child.wobbleAmp = 0.06;
                child.wobbleAxisX = -lineNormal.z;
                child.wobbleAxisZ = lineNormal.x;
                standingPieces.push(child);
                spawnedStanding.push(child);
              }
            }
            continue;
          }
        }

        const sep = 0.024;
        const ox = piece.offsetX + lineNormal.x * h.side * sep;
        const oz = piece.offsetZ + lineNormal.z * h.side * sep;
        const child = createStandingPieceFromPoly(
          h.poly,
          piece.species,
          piece.baseArea,
          piece.baseRadius,
          piece.height,
          ox,
          oz,
          emberHeat,
          1
        );

        const wx = h.metrics.centroid.x + ox;
        const wz = h.metrics.centroid.z + oz;

        if (shouldEjectPiece(h.poly, h.metrics, wx, wz, piece.baseArea, piece.baseRadius)) {
          ejectPieceFromStump(child, lineNormal.x * h.side, lineNormal.z * h.side, 0);
          ejectedCount++;
        } else {
          child.wobbleAmp = 0.05;
          child.wobbleAxisX = -lineNormal.z * h.side;
          child.wobbleAxisZ = lineNormal.x * h.side;
          standingPieces.push(child);
          spawnedStanding.push(child);
        }
      }

      return {
        cutMidWorld,
        isSweetCrit,
        ejectedCount,
        spawnedStanding
      };
    }

    function checkAutoRotateNeeded() {
      if (standingPieces.length === 0 || pendingClearSequence || droppingLog || orbit.dragging) return;

      const camDirX = -Math.sin(orbit.yaw);
      const camDirZ = -Math.cos(orbit.yaw);
      const cutNormX = -camDirZ;
      const cutNormZ = camDirX;

      let allNarrow = true;
      let sumCos2 = 0;
      let sumSin2 = 0;

      for (let i = 0; i < standingPieces.length; i++) {
        const sp = standingPieces[i];
        const perpSpan = window.WoodSlice.projectSpanAlongAxis(sp.poly, cutNormX, cutNormZ).span;
        const parSpan = window.WoodSlice.projectSpanAlongAxis(sp.poly, camDirX, camDirZ).span;
        const isNarrow = perpSpan < sp.baseRadius * 0.48 && parSpan > perpSpan * 1.45;
        if (!isNarrow) {
          allNarrow = false;
          break;
        }
        const orient = window.WoodSlice.analyzePieceOrientation(sp.poly);
        sumCos2 += Math.cos(2 * orient.longAngle) * sp.metrics.area;
        sumSin2 += Math.sin(2 * orient.longAngle) * sp.metrics.area;
      }

      if (!allNarrow) return;

      const dominantLongAngle = 0.5 * Math.atan2(sumSin2, sumCos2);
      const yaw1 = -dominantLongAngle;
      const yaw2 = -dominantLongAngle + Math.PI;
      const d1 = Math.abs(shortestAngleDelta(orbit.yaw, yaw1));
      const d2 = Math.abs(shortestAngleDelta(orbit.yaw, yaw2));
      const bestYaw = d1 <= d2 ? yaw1 : yaw2;

      if (Math.abs(shortestAngleDelta(orbit.yaw, bestYaw)) > 0.35) {
        startAutoOrbitTo(bestYaw, true);
      }
    }

    function dispatchWeaponVFX(weapon, origin, lineNormal, specCfg, anyCrit) {
      const pLv = STATE.mastery.power;
      const chipCount = Math.round(
        (13 + pLv * 3 + (anyCrit ? 8 : 0)) * (weapon.chipMult || 1.0)
      );
      world.vfx.spawnChips(origin, lineNormal, specCfg.chipTint, chipCount, 1 + pLv * 0.08);

      const vt = weapon.vfxType;
      if (vt === 'slash_silver') {
        world.vfx.spawnSlashArc(origin, orbit.yaw, 0xdff2ff, 1.0);
      } else if (vt === 'slash_cyan') {
        world.vfx.spawnSlashArc(origin, orbit.yaw, 0x6ef0ff, 1.35);
        world.vfx.spawnShockwave(origin, 0x6ef0ff);
      } else if (vt === 'slash_gold') {
        world.vfx.spawnSlashArc(origin, orbit.yaw, 0xffd570, 1.25);
        world.vfx.spawnShockwave(origin, 0xf2d38c);
      } else if (vt === 'saber') {
        world.vfx.spawnSlashArc(origin, orbit.yaw, 0x52f2ff, 1.15);
        world.vfx.spawnEmbers(origin, 18);
      } else if (vt === 'ember') {
        world.vfx.spawnEmbers(origin, 22);
      } else if (vt === 'sawdust') {
        world.vfx.spawnChips(origin, lineNormal, specCfg.chipTint, 16, 1.25);
      } else if (vt === 'voxel_cyan') {
        world.vfx.spawnVoxelCubes(origin, 0x45e8e0, 18);
      } else if (vt === 'voxel_purple') {
        world.vfx.spawnVoxelCubes(origin, 0xa864ff, 20);
      } else if (vt === 'voxel_white') {
        world.vfx.spawnVoxelCubes(origin, 0xf0f2f6, 20);
      } else if (vt === 'water_splash') {
        world.vfx.spawnVoxelCubes(origin, 0x8be4ff, 14);
      } else if (vt === 'crumbs') {
        world.vfx.spawnChips(origin, lineNormal, [224, 176, 94], 18, 1.2);
      } else if (vt === 'frost') {
        world.vfx.spawnFrostShards(origin, 20);
      } else if (vt === 'lightning') {
        world.vfx.spawnShockwave(origin, 0x7ae8ff);
      } else if (vt === 'shock_gold') {
        world.vfx.spawnShockwave(origin, 0xf2d38c);
      } else if (vt === 'holy') {
        world.vfx.spawnLightPillar(origin, 0xffe280);
        world.vfx.spawnSlashArc(origin, orbit.yaw, 0xfff1a8, 1.35);
      } else if (vt === 'cyber') {
        world.vfx.spawnSlashArc(origin, orbit.yaw, 0xff4d88, 1.25);
        world.vfx.spawnEmbers(origin, 16);
      } else if (anyCrit) {
        world.vfx.spawnShockwave(origin, 0xf2d38c);
      }

      // Bespoke material impact VFX for game blocks & meme objects
      if (currentSpecies === 'mc_tnt') {
        world.vfx.spawnEmbers(origin, 24);
        world.vfx.spawnShockwave(origin, 0xff6b38);
      } else if (currentSpecies === 'mario_qblock') {
        world.vfx.spawnVoxelCubes(origin, 0xffd244, 14);
      } else if (currentSpecies === 'mc_diamond_ore') {
        world.vfx.spawnVoxelCubes(origin, 0x4ef0e8, 16);
      } else if (currentSpecies === 'keyboard_block') {
        world.vfx.spawnVoxelCubes(origin, 0xedeff4, 16);
      } else if (specCfg.soundType === 'obsidian' || specCfg.soundType === 'gold_bell' || specCfg.soundType === 'metal_retro') {
        world.vfx.spawnEmbers(origin, 16);
      }
    }

    function executeChopAt(hitPointWorld, hitPiece) {
      if (droppingLog || pendingClearSequence) return;
      if (!axeController.canQueueNow()) return;

      if (!STATE.hasChopped) {
        STATE.hasChopped = true;
        checkDismissHint();
      }

      const weapon = getEquippedWeapon();
      const camDirX = -Math.sin(orbit.yaw);
      const camDirZ = -Math.cos(orbit.yaw);
      const lineNormal = { x: -camDirZ, z: camDirX };
      const towardCamX = Math.sin(orbit.yaw);
      const towardCamZ = Math.cos(orbit.yaw);

      // Plan B Front-First Physical Target Selection:
      // If weapon is NOT pierce, always strike the frontmost standing piece along the cut line!
      let targetPiece = hitPiece;
      const swingTargetPos = hitPointWorld.clone();

      if (!weapon.pierce && standingPieces.length > 1) {
        let bestFrontProj = -Infinity;
        let frontPiece = null;
        for (let i = 0; i < standingPieces.length; i++) {
          const sp = standingPieces[i];
          const localPt = { x: hitPointWorld.x - sp.offsetX, z: hitPointWorld.z - sp.offsetZ };
          if (sp === hitPiece || window.WoodSlice.doesLineIntersectPolygon(sp.poly, localPt, lineNormal)) {
            const wx = sp.metrics.centroid.x + sp.offsetX;
            const wz = sp.metrics.centroid.z + sp.offsetZ;
            const proj = wx * towardCamX + wz * towardCamZ;
            if (proj > bestFrontProj) {
              bestFrontProj = proj;
              frontPiece = sp;
            }
          }
        }
        if (frontPiece && frontPiece !== hitPiece) {
          targetPiece = frontPiece;
          // Shift swingTargetPos depth along camDir onto the frontmost piece's centroid projection
          const fx = frontPiece.metrics.centroid.x + frontPiece.offsetX;
          const fz = frontPiece.metrics.centroid.z + frontPiece.offsetZ;
          const lateral = hitPointWorld.x * lineNormal.x + hitPointWorld.z * lineNormal.z;
          const forward = fx * camDirX + fz * camDirZ;
          swingTargetPos.x = lineNormal.x * lateral + camDirX * forward;
          swingTargetPos.z = lineNormal.z * lateral + camDirZ * forward;
        }
      }

      // If targetPiece is already too narrow along current cut normal, auto-rotate to cross-angle
      const hitPerp = window.WoodSlice.projectSpanAlongAxis(targetPiece.poly, lineNormal.x, lineNormal.z).span;
      const hitPar = window.WoodSlice.projectSpanAlongAxis(targetPiece.poly, camDirX, camDirZ).span;
      if (hitPerp < targetPiece.baseRadius * 0.42 && hitPar > hitPerp * 1.45) {
        const orient = window.WoodSlice.analyzePieceOrientation(targetPiece.poly);
        const yaw1 = -orient.longAngle;
        const yaw2 = -orient.longAngle + Math.PI;
        const bestYaw =
          Math.abs(shortestAngleDelta(orbit.yaw, yaw1)) <= Math.abs(shortestAngleDelta(orbit.yaw, yaw2))
            ? yaw1
            : yaw2;
        if (startAutoOrbitTo(bestYaw, true)) return;
      }

      const sLv = STATE.mastery.swift || 0;
      const frenzyBoost = sLv >= 10 && STATE.comboCount >= 10 ? 0.25 : 0;
      const swiftMult = (1 + sLv * 0.045 + frenzyBoost) * (weapon.speedMult || 1.0);
      const hitPosCopy = swingTargetPos.clone();

      axeController.triggerSwing(hitPosCopy, orbit.yaw, swiftMult, function onImpact() {
        const specCfg = window.FirewoodTextures.SPECIES_CONFIG[currentSpecies];
        const activeWeapon = getEquippedWeapon();
        const pLv = STATE.mastery.power || 0;
        const hLv = STATE.mastery.harvest || 0;
        const lLv = STATE.mastery.luck || 0;
        const effHard = getEffectiveHardPower(activeWeapon);

        const harvestMult = (1 + hLv * 0.09) * getCodexBonusMult();
        const powerScoreMult = 1 + pLv * 0.07;
        const luckCritBonus = 1 + lLv * 0.06 + (lLv >= 20 ? 0.60 : 0) + (pLv >= 15 ? 0.40 : 0);

        // Hard-object 2-hit crack check
        if (standingPieces.indexOf(targetPiece) !== -1 && targetPiece.hp > 1 && effHard < specCfg.requiredTier) {
          targetPiece.hp--;
          bumpCombo();
          checkDismissHint();
          window.FirewoodAudio.playHardClang(false);
          world.vfx.spawnEmbers(hitPosCopy, 18);
          world.vfx.spawnChips(hitPosCopy, lineNormal, specCfg.chipTint, 10, 1.0);
          world.vfx.spawnShockwave(hitPosCopy, 0xd8b8ff);
          targetPiece.wobbleAmp = 0.085;
          targetPiece.wobbleAxisX = -lineNormal.z;
          targetPiece.wobbleAxisZ = lineNormal.x;
          orbit.punch = Math.min(1.5, orbit.punch + 0.8);
          orbit.shakeAmp = Math.min(1.0, orbit.shakeAmp + 0.55);
          hitstopTimer = 0.018;
          world.notifyChopActivity(1.4);

          const chipPts = Math.round(14 * specCfg.mult * activeWeapon.mult * harvestMult * powerScoreMult * getComboMultiplier());
          awardPoints(chipPts, hitPosCopy, 'crit');
          return;
        }

        const targets = [];
        if (standingPieces.indexOf(targetPiece) !== -1) {
          targets.push(targetPiece);
        }
        if (activeWeapon.pierce) {
          for (let i = 0; i < standingPieces.length; i++) {
            const sp = standingPieces[i];
            if (sp === targetPiece) continue;
            const localPt = { x: hitPosCopy.x - sp.offsetX, z: hitPosCopy.z - sp.offsetZ };
            if (window.WoodSlice.doesLineIntersectPolygon(sp.poly, localPt, lineNormal)) {
              targets.push(sp);
            }
          }
        }

        if (targets.length === 0) return;

        bumpCombo();
        checkDismissHint();

        const comboMult = getComboMultiplier();
        let anyCrit = false;
        let totalEjected = 0;
        let primaryCutPos = hitPosCopy.clone();
        let splitCount = 0;

        for (let t = 0; t < targets.length; t++) {
          const res = splitPieceRecursive(targets[t], hitPosCopy, lineNormal, 0, false);
          if (!res) continue;
          splitCount++;
          if (t === 0) primaryCutPos = res.cutMidWorld;
          if (res.isSweetCrit) anyCrit = true;
          totalEjected += res.ejectedCount;
        }

        if (splitCount === 0) return;

        // Luck passive crit chance (Lv.1-20 + Lv.5 breakpoint)
        const luckyCritProb = lLv * 0.025 + (lLv >= 5 ? 0.14 : 0);
        if (!anyCrit && luckyCritProb > 0 && Math.random() < luckyCritProb) {
          anyCrit = true;
        }

        let chainSplits = 0;
        // Power Lv.10 / Lv.20 milestone perk: Aftershock splits a neighboring standing piece!
        const aftershockChance = pLv >= 20 ? 0.45 : pLv >= 10 ? 0.25 : 0;
        const extraChain = aftershockChance > 0 && Math.random() < aftershockChance ? 1 : 0;
        const totalChains = (activeWeapon.chainCount || 0) + extraChain;

        if (totalChains > 0 && standingPieces.length > 0) {
          const candidates = standingPieces.slice(0, totalChains);
          for (let c = 0; c < candidates.length; c++) {
            const cand = candidates[c];
            if (standingPieces.indexOf(cand) === -1) continue;
            const candWorld = new THREE.Vector3(
              cand.metrics.centroid.x + cand.offsetX,
              sceneApi.STUMP_TOP_Y + cand.height * 0.55,
              cand.metrics.centroid.z + cand.offsetZ
            );
            if (activeWeapon.vfxType === 'frost') {
              world.vfx.spawnFrostShards(candWorld, 12);
            } else if (activeWeapon.vfxType === 'holy') {
              world.vfx.spawnLightPillar(candWorld, 0xffe280);
            } else if (c < (activeWeapon.chainCount || 0)) {
              world.vfx.spawnLightningBolt(primaryCutPos, candWorld);
            } else {
              world.vfx.spawnShockwave(candWorld, 0xffffff);
            }
            const boltNorm = { x: Math.cos(c * 1.3 + orbit.yaw), z: Math.sin(c * 1.3 + orbit.yaw) };
            const boltRes = splitPieceRecursive(cand, candWorld, boltNorm, 1, true);
            if (boltRes) {
              chainSplits++;
              totalEjected += boltRes.ejectedCount;
            }
          }
        }

        window.FirewoodAudio.playWeaponHit(activeWeapon, specCfg.soundType, anyCrit, 1.0 + splitCount * 0.1);
        if (totalEjected > 0) {
          setTimeout(function () {
            window.FirewoodAudio.playSplitSecondary();
          }, 45);
        }

        dispatchWeaponVFX(activeWeapon, primaryCutPos, lineNormal, specCfg, anyCrit);
        world.recordStumpScar(primaryCutPos, lineNormal, activeWeapon);
        world.notifyChopActivity(activeWeapon.crossSplit || anyCrit ? 1.5 : 0.85);
        orbit.punch = Math.min(1.5, orbit.punch + (activeWeapon.crossSplit || anyCrit ? 0.92 : 0.52));
        orbit.shakeAmp = Math.min(1.0, orbit.shakeAmp + (activeWeapon.crossSplit || anyCrit ? 0.56 : 0.24));
        if (anyCrit || activeWeapon.crossSplit || splitCount >= 2) {
          hitstopTimer = 0.016;
        }

        const critMult = anyCrit ? (activeWeapon.critMult || 1.45) * luckCritBonus : 1.0;
        const hardSpecialMult = specCfg.hardness > 1 && activeWeapon.hardBonus ? activeWeapon.hardBonus : 1.0;
        const specialHarvestBonus = hLv >= 15 && specCfg.category === 'special' ? 1.5 : 1.0;
        const swiftMasterBonus = sLv >= 20 && STATE.comboCount >= 10 ? 1.18 : 1.0;
        const baseCut = 12 * splitCount + chainSplits * 18 + totalEjected * 14;
        const earned = Math.max(
          5,
          Math.round(
            baseCut *
              specCfg.mult *
              activeWeapon.mult *
              harvestMult *
              powerScoreMult *
              comboMult *
              critMult *
              hardSpecialMult *
              specialHarvestBonus *
              swiftMasterBonus
          )
        );

        const popStyle = anyCrit || chainSplits > 0 || STATE.comboCount >= 5 ? 'crit' : '';
        awardPoints(earned, primaryCutPos, popStyle);

        if (standingPieces.length === 0 && !pendingClearSequence) {
          pendingClearSequence = true;
          clearWaitTimer = 0.26;
          clearElapsed = 0;
          STATE.logsChopped++;
          const prevDiscovered = STATE.discoveredSpecies[currentSpecies] || 0;
          STATE.discoveredSpecies[currentSpecies] = prevDiscovered + 1;
          if (prevDiscovered === 0) {
            showToast('图鉴收录：' + specCfg.name + '（全局收益提升）');
          }
          if (currentSpecies === 'nokia') {
            setTimeout(function () {
              window.FirewoodAudio.playRetroBeep();
            }, 120);
          } else if (currentSpecies === 'mc_tnt') {
            world.vfx.spawnEmbers(new THREE.Vector3(0, sceneApi.STUMP_TOP_Y + 0.35, 0), 38);
            world.vfx.spawnShockwave(new THREE.Vector3(0, sceneApi.STUMP_TOP_Y + 0.05, 0), 0xff5a28);
            orbit.shakeAmp = Math.min(1.0, orbit.shakeAmp + 0.85);
          }
          const clearStageMult = hLv >= 20 ? 3.0 : hLv >= 10 ? 2.0 : 1.0;
          const clearBonus = Math.round(35 * specCfg.mult * activeWeapon.mult * harvestMult * powerScoreMult * comboMult * clearStageMult);
          awardPoints(clearBonus, new THREE.Vector3(0, sceneApi.STUMP_TOP_Y + 0.55, 0), 'clear');
          dom.hudLogs.textContent = STATE.logsChopped;
        } else {
          if (autoRotateTimer) clearTimeout(autoRotateTimer);
          autoRotateTimer = setTimeout(checkAutoRotateNeeded, 240);
        }
      });
    }

    function launchFallenPiecesToPile() {
      const count = fallenPieces.length;
      for (let i = 0; i < count; i++) {
        const fp = fallenPieces[i];
        const slot = sceneApi.getNextPileSlot(pileNextSlotIndex++);
        flyingToPile.push({
          mesh: fp.mesh,
          clonedInnerMat: fp.clonedInnerMat,
          startPos: fp.pos.clone(),
          startQuat: fp.quat.clone(),
          vel: fp.vel.clone(),
          angVel: fp.angVel.clone(),
          halfH: fp.halfH,
          settled: fp.settled,
          started: false,
          endPos: new THREE.Vector3(slot.x, slot.y, slot.z),
          endQuat: new THREE.Quaternion().setFromEuler(
            new THREE.Euler(Math.PI / 2, slot.rotY, ((pileNextSlotIndex % 5) - 2) * 0.25)
          ),
          delay: Math.min(0.34, i * 0.026),
          progress: 0,
          duration: 0.54 + Math.random() * 0.12,
          slotIdx: pileNextSlotIndex
        });
      }
      fallenPieces.length = 0;
    }

    function updatePhysics(dt) {
      if (droppingLog) {
        const dl = droppingLog;
        const targetY = sceneApi.STUMP_TOP_Y + dl.piece.height * 0.5;
        dl.velY -= 16.5 * dt;
        dl.piece.mesh.position.y += dl.velY * dt;
        if (dl.piece.mesh.position.y <= targetY) {
          dl.piece.mesh.position.y = targetY;
          if (!dl.bounced && Math.abs(dl.velY) > 1.8) {
            dl.velY = -dl.velY * 0.22;
            dl.bounced = true;
            window.FirewoodAudio.playLogDrop();
          } else {
            droppingLog = null;
          }
        }
      }

      for (let i = 0; i < standingPieces.length; i++) {
        const sp = standingPieces[i];
        if (sp.wobbleAmp > 0.001) {
          sp.wobblePhase += dt * 28;
          const tilt = Math.sin(sp.wobblePhase) * sp.wobbleAmp;
          sp.mesh.rotation.set(sp.wobbleAxisX * tilt, 0, sp.wobbleAxisZ * tilt);
          sp.wobbleAmp *= Math.pow(0.01, dt);
        } else {
          sp.mesh.rotation.set(0, 0, 0);
        }
        if (sp.emberHeat > 0 && sp.clonedInnerMat) {
          sp.emberHeat = Math.max(0, sp.emberHeat - dt * 0.85);
          sp.clonedInnerMat.emissiveIntensity = sp.emberHeat;
        }
      }

      const qDelta = new THREE.Quaternion();
      const axisVec = new THREE.Vector3();
      for (let i = 0; i < fallenPieces.length; i++) {
        const fp = fallenPieces[i];
        if (fp.settled) continue;

        fp.vel.y -= 16.5 * dt;
        fp.pos.addScaledVector(fp.vel, dt);

        const angSpeed = fp.angVel.length();
        if (angSpeed > 0.01) {
          axisVec.copy(fp.angVel).divideScalar(angSpeed);
          qDelta.setFromAxisAngle(axisVec, angSpeed * dt);
          fp.quat.premultiply(qDelta).normalize();
        }

        const radial = Math.hypot(fp.pos.x, fp.pos.z);
        if (fp.pos.y < sceneApi.STUMP_TOP_Y + fp.halfH && radial < sceneApi.STUMP_RADIUS + fp.halfH * 0.6) {
          const outR = radial > 0.01 ? radial : 0.01;
          const nx = radial > 0.01 ? fp.pos.x / outR : 1;
          const nz = radial > 0.01 ? fp.pos.z / outR : 0;
          if (fp.pos.y > sceneApi.STUMP_TOP_Y - 0.06 && fp.vel.y < 0) {
            fp.pos.y = sceneApi.STUMP_TOP_Y + fp.halfH;
            fp.vel.y = Math.abs(fp.vel.y) * 0.22;
            fp.vel.x += nx * 1.4;
            fp.vel.z += nz * 1.4;
          } else {
            const targetR = sceneApi.STUMP_RADIUS + fp.halfH * 0.68;
            fp.pos.x = nx * targetR;
            fp.pos.z = nz * targetR;
            fp.vel.x += nx * 0.8;
            fp.vel.z += nz * 0.8;
          }
        }

        const floorY = fp.halfH * 0.65;
        if (fp.pos.y <= floorY) {
          fp.pos.y = floorY;
          const impactSpd = Math.abs(fp.vel.y);
          if (impactSpd > 0.7 && fp.bounceCount < 3) {
            fp.vel.y = impactSpd * 0.26;
            fp.vel.x *= 0.56;
            fp.vel.z *= 0.56;
            fp.angVel.multiplyScalar(0.5);
            fp.bounceCount++;
            window.FirewoodAudio.playWoodBounce(impactSpd);
          } else {
            fp.vel.set(0, 0, 0);
            fp.angVel.set(0, 0, 0);
            fp.bounceCount = Math.max(1, fp.bounceCount);
            fp.settled = true;
          }
        }

        fp.mesh.position.copy(fp.pos);
        fp.mesh.quaternion.copy(fp.quat);
      }

      if (pendingClearSequence) {
        clearElapsed += dt;
        let allGrounded = true;
        for (let i = 0; i < fallenPieces.length; i++) {
          const fp = fallenPieces[i];
          if ((!fp.settled && fp.bounceCount < 1) || fp.pos.y > 0.22) {
            allGrounded = false;
            break;
          }
        }
        if (allGrounded || clearElapsed > 2.0) {
          clearWaitTimer -= dt;
          if (clearWaitTimer <= 0) {
            pendingClearSequence = false;
            launchFallenPiecesToPile();
            spawnWholeLog(3.15);
          }
        }
      }

      for (let i = flyingToPile.length - 1; i >= 0; i--) {
        const f = flyingToPile[i];
        if (f.delay > 0) {
          f.delay -= dt;
          if (!f.settled) {
            f.vel.y -= 16.5 * dt;
            f.mesh.position.addScaledVector(f.vel, dt);
            const floorY = (f.halfH || 0.06) * 0.65;
            if (f.mesh.position.y <= floorY) {
              f.mesh.position.y = floorY;
              f.vel.set(0, 0, 0);
              f.settled = true;
            }
          }
          continue;
        }
        if (!f.started) {
          f.started = true;
          f.startPos.copy(f.mesh.position);
          f.startQuat.copy(f.mesh.quaternion);
        }
        f.progress += dt / f.duration;
        const t = Math.min(1, f.progress);
        const ease = 1 - Math.pow(1 - t, 3);

        f.mesh.position.lerpVectors(f.startPos, f.endPos, ease);
        f.mesh.position.y += Math.sin(t * Math.PI) * 0.72;
        f.mesh.quaternion.slerpQuaternions(f.startQuat, f.endQuat, ease);

        if (t >= 1) {
          if (f.clonedInnerMat) {
            f.clonedInnerMat.emissiveIntensity = 0;
          }
          pilePieces.push(f.mesh);
          STATE.totalPiecesStacked++;
          dom.hudPieces.textContent = STATE.totalPiecesStacked;
          window.FirewoodAudio.playStackClack(f.slotIdx);
          flyingToPile.splice(i, 1);

          while (pilePieces.length > MAX_PILE_MESHES) {
            const oldest = pilePieces.shift();
            disposePieceMesh(oldest, null);
          }
        }
      }
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    function getHitPiece(clientX, clientY) {
      if (standingPieces.length === 0) return null;
      const rect = dom.canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, world.camera);
      const meshes = standingPieces.map(function (p) {
        return p.mesh;
      });
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length === 0) return null;

      const hitMesh = hits[0].object;
      for (let i = 0; i < standingPieces.length; i++) {
        if (standingPieces[i].mesh === hitMesh) {
          return { piece: standingPieces[i], point: hits[0].point };
        }
      }
      return null;
    }

    function checkDismissHint() {
      if ((STATE.hasOrbited && STATE.hasChopped) || STATE.comboCount >= 3 || STATE.logsChopped >= 1) {
        dom.hint.classList.add('fade-out');
      }
    }

    function updateInspectHudContent() {
      const weapon = getEquippedWeapon();
      const rarity = window.FirewoodAxes.RARITIES[weapon.rarity] || window.FirewoodAxes.RARITIES.common;
      dom.inspectRarity.textContent = rarity.label;
      dom.inspectRarity.style.color = rarity.color;
      dom.inspectName.textContent = weapon.name;
      dom.inspectOrigin.textContent = weapon.origin || '';
      dom.inspectStats.textContent =
        '倍率 ' + weapon.mult.toFixed(1) + 'x  /  破硬 Lv.' + getEffectiveHardPower(weapon) + '  /  ' + weapon.shortEffect;
      dom.inspectDesc.textContent = weapon.desc || '';
    }

    function setInspectMode(open) {
      if (open) {
        if (dom.drawer.classList.contains('open')) {
          setDrawerOpen(false);
        }
        queuedChop = null;
        updateInspectHudContent();
        axeController.enterInspect();
        dom.inspectHud.classList.remove('hidden');
        document.body.classList.add('inspecting-mode');
        dom.canvas.classList.remove('can-chop');
        window.FirewoodAudio.playInspectFlourish(getEquippedWeapon());
      } else {
        axeController.exitInspect(false);
        dom.inspectHud.classList.add('hidden');
        document.body.classList.remove('inspecting-mode');
      }
    }

    // Suppress browser right-click context menu globally on game view so right-click inspects weapons cleanly
    window.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });

    dom.btnExitInspect.addEventListener('click', function () {
      setInspectMode(false);
    });

    dom.canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.button !== 2) return;
      window.FirewoodAudio.unlock();
      orbit.dragging = true;
      orbit.downButton = e.button;
      orbit.activePointerId = e.pointerId;
      orbit.downX = e.clientX;
      orbit.downY = e.clientY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.dragDist = 0;
      orbit.velYaw = 0;
      orbit.velPitch = 0;
      dom.canvas.classList.add('dragging');
      try {
        dom.canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // Ignore
      }
    });

    dom.canvas.addEventListener('pointermove', function (e) {
      if (orbit.dragging && e.pointerId === orbit.activePointerId) {
        const dx = e.clientX - orbit.lastX;
        const dy = e.clientY - orbit.lastY;
        orbit.dragDist += Math.hypot(dx, dy);
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;

        if (axeController.isInspecting()) {
          if (orbit.dragDist > 3) {
            axeController.rotateInspect(dx, dy);
          }
          return;
        }

        if (orbit.dragDist > 5) {
          orbit.autoActive = false;
          const yawStep = -dx * 0.0065;
          const pitchStep = dy * 0.0042;
          orbit.yaw += yawStep;
          orbit.pitch = Math.max(0.48, Math.min(1.06, orbit.pitch + pitchStep));
          orbit.velYaw = yawStep * 22;
          orbit.velPitch = pitchStep * 14;
          if (!STATE.hasOrbited && orbit.dragDist > 26) {
            STATE.hasOrbited = true;
            checkDismissHint();
          }
        }
        return;
      }

      if (!orbit.dragging) {
        if (axeController.isInspecting()) {
          dom.canvas.classList.remove('can-chop');
        } else {
          const hit = getHitPiece(e.clientX, e.clientY);
          dom.canvas.classList.toggle('can-chop', !!hit);
        }
      }
    });

    function onPointerFinish(e) {
      if (!orbit.dragging || e.pointerId !== orbit.activePointerId) return;
      orbit.dragging = false;
      dom.canvas.classList.remove('dragging');
      axeController.endInspectDrag();

      if (orbit.dragDist < 8) {
        // Right-click toggles close-up 360° weapon inspection
        if (orbit.downButton === 2) {
          setInspectMode(!axeController.isInspecting());
          return;
        }
        // Quick left-click while inspecting smoothly returns to chopping without triggering MISS
        if (axeController.isInspecting()) {
          setInspectMode(false);
          return;
        }
        const hit = getHitPiece(e.clientX, e.clientY);
        if (hit) {
          if (axeController.canQueueNow()) {
            executeChopAt(hit.point, hit.piece);
          } else {
            queuedChop = { clientX: e.clientX, clientY: e.clientY };
          }
        } else if (standingPieces.length > 0 && !droppingLog && !pendingClearSequence) {
          triggerMiss(e.clientX, e.clientY);
        }
      }
    }

    dom.canvas.addEventListener('pointerup', onPointerFinish);
    dom.canvas.addEventListener('pointercancel', onPointerFinish);

    dom.canvas.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
        if (axeController.isInspecting()) {
          axeController.zoomInspect(e.deltaY);
        } else {
          orbit.radius = Math.max(2.05, Math.min(3.55, orbit.radius + e.deltaY * 0.0014));
        }
      },
      { passive: false }
    );

    function canAffordAnyAction() {
      if (STATE.points >= window.FirewoodAxes.SINGLE_BLIND_BOX.cost) return true;
      const masteries = window.FirewoodAxes.MASTERY_UPGRADES;
      for (let i = 0; i < masteries.length; i++) {
        const m = masteries[i];
        const lv = STATE.mastery[m.id] || 0;
        if (lv >= m.maxLevel) continue;
        const reqLogs = window.FirewoodAxes.getMasteryStageUnlockReq(m, lv + 1);
        if (STATE.logsChopped >= reqLogs && STATE.points >= m.costs[lv]) return true;
      }
      return false;
    }

    function refreshAffordanceIndicator() {
      const afford = canAffordAnyAction();
      dom.affordDot.classList.toggle('hidden', !afford);
      if (afford && !lastAffordAlerted) {
        lastAffordAlerted = true;
        showToast('积分已就绪 · 按 U 或点击右上角武器名进入工坊');
      } else if (!afford) {
        lastAffordAlerted = false;
      }
    }

    function updateBottomStatusPill() {
      const specCfg = window.FirewoodTextures.SPECIES_CONFIG[currentSpecies] || window.FirewoodTextures.SPECIES_CONFIG.oak;
      const weapon = getEquippedWeapon();
      const effHard = getEffectiveHardPower(weapon);
      const hardHint = specCfg.hardness > 1 && effHard < specCfg.requiredTier ? ' (坚硬·需两击)' : '';
      dom.speciesBadge.textContent = specCfg.name + '  ' + specCfg.mult.toFixed(1) + 'x' + hardHint;
      dom.axeEffectTag.textContent = weapon.shortEffect;
      dom.btnAxeName.textContent = weapon.name;
    }

    let isReelSpinning = false;
    let reelRafId = null;
    const REEL_ITEM_WIDTH = 126;

    function populateIdleReel() {
      if (!dom.gachaReelTrack) return;
      const list = window.FirewoodAxes.WEAPONS;
      dom.gachaReelTrack.innerHTML = '';
      for (let i = 0; i < list.length; i++) {
        const wp = list[i];
        const rar = window.FirewoodAxes.RARITIES[wp.rarity];
        const cell = document.createElement('div');
        cell.className = 'reel-item';
        const nm = document.createElement('span');
        nm.className = 'reel-item-name';
        nm.textContent = wp.name;
        const tr = document.createElement('span');
        tr.className = 'reel-item-tier';
        tr.style.color = rar.color;
        tr.textContent = rar.label;
        cell.appendChild(nm);
        cell.appendChild(tr);
        dom.gachaReelTrack.appendChild(cell);
      }
      dom.gachaReelTrack.style.transform = 'translateX(0px)';
    }
    populateIdleReel();

    function openFateBlindBox() {
      const crate = window.FirewoodAxes.SINGLE_BLIND_BOX;
      if (isReelSpinning || pendingGachaWeapon || STATE.points < crate.cost) return;

      // Luck Lv.15 perk: 25% chance of free blind-box draw!
      const isFree = STATE.mastery.luck >= 15 && Math.random() < 0.25;
      if (!isFree) {
        STATE.points -= crate.cost;
      } else {
        showToast('鸿运免单 · 本次命运盲盒未扣除 30,000 积分');
      }

      const rolled = window.FirewoodAxes.rollEqualBlindBox(STATE.equippedWeaponId);
      isReelSpinning = true;
      dom.btnRollCrate.disabled = true;
      dom.btnRollCrate.textContent = '命运滚轴抽取中...';
      dom.gachaRevealBox.classList.add('hidden');
      dom.drawerPoints.textContent = fmtNum(STATE.points);
      refreshAffordanceIndicator();
      persistSave();

      // Build 34-slot randomized reel with winner placed cleanly at index 26
      const winIndex = 26;
      const totalSlots = 34;
      const allWeapons = window.FirewoodAxes.WEAPONS;
      dom.gachaReelTrack.innerHTML = '';
      for (let i = 0; i < totalSlots; i++) {
        const wp = i === winIndex ? rolled : allWeapons[Math.floor(Math.random() * allWeapons.length)];
        const rar = window.FirewoodAxes.RARITIES[wp.rarity];
        const cell = document.createElement('div');
        cell.className = 'reel-item';
        const nm = document.createElement('span');
        nm.className = 'reel-item-name';
        nm.textContent = wp.name;
        const tr = document.createElement('span');
        tr.className = 'reel-item-tier';
        tr.style.color = rar.color;
        tr.textContent = rar.label;
        cell.appendChild(nm);
        cell.appendChild(tr);
        dom.gachaReelTrack.appendChild(cell);
      }

      const wrapWidth = dom.gachaReelWrap.clientWidth || 340;
      const targetCenter = winIndex * REEL_ITEM_WIDTH + REEL_ITEM_WIDTH * 0.5;
      const microJitter = (Math.random() - 0.5) * 34;
      const finalOffset = targetCenter - wrapWidth * 0.5 + microJitter;
      const startTime = performance.now();
      const durationMs = 2050;
      let lastTickIndex = -1;

      if (reelRafId) cancelAnimationFrame(reelRafId);
      function stepReel(now) {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        // Smooth quartic deceleration for authentic roulette suspense
        const ease = 1 - Math.pow(1 - rawT, 4);
        const curX = finalOffset * ease;
        dom.gachaReelTrack.style.transform = 'translateX(' + -curX.toFixed(1) + 'px)';

        const curIdx = Math.floor((curX + wrapWidth * 0.5) / REEL_ITEM_WIDTH);
        if (curIdx !== lastTickIndex) {
          lastTickIndex = curIdx;
          window.FirewoodAudio.playReelTick(rawT);
        }

        if (rawT < 1) {
          reelRafId = requestAnimationFrame(stepReel);
        } else {
          isReelSpinning = false;
          pendingGachaWeapon = rolled;
          window.FirewoodAudio.playGachaOpen(rolled.rarity);
          renderWorkshop();
        }
      }
      reelRafId = requestAnimationFrame(stepReel);
    }

    dom.btnRollCrate.addEventListener('click', function () {
      window.FirewoodAudio.unlock();
      openFateBlindBox();
    });

    function renderWorkshop() {
      dom.drawerPoints.textContent = fmtNum(STATE.points);
      const crate = window.FirewoodAxes.SINGLE_BLIND_BOX;

      // 1. Minimalist Equipped Weapon Strip
      const eq = getEquippedWeapon();
      const eqRar = window.FirewoodAxes.RARITIES[eq.rarity];
      dom.equippedCard.innerHTML = '';

      const eqTop = document.createElement('div');
      eqTop.className = 'equipped-row';
      const eqLbl = document.createElement('span');
      eqLbl.className = 'equipped-label';
      eqLbl.textContent = '当前装备 · 不设仓库';
      const eqInspectBtn = document.createElement('button');
      eqInspectBtn.type = 'button';
      eqInspectBtn.className = 'inline-link-btn';
      eqInspectBtn.textContent = '近景 360° 检视';
      eqInspectBtn.addEventListener('click', function () {
        setDrawerOpen(false);
        setInspectMode(true);
      });
      eqTop.appendChild(eqLbl);
      eqTop.appendChild(eqInspectBtn);

      const eqMid = document.createElement('div');
      eqMid.className = 'equipped-row';
      const eqName = document.createElement('span');
      eqName.className = 'equipped-name';
      eqName.textContent = eq.name;
      const eqTier = document.createElement('span');
      eqTier.className = 'reveal-tier';
      eqTier.style.color = eqRar.color;
      eqTier.textContent = eqRar.label + ' · ' + eq.mult.toFixed(1) + 'x';
      eqMid.appendChild(eqName);
      eqMid.appendChild(eqTier);

      const eqMeta = document.createElement('div');
      eqMeta.className = 'equipped-stats';
      eqMeta.textContent = eq.origin + ' / 破硬 Lv.' + getEffectiveHardPower(eq) + ' / ' + eq.shortEffect;

      dom.equippedCard.appendChild(eqTop);
      dom.equippedCard.appendChild(eqMid);
      dom.equippedCard.appendChild(eqMeta);

      // 2. Single 30,000 Crate Action State & Perks Note
      if (!isReelSpinning) {
        if (pendingGachaWeapon) {
          dom.btnRollCrate.disabled = true;
          dom.btnRollCrate.textContent = '请先决定下方抽出的武器';
        } else {
          dom.btnRollCrate.disabled = STATE.points < crate.cost;
          dom.btnRollCrate.textContent = '开启命运盲盒 · ' + fmtNum(crate.cost) + ' 积分';
        }
      }
      const lLv = STATE.mastery.luck || 0;
      const perkHints = [];
      if (lLv >= 10) perkHints.push('丢弃回血 ' + (lLv >= 20 ? '50%' : '35%'));
      if (lLv >= 15) perkHints.push('25% 几率免单再抽');
      dom.cratePerkNote.textContent = perkHints.length > 0 ? '鸿运生效：' + perkHints.join(' / ') : '';

      // 3. Reveal Decision Strip (Equip Replace vs Discard)
      if (pendingGachaWeapon && !isReelSpinning) {
        const w = pendingGachaWeapon;
        const rar = window.FirewoodAxes.RARITIES[w.rarity];
        const refundPct = lLv >= 20 ? 0.5 : lLv >= 10 ? 0.35 : 0;
        const refundPts = Math.round(crate.cost * refundPct);

        dom.gachaRevealBox.classList.remove('hidden');
        dom.gachaRevealBox.innerHTML = '';

        const rTop = document.createElement('div');
        rTop.className = 'reveal-top';
        const rName = document.createElement('span');
        rName.className = 'reveal-name';
        rName.textContent = w.name;
        const rTier = document.createElement('span');
        rTier.className = 'reveal-tier';
        rTier.style.color = rar.color;
        rTier.textContent = rar.label + ' · ' + w.mult.toFixed(1) + 'x';
        rTop.appendChild(rName);
        rTop.appendChild(rTier);

        const rCmp = document.createElement('div');
        rCmp.className = 'reveal-compare';
        rCmp.textContent = w.origin + ' / 破硬 Lv.' + getEffectiveHardPower(w) + ' / ' + w.shortEffect + ' — ' + w.desc;

        const rActs = document.createElement('div');
        rActs.className = 'reveal-actions';

        const btnDiscard = document.createElement('button');
        btnDiscard.id = 'btn-gacha-discard';
        btnDiscard.type = 'button';
        btnDiscard.className = 'ghost-action-btn';
        btnDiscard.textContent = refundPts > 0 ? '丢弃 (+' + fmtNum(refundPts) + ')' : '直接丢弃';
        btnDiscard.addEventListener('click', function () {
          pendingGachaWeapon = null;
          if (refundPts > 0) {
            STATE.points += refundPts;
            showToast('已丢弃 · 鸿运返还 +' + fmtNum(refundPts) + ' 积分');
          }
          window.FirewoodAudio.playDiscard();
          refreshAffordanceIndicator();
          renderWorkshop();
          persistSave();
        });

        const btnEquip = document.createElement('button');
        btnEquip.id = 'btn-gacha-equip';
        btnEquip.type = 'button';
        btnEquip.className = 'primary-action-btn';
        btnEquip.textContent = '装备替换';
        btnEquip.addEventListener('click', function () {
          STATE.equippedWeaponId = w.id;
          axeController.setWeapon(w.id);
          pendingGachaWeapon = null;
          window.FirewoodAudio.playUpgradeChime();
          showToast('已换装：' + w.name);
          updateBottomStatusPill();
          renderWorkshop();
          persistSave();
        });

        rActs.appendChild(btnDiscard);
        rActs.appendChild(btnEquip);

        dom.gachaRevealBox.appendChild(rTop);
        dom.gachaRevealBox.appendChild(rCmp);
        dom.gachaRevealBox.appendChild(rActs);
      } else {
        dom.gachaRevealBox.classList.add('hidden');
        dom.gachaRevealBox.innerHTML = '';
      }

      // 4. All 18 Weapons Pool Roster (Strictly Uniform 1/18 Odds)
      dom.gachaPoolList.innerHTML = '';
      const weapons = window.FirewoodAxes.WEAPONS;
      for (let i = 0; i < weapons.length; i++) {
        const wp = weapons[i];
        const rar = window.FirewoodAxes.RARITIES[wp.rarity];
        const row = document.createElement('div');
        row.className = 'pool-item' + (wp.id === STATE.equippedWeaponId ? ' current' : '');
        const dot = document.createElement('span');
        dot.className = 'pool-dot';
        dot.style.background = rar.color;
        const txt = document.createElement('span');
        txt.textContent = wp.name;
        row.appendChild(dot);
        row.appendChild(txt);
        dom.gachaPoolList.appendChild(row);
      }

      // 5. Tab 2: 20-Level Milestone Talent Ladder
      dom.masterySummary.innerHTML =
        '累计劈砍 <strong>' +
        STATE.logsChopped +
        '</strong> 件物体 · 每满 5 级觉醒质变技艺，高阶随劈砍数逐步解封。';
      dom.masteryList.innerHTML = '';
      const masteries = window.FirewoodAxes.MASTERY_UPGRADES;
      const romans = ['I', 'II', 'III', 'IV'];

      for (let i = 0; i < masteries.length; i++) {
        const m = masteries[i];
        const lv = STATE.mastery[m.id] || 0;
        const isMax = lv >= m.maxLevel;
        const nextCost = isMax ? 0 : m.costs[lv];
        const reqLogs = isMax ? 0 : window.FirewoodAxes.getMasteryStageUnlockReq(m, lv + 1);
        const stageLocked = !isMax && STATE.logsChopped < reqLogs;
        const affordable = !isMax && !stageLocked && STATE.points >= nextCost;

        const track = document.createElement('div');
        track.className = 'ladder-track';

        const head = document.createElement('div');
        head.className = 'ladder-head';
        const titleEl = document.createElement('span');
        titleEl.className = 'ladder-title';
        titleEl.textContent = m.name;
        const lvEl = document.createElement('span');
        lvEl.className = 'ladder-lv';
        lvEl.textContent = 'Lv.' + lv + ' / ' + m.maxLevel;
        head.appendChild(titleEl);
        head.appendChild(lvEl);

        const bonusEl = document.createElement('div');
        bonusEl.className = 'ladder-bonus';
        bonusEl.textContent = m.formatBonus(lv);

        // 4-Stage Milestone Rail (Lv 5 / 10 / 15 / 20)
        const rail = document.createElement('div');
        rail.className = 'milestone-rail';
        for (let s = 0; s < 4; s++) {
          const seg = document.createElement('div');
          seg.className = 'milestone-seg';
          const bar = document.createElement('div');
          bar.className = 'milestone-bar';
          const fill = document.createElement('div');
          fill.className = 'milestone-bar-fill';
          const segProg = Math.max(0, Math.min(5, lv - s * 5)) / 5;
          fill.style.width = Math.round(segProg * 100) + '%';
          bar.appendChild(fill);

          const meta = document.createElement('div');
          const reached = lv >= (s + 1) * 5;
          meta.className = 'milestone-meta' + (reached ? ' lit' : '');
          meta.title = m.perks[s].title + '：' + m.perks[s].desc;
          const sLbl = document.createElement('span');
          sLbl.textContent = romans[s] + ' · ' + m.perks[s].title;
          meta.appendChild(sLbl);

          seg.appendChild(bar);
          seg.appendChild(meta);
          rail.appendChild(seg);
        }

        // Next milestone perk preview
        let nextPerk = m.perks[m.perks.length - 1];
        for (let p = 0; p < m.perks.length; p++) {
          if (lv < m.perks[p].lv) {
            nextPerk = m.perks[p];
            break;
          }
        }
        const perkLine = document.createElement('div');
        perkLine.className = 'ladder-perk-line';
        perkLine.innerHTML =
          (lv >= nextPerk.lv ? '已满阶 · ' : 'Lv.' + nextPerk.lv + ' 解锁 ') +
          '<strong>' +
          nextPerk.title +
          '</strong>：' +
          nextPerk.desc;

        const foot = document.createElement('div');
        foot.className = 'ladder-foot';
        const lockNote = document.createElement('span');
        lockNote.className = 'ladder-lock-note';
        if (stageLocked) {
          lockNote.textContent = '还需再劈 ' + (reqLogs - STATE.logsChopped) + ' 件物体解封下一阶';
        } else {
          lockNote.textContent = '';
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ladder-btn';
        if (isMax) {
          btn.textContent = '已臻化境';
          btn.disabled = true;
        } else if (stageLocked) {
          btn.textContent = '待解封 (' + STATE.logsChopped + '/' + reqLogs + ')';
          btn.disabled = true;
        } else {
          btn.textContent = '精进 · ' + fmtNum(nextCost);
          btn.disabled = !affordable;
          btn.addEventListener('click', function () {
            if (STATE.points < nextCost) return;
            STATE.points -= nextCost;
            STATE.mastery[m.id] = lv + 1;
            window.FirewoodAudio.playUpgradeChime();
            const hitPerk = m.perks.find(function (pk) {
              return pk.lv === STATE.mastery[m.id];
            });
            if (hitPerk) {
              showToast('觉醒技艺 · ' + hitPerk.title + '：' + hitPerk.desc);
            } else {
              showToast(m.name + ' 精进至 Lv.' + STATE.mastery[m.id]);
            }
            updateBottomStatusPill();
            refreshAffordanceIndicator();
            renderWorkshop();
            persistSave();
          });
        }

        foot.appendChild(lockNote);
        foot.appendChild(btn);

        track.appendChild(head);
        track.appendChild(bonusEl);
        track.appendChild(rail);
        track.appendChild(perkLine);
        track.appendChild(foot);
        dom.masteryList.appendChild(track);
      }

      // 6. Tab 3: 17-Object Discovery Encyclopedia
      const specKeys = Object.keys(window.FirewoodTextures.SPECIES_CONFIG);
      const discoveredN = getCodexDiscoveryCount();
      const codexPct = Math.round((getCodexBonusMult() - 1) * 100);
      dom.codexSummary.innerHTML =
        '已收集 <strong>' +
        discoveredN +
        ' / ' +
        specKeys.length +
        '</strong> 种材质 · 图鉴全局收益 <strong>+' +
        codexPct +
        '%</strong>';
      dom.codexList.innerHTML = '';

      for (let i = 0; i < specKeys.length; i++) {
        const k = specKeys[i];
        const cfg = window.FirewoodTextures.SPECIES_CONFIG[k];
        const count = STATE.discoveredSpecies[k] || 0;
        const found = count > 0;

        const row = document.createElement('div');
        row.className = 'codex-row' + (found ? '' : ' locked');

        const left = document.createElement('div');
        left.className = 'codex-left';
        const nm = document.createElement('span');
        nm.className = 'codex-name';
        nm.textContent = found ? cfg.name : '？？？';
        const sh = document.createElement('span');
        sh.className = 'codex-shape';
        sh.textContent = found ? cfg.shapeLabel : '未发现';
        left.appendChild(nm);
        left.appendChild(sh);

        const right = document.createElement('div');
        right.className = 'codex-right';
        if (found) {
          right.textContent = cfg.mult.toFixed(1) + 'x  /  已劈 ' + count;
        } else {
          right.textContent = '继续劈柴解锁';
        }

        row.appendChild(left);
        row.appendChild(right);
        dom.codexList.appendChild(row);
      }
    }

    function setDrawerOpen(open) {
      if (open && axeController.isInspecting()) {
        setInspectMode(false);
      }
      dom.drawer.classList.toggle('open', open);
      dom.drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (open) {
        dom.btnResetConfirm.classList.add('hidden');
        renderWorkshop();
      }
    }

    function switchDrawerTab(tabKey) {
      dom.tabAxes.classList.toggle('active', tabKey === 'axes');
      dom.tabMastery.classList.toggle('active', tabKey === 'mastery');
      dom.tabCodex.classList.toggle('active', tabKey === 'codex');
      dom.panelAxes.classList.toggle('hidden', tabKey !== 'axes');
      dom.panelMastery.classList.toggle('hidden', tabKey !== 'mastery');
      dom.panelCodex.classList.toggle('hidden', tabKey !== 'codex');
    }

    dom.btnWorkshop.addEventListener('click', function () {
      setDrawerOpen(!dom.drawer.classList.contains('open'));
    });
    dom.btnCloseWorkshop.addEventListener('click', function () {
      setDrawerOpen(false);
    });

    dom.tabAxes.addEventListener('click', function () {
      switchDrawerTab('axes');
    });
    dom.tabMastery.addEventListener('click', function () {
      switchDrawerTab('mastery');
    });
    dom.tabCodex.addEventListener('click', function () {
      switchDrawerTab('codex');
    });

    function updateSoundButton() {
      dom.btnSound.classList.toggle('active', !STATE.muted);
      dom.soundSvgOn.classList.toggle('hidden', STATE.muted);
      dom.soundSvgOff.classList.toggle('hidden', !STATE.muted);
    }
    updateSoundButton();

    dom.btnSound.addEventListener('click', function () {
      STATE.muted = !STATE.muted;
      window.FirewoodAudio.setMuted(STATE.muted);
      updateSoundButton();
      persistSave();
    });

    dom.btnResetSave.addEventListener('click', function () {
      dom.btnResetConfirm.classList.toggle('hidden');
    });
    dom.btnResetConfirm.addEventListener('click', function () {
      resetSave();
      pendingGachaWeapon = null;
      axeController.setWeapon('classic_axe');
      updateBottomStatusPill();
      refreshAffordanceIndicator();
      updateClockUI();
      world.updateTimeOfDay(STATE.dayHours);
      dom.hudLogs.textContent = '0';
      dom.hudPieces.textContent = STATE.totalPiecesStacked;
      dom.hudPoints.textContent = '0';
      dom.hudCombo.classList.add('hidden');
      dom.btnResetConfirm.classList.add('hidden');
      renderWorkshop();
      showToast('已重置存档');
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'u' || e.key === 'U') {
        setDrawerOpen(!dom.drawer.classList.contains('open'));
      } else if (e.key === 'f' || e.key === 'F') {
        window.FirewoodAudio.unlock();
        setInspectMode(!axeController.isInspecting());
      } else if (e.key === 'Escape') {
        if (axeController.isInspecting()) {
          setInspectMode(false);
        } else if (dom.drawer.classList.contains('open')) {
          setDrawerOpen(false);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        STATE.muted = !STATE.muted;
        window.FirewoodAudio.setMuted(STATE.muted);
        updateSoundButton();
        persistSave();
      }
    });

    seedInitialWoodpile();
    spawnWholeLog(sceneApi.STUMP_TOP_Y + LOG_HEIGHT * 0.5);
    dom.hudPoints.textContent = fmtNum(STATE.points);
    dom.hudLogs.textContent = STATE.logsChopped;
    dom.hudPieces.textContent = STATE.totalPiecesStacked;
    updateClockUI();
    world.updateTimeOfDay(STATE.dayHours);
    updateBottomStatusPill();
    refreshAffordanceIndicator();

    requestAnimationFrame(function () {
      setTimeout(function () {
        dom.loading.classList.add('fade-out');
      }, 160);
    });

    let lastTime = performance.now();
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Advance 10-minute full day-night cycle continuously
      STATE.dayHours += (dt / DAY_DURATION_SECONDS) * 24.0;
      if (STATE.dayHours >= 24.0) {
        STATE.dayHours -= 24.0;
        STATE.dayCount++;
      }
      updateClockUI();
      world.updateTimeOfDay(STATE.dayHours);

      saveClockAccum += dt;
      if (saveClockAccum >= 10.0) {
        saveClockAccum = 0;
        persistSave();
      }

      if (STATE.displayedPoints !== STATE.points) {
        const diff = STATE.points - STATE.displayedPoints;
        const step = Math.abs(diff) < 1.5 ? diff : diff * Math.min(1, dt * 14);
        STATE.displayedPoints += step;
        dom.hudPoints.textContent = fmtNum(STATE.displayedPoints);
      }

      if (STATE.comboCount > 0) {
        STATE.comboTimer -= dt;
        if (STATE.comboTimer <= 0) {
          STATE.comboCount = 0;
          STATE.comboTimer = 0;
          dom.hudCombo.classList.add('hidden');
        } else if (STATE.comboCount >= 2) {
          dom.hudComboBar.style.transform = 'scaleX(' + Math.max(0, STATE.comboTimer / STATE.comboMaxTime) + ')';
        }
      }

      if (queuedChop && axeController.canQueueNow()) {
        const q = queuedChop;
        queuedChop = null;
        const hit = getHitPiece(q.clientX, q.clientY);
        if (hit) executeChopAt(hit.point, hit.piece);
      }

      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
      } else {
        axeController.update(dt);
        updatePhysics(dt);
      }
      const focusDist = updateCamera(dt);
      const inspectInfo = axeController.updateInspect(dt, world.camera);
      world.setInspectState(inspectInfo.blend);
      const effFocusDist =
        inspectInfo.blend > 0.001 && inspectInfo.focusDist
          ? focusDist + (inspectInfo.focusDist - focusDist) * inspectInfo.blend
          : focusDist;
      world.update(dt, effFocusDist);
      window.FirewoodAudio.updateAmbience(STATE.dayHours, world.getWindStrength(), dt);
      world.render();
    }

    requestAnimationFrame(animate);
  }

  initGame();
})();
