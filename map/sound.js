/* ==========================================================================
   TOPOGRAPHICA II — Minimal Ambient Audio Adapter
   Zero synthetic UI click/beep/chime/oscillator noises.
   Keeps only:
   1. Whisper-soft FM carrier fade on real station switches.
   2. Ultra-gentle natural pink/brown rainfall & snow-breeze ambience bed
      that softly blends underneath live FM radio ONLY when the destination
      weather is rain, storm, or snow (auto-fades to silence otherwise).
   ========================================================================== */

window.TopoSound = (function () {
  "use strict";

  var ctx = null;
  var enabled = true;
  var radioActive = false;
  var weatherMode = "clear";
  var noiseBuffer = null;
  var rainBuffer = null;
  var ambientNode = null;
  var ambientFilter = null;
  var ambientGain = null;

  function emitState() {
    window.dispatchEvent(
      new CustomEvent("toposound:state", {
        detail: { enabled: enabled, running: enabled && radioActive }
      })
    );
  }

  function buildSmoothNoiseBuffer(c, seconds, pink) {
    var len = Math.floor(c.sampleRate * seconds);
    var buf = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var out = buf.getChannelData(ch);
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (var i = 0; i < len; i++) {
        var white = Math.random() * 2 - 1;
        if (!pink) {
          out[i] = white * 0.12;
        } else {
          // Paul Kellet refined pink noise filter -> natural distant rainfall warmth
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          var sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
          b6 = white * 0.115926;
          out[i] = sample;
        }
      }
      // Seamless loop crossfade over last 0.15s
      var fadeSamples = Math.floor(c.sampleRate * 0.15);
      for (var k = 0; k < fadeSamples; k++) {
        var t = k / fadeSamples;
        out[len - fadeSamples + k] = out[len - fadeSamples + k] * (1 - t) + out[k] * t;
      }
    }
    return buf;
  }

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      noiseBuffer = buildSmoothNoiseBuffer(ctx, 0.6, false);
      rainBuffer = buildSmoothNoiseBuffer(ctx, 3.2, true);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function syncWeatherBed() {
    var wantsBed = enabled && radioActive && (weatherMode === "rain" || weatherMode === "storm" || weatherMode === "snow");
    if (!wantsBed) {
      if (ambientGain && ctx) {
        var tOff = ctx.currentTime;
        try {
          ambientGain.gain.cancelScheduledValues(tOff);
          ambientGain.gain.setValueAtTime(ambientGain.gain.value, tOff);
          ambientGain.gain.linearRampToValueAtTime(0.0001, tOff + 0.9);
        } catch (_) {}
      }
      return;
    }

    var c = ensureCtx();
    if (!c || c.state !== "running" || !rainBuffer) return;

    if (!ambientNode) {
      var src = c.createBufferSource();
      src.buffer = rainBuffer;
      src.loop = true;

      var lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1150, c.currentTime);
      lp.Q.setValueAtTime(0.55, c.currentTime);

      var hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(160, c.currentTime);

      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, c.currentTime);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(c.destination);
      src.start();

      ambientNode = src;
      ambientFilter = lp;
      ambientGain = g;
    }

    var t = c.currentTime;
    var targetVol = weatherMode === "storm" ? 0.044 : weatherMode === "rain" ? 0.032 : 0.022;
    var targetFreq = weatherMode === "storm" ? 1350 : weatherMode === "rain" ? 1050 : 620;
    try {
      ambientFilter.frequency.cancelScheduledValues(t);
      ambientFilter.frequency.setTargetAtTime(targetFreq, t, 0.4);
      ambientGain.gain.cancelScheduledValues(t);
      ambientGain.gain.setValueAtTime(Math.max(0.0001, ambientGain.gain.value), t);
      ambientGain.gain.linearRampToValueAtTime(targetVol, t + 1.1);
    } catch (_) {}
  }

  // Ultra-subtle analog FM carrier fade only when switching real radio stations
  function playTuningSweep(durationSec) {
    if (!enabled) return;
    var c = ensureCtx();
    if (!c || c.state !== "running" || !noiseBuffer) return;
    var dur = Math.max(0.16, Math.min(0.32, durationSec || 0.22));
    var t = c.currentTime;

    var src = c.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    var bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.setValueAtTime(1.8, t);
    bp.frequency.setValueAtTime(750, t);
    bp.frequency.exponentialRampToValueAtTime(1450, t + dur);

    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.028, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function noop() {}

  return {
    setEnabled: function (val) {
      enabled = Boolean(val);
      syncWeatherBed();
      emitState();
    },
    setRadioActive: function (active) {
      radioActive = Boolean(active);
      syncWeatherBed();
      emitState();
    },
    setWeather: function (mode) {
      weatherMode = String(mode || "clear");
      syncWeatherBed();
    },
    isEnabled: function () { return enabled; },
    isRunning: function () { return enabled && radioActive; },
    unlock: function () { ensureCtx(); syncWeatherBed(); },
    setZone: noop,
    onPanSpeed: noop,
    onPoiLock: noop,
    playThunder: noop,
    playTuningSweep: playTuningSweep,
    tick: noop,
    themeSwitch: noop,
    morph3D: noop,
    radarPing: noop
  };
})();
