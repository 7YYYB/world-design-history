/* ==========================================================================
   TOPOGRAPHICA II — Minimal Silent Audio Adapter
   Removed all synthetic UI click/beep/chime/harp/oscillator noises per user
   preference. Only keeps state hooks and an optional whisper-soft FM static
   transition when tuning live broadcast stations.
   ========================================================================== */

window.TopoSound = (function () {
  "use strict";

  var ctx = null;
  var enabled = true;
  var radioActive = false;
  var noiseBuffer = null;

  function emitState() {
    window.dispatchEvent(
      new CustomEvent("toposound:state", {
        detail: { enabled: enabled, running: enabled && radioActive }
      })
    );
  }

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      var len = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var out = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) {
        out[i] = (Math.random() * 2 - 1) * 0.12;
      }
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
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
    g.gain.linearRampToValueAtTime(0.032, t + 0.04);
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
      emitState();
    },
    setRadioActive: function (active) {
      radioActive = Boolean(active);
      emitState();
    },
    isEnabled: function () { return enabled; },
    isRunning: function () { return enabled && radioActive; },
    unlock: noop,
    setWeather: noop,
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
