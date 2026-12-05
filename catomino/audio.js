/* Catomino Cozy Studio Real Acoustic Audio Engine v4
 * - 100% Real Recorded Acoustic Audio Samples (CC0 / Public Domain) — ZERO electronic oscillators!
 * - Ultra-gentle studio-warm mastered cat vocals (soft mews, velvety trills & warm 70Hz purr)
 * - Anti-Glitch Rapid-Click Voice Manager:
 *   * Dedicated single-slot smooth crossfade channels ('cat', 'purr', 'ui') + 'prop' cap
 *   * Per-key & per-channel debounce so fast spam-clicking NEVER stutters, clips, or stacks!
 *   * Global polyphony ceiling (MAX_VOICES = 6) with graceful fade-out of oldest voice
 * - Dual-path playback: Web Audio API (HTTP/HTTPS) + glitch-free HTMLAudioElement pool (file://)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatominoAudio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SOUND_BASE = './sounds/';
  const MAX_ACTIVE_VOICES = 6;

  const BGM_STYLES = [
    { id: 'cozy', label: '午后钢琴', file: 'bgm_cozy.mp3', volume: 0.25 },
    { id: 'musicbox', label: '八音盒', file: 'bgm_musicbox.mp3', volume: 0.23 },
    { id: 'guitar', label: '午后吉他', file: 'bgm_guitar.ogg', volume: 0.30 }
  ];

  const AMBIENT_TRACKS = {
    rain: { file: 'amb_rain.mp3', volume: 0.20 },
    ocean: { file: 'amb_ocean.mp3', volume: 0.18 }
  };

  const SFX_MANIFEST = {
    // Ultra-gentle studio-warm mastered real cat recordings
    meow_soft: 'meow_soft.wav',
    meow_trill: 'meow_trill.wav',
    meow_happy: 'meow_happy.wav',
    meow_chirp: 'meow_chirp.wav',
    meow_gentle: 'meow_gentle.wav',
    purr_soft: 'purr_soft.wav',

    // Real acoustic foley & instruments
    plop_soft: 'plop_soft.ogg',
    plop_bump: 'plop_bump.ogg',
    cloth_rotate: 'cloth_rotate.ogg',
    ui_click: 'ui_click.ogg',
    ui_click2: 'ui_click2.ogg',
    lamp_switch: 'lamp_switch.ogg',
    leaf_rustle: 'leaf_rustle.ogg',
    guitar_a: 'guitar_a.ogg',
    guitar_g: 'guitar_g.ogg',
    mug_clink: 'mug_clink.ogg',
    bell_ding: 'bell_ding.mp3',
    bell_chime: 'bell_chime.mp3',
    shutter: 'shutter.mp3',
    bubble: 'bubble.mp3',
    water_splash: 'water_splash.mp3',
    fire_crackle: 'fire_crackle.mp3',
    crunch: 'crunch.mp3'
  };

  const PENTATONIC_RATIOS = [0.9439, 1.0595, 1.1892, 1.3348, 1.4983, 1.6818];
  const GUITAR_PROGRESSION = [
    { key: 'guitar_g', rate: 0.8909 }, // F major
    { key: 'guitar_g', rate: 1.0 },    // G major
    { key: 'guitar_a', rate: 1.0 },    // A major
    { key: 'guitar_a', rate: 1.1892 }  // C major
  ];

  const CAN_FETCH = typeof window !== 'undefined'
    && typeof fetch === 'function'
    && typeof location !== 'undefined'
    && (location.protocol === 'http:' || location.protocol === 'https:');

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function jitter(amount = 0.03) {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxBus = null;
      this.catBus = null;
      this.unlocked = false;

      this.sfxMuted = false;
      this.bgmMuted = false;
      this.bgmStyleIdx = 0;
      this.bgmStarted = false;
      this.guitarIdx = 0;
      this.biome = 'living_sun';
      this.weather = 'clear';

      this.rawBuffers = new Map();
      this.buffers = new Map();
      this.failedKeys = new Set();
      this.preloadStarted = false;

      // Active voice tracking & smooth voice-choking channels (prevents rapid-click glitching!)
      this.activeVoices = [];
      this.channelVoices = new Map(); // channel -> array of voice handles
      this.lastKeyTime = new Map();
      this.lastChannelTime = new Map();
      this.pendingTimers = new Map();

      // Streaming HTML5 <audio> loops for BGM & nature ambient
      this.bgmStreams = [];
      this.ambientStreams = {};
      this.fadeTimer = null;

      // Round-robin HTMLAudio pool for offline file:// fallback
      this.htmlPool = new Map();
      this.htmlPoolCursor = new Map();

      this.meowCounter = 0;

      if (typeof window !== 'undefined') {
        this._initStreams();
        if (CAN_FETCH) this._prefetchAllRaw();
        if (typeof document !== 'undefined') {
          document.addEventListener('visibilitychange', () => this._handleVisibility());
        }
      }
    }

    _initStreams() {
      this.bgmStreams = BGM_STYLES.map((style) => {
        const el = new Audio(SOUND_BASE + style.file);
        el.loop = true;
        el.preload = 'none';
        el.volume = 0;
        return { style, el, targetVol: 0 };
      });
      Object.keys(AMBIENT_TRACKS).forEach((key) => {
        const cfg = AMBIENT_TRACKS[key];
        const el = new Audio(SOUND_BASE + cfg.file);
        el.loop = true;
        el.preload = 'none';
        el.volume = 0;
        this.ambientStreams[key] = { cfg, el, targetVol: 0 };
      });
    }

    _prefetchAllRaw() {
      if (this.preloadStarted) return;
      this.preloadStarted = true;
      Object.entries(SFX_MANIFEST).forEach(([key, file]) => {
        fetch(SOUND_BASE + file)
          .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.arrayBuffer();
          })
          .then((ab) => {
            this.rawBuffers.set(key, ab);
            if (this.ctx) this._decodeKey(key, ab);
          })
          .catch(() => {
            this.failedKeys.add(key);
          });
      });
    }

    _decodeKey(key, arrayBuffer) {
      if (!this.ctx || this.buffers.has(key) || !arrayBuffer) return;
      const copy = arrayBuffer.slice(0);
      this.ctx.decodeAudioData(
        copy,
        (audioBuf) => {
          this.buffers.set(key, audioBuf);
          this.failedKeys.delete(key);
        },
        () => {
          this.failedKeys.add(key);
        }
      );
    }

    ensureContext() {
      this.unlocked = true;
      if (CAN_FETCH && typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx && !this.ctx) {
          this.ctx = new AudioCtx();
          this._setupBuses();
          this.rawBuffers.forEach((ab, key) => this._decodeKey(key, ab));
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      }
      if (!this.bgmStarted) {
        this.startBGM();
      }
      this._syncStreamTargets();
      return this.ctx || true;
    }

    _setupBuses() {
      const ctx = this.ctx;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 2.4;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.25;

      // Subtle warm acoustic shelf for foley
      const warmShelf = ctx.createBiquadFilter();
      warmShelf.type = 'highshelf';
      warmShelf.frequency.value = 4600;
      warmShelf.gain.value = -3.0;

      this.master = ctx.createGain();
      this.master.gain.value = 0.88;

      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = this.sfxMuted ? 0 : 0.86;

      // Dedicated ultra-soft velvety lowpass bus for real cat voices (keeps every meow warm & gentle!)
      const catWarmLP = ctx.createBiquadFilter();
      catWarmLP.type = 'lowpass';
      catWarmLP.frequency.value = 2050;
      catWarmLP.Q.value = 0.55;

      this.catBus = ctx.createGain();
      this.catBus.gain.value = 0.72;

      this.catBus.connect(catWarmLP);
      catWarmLP.connect(this.sfxBus);

      this.sfxBus.connect(this.master);
      this.master.connect(warmShelf);
      warmShelf.connect(compressor);
      compressor.connect(ctx.destination);
    }

    /* ============================================================
     * STREAMING ACOUSTIC BGM & AMBIENT BEDS
     * ============================================================ */
    startBGM() {
      if (this.bgmStarted) return;
      this.bgmStarted = true;
      if (!this.fadeTimer && typeof window !== 'undefined') {
        this.fadeTimer = setInterval(() => this._tickFades(), 60);
      }
      this._syncStreamTargets();
    }

    _syncStreamTargets() {
      const hidden = typeof document !== 'undefined' && document.hidden;
      const canPlay = this.unlocked && !this.bgmMuted && !hidden;

      this.bgmStreams.forEach((item, idx) => {
        item.targetVol = (canPlay && idx === this.bgmStyleIdx) ? item.style.volume : 0;
        if (item.targetVol > 0 && item.el.paused) {
          item.el.play().catch(() => {});
        }
      });

      if (this.ambientStreams.rain) {
        const rainTarget = (canPlay && this.weather === 'rain') ? this.ambientStreams.rain.cfg.volume : 0;
        this.ambientStreams.rain.targetVol = rainTarget;
        if (rainTarget > 0 && this.ambientStreams.rain.el.paused) {
          this.ambientStreams.rain.el.play().catch(() => {});
        }
      }

      if (this.ambientStreams.ocean) {
        const oceanTarget = (canPlay && this.biome === 'beach') ? this.ambientStreams.ocean.cfg.volume : 0;
        this.ambientStreams.ocean.targetVol = oceanTarget;
        if (oceanTarget > 0 && this.ambientStreams.ocean.el.paused) {
          this.ambientStreams.ocean.el.play().catch(() => {});
        }
      }
    }

    _tickFades() {
      const step = 0.024;
      const updateOne = (item) => {
        const cur = item.el.volume;
        const tgt = item.targetVol;
        if (Math.abs(cur - tgt) <= step) {
          item.el.volume = clamp(tgt, 0, 1);
          if (tgt === 0 && !item.el.paused) {
            item.el.pause();
          }
        } else {
          item.el.volume = clamp(cur + (tgt > cur ? step : -step), 0, 1);
        }
      };
      this.bgmStreams.forEach(updateOne);
      Object.values(this.ambientStreams).forEach(updateOne);
    }

    _handleVisibility() {
      if (!this.unlocked) return;
      this._syncStreamTargets();
    }

    setBiome(biome) {
      this.biome = biome;
      this._syncStreamTargets();
    }

    setWeather(weather) {
      this.weather = weather || 'clear';
      this._syncStreamTargets();
    }

    setSfxMuted(m) {
      this.sfxMuted = !!m;
      if (this.sfxBus && this.ctx) {
        this.sfxBus.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.86, this.ctx.currentTime, 0.04);
      }
      if (this.sfxMuted) {
        this.activeVoices.slice().forEach((v) => this._fadeOutVoice(v, 0.03));
      }
    }

    setBgmMuted(m) {
      this.bgmMuted = !!m;
      if (!this.bgmMuted) this.ensureContext();
      this._syncStreamTargets();
    }

    cycleBgmStyle() {
      this.ensureContext();
      this.bgmStyleIdx = (this.bgmStyleIdx + 1) % BGM_STYLES.length;
      if (this.bgmMuted) this.bgmMuted = false;
      this._syncStreamTargets();
      this.playLampClick(true);
      return BGM_STYLES[this.bgmStyleIdx];
    }

    getBgmStyle() {
      return BGM_STYLES[this.bgmStyleIdx];
    }

    /* ============================================================
     * ANTI-GLITCH VOICE MANAGER & REAL SAMPLE PLAYER
     * ============================================================ */
    _fadeOutVoice(voice, fadeSec = 0.035) {
      if (!voice || voice.stopping) return;
      voice.stopping = true;
      try {
        if (this.ctx && voice.gain && voice.src) {
          const now = this.ctx.currentTime;
          const g = voice.gain.gain;
          g.cancelScheduledValues(now);
          const cur = Math.max(0.0001, g.value);
          g.setValueAtTime(cur, now);
          g.linearRampToValueAtTime(0.0001, now + fadeSec);
          voice.src.stop(now + fadeSec + 0.012);
        }
      } catch (_) {}
      this._unregisterVoice(voice);
    }

    _unregisterVoice(voice) {
      const idx = this.activeVoices.indexOf(voice);
      if (idx !== -1) this.activeVoices.splice(idx, 1);
      if (voice.channel) {
        const list = this.channelVoices.get(voice.channel);
        if (list) {
          const ci = list.indexOf(voice);
          if (ci !== -1) list.splice(ci, 1);
        }
      }
    }

    _scheduleDelayed(tag, delayMs, fn) {
      if (this.pendingTimers.has(tag)) {
        clearTimeout(this.pendingTimers.get(tag));
      }
      const id = setTimeout(() => {
        this.pendingTimers.delete(tag);
        fn();
      }, delayMs);
      this.pendingTimers.set(tag, id);
    }

    _canTrigger(key, channel, keyCooldownMs, channelCooldownMs) {
      const now = performance.now();
      if (keyCooldownMs > 0) {
        const prev = this.lastKeyTime.get(key) || 0;
        if (now - prev < keyCooldownMs) return false;
      }
      if (channel && channelCooldownMs > 0) {
        const prevCh = this.lastChannelTime.get(channel) || 0;
        if (now - prevCh < channelCooldownMs) return false;
      }
      this.lastKeyTime.set(key, now);
      if (channel) this.lastChannelTime.set(channel, now);
      return true;
    }

    _playSample(key, opts = {}) {
      if (this.sfxMuted) return;
      this.ensureContext();
      const file = SFX_MANIFEST[key];
      if (!file) return;

      const {
        volume = 0.55,
        rate = 1.0,
        pan = 0,
        delay = 0,
        offset = 0,
        duration = null,
        fadeIn = 0.012,
        fadeOut = 0.05,
        channel = 'prop',
        channelMax = 2,
        chokeFade = 0.035,
        keyCooldown = 70,
        channelCooldown = 0,
        toCatBus = false
      } = opts;

      if (delay <= 0 && !this._canTrigger(key, channel, keyCooldown, channelCooldown)) {
        return;
      }

      const safeRate = clamp(rate, 0.72, 1.65);
      const safeVol = clamp(volume, 0.01, 0.92);

      // Path A: Decoded WebAudio AudioBuffer with smooth voice choking & global polyphony ceiling
      if (this.ctx && this.buffers.has(key)) {
        const ctx = this.ctx;

        // Smoothly crossfade out excess voices on the same channel so rapid clicks NEVER stack/stutter!
        if (channel && channelMax > 0) {
          let list = this.channelVoices.get(channel);
          if (!list) { list = []; this.channelVoices.set(channel, list); }
          while (list.length >= channelMax) {
            this._fadeOutVoice(list[0], chokeFade);
          }
        }
        // Global voice cap protection
        while (this.activeVoices.length >= MAX_ACTIVE_VOICES) {
          this._fadeOutVoice(this.activeVoices[0], 0.025);
        }

        const buf = this.buffers.get(key);
        const startAt = ctx.currentTime + Math.max(0, delay);
        const safeOffset = clamp(offset, 0, Math.max(0, buf.duration - 0.05));
        const avail = Math.max(0.04, buf.duration - safeOffset);
        const playDur = duration ? Math.min(duration, avail) : avail;
        const realDur = playDur / safeRate;

        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = safeRate;

        const gain = ctx.createGain();
        const fi = Math.min(fadeIn, realDur * 0.35);
        const fo = Math.min(fadeOut, realDur * 0.45);

        if (fi > 0.002) {
          gain.gain.setValueAtTime(0.0001, startAt);
          gain.gain.linearRampToValueAtTime(safeVol, startAt + fi);
        } else {
          gain.gain.setValueAtTime(safeVol, startAt);
        }

        if (fo > 0.004 && realDur > fi + fo) {
          gain.gain.setValueAtTime(safeVol, startAt + realDur - fo);
          gain.gain.linearRampToValueAtTime(0.0001, startAt + realDur);
        }

        const dest = (toCatBus && this.catBus) ? this.catBus : this.sfxBus;
        src.connect(gain);
        if (pan !== 0 && ctx.createStereoPanner) {
          const panner = ctx.createStereoPanner();
          panner.pan.value = clamp(pan, -0.75, 0.75);
          gain.connect(panner);
          panner.connect(dest);
        } else {
          gain.connect(dest);
        }

        const voice = { src, gain, channel, stopping: false };
        this.activeVoices.push(voice);
        if (channel) {
          let list = this.channelVoices.get(channel);
          if (!list) { list = []; this.channelVoices.set(channel, list); }
          list.push(voice);
        }

        src.onended = () => {
          this._unregisterVoice(voice);
          try { src.disconnect(); gain.disconnect(); } catch (_) {}
        };

        src.start(startAt, safeOffset, playDur);
        return;
      }

      // Path B: Glitch-free round-robin HTMLAudio pool fallback (for file:// or before decode completes)
      const fireHtml = () => {
        if (this.sfxMuted) return;
        let pool = this.htmlPool.get(key);
        if (!pool) {
          pool = [new Audio(SOUND_BASE + file), new Audio(SOUND_BASE + file)];
          this.htmlPool.set(key, pool);
        }
        const curIdx = (this.htmlPoolCursor.get(key) || 0) % pool.length;
        this.htmlPoolCursor.set(key, curIdx + 1);
        const el = pool[curIdx];
        try {
          // Only restart if ended/paused or past initial transient to avoid rapid click crackles
          if (!el.paused && el.currentTime < 0.08) return;
          el.pause();
          el.currentTime = offset || 0;
          if ('preservesPitch' in el) el.preservesPitch = false;
          if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = false;
          el.playbackRate = safeRate;
          el.volume = clamp(safeVol * (toCatBus ? 0.65 : 0.8), 0, 1);
          el.play().catch(() => {});
          if (duration && duration > 0) {
            const ms = Math.max(90, Math.round((duration / safeRate) * 1000));
            setTimeout(() => { if (!el.paused) el.pause(); }, ms);
          }
        } catch (_) {}
      };

      if (delay > 0.005) setTimeout(fireHtml, Math.round(delay * 1000));
      else fireHtml();
    }

    /* ============================================================
     * ULTRA-GENTLE WARM REAL CAT VOCALS & VELVET PURR
     * ============================================================ */
    _catRate(voice = {}) {
      // Narrow natural range [0.92, 1.12] preserves warm real-cat timbre without sharp pitch artifacts
      const f = voice && voice.baseFreq ? voice.baseFreq : 440;
      const norm = clamp((f - 210) / (690 - 210), 0, 1);
      return (0.92 + norm * 0.20) * jitter(0.02);
    }

    /** Soft 70Hz velvet real cat purring when petting! */
    playPurr() {
      if (this.sfxMuted) return;
      const buf = this.buffers.get('purr_soft');
      const maxOff = buf ? Math.max(0, buf.duration - 1.1) : 0;
      const startOff = maxOff > 0 ? Math.random() * maxOff : 0;

      this._playSample('purr_soft', {
        volume: 0.52,
        rate: jitter(0.025),
        offset: startOff,
        duration: 1.05,
        fadeIn: 0.16,
        fadeOut: 0.30,
        channel: 'purr',
        channelMax: 1,
        chokeFade: 0.09,
        keyCooldown: 680,
        channelCooldown: 680,
        toCatBus: true
      });
    }

    /** Gentle affectionate soft cat trill (for petting, feather wand, fish treat) */
    playTrill(voice = {}) {
      if (this.sfxMuted) return;
      const rate = this._catRate(voice);
      this.meowCounter++;
      const key = (this.meowCounter % 2 === 0) ? 'meow_trill' : 'meow_chirp';
      this._playSample(key, {
        volume: 0.44,
        rate: clamp(rate * 1.02, 0.90, 1.14),
        fadeIn: 0.022,
        fadeOut: 0.10,
        channel: 'cat',
        channelMax: 1,
        chokeFade: 0.045,
        keyCooldown: 240,
        channelCooldown: 260,
        toCatBus: true
      });
    }

    /** Soft, warm, gentle real cat meows — never loud, never screechy, never stacked! */
    playMeow(voice = {}, mood = 'pickup') {
      if (this.sfxMuted) return;
      this.meowCounter++;
      const rate = this._catRate(voice);

      let key = 'meow_soft';
      let vol = 0.44;
      let rateMul = 1.0;

      if (mood === 'panic') {
        key = 'meow_chirp';
        vol = 0.46;
        rateMul = 1.06;
      } else if (mood === 'grumpy') {
        key = 'meow_gentle';
        vol = 0.38;
        rateMul = 0.93;
      } else if (mood === 'happy') {
        const pool = ['meow_happy', 'meow_soft', 'meow_chirp'];
        key = pool[this.meowCounter % pool.length];
        vol = 0.44;
      } else {
        // pickup: cozy gentle alternation
        const pool = ['meow_soft', 'meow_chirp', 'meow_trill'];
        key = pool[this.meowCounter % pool.length];
        vol = 0.42;
      }

      this._playSample(key, {
        volume: vol,
        rate: clamp(rate * rateMul, 0.88, 1.15),
        fadeIn: 0.024,
        fadeOut: 0.11,
        channel: 'cat',
        channelMax: 1,
        chokeFade: 0.045,
        keyCooldown: 220,
        channelCooldown: 260,
        toCatBus: true
      });
    }

    /* ============================================================
     * REAL INTERACTIVE ROOM PROP FOLEY SFX (DEBOUNCED & SMOOTH)
     * ============================================================ */
    playGuitarStrum() {
      const chord = GUITAR_PROGRESSION[this.guitarIdx % GUITAR_PROGRESSION.length];
      this.guitarIdx++;
      this._playSample(chord.key, {
        volume: 0.50,
        rate: chord.rate * jitter(0.008),
        pan: (Math.random() - 0.5) * 0.22,
        duration: 2.0,
        fadeIn: 0.012,
        fadeOut: 0.35,
        channel: 'prop',
        channelMax: 2,
        keyCooldown: 220
      });
    }

    playLeafRustle() {
      this._playSample('leaf_rustle', {
        volume: 0.42,
        rate: 0.94 + Math.random() * 0.16,
        fadeIn: 0.012,
        fadeOut: 0.05,
        channel: 'prop',
        channelMax: 2,
        keyCooldown: 180
      });
    }

    playMugClink() {
      this._playSample('mug_clink', {
        volume: 0.54,
        rate: jitter(0.035),
        pan: 0.16,
        channel: 'prop',
        channelMax: 2,
        keyCooldown: 220
      });
    }

    playLampClick(on = true) {
      this._playSample('lamp_switch', {
        volume: 0.44,
        rate: (on ? 1.06 : 0.90) * jitter(0.02),
        pan: 0.14,
        channel: 'ui',
        channelMax: 1,
        keyCooldown: 120
      });
    }

    playTreatMunch() {
      if (!this._canTrigger('treat_munch', 'prop', 280, 180)) return;
      this._playSample('crunch', {
        volume: 0.48,
        rate: 1.04 * jitter(0.03),
        channel: 'prop',
        channelMax: 2,
        keyCooldown: 0
      });
      this._scheduleDelayed('treat_crunch2', 165, () => {
        this._playSample('crunch', {
          volume: 0.38,
          rate: 0.95 * jitter(0.03),
          channel: 'prop',
          channelMax: 2,
          keyCooldown: 0
        });
      });
    }

    playWandBell() {
      this._playSample('bell_ding', {
        volume: 0.18,
        rate: 1.44 * jitter(0.04),
        pan: (Math.random() - 0.5) * 0.2,
        duration: 0.38,
        fadeIn: 0.008,
        fadeOut: 0.18,
        channel: 'prop',
        channelMax: 1,
        chokeFade: 0.03,
        keyCooldown: 340,
        channelCooldown: 260
      });
    }

    playBubblePop() {
      this._playSample('bubble', {
        volume: 0.44,
        rate: 0.94 + Math.random() * 0.20,
        channel: 'prop',
        channelMax: 2,
        keyCooldown: 150
      });
    }

    playFireplaceCrackle() {
      const buf = this.buffers.get('fire_crackle');
      const maxOff = buf ? Math.max(0, buf.duration - 1.5) : 0;
      const startOff = maxOff > 0 ? Math.random() * maxOff : 0;
      this._playSample('fire_crackle', {
        volume: 0.46,
        rate: jitter(0.03),
        offset: startOff,
        duration: 1.30,
        fadeIn: 0.12,
        fadeOut: 0.36,
        channel: 'prop',
        channelMax: 1,
        chokeFade: 0.06,
        keyCooldown: 360
      });
    }

    playLuckyChime() {
      this._playSample('bell_chime', {
        volume: 0.40,
        rate: 1.04 * jitter(0.02),
        fadeIn: 0.012,
        fadeOut: 0.22,
        channel: 'prop',
        channelMax: 1,
        keyCooldown: 360
      });
    }

    playWaterSparkle() {
      this._playSample('water_splash', {
        volume: 0.42,
        rate: 1.05 * jitter(0.04),
        duration: 0.90,
        fadeIn: 0.025,
        fadeOut: 0.24,
        channel: 'prop',
        channelMax: 1,
        keyCooldown: 320
      });
    }

    playCameraShutter() {
      this._playSample('shutter', {
        volume: 0.58,
        rate: 1.0,
        channel: 'prop',
        channelMax: 1,
        keyCooldown: 350
      });
    }

    /** Gentle staggered real cat chorus on Perfect Clear! */
    playCatChoirNote(voice = {}, index = 0) {
      if (this.sfxMuted) return;
      const pan = ((index % 5) - 2) * 0.16;
      const ratio = PENTATONIC_RATIOS[index % PENTATONIC_RATIOS.length];
      this._playSample('bell_ding', {
        volume: 0.13,
        rate: ratio,
        pan,
        duration: 0.55,
        fadeIn: 0.01,
        fadeOut: 0.24,
        channel: null,
        keyCooldown: 0
      });
      const keys = ['meow_chirp', 'meow_soft', 'meow_happy', 'meow_trill'];
      this._playSample(keys[index % keys.length], {
        volume: 0.34,
        rate: this._catRate(voice),
        pan,
        fadeIn: 0.022,
        fadeOut: 0.12,
        channel: null,
        keyCooldown: 0,
        toCatBus: true
      });
    }

    /* ============================================================
     * REAL TACTILE PUZZLE PLACEMENT & UI FEEDBACK
     * ============================================================ */
    playPlop(happy = true, comboIndex = 0) {
      if (this.sfxMuted) return;
      this._playSample(happy ? 'plop_soft' : 'plop_bump', {
        volume: happy ? 0.56 : 0.44,
        rate: (happy ? 1.0 : 0.92) * jitter(0.04),
        channel: 'ui',
        channelMax: 1,
        chokeFade: 0.02,
        keyCooldown: 90
      });

      if (happy) {
        const ratio = PENTATONIC_RATIOS[comboIndex % PENTATONIC_RATIOS.length];
        this._playSample('bell_ding', {
          volume: 0.14,
          rate: ratio,
          delay: 0.025,
          duration: 0.42,
          fadeIn: 0.01,
          fadeOut: 0.18,
          channel: 'prop',
          channelMax: 1,
          keyCooldown: 0
        });
      }
    }

    playRotate() {
      this._playSample('cloth_rotate', {
        volume: 0.46,
        rate: 1.05 * jitter(0.05),
        channel: 'ui',
        channelMax: 1,
        chokeFade: 0.02,
        keyCooldown: 90
      });
    }

    playPop(pitch = 520) {
      const norm = clamp((pitch - 420) / (720 - 420), 0, 1);
      const rate = (0.92 + norm * 0.20) * jitter(0.025);
      const key = pitch >= 600 ? 'ui_click2' : 'ui_click';
      this._playSample(key, {
        volume: 0.34,
        rate,
        channel: 'ui',
        channelMax: 1,
        chokeFade: 0.015,
        keyCooldown: 65,
        channelCooldown: 55
      });
    }

    playBump() {
      this._playSample('plop_bump', {
        volume: 0.44,
        rate: 0.88 * jitter(0.03),
        channel: 'ui',
        channelMax: 1,
        keyCooldown: 120
      });
    }

    playWin(perfect = true) {
      if (this.sfxMuted) return;
      this._playSample('bell_chime', {
        volume: perfect ? 0.48 : 0.40,
        rate: perfect ? 1.04 : 0.96,
        fadeIn: 0.015,
        fadeOut: 0.28,
        channel: 'prop',
        channelMax: 2,
        keyCooldown: 400
      });
      this._scheduleDelayed('win_guitar', 110, () => {
        this._playSample(perfect ? 'guitar_a' : 'guitar_g', {
          volume: 0.36,
          rate: perfect ? 1.1892 : 1.0,
          duration: 2.0,
          fadeIn: 0.025,
          fadeOut: 0.48,
          channel: 'prop',
          channelMax: 2,
          keyCooldown: 0
        });
      });
    }

    getDebugStats() {
      const activeBgm = this.bgmStreams[this.bgmStyleIdx];
      return {
        mode: CAN_FETCH ? 'webaudio+stream' : 'htmlaudio',
        unlocked: this.unlocked,
        totalSamples: Object.keys(SFX_MANIFEST).length,
        decodedCount: this.buffers.size,
        failedKeys: Array.from(this.failedKeys),
        activeVoices: this.activeVoices.length,
        activeBgm: activeBgm ? activeBgm.style.file : null,
        bgmPlaying: activeBgm ? !activeBgm.el.paused : false,
        rainPlaying: this.ambientStreams.rain ? !this.ambientStreams.rain.el.paused : false,
        oceanPlaying: this.ambientStreams.ocean ? !this.ambientStreams.ocean.el.paused : false,
        oscillatorCount: 0
      };
    }
  }

  return { SoundEngine, BGM_STYLES };
});
