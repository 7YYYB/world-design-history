(function () {
  'use strict';

  /**
   * Rich Procedural Web Audio Synthesizer:
   * - Layered wood/melon/ice/bamboo/stone/metal break physics
   * - Distinct per-weapon acoustic signatures (cleaver, katana, chainsaw, lightsaber, frost, thunder, voxel, holy, cyber)
   * - Blind-box gacha reveal chords & discard whoosh
   */

  let ctx = null;
  let masterGain = null;
  let dryBus = null;
  let reverbSend = null;
  let noiseBuffer = null;
  let ambientNode = null;
  let ambientGain = null;
  let leafNode = null;
  let leafFilter = null;
  let leafGain = null;
  let muted = false;

  let birdCooldown = 3.5;
  let cricketCooldown = 0.6;
  let lastDayHours = 13.5;

  function createCourtyardImpulse(audioCtx) {
    const duration = 0.42;
    const rate = audioCtx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = audioCtx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Fast natural outdoor decay + tiny early brick-wall slapback around 22ms & 46ms
        const env = Math.pow(1 - t, 3.6);
        let s = (Math.random() * 2 - 1) * env * 0.34;
        if (Math.abs(i - Math.floor(rate * (0.019 + ch * 0.003))) < 18) s += 0.26 * env;
        if (Math.abs(i - Math.floor(rate * (0.044 + (1 - ch) * 0.004))) < 22) s += 0.16 * env;
        d[i] = s;
      }
    }
    return buf;
  }

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.82;

      // Outdoor spatial bus: clean dry path + subtle 18% open-courtyard early-reflection reverb
      dryBus = ctx.createGain();
      dryBus.gain.value = 1.0;
      dryBus.connect(ctx.destination);

      reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.19;
      const conv = ctx.createConvolver();
      conv.buffer = createCourtyardImpulse(ctx);
      const revFilter = ctx.createBiquadFilter();
      revFilter.type = 'lowpass';
      revFilter.frequency.value = 3600;
      reverbSend.connect(conv);
      conv.connect(revFilter);
      revFilter.connect(ctx.destination);

      masterGain.connect(dryBus);
      masterGain.connect(reverbSend);

      const length = ctx.sampleRate * 3;
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.36) * 0.72;
      }

      startAmbientLayers();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function startAmbientLayers() {
    if (!ctx || ambientNode) return;

    // Layer 1: Warm low outdoor air bed
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    lp.Q.value = 0.6;
    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.012;
    src.connect(lp);
    lp.connect(ambientGain);
    ambientGain.connect(masterGain);
    src.start();
    ambientNode = src;

    // Layer 2: Rustling overhead tree canopy leaves that breathe with courtyard gusts
    const lSrc = ctx.createBufferSource();
    lSrc.buffer = noiseBuffer;
    lSrc.loop = true;
    leafFilter = ctx.createBiquadFilter();
    leafFilter.type = 'bandpass';
    leafFilter.frequency.value = 1450;
    leafFilter.Q.value = 0.85;
    leafGain = ctx.createGain();
    leafGain.gain.value = 0.008;
    lSrc.connect(leafFilter);
    leafFilter.connect(leafGain);
    leafGain.connect(masterGain);
    lSrc.start(0, 0.7);
    leafNode = lSrc;
  }

  function createPannerIfSupported(audioCtx, panValue) {
    if (typeof audioCtx.createStereoPanner === 'function') {
      const p = audioCtx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, panValue));
      return p;
    }
    return null;
  }

  function playDistantBirdsong(intensity) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const panNode = createPannerIfSupported(ctx, rand(-0.85, 0.85));
    const dest = panNode || masterGain;
    if (panNode) panNode.connect(masterGain);

    const motif = Math.floor(Math.random() * 3);
    const notes =
      motif === 0
        ? [rand(2750, 3150), rand(3300, 3850), rand(2900, 3300)]
        : motif === 1
          ? [rand(3400, 3900), rand(2650, 3050)]
          : [rand(2400, 2750), rand(2900, 3300), rand(3550, 4050), rand(3200, 3600)];

    let cursor = now + 0.02;
    for (let i = 0; i < notes.length; i++) {
      const dur = rand(0.065, 0.125);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f0 = notes[i];
      osc.frequency.setValueAtTime(f0 * rand(0.94, 1.02), cursor);
      osc.frequency.exponentialRampToValueAtTime(f0 * rand(1.06, 1.24), cursor + dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(f0 * rand(0.88, 1.0), cursor + dur);

      const g = ctx.createGain();
      const peak = rand(0.012, 0.022) * intensity;
      g.gain.setValueAtTime(0.0001, cursor);
      g.gain.linearRampToValueAtTime(peak, cursor + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);

      osc.connect(g);
      g.connect(dest);
      osc.start(cursor);
      osc.stop(cursor + dur + 0.02);
      cursor += dur + rand(0.045, 0.11);
    }
  }

  function playCricketChirp(intensity) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const panNode = createPannerIfSupported(ctx, rand(-0.9, 0.9));
    const dest = panNode || masterGain;
    if (panNode) panNode.connect(masterGain);

    const baseFreq = rand(4080, 4480);
    const pulses = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.046;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);

      const g = ctx.createGain();
      const peak = rand(0.008, 0.015) * intensity;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);

      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.038);
    }
  }

  function playBirdFlutter() {
    const c = ensureContext();
    if (!c || muted || c.state !== 'running') return;
    const now = c.currentTime;

    // 4 quick soft wing-beat rustles + tiny fleeing chirp
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.068;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = rand(680, 980);
      bp.Q.value = 1.6;
      const g = c.createGain();
      const amp = 0.042 * (1 - i * 0.18);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.056);
      src.connect(bp);
      bp.connect(g);
      g.connect(masterGain);
      src.start(t, rand(0, 1.5), 0.065);
    }
    playDistantBirdsong(0.75);
  }

  function updateAmbience(dayHours, windStrength, dt) {
    lastDayHours = ((dayHours % 24) + 24) % 24;
    if (!ctx || muted || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const w = Math.max(0.1, Math.min(1.0, windStrength || 0.35));

    // Dynamic breathing wind & rustling tree canopy
    if (ambientGain) {
      ambientGain.gain.setTargetAtTime(0.009 + w * 0.018, now, 0.25);
    }
    if (leafGain && leafFilter) {
      leafGain.gain.setTargetAtTime(0.004 + w * 0.022, now, 0.25);
      leafFilter.frequency.setTargetAtTime(1050 + w * 1150, now, 0.3);
    }

    // Morning & daytime birdsong (05:30 - 17:45, liveliest in morning 06:00 - 10:30)
    const isDayBirdTime = lastDayHours >= 5.5 && lastDayHours <= 17.75;
    if (isDayBirdTime) {
      birdCooldown -= dt;
      if (birdCooldown <= 0) {
        const morningBoost = lastDayHours >= 5.8 && lastDayHours <= 10.5 ? 1.15 : 0.72;
        playDistantBirdsong(morningBoost);
        birdCooldown = morningBoost > 1 ? rand(3.2, 7.2) : rand(6.0, 12.5);
      }
    }

    // Evening & night grass crickets (18:15 - 05:15)
    const isNightCricketTime = lastDayHours >= 18.25 || lastDayHours <= 5.25;
    if (isNightCricketTime) {
      cricketCooldown -= dt;
      if (cricketCooldown <= 0) {
        const duskFade =
          lastDayHours >= 18.25 && lastDayHours < 19.5
            ? (lastDayHours - 18.25) / 1.25
            : lastDayHours > 4.25 && lastDayHours <= 5.25
              ? (5.25 - lastDayHours)
              : 1.0;
        playCricketChirp(Math.max(0.2, duskFade));
        cricketCooldown = rand(0.45, 1.35);
      }
    }
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function playMiss() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(540, now);
    bp.frequency.exponentialRampToValueAtTime(210, now + 0.14);
    bp.Q.value = 1.4;

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.4), 0.16);
  }

  function playHardClang(cracked) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const freqs = [rand(1720, 1940), rand(2640, 2920), rand(3950, 4350)];
    for (let i = 0; i < freqs.length; i++) {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.94, now + 0.24);

      const g = c.createGain();
      g.gain.setValueAtTime(0.14 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (cracked ? 0.28 : 0.18));
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.30);
    }

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = c.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = cracked ? 1100 : 1850;
    hp.Q.value = 1.1;
    const ng = c.createGain();
    ng.gain.setValueAtTime(cracked ? 0.42 : 0.26, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (cracked ? 0.16 : 0.08));
    src.connect(hp);
    hp.connect(ng);
    ng.connect(masterGain);
    src.start(now, rand(0, 1.4), 0.18);
  }

  function playJuicySplit() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(rand(290, 360), now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    const og = c.createGain();
    og.gain.setValueAtTime(0.28, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(og);
    og.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.10);

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now + 0.01);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.14);
    bp.Q.value = 1.2;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.30, now + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(masterGain);
    src.start(now, rand(0, 1.4), 0.16);
  }

  function playIceShatter() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const chimes = [2480, 3320, 4460, 5620];
    for (let i = 0; i < chimes.length; i++) {
      const t = now + i * 0.016;
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(chimes[i] + rand(-120, 120), t);
      const g = c.createGain();
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.20);
    }

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(masterGain);
    src.start(now, rand(0, 1.4), 0.12);
  }

  function playBambooCrack() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const f0 = rand(410, 490);
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.78, now + 0.095);
    const g = c.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.12);

    playSplitSecondary();
  }

  function playRetroBeep() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const notes = [1318.5, 1567.98];
    for (let i = 0; i < notes.length; i++) {
      const t = now + i * 0.085;
      const osc = c.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = c.createGain();
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }

  function playWoodCore(intensity, isCrit, pitchScale) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const gainScale = Math.min(1.25, Math.max(0.55, intensity || 1));
    const pScale = pitchScale || 1.0;

    const crackSrc = c.createBufferSource();
    crackSrc.buffer = noiseBuffer;
    const crackFilter = c.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(rand(1500, 2400) * pScale, now);
    crackFilter.Q.value = 1.6;
    const crackGain = c.createGain();
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime(0.52 * gainScale, now + 0.003);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(masterGain);
    crackSrc.start(now, rand(0, 1.5), 0.07);

    const freqs = [rand(165, 210) * pScale, rand(310, 385) * pScale, rand(580, 740) * pScale];
    for (let i = 0; i < freqs.length; i++) {
      const osc = c.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      const t0 = now + i * 0.004;
      osc.frequency.setValueAtTime(freqs[i], t0);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.62, t0 + 0.09);

      const g = c.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime((0.22 - i * 0.04) * gainScale, t0 + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    }

    const thump = c.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(rand(86, 102) * Math.max(0.75, pScale), now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    const thumpG = c.createGain();
    thumpG.gain.setValueAtTime(0.30 * gainScale, now);
    thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thump.connect(thumpG);
    thumpG.connect(masterGain);
    thump.start(now);
    thump.stop(now + 0.14);

    if (isCrit) {
      const chime = c.createOscillator();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(rand(980, 1180), now + 0.01);
      chime.frequency.exponentialRampToValueAtTime(1480, now + 0.11);
      const cg = c.createGain();
      cg.gain.setValueAtTime(0.11, now + 0.01);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      chime.connect(cg);
      cg.connect(masterGain);
      chime.start(now + 0.01);
      chime.stop(now + 0.14);
    }
  }

  function playTofuSlice() {
    // Ultra-soft damp ASMR knife-glide & gentle watery plop through farm tofu
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const lp = c.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(1150, now);
    lp.frequency.exponentialRampToValueAtTime(320, now + 0.12);
    lp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(lp);
    lp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.4), 0.14);

    const plop = c.createOscillator();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(240, now + 0.01);
    plop.frequency.exponentialRampToValueAtTime(92, now + 0.09);
    const pg = c.createGain();
    pg.gain.setValueAtTime(0.18, now + 0.01);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    plop.connect(pg);
    pg.connect(masterGain);
    plop.start(now + 0.01);
    plop.stop(now + 0.11);
  }

  function playCheeseSlice() {
    // Waxy dense squelch-cut through Swiss cheese wedge
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(760, now);
    bp.frequency.exponentialRampToValueAtTime(260, now + 0.14);
    bp.Q.value = 2.4;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.4), 0.16);

    const body = c.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(168, now);
    body.frequency.exponentialRampToValueAtTime(72, now + 0.10);
    const bg = c.createGain();
    bg.gain.setValueAtTime(0.22, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    body.connect(bg);
    bg.connect(masterGain);
    body.start(now);
    body.stop(now + 0.12);
  }

  function playBrickCrack() {
    // Dry gritty terracotta ceramic snap + crumbling brick dust granules
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const snap = c.createBufferSource();
    snap.buffer = noiseBuffer;
    const hp = c.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(rand(2200, 2900), now);
    hp.Q.value = 1.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.46, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    snap.connect(hp);
    hp.connect(g);
    g.connect(masterGain);
    snap.start(now, rand(0, 1.4), 0.095);

    [rand(620, 740), rand(1180, 1420), rand(2050, 2400)].forEach(function (f, i) {
      const osc = c.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.008;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.06);
      const og = c.createGain();
      og.gain.setValueAtTime(0.14 / (i + 1), t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(og);
      og.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.085);
    });
  }

  function playObsidianShatter() {
    // Deep volcanic glass fracture ring + sharp crystalline crack
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const freqs = [rand(860, 960), rand(1940, 2240), rand(3380, 3850)];
    freqs.forEach(function (f, idx) {
      const osc = c.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.005);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.24);
      const g = c.createGain();
      g.gain.setValueAtTime(0.16 / (idx + 1), now + idx * 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now + idx * 0.005);
      osc.stop(now + 0.28);
    });
    playBrickCrack();
  }

  function playGoldBellStrike() {
    // Rich warm 24K gold ingot bell resonance shimmer
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const harmonics = [587.33, 880.0, 1480.0, 2349.3];
    harmonics.forEach(function (f, i) {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * rand(0.996, 1.004), now);
      const g = c.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.15 / (i * 0.75 + 1), now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0005, now + (0.48 - i * 0.07));
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.52);
    });
  }

  function playReelTick(progress) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const f = 920 + (1 - Math.min(1, progress || 0)) * 520;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.025);
    const g = c.createGain();
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  function playWeaponSignature(sfxType) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    if (sfxType === 'cleaver' || sfxType === 'machete') {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(sfxType === 'cleaver' ? 1650 : 2100, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.075);
      const g = c.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (sfxType === 'katana') {
      // Crisp razor "SHING!" steel shimmer
      [2680, 3820].forEach(function (f, idx) {
        const osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.22);
        const g = c.createGain();
        g.gain.setValueAtTime(0.09 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.25);
      });
    } else if (sfxType === 'chainsaw' || sfxType === 'saw') {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(sfxType === 'chainsaw' ? 128 : 210, now);
      osc.frequency.linearRampToValueAtTime(sfxType === 'chainsaw' ? 88 : 140, now + 0.16);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 1.4;
      const g = c.createGain();
      g.gain.setValueAtTime(sfxType === 'chainsaw' ? 0.20 : 0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(bp);
      bp.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (sfxType === 'lightsaber') {
      // Harmonic plasma hum + VWOOM snap
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.20);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(340, now + 0.20);
      const g = c.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(lp);
      lp.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (sfxType === 'frost') {
      playIceShatter();
    } else if (sfxType === 'thunder') {
      const zap = c.createOscillator();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(1750, now);
      zap.frequency.exponentialRampToValueAtTime(160, now + 0.16);
      const zf = c.createBiquadFilter();
      zf.type = 'bandpass';
      zf.frequency.value = 1400;
      const zg = c.createGain();
      zg.gain.setValueAtTime(0.18, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      zap.connect(zf);
      zf.connect(zg);
      zg.connect(masterGain);
      zap.start(now);
      zap.stop(now + 0.19);
    } else if (sfxType === 'voxel') {
      const sq = c.createOscillator();
      sq.type = 'square';
      sq.frequency.setValueAtTime(420, now);
      sq.frequency.exponentialRampToValueAtTime(150, now + 0.08);
      const g = c.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      sq.connect(g);
      g.connect(masterGain);
      sq.start(now);
      sq.stop(now + 0.10);
    } else if (sfxType === 'gong' || sfxType === 'greatsword') {
      [240, 360, 610].forEach(function (f, i) {
        const osc = c.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now);
        const g = c.createGain();
        g.gain.setValueAtTime(0.11 / (i + 1), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.27);
      });
    } else if (sfxType === 'holy') {
      [587.33, 880.0, 1174.66].forEach(function (f, i) {
        const osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.018);
        const g = c.createGain();
        g.gain.setValueAtTime(0.09, now + i * 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now + i * 0.018);
        osc.stop(now + 0.36);
      });
    } else if (sfxType === 'cyber') {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.13);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      const g = c.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(bp);
      bp.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (sfxType === 'heavy') {
      const sub = c.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.16);
      const g = c.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      sub.connect(g);
      g.connect(masterGain);
      sub.start(now);
      sub.stop(now + 0.19);
    }
  }

  function playWeaponHit(weapon, materialSoundType, isCrit, intensity) {
    if (materialSoundType === 'juicy') playJuicySplit();
    else if (materialSoundType === 'tofu') playTofuSlice();
    else if (materialSoundType === 'cheese') playCheeseSlice();
    else if (materialSoundType === 'brick') playBrickCrack();
    else if (materialSoundType === 'obsidian') playObsidianShatter();
    else if (materialSoundType === 'gold_bell') playGoldBellStrike();
    else if (materialSoundType === 'ice') playIceShatter();
    else if (materialSoundType === 'bamboo') playBambooCrack();
    else if (materialSoundType === 'metal_retro') playHardClang(true);
    else if (materialSoundType === 'stone' || materialSoundType === 'metal') playHardClang(true);
    else if (materialSoundType === 'wood_light') playWoodCore(intensity, isCrit, 1.22);
    else if (materialSoundType === 'wood_heavy') playWoodCore(intensity, isCrit, 0.78);
    else if (materialSoundType === 'wood_resin') playWoodCore(intensity, isCrit, 1.08);
    else playWoodCore(intensity, isCrit, 1.0);

    if (weapon && weapon.sfxType && weapon.sfxType !== 'wood') {
      playWeaponSignature(weapon.sfxType);
    }
  }

  function playGachaOpen(rarity) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const chords = {
      common: [392.0, 493.88],
      rare: [440.0, 554.37, 659.25],
      epic: [440.0, 554.37, 659.25, 880.0],
      legendary: [523.25, 659.25, 783.99, 1046.5],
      mythic: [523.25, 659.25, 783.99, 987.77, 1318.51]
    };
    const notes = chords[rarity] || chords.common;
    for (let i = 0; i < notes.length; i++) {
      const t = now + i * 0.055;
      const osc = c.createOscillator();
      osc.type = rarity === 'mythic' || rarity === 'legendary' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = c.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.32);
    }
  }

  function playDiscard() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
    const g = c.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  function playSplitSecondary() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(rand(2200, 3400), now);
    bp.Q.value = 2.0;
    const g = c.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.5), 0.055);
  }

  function playWoodBounce(speed) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const vol = Math.min(0.24, Math.max(0.03, (speed || 1) * 0.08));

    const osc = c.createOscillator();
    osc.type = 'triangle';
    const baseF = rand(280, 520);
    osc.frequency.setValueAtTime(baseF, now);
    osc.frequency.exponentialRampToValueAtTime(baseF * 0.72, now + 0.055);

    const g = c.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  function playStackClack(index) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    osc.type = 'sine';
    const f = rand(410, 620) + (index % 5) * 22;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.06);

    const g = c.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  function playLogDrop() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    const hit = function (t, amp, f0) {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      const g = c.createGain();
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.16);
    };

    hit(now, 0.36, 98);
    hit(now + 0.11, 0.12, 118);
  }

  function playInspectFlourish(weapon) {
    const c = ensureContext();
    if (!c || muted || c.state !== 'running') return;
    const now = c.currentTime;
    const sfx = weapon && weapon.sfxType ? weapon.sfxType : 'wood';

    // Crisp wrist-twirl air whoosh
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.12);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    bp.Q.value = 1.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.5), 0.32);

    // Distinct signature acoustic flourish per weapon family
    if (sfx === 'lightsaber' || sfx === 'cyber') {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(148, now + 0.36);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 950;
      const og = c.createGain();
      og.gain.setValueAtTime(0.001, now);
      og.gain.linearRampToValueAtTime(0.08, now + 0.06);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(lp);
      lp.connect(og);
      og.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.40);
    } else if (sfx === 'chainsaw') {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(68, now);
      osc.frequency.linearRampToValueAtTime(126, now + 0.14);
      osc.frequency.linearRampToValueAtTime(72, now + 0.30);
      const og = c.createGain();
      og.gain.setValueAtTime(0.001, now);
      og.gain.linearRampToValueAtTime(0.075, now + 0.05);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(og);
      og.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.34);
    } else {
      // Crisp forged steel ring / blade draw shimmer
      const baseF = sfx === 'frost' ? 2180 : sfx === 'holy' ? 1760 : sfx === 'katana' ? 2480 : 1540;
      [baseF, baseF * 1.49].forEach(function (f, idx) {
        const osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + 0.04);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.36);
        const og = c.createGain();
        og.gain.setValueAtTime(0.001, now + 0.04);
        og.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.028, now + 0.08);
        og.gain.exponentialRampToValueAtTime(0.0005, now + 0.38);
        osc.connect(og);
        og.connect(masterGain);
        osc.start(now + 0.04);
        osc.stop(now + 0.40);
      });
    }
  }

  function playUpgradeChime() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      const t = now + i * 0.055;
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      const g = c.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  function setMuted(nextMuted) {
    muted = !!nextMuted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.82, ctx.currentTime, 0.04);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  window.FirewoodAudio = {
    unlock: ensureContext,
    playMiss,
    playHardClang,
    playJuicySplit,
    playIceShatter,
    playBambooCrack,
    playRetroBeep,
    playWeaponHit,
    playGachaOpen,
    playDiscard,
    playSplitSecondary,
    playWoodBounce,
    playStackClack,
    playLogDrop,
    playUpgradeChime,
    playReelTick,
    playInspectFlourish,
    playBirdFlutter,
    updateAmbience,
    setMuted,
    isMuted
  };
})();
