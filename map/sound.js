/* ==========================================================================
   TOPOGRAPHICA II — Procedural Weather & Spatial Audio Soundscape
   Zero external audio files; subtle ambient weather beds + crosshair terrain cues.
   ========================================================================== */

window.TopoSound = (function () {
  "use strict";

  var ctx = null;
  var enabled = true;
  var running = false;
  var radioActive = false;
  var currentWeather = "clear";
  var currentZone = "land";

  var masterGain = null;
  var noiseBuffer = null;

  // Ambient weather layer
  var weatherSource = null;
  var weatherFilter = null;
  var weatherGain = null;
  var droneOsc = null;
  var droneGain = null;
  var windLfo = null;
  var windLfoGain = null;

  // Spatial terrain layer
  var terrainSource = null;
  var terrainFilter = null;
  var terrainGain = null;
  var panGlideGain = null;
  var panResetTimer = null;

  var weatherDetailTimer = null;
  var lastTickAt = 0;
  var lastLockAt = 0;
  var lastZoneCueAt = 0;
  var lastHarpAt = 0;
  var harpMode = false;
  var PENTATONIC = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

  function emitState() {
    window.dispatchEvent(
      new CustomEvent("toposound:state", {
        detail: { enabled: enabled, running: running }
      })
    );
  }

  function createPinkNoiseBuffer(audioCtx) {
    var length = audioCtx.sampleRate * 3;
    var buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    var output = buffer.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (var i = 0; i < length; i++) {
      var white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  function initGraph() {
    if (ctx) return ctx;
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    noiseBuffer = createPinkNoiseBuffer(ctx);

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(enabled ? (radioActive ? 0.055 : 0.22) : 0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    // 1. Weather ambience bed
    weatherSource = ctx.createBufferSource();
    weatherSource.buffer = noiseBuffer;
    weatherSource.loop = true;

    weatherFilter = ctx.createBiquadFilter();
    weatherFilter.type = "bandpass";
    weatherFilter.frequency.setValueAtTime(600, ctx.currentTime);
    weatherFilter.Q.setValueAtTime(1.1, ctx.currentTime);

    weatherGain = ctx.createGain();
    weatherGain.gain.setValueAtTime(0.02, ctx.currentTime);

    windLfo = ctx.createOscillator();
    windLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    windLfoGain = ctx.createGain();
    windLfoGain.gain.setValueAtTime(140, ctx.currentTime);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(weatherFilter.frequency);

    weatherSource.connect(weatherFilter);
    weatherFilter.connect(weatherGain);
    weatherGain.connect(masterGain);

    // Subtle harmonic air drone
    droneOsc = ctx.createOscillator();
    droneOsc.type = "sine";
    droneOsc.frequency.setValueAtTime(220, ctx.currentTime);
    droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    droneOsc.connect(droneGain);
    droneGain.connect(masterGain);

    // 2. Spatial terrain texture channel + pan glide channel
    terrainSource = ctx.createBufferSource();
    terrainSource.buffer = noiseBuffer;
    terrainSource.loop = true;

    terrainFilter = ctx.createBiquadFilter();
    terrainFilter.type = "bandpass";
    terrainFilter.frequency.setValueAtTime(900, ctx.currentTime);
    terrainFilter.Q.setValueAtTime(1.8, ctx.currentTime);

    terrainGain = ctx.createGain();
    terrainGain.gain.setValueAtTime(0.008, ctx.currentTime);

    panGlideGain = ctx.createGain();
    panGlideGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    terrainSource.connect(terrainFilter);
    terrainFilter.connect(terrainGain);
    terrainGain.connect(masterGain);
    terrainFilter.connect(panGlideGain);
    panGlideGain.connect(masterGain);

    weatherSource.start();
    windLfo.start();
    droneOsc.start();
    terrainSource.start();

    scheduleWeatherDetails();
    return ctx;
  }

  function ensureActive() {
    if (!enabled) return null;
    if (!ctx) initGraph();
    if (!ctx) return null;
    if (ctx.state === "suspended") {
      ctx.resume().then(function () {
        running = ctx.state === "running" && enabled;
        applyWeatherParams();
        applyZoneParams();
        emitState();
      }).catch(function () {});
    } else if (ctx.state === "running" && !running) {
      running = true;
      applyWeatherParams();
      applyZoneParams();
      emitState();
    }
    return ctx;
  }

  function unlock() {
    ensureActive();
  }

  window.addEventListener("pointerdown", unlock, { once: true, passive: true });
  window.addEventListener("keydown", unlock, { once: true, passive: true });
  window.addEventListener("wheel", unlock, { once: true, passive: true });

  function applyWeatherParams() {
    if (!ctx || !weatherFilter || !weatherGain || !droneOsc || !droneGain) return;
    var t = ctx.currentTime;
    var map = {
      clear:  { type: "highpass", freq: 1850, q: 0.5, gain: 0.025, lfo: 90,  droneFreq: 220,   droneGain: 0.007 },
      cloudy: { type: "bandpass", freq: 520,  q: 1.3, gain: 0.065, lfo: 160, droneFreq: 196,   droneGain: 0.004 },
      rain:   { type: "bandpass", freq: 1450, q: 0.7, gain: 0.14,  lfo: 220, droneFreq: 174.6, droneGain: 0.002 },
      snow:   { type: "lowpass",  freq: 330,  q: 0.6, gain: 0.055, lfo: 60,  droneFreq: 261.6, droneGain: 0.005 },
      fog:    { type: "lowpass",  freq: 240,  q: 0.8, gain: 0.075, lfo: 40,  droneFreq: 146.8, droneGain: 0.011 },
      storm:  { type: "bandpass", freq: 1200, q: 0.65,gain: 0.19,  lfo: 340, droneFreq: 110,   droneGain: 0.008 }
    };
    var p = map[currentWeather] || map.clear;

    weatherFilter.type = p.type;
    weatherFilter.frequency.setTargetAtTime(p.freq, t, 0.45);
    weatherFilter.Q.setTargetAtTime(p.q, t, 0.45);
    weatherGain.gain.setTargetAtTime(p.gain, t, 0.45);
    windLfoGain.gain.setTargetAtTime(p.lfo, t, 0.45);
    droneOsc.frequency.setTargetAtTime(p.droneFreq, t, 0.5);
    droneGain.gain.setTargetAtTime(p.droneGain, t, 0.5);
  }

  function applyZoneParams() {
    if (!ctx || !terrainFilter || !terrainGain) return;
    var t = ctx.currentTime;
    var map = {
      water:    { type: "bandpass", freq: 440,  q: 2.4, gain: 0.048 },
      park:     { type: "highpass", freq: 2100, q: 0.7, gain: 0.036 },
      building: { type: "bandpass", freq: 720,  q: 3.1, gain: 0.028 },
      road:     { type: "bandpass", freq: 1120, q: 1.4, gain: 0.018 },
      land:     { type: "lowpass",  freq: 420,  q: 0.7, gain: 0.012 }
    };
    var z = map[currentZone] || map.land;
    terrainFilter.type = z.type;
    terrainFilter.frequency.setTargetAtTime(z.freq, t, 0.25);
    terrainFilter.Q.setTargetAtTime(z.q, t, 0.25);
    terrainGain.gain.setTargetAtTime(z.gain, t, 0.25);
  }

  function triggerDropPing(freqBase, peakGain, duration) {
    if (!ctx || !enabled || ctx.state !== "running") return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freqBase, t);
    osc.frequency.exponentialRampToValueAtTime(freqBase * 0.72, t + duration);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peakGain, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  function scheduleWeatherDetails() {
    if (weatherDetailTimer) clearTimeout(weatherDetailTimer);
    weatherDetailTimer = setTimeout(function () {
      if (ctx && enabled && ctx.state === "running") {
        if (currentWeather === "rain") {
          triggerDropPing(980 + Math.random() * 1400, 0.045, 0.085);
        } else if (currentWeather === "storm") {
          triggerDropPing(820 + Math.random() * 1550, 0.06, 0.09);
        } else if (currentWeather === "snow") {
          triggerDropPing(1760 + Math.random() * 880, 0.018, 0.22);
        }
      }
      scheduleWeatherDetails();
    }, currentWeather === "storm" ? 160 + Math.random() * 240 : currentWeather === "rain" ? 230 + Math.random() * 340 : 1200 + Math.random() * 1100);
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (enabled) {
      ensureActive();
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(radioActive ? 0.055 : 0.22, ctx.currentTime, 0.14);
        running = ctx.state === "running";
      }
    } else {
      running = false;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
      }
    }
    emitState();
  }

  function setRadioActive(active) {
    radioActive = Boolean(active);
    if (masterGain && ctx && enabled) {
      masterGain.gain.setTargetAtTime(radioActive ? 0.055 : 0.22, ctx.currentTime, 0.28);
    }
  }

  function isEnabled() {
    return enabled;
  }

  function isRunning() {
    return enabled && running;
  }

  function setWeather(mode) {
    if (!mode || mode === currentWeather) return;
    currentWeather = mode;
    applyWeatherParams();
  }

  function setZone(zone, meta) {
    var nextZone = zone || "land";
    if (nextZone === currentZone) return;
    currentZone = nextZone;
    applyZoneParams();

    var nowMs = performance.now();
    if (!ctx || !enabled || ctx.state !== "running" || nowMs - lastZoneCueAt < 340) return;
    lastZoneCueAt = nowMs;

    if (nextZone === "water") {
      triggerDropPing(523.25, 0.028, 0.26);
    } else if (nextZone === "park") {
      triggerDropPing(659.25, 0.022, 0.24);
    } else if (nextZone === "building" && meta && meta.height > 70) {
      triggerDropPing(392, 0.02, 0.2);
    }
  }

  function onPanSpeed(pxPerSec) {
    if (!ctx || !enabled || ctx.state !== "running" || !panGlideGain) return;
    var norm = Math.max(0, Math.min(1, pxPerSec / 1400));
    panGlideGain.gain.setTargetAtTime(norm * 0.036, ctx.currentTime, 0.05);
    clearTimeout(panResetTimer);
    panResetTimer = setTimeout(function () {
      if (panGlideGain && ctx) {
        panGlideGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.09);
      }
    }, 110);
  }

  function onPoiLock(cat) {
    var nowMs = performance.now();
    if (nowMs - lastLockAt < 260) return;
    lastLockAt = nowMs;

    var c = ensureActive();
    if (!c || c.state !== "running") return;
    var t = c.currentTime;

    var freqMap = {
      landmark: [659.25, 987.77],
      park: [523.25, 783.99],
      culture: [587.33, 880],
      transit: [739.99, 1108.73]
    };
    var pair = freqMap[cat] || freqMap.landmark;

    pair.forEach(function (freq, idx) {
      var osc = c.createOscillator();
      var gain = c.createGain();
      var start = t + idx * 0.048;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  function playThunder() {
    if (!ctx || !enabled || ctx.state !== "running" || !noiseBuffer) return;
    var t = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(140, t);
    lp.frequency.exponentialRampToValueAtTime(48, t + 2.2);

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.45, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(masterGain);
    src.start(t);
    src.stop(t + 2.45);
  }

  function tick() {
    var nowMs = performance.now();
    if (nowMs - lastTickAt < 45) return;
    lastTickAt = nowMs;

    var c = ensureActive();
    if (!c || c.state !== "running") return;
    var t = c.currentTime;

    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1420, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.025);

    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  function themeSwitch(isDark) {
    var c = ensureActive();
    if (!c || c.state !== "running") return;
    var t = c.currentTime;

    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isDark ? 680 : 920, t);
    osc.frequency.exponentialRampToValueAtTime(isDark ? 320 : 540, t + 0.06);

    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  function morph3D(to3D) {
    var c = ensureActive();
    if (!c || c.state !== "running") return;
    var t = c.currentTime;

    var osc = c.createOscillator();
    var filter = c.createBiquadFilter();
    var gain = c.createGain();

    osc.type = "sine";
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(to3D ? 420 : 1200, t);
    filter.frequency.exponentialRampToValueAtTime(to3D ? 1500 : 380, t + 0.24);

    osc.frequency.setValueAtTime(to3D ? 220 : 392, t);
    osc.frequency.exponentialRampToValueAtTime(to3D ? 392 : 220, t + 0.24);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.27);
  }

  function radarPing() {
    var c = ensureActive();
    if (!c || c.state !== "running") return;
    var t = c.currentTime;

    [880, 1320].forEach(function (freq, idx) {
      var osc = c.createOscillator();
      var gain = c.createGain();
      var start = t + idx * 0.075;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.1, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  // Authentic subtle analog FM radio static sweep on region/station tuning
  function playTuningSweep(durationSec) {
    var c = ensureActive();
    if (!c || c.state !== "running" || !noiseBuffer) return;
    var dur = Math.max(0.22, Math.min(0.75, durationSec || 0.45));
    var t = c.currentTime;

    var src = c.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    var bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.setValueAtTime(2.6, t);
    bp.frequency.setValueAtTime(480, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + dur * 0.48);
    bp.frequency.exponentialRampToValueAtTime(660, t + dur);

    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.03);

    // Faint brief FM carrier heterodyne whistle
    var osc = c.createOscillator();
    var og = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1620, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + dur * 0.6);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.012, t + dur * 0.18);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.65);

    osc.connect(og);
    og.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur * 0.68);
  }

  // Skyline Building Harp: maps building height / water / park to serene pentatonic harmonics
  function setHarpMode(active) {
    harpMode = Boolean(active);
    if (harpMode) ensureActive();
  }

  function playBuildingHarp(zone, heightMeters) {
    var nowMs = performance.now();
    var minGap = harpMode ? 175 : 520;
    if (nowMs - lastHarpAt < minGap) return 50;
    lastHarpAt = nowMs;

    var c = ensureActive();
    if (!c || c.state !== "running") return 50;
    var t = c.currentTime;

    var noteIdx = 3;
    var dur = 0.72;
    var peak = harpMode ? 0.14 : 0.032;

    if (zone === "water") {
      noteIdx = 0 + Math.floor(Math.random() * 2);
      dur = 1.05;
    } else if (zone === "park") {
      noteIdx = 4 + Math.floor(Math.random() * 3);
      dur = 0.88;
    } else if (zone === "building" || zone === "heritage") {
      var h = Math.max(5, Math.min(320, Number(heightMeters) || 18));
      var norm = Math.log(h / 4) / Math.log(80);
      noteIdx = Math.max(1, Math.min(PENTATONIC.length - 1, Math.round(norm * (PENTATONIC.length - 1))));
      dur = h > 60 ? 1.15 : 0.75;
    } else {
      noteIdx = 2 + Math.floor(Math.random() * 3);
      peak *= 0.65;
    }

    var baseFreq = PENTATONIC[noteIdx] || 440;
    var osc1 = c.createOscillator();
    var osc2 = c.createOscillator();
    var lp = c.createBiquadFilter();
    var g = c.createGain();

    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(baseFreq, t);
    osc2.frequency.setValueAtTime(baseFreq * 2, t);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(baseFreq * 3.4, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(240, baseFreq * 1.1), t + dur);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    var g2 = c.createGain();
    g2.gain.setValueAtTime(0.24, t);

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(masterGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.04);
    osc2.stop(t + dur + 0.04);

    return Math.round(8 + (noteIdx / (PENTATONIC.length - 1)) * 84);
  }

  return {
    setEnabled: setEnabled,
    setRadioActive: setRadioActive,
    setHarpMode: setHarpMode,
    playBuildingHarp: playBuildingHarp,
    isEnabled: isEnabled,
    isRunning: isRunning,
    unlock: unlock,
    setWeather: setWeather,
    setZone: setZone,
    onPanSpeed: onPanSpeed,
    onPoiLock: onPoiLock,
    playThunder: playThunder,
    playTuningSweep: playTuningSweep,
    tick: tick,
    themeSwitch: themeSwitch,
    morph3D: morph3D,
    radarPing: radarPing
  };
})();
