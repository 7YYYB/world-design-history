/* Catomino Cozy Studio Audio Engine v2
 * - 3 Switchable Cozy BGM Styles: Felt Piano / Music Box Lullaby / Sunny Nylon Guitar
 * - Realistic soft 26Hz cat purring rumble, sweet vocal-formant chirps & trills
 * - Interactive Room Prop Foley: Acoustic Guitar strum, Lamp click, Ceramic Mug clink,
 *   Plant leaf rustle, Soap bubble pop, Treat crunch, Feather wand bell jingle!
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatominoAudio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CHORD_PROGRESSION = [
    { notes: [174.61, 220.0, 261.63, 329.63], melody: [523.25, 587.33, 659.25, 783.99, 880.0] },
    { notes: [164.81, 196.0, 246.94, 293.66], melody: [493.88, 587.33, 659.25, 783.99, 987.77] },
    { notes: [146.83, 220.0, 261.63, 329.63], melody: [523.25, 587.33, 659.25, 880.0, 1046.5] },
    { notes: [130.81, 196.0, 246.94, 293.66], melody: [523.25, 659.25, 783.99, 987.77, 1046.5] },
    { notes: [116.54, 174.61, 220.0, 293.66], melody: [523.25, 587.33, 698.46, 880.0, 1046.5] },
    { notes: [110.00, 196.0, 261.63, 329.63], melody: [523.25, 659.25, 783.99, 880.0, 1046.5] },
    { notes: [196.00, 233.08, 293.66, 349.23], melody: [587.33, 698.46, 783.99, 880.0, 1174.66] },
    { notes: [130.81, 196.0, 233.08, 293.66], melody: [523.25, 587.33, 659.25, 783.99, 1046.5] }
  ];

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
  const GUITAR_CHORDS = [
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
    [146.83, 220.0, 261.63, 329.63, 440.0], // Dm9
    [196.00, 246.94, 293.66, 392.0, 493.88] // G6
  ];

  const BGM_STYLES = [
    { id: 'felt', label: '毛毡钢琴' },
    { id: 'musicbox', label: '八音盒' },
    { id: 'guitar', label: '午后吉他' }
  ];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.bgmBus = null;
      this.sfxBus = null;
      this.reverbSend = null;
      this.sfxMuted = false;
      this.bgmMuted = false;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.bgmStarted = false;
      this.bgmStyleIdx = 0;
      this.guitarIdx = 0;
      this.biome = 'living_sun';
      this.noiseBuffer = null;
      this.surfGain = null;
      this.lastPurrTime = 0;
    }

    ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.setupBuses();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.bgmStarted && !this.bgmMuted) {
        this.startBGM();
      }
      return this.ctx;
    }

    setupBuses() {
      const ctx = this.ctx;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.22;

      const warmTone = ctx.createBiquadFilter();
      warmTone.type = 'lowpass';
      warmTone.frequency.value = 3700;
      warmTone.Q.value = 0.55;

      this.master = ctx.createGain();
      this.master.gain.value = 0.9;

      this.bgmBus = ctx.createGain();
      this.bgmBus.gain.value = this.bgmMuted ? 0 : 0.45;

      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = this.sfxMuted ? 0 : 0.88;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createWarmReverbImpulse(ctx, 1.9, 2.8);
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.35;

      this.bgmBus.connect(this.master);
      this.bgmBus.connect(this.reverbSend);
      this.sfxBus.connect(this.master);
      this.sfxBus.connect(this.reverbSend);

      this.reverbSend.connect(convolver);
      convolver.connect(this.master);

      this.master.connect(warmTone);
      warmTone.connect(compressor);
      compressor.connect(ctx.destination);

      this.noiseBuffer = this.createPinkNoiseBuffer(ctx, 3.0);
    }

    createWarmReverbImpulse(ctx, seconds, decay) {
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buf = ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          lp = lp * 0.78 + (Math.random() * 2 - 1) * 0.22;
          data[i] = lp * env;
        }
      }
      return buf;
    }

    createPinkNoiseBuffer(ctx, seconds) {
      const length = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const out = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
      return buf;
    }

    setBiome(biome) {
      this.biome = biome;
      if (this.surfGain && this.ctx) {
        const target = (biome === 'beach' && !this.bgmMuted) ? 0.11 : 0.0001;
        this.surfGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.8);
      }
    }

    setSfxMuted(m) {
      this.sfxMuted = !!m;
      if (this.sfxBus && this.ctx) {
        this.sfxBus.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.88, this.ctx.currentTime, 0.05);
      }
    }

    setBgmMuted(m) {
      this.bgmMuted = !!m;
      if (!this.bgmMuted) {
        this.ensureContext();
        if (!this.bgmStarted) this.startBGM();
      }
      if (this.bgmBus && this.ctx) {
        this.bgmBus.gain.setTargetAtTime(this.bgmMuted ? 0 : 0.45, this.ctx.currentTime, 0.25);
      }
      this.setBiome(this.biome);
    }

    /** Cycle between 3 cozy BGM styles (triggered by clicking the 3D vintage radio!) */
    cycleBgmStyle() {
      this.ensureContext();
      this.bgmStyleIdx = (this.bgmStyleIdx + 1) % BGM_STYLES.length;
      if (this.bgmMuted) this.setBgmMuted(false);
      this.playPop(640);
      return BGM_STYLES[this.bgmStyleIdx];
    }

    getBgmStyle() {
      return BGM_STYLES[this.bgmStyleIdx];
    }

    /* ============================================================
     * 3 COZY GENERATIVE BGM MODES
     * ============================================================ */
    startBGM() {
      if (this.bgmStarted || !this.ctx) return;
      this.bgmStarted = true;

      const surfSrc = this.ctx.createBufferSource();
      surfSrc.buffer = this.noiseBuffer;
      surfSrc.loop = true;
      const surfFilter = this.ctx.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.frequency.value = 420;
      this.surfGain = this.ctx.createGain();
      this.surfGain.gain.value = (this.biome === 'beach' && !this.bgmMuted) ? 0.11 : 0.0001;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(surfFilter.frequency);
      lfo.start();
      surfSrc.connect(surfFilter);
      surfFilter.connect(this.surfGain);
      this.surfGain.connect(this.bgmBus);
      surfSrc.start();

      const scheduleStep = () => {
        if (!this.ctx || this.ctx.state !== 'running' || document.hidden || this.bgmMuted) return;
        const now = this.ctx.currentTime + 0.04;
        const barIdx = Math.floor(this.bgmStep / 8) % CHORD_PROGRESSION.length;
        const sub = this.bgmStep % 8;
        const chord = CHORD_PROGRESSION[barIdx];
        const style = BGM_STYLES[this.bgmStyleIdx].id;
        const moonMul = this.biome === 'moonlit' ? 0.5 : 1.0;

        if (style === 'felt') {
          if (sub === 0) {
            chord.notes.forEach((freq, i) => {
              this.playFeltNote(freq, now + i * 0.045, 3.1, 0.068, (i - 1.5) * 0.14);
            });
          }
          if (sub === 4) {
            this.playFeltNote(chord.notes[1 + (barIdx % 2)], now + 0.01, 1.8, 0.042, 0.12);
          }
          if ((sub === 1 || sub === 3 || sub === 5 || sub === 6) && Math.random() < 0.52) {
            const pick = chord.melody[(barIdx * 3 + sub + Math.floor(Math.random() * 2)) % chord.melody.length];
            this.playKalimbaNote(pick * moonMul, now + Math.random() * 0.025, 1.45, 0.045, (Math.random() - 0.5) * 0.5);
          }
        } else if (style === 'musicbox') {
          // Delicate music-box lullaby arpeggio
          if (sub === 0) {
            this.playFeltNote(chord.notes[0], now, 2.8, 0.048, 0);
          }
          const idx = [0, 2, 1, 3, 4, 2, 3, 1][sub];
          const note = chord.melody[idx % chord.melody.length];
          if (sub !== 7 || Math.random() < 0.45) {
            this.playKalimbaNote(note * (sub % 2 === 0 ? 1 : 2) * 0.5, now + Math.random() * 0.02, 1.7, 0.052, (sub - 3.5) * 0.1);
          }
        } else {
          // Sunny acoustic fingerpicked nylon guitar!
          const pattern = [0, 2, 3, 1, 2, 3, 1, 2];
          const note = chord.notes[pattern[sub] % chord.notes.length] * (sub === 0 ? 1 : 2);
          this.playNylonPluck(note * (sub === 0 ? 1 : 0.75), now + Math.random() * 0.018, 1.3, sub === 0 ? 0.095 : 0.062, (sub - 3.5) * 0.09, false);
          if ((sub === 2 || sub === 6) && Math.random() < 0.6) {
            const top = chord.melody[(barIdx + sub) % chord.melody.length];
            this.playNylonPluck(top * 0.5, now + 0.03, 1.5, 0.055, 0.2, false);
          }
        }

        this.bgmStep++;
      };

      scheduleStep();
      this.bgmTimer = setInterval(scheduleStep, 420);
    }

    playFeltNote(freq, start, duration, volume, pan = 0) {
      const ctx = this.ctx;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, start);

      const g2 = ctx.createGain();
      g2.gain.value = 0.14;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 3.8, start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.4), start + duration * 0.7);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);

      if (panner) { panner.pan.value = pan; gain.connect(panner); panner.connect(this.bgmBus); }
      else gain.connect(this.bgmBus);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + duration + 0.05);
      osc2.stop(start + duration + 0.05);
    }

    playKalimbaNote(freq, start, duration, volume, pan = 0, toSfx = false) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const oGain = ctx.createGain();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.98, start);

      oGain.gain.setValueAtTime(volume * 0.18, start);
      oGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      overtone.connect(oGain);
      oGain.connect(gain);

      const dest = toSfx ? this.sfxBus : this.bgmBus;
      if (panner) { panner.pan.value = pan; gain.connect(panner); panner.connect(dest); }
      else gain.connect(dest);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + duration + 0.05);
      overtone.stop(start + 0.12);
    }

    playNylonPluck(freq, start, duration, volume, pan = 0, toSfx = true) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 5.2, start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.15), start + duration * 0.65);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(filter);
      filter.connect(gain);
      const dest = toSfx ? this.sfxBus : this.bgmBus;
      if (panner) { panner.pan.value = pan; gain.connect(panner); panner.connect(dest); }
      else gain.connect(dest);

      osc.start(start);
      osc.stop(start + duration + 0.05);
    }

    /* ============================================================
     * CAT VOCALS & PETTING PURR!
     * ============================================================ */

    /** Realistic warm velvety 26Hz cat purr when petting! */
    playPurr() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      if (now - this.lastPurrTime < 0.34) return;
      this.lastPurrTime = now;

      // Soft modulated warm low rumble (~26Hz amplitude modulation on soft filtered triangle + breath)
      const carrier = ctx.createOscillator();
      carrier.type = 'triangle';
      carrier.frequency.setValueAtTime(62, now);
      carrier.frequency.linearRampToValueAtTime(54, now + 0.42);

      const mod = ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(26, now);

      const modGain = ctx.createGain();
      modGain.gain.value = 0.055;

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(0.085, now + 0.09);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 240;

      mod.connect(modGain);
      modGain.connect(amp.gain);
      carrier.connect(lp);
      lp.connect(amp);
      amp.connect(this.sfxBus);

      carrier.start(now);
      mod.start(now);
      carrier.stop(now + 0.48);
      mod.stop(now + 0.48);
    }

    /** Sweet affectionate trill when a cat gets lots of pets or plays with feather wand */
    playTrill(voice = {}) {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const base = Math.max(360, Math.min(720, (voice.baseFreq || 480) * 1.12));

      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 0.92, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.16);

      vib.frequency.value = 34;
      vibGain.gain.value = 24;
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      vib.start(now);
      osc.stop(now + 0.22);
      vib.stop(now + 0.22);
    }

    playMeow(voice = {}, mood = 'pickup') {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const base = Math.max(260, Math.min(680, voice.baseFreq || 440));
      const len = mood === 'panic' ? 0.15 : 0.19;

      const sing = (start, pitchMul, kind) => {
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const hGain = ctx.createGain();
        const formant = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sine';
        harmonic.type = 'triangle';
        hGain.gain.value = 0.22;
        formant.type = 'bandpass';
        formant.Q.value = 2.1;

        const f0 = base * pitchMul;
        if (kind === 'pickup') {
          osc.frequency.setValueAtTime(f0 * 0.92, start);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.18, start + len * 0.6);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.06, start + len);
          formant.frequency.setValueAtTime(f0 * 1.6, start);
          formant.frequency.exponentialRampToValueAtTime(f0 * 2.3, start + len * 0.65);
        } else if (kind === 'happy') {
          osc.frequency.setValueAtTime(f0 * 1.05, start);
          osc.frequency.exponentialRampToValueAtTime(f0 * 0.94, start + len);
          formant.frequency.setValueAtTime(f0 * 1.4, start);
        } else if (kind === 'grumpy') {
          osc.frequency.setValueAtTime(f0 * 0.85, start);
          osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, start + len);
          formant.frequency.setValueAtTime(f0 * 1.25, start);
        } else {
          osc.frequency.setValueAtTime(f0 * 1.15, start);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.55, start + len * 0.55);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.32, start + len);
          formant.frequency.setValueAtTime(f0 * 2.4, start);
        }

        harmonic.frequency.setValueAtTime(f0 * 2, start);
        const peak = kind === 'grumpy' ? 0.09 : 0.11;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(peak, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + len);

        osc.connect(formant);
        harmonic.connect(hGain);
        hGain.connect(formant);
        formant.connect(gain);
        gain.connect(this.sfxBus);

        osc.start(start);
        harmonic.start(start);
        osc.stop(start + len + 0.03);
        harmonic.stop(start + len + 0.03);
      };

      sing(now, 1.0, mood);
      if (voice.double && mood === 'pickup') sing(now + len * 0.82, 1.12, mood);
    }

    /* ============================================================
     * INTERACTIVE ROOM PROP FOLEY SFX!
     * ============================================================ */

    /** Lush strummed acoustic guitar chord when clicking the 3D guitar! */
    playGuitarStrum() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const chord = GUITAR_CHORDS[this.guitarIdx % GUITAR_CHORDS.length];
      this.guitarIdx++;
      chord.forEach((f, i) => {
        this.playNylonPluck(f, now + i * 0.038, 1.8, 0.13, (i - 2) * 0.14, true);
      });
    }

    /** Soft leafy rustle when poking potted plants */
    playLeafRustle() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      src.start(now, Math.random() * 1.5, 0.22);
    }

    /** Delicate ceramic mug clink */
    playMugClink() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      this.playKalimbaNote(1318.5, now, 0.38, 0.09, 0.2, true);
      this.playKalimbaNote(1760.0, now + 0.01, 0.24, 0.05, 0.2, true);
    }

    /** Tactile pull-chain lamp switch click */
    playLampClick(on = true) {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      this.playKalimbaNote(on ? 880 : 620, now, 0.08, 0.11, 0.2, true);
      this.playKalimbaNote(on ? 1174 : 490, now + 0.035, 0.1, 0.08, 0.2, true);
    }

    /** Crunchy cute fish biscuit munch! */
    playTreatMunch() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.095;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800 + i * 250;
        bp.Q.value = 2.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.sfxBus);
        src.start(t, Math.random() * 1.5, 0.07);
      }
      this.playKalimbaNote(783.99, now + 0.26, 0.45, 0.1, 0, true);
    }

    /** Delicate cat-wand little bell jingle */
    playWandBell() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      this.playKalimbaNote(1567.98, now, 0.28, 0.07, 0, true);
      this.playKalimbaNote(2093.0, now + 0.035, 0.22, 0.05, 0.1, true);
    }

    /** Cute bubbly pop for bathroom bubbles / shells / duck */
    playBubblePop() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.07);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    /** Warm hearth crackling embers for Autumn Fireplace */
    playFireplaceCrackle() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.065 + Math.random() * 0.025;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1100 + i * 420;
        bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.sfxBus);
        src.start(t, Math.random() * 1.5, 0.06);
      }
      this.playFeltNote(261.63, now, 0.55, 0.055, 0);
    }

    /** Crisp auspicious temple/lucky-cat bell chime */
    playLuckyChime() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      [1046.5, 1318.5, 1567.98].forEach((f, i) => {
        this.playKalimbaNote(f, now + i * 0.075, 0.72, 0.085, (i - 1) * 0.14, true);
      });
    }

    /** Sparkling water shower for the greenhouse watering can */
    playWaterSparkle() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      [783.99, 987.77, 1174.66, 1396.91].forEach((f, i) => {
        this.playKalimbaNote(f, now + i * 0.055, 0.34, 0.065, (i - 1.5) * 0.12, true);
      });
    }

    /* ============================================================
     * PUZZLE PLACEMENT FEEDBACK
     * ============================================================ */
    playPlop(happy = true, comboIndex = 0) {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;

      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(145, now);
      thump.frequency.exponentialRampToValueAtTime(62, now + 0.075);
      tGain.gain.setValueAtTime(0.001, now);
      tGain.gain.linearRampToValueAtTime(0.16, now + 0.01);
      tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      thump.connect(tGain);
      tGain.connect(this.sfxBus);
      thump.start(now);
      thump.stop(now + 0.095);

      if (happy) {
        const note = PENTATONIC[comboIndex % PENTATONIC.length];
        this.playKalimbaNote(note, now + 0.02, 0.55, 0.13, 0, true);
      } else {
        this.playKalimbaNote(392.0, now + 0.02, 0.22, 0.09, 0, true);
        this.playKalimbaNote(349.23, now + 0.11, 0.28, 0.08, 0, true);
      }
    }

    playRotate() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(1600, now + 0.055);
      bp.Q.value = 1.4;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxBus);
      src.start(now, Math.random() * 1.5, 0.08);
      this.playKalimbaNote(587.33, now, 0.14, 0.075, 0, true);
    }

    playPop(pitch = 520) {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch * 0.78, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.18, now + 0.055);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playBump() {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playWin(perfect = true) {
      const ctx = this.ensureContext();
      if (!ctx || this.sfxMuted) return;
      const now = ctx.currentTime;
      const notes = perfect
        ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.playKalimbaNote(f, now + i * 0.085, 1.3, 0.12, (i - 2.5) * 0.12, true);
      });
    }
  }

  return { SoundEngine, BGM_STYLES };
});
