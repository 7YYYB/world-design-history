(function () {
  'use strict';

  /**
   * Organic Physical Foley & Spatial Courtyard Web Audio Engine:
   * - Replaces raw electronic oscillators with natural acoustic impulse-excited modal resonators
   *   and sparse micro-impulse fiber-crackle buffers (wood splinters, brick crunch, dry ramen snap,
   *   mahjong resin clack, mechanical keycap burst, cast-iron pan dong, soft tofu slice, ice shards)
   * - Open-courtyard early-reflection Convolver reverb
   * - Living time-of-day outdoor soundscape (wind gusts, rustling canopy leaves, distant birdsong, night crickets)
   */

  let ctx = null;
  let masterGain = null;
  let dryBus = null;
  let reverbSend = null;
  let pinkBuffer = null;
  let crackleBuffer = null;
  let impactBuffer = null;

  let ambientNode = null;
  let ambientGain = null;
  let leafNode = null;
  let leafFilter = null;
  let leafGain = null;
  let muted = false;

  let birdCooldown = 3.5;
  let cricketCooldown = 0.6;
  let lastDayHours = 13.5;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function createCourtyardImpulse(audioCtx) {
    const duration = 0.44;
    const rate = audioCtx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = audioCtx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 3.8);
        let s = (Math.random() * 2 - 1) * env * 0.30;
        if (Math.abs(i - Math.floor(rate * (0.018 + ch * 0.003))) < 16) s += 0.24 * env;
        if (Math.abs(i - Math.floor(rate * (0.042 + (1 - ch) * 0.004))) < 20) s += 0.14 * env;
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
      masterGain.gain.value = muted ? 0 : 0.86;

      // Subtle warm output low-pass ceiling (9.5kHz) to eliminate any digital harshness
      const warmthFilter = ctx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value = 9500;
      warmthFilter.Q.value = 0.5;
      masterGain.connect(warmthFilter);

      dryBus = ctx.createGain();
      dryBus.gain.value = 1.0;
      warmthFilter.connect(dryBus);
      dryBus.connect(ctx.destination);

      reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.20;
      const conv = ctx.createConvolver();
      conv.buffer = createCourtyardImpulse(ctx);
      const revFilter = ctx.createBiquadFilter();
      revFilter.type = 'lowpass';
      revFilter.frequency.value = 3100;
      warmthFilter.connect(reverbSend);
      reverbSend.connect(conv);
      conv.connect(revFilter);
      revFilter.connect(ctx.destination);

      const sr = ctx.sampleRate;

      // 1. Warm natural pink-noise buffer (3.2s) for wind, foliage, wet splashes, grit
      const pinkLen = Math.floor(sr * 3.2);
      pinkBuffer = ctx.createBuffer(1, pinkLen, sr);
      const pData = pinkBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
      for (let i = 0; i < pinkLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        b3 = 0.850 * b3 + w * 0.085;
        pData[i] = (b0 + b1 + b2 + b3 + w * 0.20) * 0.58;
      }

      // 2. Organic micro-splinter crackle buffer (2.4s) for ripping wood fibers, brick fracture, crispy noodles, ice
      const crLen = Math.floor(sr * 2.4);
      crackleBuffer = ctx.createBuffer(1, crLen, sr);
      const cData = crackleBuffer.getChannelData(0);
      for (let i = 0; i < crLen; i++) {
        const r = Math.random();
        if (r > 0.986) {
          cData[i] = (Math.random() * 2 - 1) * (0.65 + Math.random() * 0.35);
        } else if (r > 0.955) {
          cData[i] = (Math.random() * 2 - 1) * 0.28;
        } else {
          cData[i] = (Math.random() * 2 - 1) * 0.06;
        }
      }

      // 3. Acoustic mallet/blade strike impulse buffer (65ms) for exciting physical modal resonators
      const impLen = Math.floor(sr * 0.065);
      impactBuffer = ctx.createBuffer(1, impLen, sr);
      const iData = impactBuffer.getChannelData(0);
      for (let i = 0; i < impLen; i++) {
        const t = i / impLen;
        const env = Math.exp(-t * 28.0);
        iData[i] = (Math.random() * 2 - 1) * env;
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

    // Layer 1: Warm low outdoor courtyard breeze
    const src = ctx.createBufferSource();
    src.buffer = pinkBuffer;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;
    lp.Q.value = 0.6;
    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.011;
    src.connect(lp);
    lp.connect(ambientGain);
    ambientGain.connect(masterGain);
    src.start();
    ambientNode = src;

    // Layer 2: Soft rustling overhead tree leaves breathing with wind gusts
    const lSrc = ctx.createBufferSource();
    lSrc.buffer = pinkBuffer;
    lSrc.loop = true;
    leafFilter = ctx.createBiquadFilter();
    leafFilter.type = 'bandpass';
    leafFilter.frequency.value = 1350;
    leafFilter.Q.value = 0.85;
    leafGain = ctx.createGain();
    leafGain.gain.value = 0.007;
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

  /**
   * Core Acoustic Modal Strike:
   * Excites parallel resonant bandpass filters with a real physical impact transient
   * instead of driving synthetic oscillators — sounds organic, woody, ceramic, or metallic!
   */
  function playModalStrike(modes, startTime, gainMult, pan) {
    const c = ensureContext();
    if (!c || muted) return;
    const t0 = startTime || c.currentTime;
    const gScale = gainMult || 1.0;

    const src = c.createBufferSource();
    src.buffer = impactBuffer;

    const panNode = pan !== undefined ? createPannerIfSupported(c, pan) : null;
    const out = panNode || masterGain;
    if (panNode) panNode.connect(masterGain);

    for (let i = 0; i < modes.length; i++) {
      const m = modes[i];
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(m.f, t0);
      bp.Q.value = m.q || 10;

      const g = c.createGain();
      g.gain.setValueAtTime((m.g || 0.5) * gScale, t0);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
    }
    src.start(t0);
  }

  /**
   * Core Fiber / Grit Crackle Burst:
   * Shapes sparse micro-splinter crackle buffer into tearing wood fibers, snapping noodles,
   * crumbling brick, or sparkling ice shards.
   */
  function playFiberBurst(freq, q, dur, amp, delay, bufferType) {
    const c = ensureContext();
    if (!c || muted) return;
    const t0 = c.currentTime + (delay || 0);
    const src = c.createBufferSource();
    src.buffer = bufferType === 'pink' ? pinkBuffer : crackleBuffer;

    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, t0);
    bp.Q.value = q || 1.4;

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(t0, rand(0, 1.6), dur + 0.02);
  }

  /**
   * Warm Low-Frequency Body Thud (damped wooden stump / earth impact with zero electronic tom sweep)
   */
  function playBodyThud(freqStart, freqEnd, dur, amp, delay) {
    const c = ensureContext();
    if (!c || muted) return;
    const t0 = c.currentTime + (delay || 0);

    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), t0 + dur);

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /**
   * Warm Acoustic Plucked/Mallet Note (marimba / kalimba / harp harmonic warmth, never harsh synth)
   */
  function playWarmAcousticNote(freq, dur, amp, delay) {
    const c = ensureContext();
    if (!c || muted) return;
    const t0 = c.currentTime + (delay || 0);

    // Subtle wooden mallet tap + warm fundamental + quiet 2nd harmonic
    playModalStrike([{ f: freq * 1.02, q: 14, g: amp * 1.4 }], t0, 1.0);

    [1.0, 2.0].forEach(function (mult, idx) {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, t0);
      const g = c.createGain();
      const a = amp * (idx === 0 ? 0.65 : 0.16);
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.linearRampToValueAtTime(a, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0004, t0 + dur * (idx === 0 ? 1.0 : 0.45));
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    });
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
        ? [rand(2650, 3050), rand(3200, 3650), rand(2800, 3150)]
        : motif === 1
          ? [rand(3250, 3700), rand(2550, 2950)]
          : [rand(2350, 2650), rand(2800, 3150), rand(3350, 3800), rand(3050, 3400)];

    let cursor = now + 0.02;
    for (let i = 0; i < notes.length; i++) {
      const dur = rand(0.065, 0.12);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f0 = notes[i];
      osc.frequency.setValueAtTime(f0 * rand(0.95, 1.02), cursor);
      osc.frequency.exponentialRampToValueAtTime(f0 * rand(1.06, 1.22), cursor + dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(f0 * rand(0.90, 1.0), cursor + dur);

      const g = ctx.createGain();
      const peak = rand(0.011, 0.020) * intensity;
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

    const baseFreq = rand(3950, 4320);
    const pulses = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.048;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      const g = ctx.createGain();
      const peak = rand(0.007, 0.013) * intensity;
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
    for (let i = 0; i < 4; i++) {
      playFiberBurst(rand(620, 920), 1.5, 0.055, 0.05 * (1 - i * 0.18), i * 0.068, 'pink');
    }
    playDistantBirdsong(0.70);
  }

  function updateAmbience(dayHours, windStrength, dt) {
    lastDayHours = ((dayHours % 24) + 24) % 24;
    if (!ctx || muted || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const w = Math.max(0.1, Math.min(1.0, windStrength || 0.35));

    if (ambientGain) {
      ambientGain.gain.setTargetAtTime(0.008 + w * 0.016, now, 0.25);
    }
    if (leafGain && leafFilter) {
      leafGain.gain.setTargetAtTime(0.004 + w * 0.020, now, 0.25);
      leafFilter.frequency.setTargetAtTime(980 + w * 1100, now, 0.3);
    }

    const isDayBirdTime = lastDayHours >= 5.5 && lastDayHours <= 17.75;
    if (isDayBirdTime) {
      birdCooldown -= dt;
      if (birdCooldown <= 0) {
        const morningBoost = lastDayHours >= 5.8 && lastDayHours <= 10.5 ? 1.12 : 0.72;
        playDistantBirdsong(morningBoost);
        birdCooldown = morningBoost > 1 ? rand(3.5, 7.5) : rand(6.5, 13.0);
      }
    }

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
        cricketCooldown = rand(0.5, 1.45);
      }
    }
  }

  // ---------- Natural Physical Material Voices ----------

  function playMiss() {
    playFiberBurst(440, 1.2, 0.14, 0.14, 0, 'pink');
  }

  function playWoodCore(intensity, isCrit, pitchScale) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const gs = Math.min(1.25, Math.max(0.60, intensity || 1));
    const ps = pitchScale || 1.0;

    // 1. Solid axe-on-oak-stump muffled sub impact
    playBodyThud(rand(92, 112) * Math.max(0.78, ps), 36, 0.11, 0.34 * gs, 0);

    // 2. Real wooden cavity modal knock (zero synthetic sine beep!)
    playModalStrike(
      [
        { f: rand(215, 265) * ps, q: 7.5, g: 0.95 },
        { f: rand(490, 610) * ps, q: 8.5, g: 0.75 },
        { f: rand(1120, 1450) * ps, q: 6.0, g: 0.55 }
      ],
      now,
      gs
    );

    // 3. Organic tearing wood-fiber crackle burst
    playFiberBurst(rand(1750, 2550) * ps, 1.3, 0.068, 0.50 * gs, 0.002);
    playFiberBurst(rand(950, 1450) * ps, 1.5, 0.095, 0.24 * gs, 0.016);

    if (isCrit) {
      // Crisp extra deep timber crack on sweet-spot center split
      playFiberBurst(rand(2600, 3400), 1.4, 0.075, 0.36, 0.012);
    }
  }

  function playBambooCrack() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const f0 = rand(430, 510);
    // Hollow cylindrical bamboo tube knock + dry fiber snap
    playModalStrike(
      [
        { f: f0, q: 15, g: 1.25 },
        { f: f0 * 2.08, q: 13, g: 0.75 },
        { f: f0 * 3.45, q: 10, g: 0.42 }
      ],
      now,
      1.0
    );
    playFiberBurst(2600, 1.6, 0.055, 0.38, 0.006);
  }

  function playDirtGrassChop() {
    const c = ensureContext();
    if (!c || muted) return;
    // Soft earthen spade-thump + fibrous turf rip
    playBodyThud(96, 34, 0.12, 0.38, 0);
    playFiberBurst(340, 0.9, 0.11, 0.36, 0, 'pink');
    playFiberBurst(1850, 1.2, 0.085, 0.32, 0.01);
  }

  function playTofuSlice() {
    // Ultra-soft damp knife glide through fresh farm tofu / cream cake
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = pinkBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.13);
    bp.Q.value = 1.1;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.8), 0.15);
    playBodyThud(145, 58, 0.075, 0.16, 0.01);
  }

  function playCheeseSlice() {
    // Dense waxy cut drag through Swiss cheese wedge
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = pinkBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, now);
    bp.frequency.exponentialRampToValueAtTime(210, now + 0.15);
    bp.Q.value = 1.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.8), 0.17);
    playBodyThud(120, 48, 0.08, 0.20, 0);
  }

  function playJuicySplit() {
    // Crisp watermelon rind crack + lush wet flesh splash
    const c = ensureContext();
    if (!c || muted) return;
    playModalStrike([{ f: rand(310, 380), q: 6, g: 0.85 }], c.currentTime, 0.9);
    playFiberBurst(2100, 1.4, 0.045, 0.42, 0);
    const now = c.currentTime + 0.012;
    const src = c.createBufferSource();
    src.buffer = pinkBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.15);
    bp.Q.value = 0.95;
    const g = c.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now, rand(0, 1.8), 0.17);
  }

  function playCrunchyDry() {
    // Ultra-satisfying dry crispy instant-noodle crunch!
    const c = ensureContext();
    if (!c || muted) return;
    playFiberBurst(rand(2400, 3100), 1.1, 0.055, 0.56, 0.00);
    playFiberBurst(rand(3600, 4800), 1.3, 0.065, 0.50, 0.022);
    playFiberBurst(rand(1900, 2600), 1.2, 0.070, 0.40, 0.048);
    playFiberBurst(rand(3200, 4400), 1.4, 0.060, 0.30, 0.075);
  }

  function playBrickCrack() {
    // Dry porous terracotta brick fracture + crumbling gravel grit
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    playBodyThud(125, 48, 0.09, 0.28, 0);
    playModalStrike(
      [
        { f: rand(680, 820), q: 11, g: 1.0 },
        { f: rand(1420, 1740), q: 9, g: 0.78 },
        { f: rand(2650, 3150), q: 8, g: 0.52 }
      ],
      now,
      1.0
    );
    playFiberBurst(2500, 1.2, 0.09, 0.52, 0.002);
    playFiberBurst(3800, 1.4, 0.11, 0.26, 0.032);
  }

  function playIceShatter() {
    // Crisp crystalline ice fracture + tinkling shard sprinkle
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    playFiberBurst(4200, 1.0, 0.095, 0.44, 0);
    playFiberBurst(5600, 1.3, 0.12, 0.28, 0.028);
    const modes = [
      { f: rand(2550, 2900), q: 24, g: 0.85 },
      { f: rand(3850, 4400), q: 22, g: 0.72 },
      { f: rand(5300, 6100), q: 18, g: 0.55 }
    ];
    playModalStrike(modes, now, 0.9);
    playModalStrike(modes, now + 0.036, 0.45, rand(-0.4, 0.4));
  }

  function playObsidianShatter() {
    // Dense volcanic rock fracture + sharp glassy mineral clink
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    playBrickCrack();
    playModalStrike(
      [
        { f: rand(1950, 2250), q: 20, g: 0.95 },
        { f: rand(3400, 3850), q: 18, g: 0.70 }
      ],
      now + 0.006,
      0.95
    );
  }

  function playOreChime() {
    // Crisp stone pick-crack + delicate natural crystal gleam
    const c = ensureContext();
    if (!c || muted) return;
    playBrickCrack();
    playWarmAcousticNote(rand(1180, 1340), 0.26, 0.14, 0.015);
    playWarmAcousticNote(rand(1760, 1980), 0.22, 0.10, 0.055);
  }

  function playPlasticClack(burstCount) {
    // Crisp ABS plastic Rubik's cube / blue-switch mechanical keyboard clack!
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const taps = burstCount || 2;
    for (let i = 0; i < taps; i++) {
      const dt = i * rand(0.024, 0.044);
      playModalStrike(
        [
          { f: rand(1580, 1920), q: 13, g: 1.05 },
          { f: rand(3050, 3650), q: 11, g: 0.82 }
        ],
        now + dt,
        0.95 - i * 0.14,
        rand(-0.35, 0.35)
      );
    }
  }

  function playMahjongClack() {
    // Iconic crisp heavy ivory/jade Mahjong tile CLACK!
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    playModalStrike(
      [
        { f: rand(1380, 1520), q: 18, g: 1.35 },
        { f: rand(2680, 2940), q: 16, g: 1.10 },
        { f: rand(4050, 4450), q: 14, g: 0.65 }
      ],
      now,
      1.15
    );
    // Subtle second micro-clack as the split halves knock together
    playModalStrike(
      [
        { f: rand(1440, 1620), q: 18, g: 0.80 },
        { f: rand(2820, 3080), q: 15, g: 0.65 }
      ],
      now + 0.048,
      0.75
    );
  }

  function playGoldBellStrike() {
    // Warm heavy 24K bullion bar metallic ring (real impulse + gentle harmonic partials)
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    playModalStrike(
      [
        { f: 1180, q: 22, g: 1.1 },
        { f: 2490, q: 20, g: 0.8 }
      ],
      now,
      1.0
    );
    playWarmAcousticNote(587.33, 0.44, 0.16, 0);
    playWarmAcousticNote(880.0, 0.36, 0.11, 0.008);
  }

  function playCoinBlock() {
    // Solid wooden/brick knock + crisp real metal coin clink!
    const c = ensureContext();
    if (!c || muted) return;
    playBrickCrack();
    playWarmAcousticNote(987.77, 0.16, 0.14, 0.015);
    playWarmAcousticNote(1318.51, 0.30, 0.16, 0.085);
  }

  function playTntPop() {
    // Warm outdoor deep earth boom + roaring air burst + falling grit (zero buzzy synth!)
    const c = ensureContext();
    if (!c || muted) return;
    playBodyThud(118, 28, 0.36, 0.58, 0);
    playFiberBurst(260, 0.65, 0.38, 0.56, 0.005, 'pink');
    playFiberBurst(1250, 0.9, 0.24, 0.38, 0.015);
    playFiberBurst(2600, 1.1, 0.28, 0.24, 0.08);
  }

  function playHardClang(cracked) {
    // Natural heavy steel-on-stone/iron impact (modal metallic strike + grit)
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    playBodyThud(130, 52, 0.09, 0.26, 0);
    playModalStrike(
      [
        { f: rand(1280, 1480), q: 19, g: 1.15 },
        { f: rand(2680, 2980), q: 17, g: 0.85 },
        { f: rand(4120, 4580), q: 14, g: 0.50 }
      ],
      now,
      cracked ? 1.1 : 0.85
    );
    playFiberBurst(1900, 1.3, cracked ? 0.11 : 0.06, cracked ? 0.38 : 0.22, 0);
  }

  function playRetroBeep() {
    // Soft warm acoustic chime tribute when a Nokia 3310 is fully cleared
    playWarmAcousticNote(1318.5, 0.14, 0.10, 0);
    playWarmAcousticNote(1567.98, 0.20, 0.11, 0.095);
  }

  // ---------- Organic Weapon Foley Accents ----------

  function playWeaponSignature(sfxType) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    if (sfxType === 'slap' || sfxType === 'wet_slap') {
      // Crisp physical slap transient (ruler / slipper / salted fish)
      playFiberBurst(rand(920, 1280), 0.95, 0.055, 0.55, 0, 'pink');
      playModalStrike([{ f: rand(340, 440), q: 5, g: 0.95 }], now, 1.0);
      if (sfxType === 'wet_slap') {
        playFiberBurst(1650, 1.1, 0.11, 0.30, 0.018, 'pink');
      }
    } else if (sfxType === 'pan_clang') {
      // Unmistakable cast-iron frying pan DONG!
      playModalStrike(
        [
          { f: 318, q: 18, g: 1.45 },
          { f: 684, q: 16, g: 1.05 },
          { f: 1155, q: 14, g: 0.72 }
        ],
        now,
        1.15
      );
      playWarmAcousticNote(318, 0.36, 0.18, 0);
    } else if (sfxType === 'keycap_burst') {
      playPlasticClack(4);
    } else if (sfxType === 'guitar_chord') {
      // Warm acoustic-rock power chord (E2 + B2 + E3 warm damped harmonics)
      [164.81, 246.94, 329.63].forEach(function (f, i) {
        playWarmAcousticNote(f, 0.34, 0.14 - i * 0.02, i * 0.014);
      });
      playFiberBurst(1800, 1.3, 0.05, 0.22, 0);
    } else if (sfxType === 'cleaver' || sfxType === 'machete' || sfxType === 'katana') {
      // Crisp air blade whoosh + subtle brushed-steel edge ring
      playFiberBurst(sfxType === 'katana' ? 2800 : 1900, 1.4, 0.075, 0.24, 0, 'pink');
      playModalStrike(
        [
          { f: sfxType === 'katana' ? 2650 : 1850, q: 22, g: 0.78 },
          { f: sfxType === 'katana' ? 4100 : 2950, q: 18, g: 0.45 }
        ],
        now,
        0.85
      );
    } else if (sfxType === 'chainsaw' || sfxType === 'saw') {
      // Warm low-passed mechanical wood-tearing rasp (no harsh electronic buzz!)
      playBodyThud(96, 62, 0.16, 0.26, 0);
      playFiberBurst(520, 1.0, 0.16, 0.40, 0, 'pink');
      playFiberBurst(1450, 1.2, 0.14, 0.34, 0.01);
    } else if (sfxType === 'lightsaber' || sfxType === 'cyber') {
      // Smooth cinematic low-passed plasma air-whoosh
      const src = c.createBufferSource();
      src.buffer = pinkBuffer;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(sfxType === 'cyber' ? 1400 : 380, now);
      bp.frequency.exponentialRampToValueAtTime(160, now + 0.20);
      bp.Q.value = 3.2;
      const g = c.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(bp);
      bp.connect(g);
      g.connect(masterGain);
      src.start(now, rand(0, 1.6), 0.23);
    } else if (sfxType === 'frost') {
      playIceShatter();
    } else if (sfxType === 'thunder') {
      // Authentic outdoor rolling thunderclap (warm filtered air crack, zero laser zap!)
      playBodyThud(88, 30, 0.28, 0.42, 0);
      playFiberBurst(380, 0.75, 0.30, 0.44, 0.01, 'pink');
      playFiberBurst(1900, 1.2, 0.09, 0.32, 0);
    } else if (sfxType === 'voxel') {
      // Warm tactile hollow wooden block pop (zero harsh square wave!)
      playModalStrike(
        [
          { f: rand(390, 460), q: 12, g: 1.05 },
          { f: rand(780, 920), q: 10, g: 0.65 }
        ],
        now,
        0.9
      );
    } else if (sfxType === 'gong' || sfxType === 'greatsword' || sfxType === 'holy') {
      // Warm bronze temple resonance / soft acoustic chord
      playBodyThud(110, 42, 0.18, 0.30, 0);
      playWarmAcousticNote(sfxType === 'holy' ? 587.33 : 246.94, 0.38, 0.14, 0);
      playWarmAcousticNote(sfxType === 'holy' ? 880.0 : 369.99, 0.32, 0.10, 0.02);
    } else if (sfxType === 'heavy') {
      playBodyThud(104, 34, 0.16, 0.36, 0);
    }
  }

  function playWeaponHit(weapon, materialSoundType, isCrit, intensity) {
    if (materialSoundType === 'juicy') playJuicySplit();
    else if (materialSoundType === 'tofu' || materialSoundType === 'soft_squish') playTofuSlice();
    else if (materialSoundType === 'cheese') playCheeseSlice();
    else if (materialSoundType === 'crunchy_dry') playCrunchyDry();
    else if (materialSoundType === 'dirt_grass') playDirtGrassChop();
    else if (materialSoundType === 'brick') playBrickCrack();
    else if (materialSoundType === 'obsidian') playObsidianShatter();
    else if (materialSoundType === 'ore_chime') playOreChime();
    else if (materialSoundType === 'plastic_clack') playPlasticClack(2);
    else if (materialSoundType === 'keycap_burst') playPlasticClack(4);
    else if (materialSoundType === 'mahjong_clack') playMahjongClack();
    else if (materialSoundType === 'gold_bell') playGoldBellStrike();
    else if (materialSoundType === 'coin_block') playCoinBlock();
    else if (materialSoundType === 'tnt_pop') playTntPop();
    else if (materialSoundType === 'ice') playIceShatter();
    else if (materialSoundType === 'bamboo') playBambooCrack();
    else if (materialSoundType === 'metal_hollow' || materialSoundType === 'metal_retro' || materialSoundType === 'stone' || materialSoundType === 'metal') playHardClang(true);
    else if (materialSoundType === 'wood_light') playWoodCore(intensity, isCrit, 1.20);
    else if (materialSoundType === 'wood_heavy') playWoodCore(intensity, isCrit, 0.78);
    else if (materialSoundType === 'wood_resin') playWoodCore(intensity, isCrit, 1.08);
    else playWoodCore(intensity, isCrit, 1.0);

    if (weapon && weapon.sfxType && weapon.sfxType !== 'wood') {
      playWeaponSignature(weapon.sfxType);
    }
  }

  // ---------- Natural World & UI Foley ----------

  function playSplitSecondary() {
    playFiberBurst(rand(1900, 2900), 1.5, 0.055, 0.24, 0);
  }

  function playWoodBounce(speed) {
    const c = ensureContext();
    if (!c || muted) return;
    const amp = Math.min(0.85, Math.max(0.18, (speed || 1) * 0.28));
    playModalStrike(
      [
        { f: rand(260, 390), q: 9, g: 0.9 },
        { f: rand(640, 920), q: 8, g: 0.55 }
      ],
      c.currentTime,
      amp,
      rand(-0.4, 0.4)
    );
  }

  function playStackClack(index) {
    const c = ensureContext();
    if (!c || muted) return;
    const base = rand(380, 520) + (index % 5) * 26;
    playModalStrike(
      [
        { f: base, q: 11, g: 0.85 },
        { f: base * 2.15, q: 9, g: 0.45 }
      ],
      c.currentTime,
      0.65,
      rand(-0.35, 0.35)
    );
  }

  function playLogDrop() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    playBodyThud(96, 36, 0.14, 0.38, 0);
    playModalStrike([{ f: 210, q: 6, g: 0.85 }, { f: 460, q: 7, g: 0.42 }], now, 0.85);
    playBodyThud(112, 46, 0.09, 0.14, 0.11);
  }

  function playReelTick(progress) {
    // Crisp wooden roulette peg click (zero electronic beep!)
    const c = ensureContext();
    if (!c || muted) return;
    const f = 1150 + (1 - Math.min(1, progress || 0)) * 550;
    playModalStrike([{ f: f, q: 14, g: 0.72 }], c.currentTime, 0.78);
  }

  function playGachaOpen(rarity) {
    const c = ensureContext();
    if (!c || muted) return;
    const chords = {
      common: [392.0, 493.88],
      rare: [440.0, 554.37, 659.25],
      epic: [440.0, 554.37, 659.25, 880.0],
      legendary: [523.25, 659.25, 783.99, 1046.5],
      mythic: [523.25, 659.25, 783.99, 987.77, 1318.5]
    };
    const notes = chords[rarity] || chords.common;
    for (let i = 0; i < notes.length; i++) {
      playWarmAcousticNote(notes[i], 0.42, 0.16, i * 0.068);
    }
  }

  function playDiscard() {
    playFiberBurst(520, 1.2, 0.14, 0.18, 0, 'pink');
  }

  function playUpgradeChime() {
    const notes = [440.0, 554.37, 659.25, 880.0];
    for (let i = 0; i < notes.length; i++) {
      playWarmAcousticNote(notes[i], 0.30, 0.14, i * 0.055);
    }
  }

  function playInspectFlourish(weapon) {
    const c = ensureContext();
    if (!c || muted || c.state !== 'running') return;
    const now = c.currentTime;
    const sfx = weapon && weapon.sfxType ? weapon.sfxType : 'wood';

    // Natural wrist-twirl air whoosh
    playFiberBurst(760, 1.3, 0.24, 0.18, 0, 'pink');

    if (sfx === 'pan_clang') {
      playModalStrike([{ f: 340, q: 16, g: 0.75 }, { f: 710, q: 14, g: 0.45 }], now + 0.06, 0.7);
    } else if (sfx === 'keycap_burst') {
      playPlasticClack(2);
    } else if (sfx === 'guitar_chord') {
      playWarmAcousticNote(246.94, 0.28, 0.10, 0.05);
      playWarmAcousticNote(329.63, 0.28, 0.09, 0.09);
    } else if (sfx === 'lightsaber' || sfx === 'cyber') {
      playFiberBurst(420, 2.5, 0.30, 0.22, 0.03, 'pink');
    } else {
      // Soft forged blade metallic shimmer
      playModalStrike(
        [
          { f: 1920, q: 24, g: 0.65 },
          { f: 3180, q: 22, g: 0.42 }
        ],
        now + 0.05,
        0.72
      );
    }
  }

  function setMuted(nextMuted) {
    muted = !!nextMuted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.86, ctx.currentTime, 0.04);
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
