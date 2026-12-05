/* ==========================================================================
   QILULU — WebGL2 High-Clarity ASCII Glyph-Field Obsidian Zenyatta Hero
   Production Edition (01 Obsidian Cyan):
     - Calm, near-stationary Zenyatta framing (minimal mouse parallax)
     - High-clarity obsidian helmet, 9-dot crown & '禅' chin glyph
     - Slow, unhurried sequential orb lighting (~2.0s per orb)
     - 5.0s full-lit harmonic resonance hold, then graceful dim & reset
     - Non-exclusive user click-to-light orbs (no hover outline ring)
   ========================================================================== */
(function () {
  'use strict';

  const GLYPHS = ' .,:;-~=+*x#%@';
  const GLYPH_COUNT = GLYPHS.length;
  const MAX_ORBS = 11;

  // Real studio-recorded Tibetan & handmade singing bowl samples (low / mid / bright registers)
  // Sources: Wikimedia Commons (CC BY-SA 4.0 & Public Domain, see assets/audio/CREDITS.txt)
  const BOWL_SAMPLES = [
    'assets/audio/bowl-deep.mp3?v=20261205f',
    'assets/audio/bowl-mid.mp3?v=20261205f',
    'assets/audio/bowl-bright.mp3?v=20261205f'
  ];

  // Map each of the 11 orbs by physical size & register to [sampleIdx, subtleNaturalRate]
  // Rates stay strictly inside 0.91..1.12 so the real wooden-mallet transient & bronze overtones stay 100% authentic.
  const ORB_BOWL_MAP = [
    [0, 0.92], // 0: bottom-left large orb (deep 11" bowl)
    [1, 0.93], // 1: mid-left orb (warm handmade bowl)
    [2, 0.95], // 2: upper-left small orb (bright 4.5" bowl)
    [1, 1.00], // 3: top-left orb (mid natural)
    [1, 1.07], // 4: top-right orb (mid resonant)
    [2, 1.02], // 5: inner-right small orb (bright natural)
    [2, 1.09], // 6: mid-right small orb (bright crystal)
    [0, 0.99], // 7: bottom-right large orb (deep 11" natural)
    [1, 1.11], // 8: lower-mid-right orb (mid luminous)
    [0, 1.06], // 9: low-center-right orb (deep resonant)
    [0, 1.12]  // 10: low-center-left orb (deep warm)
  ];

  // Authentic real-recording singing-bowl acoustic sampler (zero synthetic oscillators)
  function createZenAudio() {
    let ctx = null;
    let master = null;
    let unlocked = false;
    let closed = false;

    const rawBuffers = [null, null, null];
    const fetchPromises = [null, null, null];
    const decodedBowls = [null, null, null]; // { buffer, onsetSec }
    const decodePromises = [null, null, null];

    function findOnsetSeconds(audioBuffer) {
      const ch = audioBuffer.getChannelData(0);
      const sr = audioBuffer.sampleRate || 44100;
      const scanLen = Math.min(ch.length, Math.floor(sr * 3.0));
      let peak = 0;
      for (let i = 0; i < scanLen; i += 4) {
        const v = Math.abs(ch[i]);
        if (v > peak) peak = v;
      }
      if (peak < 1e-4) return 0;
      const thresh = peak * 0.025;
      for (let i = 0; i < scanLen; i++) {
        if (Math.abs(ch[i]) >= thresh) {
          return Math.max(0, (i / sr) - 0.008);
        }
      }
      return 0;
    }

    function prefetchSample(idx) {
      if (rawBuffers[idx]) return Promise.resolve(rawBuffers[idx]);
      if (fetchPromises[idx]) return fetchPromises[idx];
      fetchPromises[idx] = fetch(BOWL_SAMPLES[idx])
        .then(res => (res.ok ? res.arrayBuffer() : null))
        .then(ab => {
          rawBuffers[idx] = ab;
          return ab;
        })
        .catch(() => null);
      return fetchPromises[idx];
    }

    function preloadAll() {
      for (let i = 0; i < BOWL_SAMPLES.length; i++) {
        prefetchSample(i);
      }
    }

    function ensureContext() {
      if (closed) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 3.2;
        comp.attack.value = 0.008;
        comp.release.value = 0.28;

        const warmth = ctx.createBiquadFilter();
        warmth.type = 'lowpass';
        warmth.frequency.value = 9600;
        warmth.Q.value = 0.5;

        master = ctx.createGain();
        master.gain.value = 0.78;
        master.connect(warmth);
        warmth.connect(comp);
        comp.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      unlocked = true;
      return ctx;
    }

    function getDecodedBowl(idx) {
      if (decodedBowls[idx]) return Promise.resolve(decodedBowls[idx]);
      if (decodePromises[idx]) return decodePromises[idx];
      const ac = ensureContext();
      if (!ac) return Promise.resolve(null);

      decodePromises[idx] = prefetchSample(idx).then(ab => {
        if (!ab || closed || !ctx) return null;
        // Clone ArrayBuffer because decodeAudioData detaches its input
        return ctx.decodeAudioData(ab.slice(0)).then(audioBuf => {
          const entry = {
            buffer: audioBuf,
            onsetSec: findOnsetSeconds(audioBuf)
          };
          decodedBowls[idx] = entry;
          return entry;
        });
      }).catch(() => {
        decodePromises[idx] = null;
        return null;
      });
      return decodePromises[idx];
    }

    function triggerBowl(sampleIdx, opts) {
      const ac = ensureContext();
      if (!ac) return;
      const rate = opts.rate || 1.0;
      const gainPeak = opts.gain || 0.55;
      const delay = opts.delay || 0;
      const pan = Math.max(-0.75, Math.min(0.75, opts.pan || 0));
      const mutedOff = Boolean(opts.mutedOff);

      getDecodedBowl(sampleIdx).then(entry => {
        if (!entry || closed || !ctx || !master) return;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const t0 = ctx.currentTime + delay;
        const src = ctx.createBufferSource();
        src.buffer = entry.buffer;
        src.playbackRate.setValueAtTime(rate, t0);

        const g = ctx.createGain();
        const availDur = Math.max(0.4, (entry.buffer.duration - entry.onsetSec) / rate);
        const playDur = mutedOff ? Math.min(0.75, availDur) : Math.min(7.5, availDur);
        const attack = mutedOff ? 0.015 : 0.008;

        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(gainPeak, t0 + attack);
        if (mutedOff) {
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + playDur);
        } else {
          // Preserve the full natural acoustic sustain, tapering softly only in the final tail
          const fadeStart = Math.max(attack + 0.2, playDur * 0.68);
          g.gain.setValueAtTime(gainPeak, t0 + fadeStart);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + playDur);
        }

        let tailNode = src;
        if (mutedOff) {
          const damp = ctx.createBiquadFilter();
          damp.type = 'lowpass';
          damp.frequency.setValueAtTime(520, t0);
          tailNode.connect(damp);
          tailNode = damp;
        }

        tailNode.connect(g);
        if (typeof ctx.createStereoPanner === 'function') {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(pan, t0);
          g.connect(panner);
          panner.connect(master);
        } else {
          g.connect(master);
        }

        src.start(t0, entry.onsetSec, playDur * rate + 0.05);
      });
    }

    function playOrbNote(orbIdx, isOn, orbNormX) {
      const mapping = ORB_BOWL_MAP[orbIdx % ORB_BOWL_MAP.length];
      const sampleIdx = mapping[0];
      const baseRate = mapping[1];
      // Subtle micro-organic variation (+/- 0.35%) so repeated clicks on the same bowl feel truly hand-struck
      const humanJitter = 1.0 + (Math.random() - 0.5) * 0.007;
      const pan = ((typeof orbNormX === 'number' ? orbNormX : 0.5) - 0.5) * 0.72;

      if (isOn) {
        const level = sampleIdx === 2 ? 0.44 : sampleIdx === 0 ? 0.64 : 0.54;
        triggerBowl(sampleIdx, { rate: baseRate * humanJitter, gain: level, pan });
      } else {
        // Gentle muffled real-bowl tap when extinguishing an orb
        triggerBowl(sampleIdx, { rate: baseRate * 0.96, gain: 0.16, pan, mutedOff: true });
      }
    }

    function playHarmonyChord() {
      if (!unlocked || closed || !ctx || ctx.state !== 'running') return;
      // Staggered real-temple triple-bowl resonance: Deep 11" + Warm Mid + Crystal 4.5"
      triggerBowl(0, { rate: 0.96, gain: 0.54, pan: -0.26, delay: 0.00 });
      triggerBowl(1, { rate: 1.00, gain: 0.46, pan:  0.26, delay: 0.18 });
      triggerBowl(2, { rate: 1.02, gain: 0.34, pan:  0.00, delay: 0.38 });
    }

    function close() {
      closed = true;
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
        master = null;
        unlocked = false;
      }
    }

    return { preloadAll, playOrbNote, playHarmonyChord, close };
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const PRESET = {
    id: 'obsidian',
    src: 'assets/zen-obsidian.jpg',
    orbStepSec: 2.0,     // Unhurried ~2.0s per orb
    ultHoldSec: 5.0,     // Exact 5.0s full-lit hold before smooth dim-down
    exhaleSec: 2.4,
    restSec: 1.0,
    zoom: 1.05,
    centerY: 0.50,
    accent: [0.12, 0.86, 1.0],
    bloomTint: [0.68, 0.90, 1.38],
    orbs: [
      [0.125, 0.720, 0.110, 1.35],
      [0.335, 0.545, 0.086, 1.05],
      [0.340, 0.418, 0.072, 0.90],
      [0.178, 0.145, 0.115, 0.65],
      [0.778, 0.148, 0.115, 0.65],
      [0.648, 0.518, 0.068, 0.85],
      [0.708, 0.618, 0.072, 0.95],
      [0.872, 0.740, 0.110, 1.35],
      [0.698, 0.752, 0.084, 1.10],
      [0.618, 0.865, 0.098, 1.25],
      [0.432, 0.695, 0.088, 1.12]
    ]
  };

  /* ------------------------------------------------------------------------
     GLSL Shaders (WebGL2 300 es)
     ------------------------------------------------------------------------ */
  const QUAD_VS = `#version 300 es
    precision highp float;
    out vec2 vUV;
    void main() {
      vec2 pos = vec2(
        (gl_VertexID == 1) ? 3.0 : -1.0,
        (gl_VertexID == 2) ? 3.0 : -1.0
      );
      vUV = pos * 0.5 + 0.5;
      gl_Position = vec4(pos, 0.0, 1.0);
    }
  `;

  // PASS 1: High-Clarity 1080p Obsidian Zenyatta + Non-Exclusive Orb Ignition
  const SCENE_FS = `#version 300 es
    precision highp float;

    in vec2 vUV;
    uniform sampler2D uArtTex;
    uniform vec2 uResolution;
    uniform vec2 uArtSize;
    uniform float uTime;
    uniform float uZoom;
    uniform float uCenterY;
    uniform int uOrbCount;
    uniform vec4 uOrbs[11];
    uniform float uOrbEnergy[11];
    uniform float uOrbPulse[11];
    uniform float uAvgEnergy;
    uniform float uHarmony;
    uniform vec2 uParallax;
    uniform float uScrollOut;
    uniform float uReveal;

    out vec4 fragColor;

    // Exact screen -> 1080p art UV mapping (subtle cinematic push-in on scroll out)
    vec2 screenToArtUV(vec2 screenUV) {
      float screenAspect = uResolution.x / max(uResolution.y, 1.0);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

      float breathY = sin(uTime * 0.68) * 0.0022;
      vec2 p = screenUV - 0.5;
      p.y += breathY;
      p += uParallax * 0.0032;

      float liveZoom = uZoom * (1.0 + uScrollOut * 0.085);
      vec2 scaled = p / liveZoom;
      if (screenAspect > artAspect) {
        scaled.x *= (screenAspect / artAspect);
      } else {
        scaled.y *= (artAspect / screenAspect);
      }
      return vec2(scaled.x + 0.5, (uCenterY - uScrollOut * 0.032) - scaled.y);
    }

    float lumaOf(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    // Surgical obsidian inpainting: removes ONLY the glowing '禅' kanji inside the chin frame
    vec3 sampleCleanArt(vec2 p) {
      vec2 cp = clamp(p, 0.001, 0.999);
      vec3 orig = texture(uArtTex, cp).rgb;

      vec2 zCenter = vec2(0.5785, 0.614);
      vec2 zHalf   = vec2(0.0175, 0.0305);
      vec2 q = abs(cp - zCenter) - zHalf;
      float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      float mask = 1.0 - smoothstep(-0.003, 0.0045, dBox);

      if (mask > 0.001) {
        vec2 cleanUV = clamp(vec2(cp.x, cp.y - 0.068), 0.001, 0.999);
        vec3 patchCol = texture(uArtTex, cleanUV).rgb;
        patchCol *= mix(1.0, 0.88, smoothstep(0.585, 0.642, cp.y));
        orig = mix(orig, patchCol, mask);
      }
      return orig;
    }

    void main() {
      vec2 uv = screenToArtUV(vUV);

      float edgeX = smoothstep(0.01, 0.14, uv.x) * smoothstep(0.99, 0.86, uv.x);
      float topFeather = smoothstep(0.005, 0.11, uv.y);
      float botFeather = smoothstep(0.995, 0.89, uv.y);
      float inBounds = edgeX * topFeather * botFeather;

      if (inBounds <= 0.001) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      vec2 cuv = clamp(uv, 0.001, 0.999);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

      float maxOrbMask = 0.0;
      float weightedEnergy = 0.0;
      float rippleSum = 0.0;
      float orbHaloGlow = 0.0;
      float headBounce = 0.0;

      for (int i = 0; i < 11; i++) {
        if (i >= uOrbCount) break;
        vec2 oc = uOrbs[i].xy;
        float orad = uOrbs[i].z;
        float e = uOrbEnergy[i];
        float pulse = uOrbPulse[i];

        vec2 dVec = (cuv - oc) * vec2(artAspect, 1.0);
        float dist = length(dVec);
        float radAdj = orad * 1.24;

        float mask = 1.0 - smoothstep(radAdj * 0.56, radAdj * 1.18, dist);
        if (mask > maxOrbMask) {
          maxOrbMask = mask;
          weightedEnergy = e;
        }

        // Subtle expanding energy ripple strictly on ignition / click (no hover outline!)
        if (pulse > 0.01) {
          float progress = 1.0 - pulse;
          float waveR = radAdj * (0.38 + progress * 1.55);
          float ring = exp(-pow((dist - waveR) / (radAdj * 0.13), 2.0));
          rippleSum += ring * pulse * pulse * 1.25;
        }

        float halo = exp(-pow(dist / (radAdj * 1.22), 2.0));
        orbHaloGlow += halo * smoothstep(0.28, 1.15, e) * 0.46;
        headBounce += (e / (1.0 + dist * dist * 7.2)) * 0.22;
      }

      vec3 src = sampleCleanArt(cuv);

      // High-precision Sobel edge detection on 1080p artwork
      vec2 texel = 1.0 / uArtSize;
      float tl = lumaOf(sampleCleanArt(cuv + vec2(-texel.x, -texel.y)));
      float t  = lumaOf(sampleCleanArt(cuv + vec2( 0.0,     -texel.y)));
      float tr = lumaOf(sampleCleanArt(cuv + vec2( texel.x, -texel.y)));
      float l  = lumaOf(sampleCleanArt(cuv + vec2(-texel.x,  0.0    )));
      float r  = lumaOf(sampleCleanArt(cuv + vec2( texel.x,  0.0    )));
      float bl = lumaOf(sampleCleanArt(cuv + vec2(-texel.x,  texel.y)));
      float b  = lumaOf(sampleCleanArt(cuv + vec2( 0.0,      texel.y)));
      float br = lumaOf(sampleCleanArt(cuv + vec2( texel.x,  texel.y)));

      float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
      float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
      float edge = clamp(sqrt(gx * gx + gy * gy) * 1.65, 0.0, 1.0);

      // Deep Obsidian Cyan ('zen-obsidian.jpg')
      vec3 crushed = max(src - vec3(0.036, 0.044, 0.068), vec3(0.0)) * 1.18;
      float lum = lumaOf(crushed);
      float blueSat = clamp((src.b - src.r) * 1.75, 0.0, 1.0);
      float isCyanGlow = smoothstep(0.16, 0.58, blueSat) * smoothstep(0.06, 0.36, lum);

      vec2 headVec = (cuv - vec2(0.518, 0.39)) * vec2(artAspect, 1.0);
      float headProtect = 1.0 - smoothstep(0.16, 0.27, length(headVec));
      vec2 bustVec = (cuv - vec2(0.515, 0.56)) * vec2(artAspect * 0.92, 0.85);
      float bustKeep = 1.0 - smoothstep(0.28, 0.58, length(bustVec));
      float heroFocusMask = headProtect;

      vec3 armorCol = crushed * (0.35 + 0.78 * max(bustKeep, maxOrbMask)) + vec3(0.05, 0.22, 0.46) * edge * bustKeep * (0.72 + headBounce * 0.95);

      float effectiveOrbMask = maxOrbMask * (1.0 - headProtect * 0.88);
      armorCol *= mix(0.22, 1.0, max(bustKeep, effectiveOrbMask));

      float orbGain = mix(0.07, 1.85, smoothstep(0.03, 1.25, weightedEnergy));
      vec3 litOrbBoost = mix(vec3(0.01, 0.36, 1.48), vec3(0.24, 1.12, 1.65), smoothstep(0.28, 0.78, lum));
      vec3 orbCol = crushed * orbGain + litOrbBoost * isCyanGlow * smoothstep(0.22, 1.15, weightedEnergy) * 0.92;

      float headPulse = 0.94 + 0.12 * sin(uTime * 1.6) + uAvgEnergy * 0.22 + uHarmony * 0.28;
      vec3 heroCol = armorCol * mix(1.0, headPulse, headProtect * isCyanGlow);

      vec3 col = mix(heroCol, orbCol, effectiveOrbMask);
      col += vec3(0.08, 0.76, 1.55) * rippleSum;
      col += vec3(0.02, 0.38, 1.32) * orbHaloGlow;

      float outerVig = smoothstep(0.88, 0.28, length((cuv - vec2(0.50, 0.50)) * vec2(1.02, 1.08)));
      col *= mix(outerVig, 1.0, effectiveOrbMask * smoothstep(0.2, 0.8, weightedEnergy));

      // Sci-Fi Holographic Wireframe Materialization during 3.25s Opening Emergence (converges to 0 at uReveal = 1.0)
      if (uReveal < 0.999) {
        // Top-to-bottom laser scan sweep illuminates glowing electric-cyan Sobel blueprint edges first
        float scanFrontY = mix(-0.08, 1.12, smoothstep(0.02, 0.54, uReveal));
        float scannedMask = 1.0 - smoothstep(scanFrontY - 0.05, scanFrontY + 0.04, cuv.y);
        float scanLineGlow = exp(-pow((cuv.y - scanFrontY) / 0.016, 2.0)) * smoothstep(0.02, 0.09, uReveal) * (1.0 - smoothstep(0.46, 0.58, uReveal));

        // Expanding radial holographic shockwave originating from Zenyatta's brow/head core
        float headDist = length((cuv - vec2(0.518, 0.37)) * vec2(artAspect, 1.0));
        float waveR = mix(-0.04, 1.25, smoothstep(0.22, 0.84, uReveal));
        float solidMask = 1.0 - smoothstep(waveR - 0.16, waveR + 0.08, headDist);
        float waveEdge = exp(-pow((headDist - waveR) / 0.035, 2.0)) * smoothstep(0.20, 0.32, uReveal) * (1.0 - smoothstep(0.76, 0.94, uReveal));

        // Glowing holographic blueprint phase: peaks early after scan, dissolves completely as solid obsidian resolves
        float wireLife = smoothstep(0.03, 0.16, uReveal) * (1.0 - smoothstep(0.58, 0.94, uReveal));
        float structuralMask = max(bustKeep, maxOrbMask * 0.72);
        vec3 holoCyan = vec3(0.08, 0.96, 1.55) * (edge * 1.65 + isCyanGlow * 0.75) * structuralMask * scannedMask * wireLife;
        vec3 scanAccent = vec3(0.22, 1.15, 1.75) * (0.28 + edge * 2.2) * structuralMask * scanLineGlow;
        vec3 waveAccent = vec3(0.18, 1.08, 1.68) * (0.35 + edge * 1.85 + isCyanGlow * 0.9) * structuralMask * waveEdge;

        // Smoothly materialize solid obsidian body behind the expanding radial wave
        float solidReveal = mix(solidMask * 0.82, 1.0, smoothstep(0.62, 0.96, uReveal));
        col = col * solidReveal + holoCyan + scanAccent + waveAccent;
      }

      fragColor = vec4(col * inBounds, clamp(heroFocusMask * inBounds, 0.0, 1.0));
    }
  `;

  // PASS 2: Real-Time GPU Drifting Code-Sparks & Igniting Orb Embers
  const SPARK_VS = `#version 300 es
    precision highp float;

    layout(location = 0) in vec4 aSeed;

    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec2 uArtSize;
    uniform float uZoom;
    uniform float uCenterY;
    uniform int uOrbCount;
    uniform vec4 uOrbs[11];
    uniform float uOrbEnergy[11];
    uniform vec3 uAccent;
    uniform vec2 uParallax;
    uniform float uScrollOut;
    uniform float uReveal;

    out vec3 vCol;

    void main() {
      float screenAspect = uResolution.x / max(uResolution.y, 1.0);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

      vec2 clipPos;
      float sizePx;
      vec3 col = uAccent;

      if (aSeed.z >= 0.0) {
        int oi = int(aSeed.z) % max(uOrbCount, 1);
        float e = uOrbEnergy[oi];
        vec2 oc = uOrbs[oi].xy;
        float orad = uOrbs[oi].z;

        float life = fract(uTime * (0.22 + fract(aSeed.w * 7.3) * 0.20) + aSeed.w);
        float ang = aSeed.x * 3.14159265;
        float spread = orad * (0.35 + life * 1.35);

        vec2 artUV = oc + vec2(cos(ang) * spread / artAspect, sin(ang) * spread - life * 0.07);

        vec2 p = vec2(artUV.x - 0.5, (uCenterY - uScrollOut * 0.032) - artUV.y);
        if (screenAspect > artAspect) p.x /= (screenAspect / artAspect);
        else p.y /= (artAspect / screenAspect);
        p *= uZoom * (1.0 + uScrollOut * 0.085);
        p -= uParallax * 0.0032;
        p.y -= sin(uTime * 0.68) * 0.0022;

        clipPos = p * 2.0;
        float env = sin(life * 3.14159265);
        col = mix(uAccent * 0.75, vec3(0.92, 0.98, 1.0), env * 0.45) * (0.02 + smoothstep(0.2, 1.2, e) * 0.75) * env;
        sizePx = (1.5 + 2.3 * env) * (0.65 + 0.55 * clamp(e, 0.0, 1.2));
      } else {
        float speed = 0.022 + fract(aSeed.w * 3.7) * 0.036;
        float y = mod(aSeed.y + 1.0 + uTime * speed, 2.0) - 1.0;
        float x = aSeed.x + sin(uTime * 0.35 + aSeed.w * 6.283) * 0.028 - uParallax.x * 0.012;
        clipPos = vec2(x, y);
        float tw = 0.35 + 0.65 * sin(uTime * 1.5 + aSeed.w * 12.0);
        col = uAccent * 0.24 * tw;
        sizePx = 1.3 + 1.4 * fract(aSeed.w * 11.1);
      }

      gl_Position = vec4(clipPos, 0.0, 1.0);
      gl_PointSize = sizePx * max(1.0, min(uResolution.x, uResolution.y) / 900.0);
      vCol = col * smoothstep(0.15, 0.95, uReveal) * (1.0 - uScrollOut * 0.75);
    }
  `;

  const SPARK_FS = `#version 300 es
    precision highp float;
    in vec3 vCol;
    out vec4 fragColor;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d);
      if (r2 > 0.25) discard;
      fragColor = vec4(vCol * exp(-r2 * 14.0), 0.0);
    }
  `;

  // PASS 3: Separable Gaussian Bloom
  const BLUR_FS = `#version 300 es
    precision highp float;
    in vec2 vUV;
    uniform sampler2D uTex;
    uniform vec2 uDirection;
    out vec4 fragColor;
    void main() {
      vec3 sum = texture(uTex, vUV).rgb * 0.227027;
      sum += texture(uTex, vUV + uDirection * 1.384615).rgb * 0.316216;
      sum += texture(uTex, vUV - uDirection * 1.384615).rgb * 0.316216;
      sum += texture(uTex, vUV + uDirection * 3.230769).rgb * 0.070270;
      sum += texture(uTex, vUV - uDirection * 3.230769).rgb * 0.070270;
      fragColor = vec4(sum, 1.0);
    }
  `;

  // PASS 4: Ultra-High-Clarity ASCII Glyph-Field Post-Process
  const ASCII_FS = `#version 300 es
    precision highp float;

    in vec2 vUV;
    uniform sampler2D uSceneTex;
    uniform sampler2D uBloomTex;
    uniform sampler2D uFontAtlas;
    uniform vec2 uResolution;
    uniform vec2 uCellSize;
    uniform float uGlyphCount;
    uniform float uTime;
    uniform vec3 uBloomTint;
    uniform float uReveal;
    uniform float uScrollOut;

    out vec4 fragColor;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 cellIndex = floor(gl_FragCoord.xy / uCellSize);
      vec2 cellUV = fract(gl_FragCoord.xy / uCellSize);

      // Subtle sci-fi holographic horizontal signal slice jitter ONLY during mid-boot decode (0.0 at uReveal >= 0.78)
      float glitchPhase = smoothstep(0.06, 0.18, uReveal) * (1.0 - smoothstep(0.52, 0.78, uReveal));
      float bandId = floor(vUV.y * 44.0);
      float bandGate = step(0.84, hash21(vec2(bandId, floor(uTime * 16.0))));
      float glitchShiftX = (hash21(vec2(bandId + 13.7, floor(uTime * 22.0))) - 0.5) * 0.015 * bandGate * glitchPhase;
      vec2 sampleUV = clamp(vUV + vec2(glitchShiftX, 0.0), 0.001, 0.999);

      vec2 cellOriginUV = clamp((cellIndex * uCellSize) / uResolution + vec2(glitchShiftX, 0.0), 0.001, 0.999);
      vec2 cellSpanUV = uCellSize / uResolution;

      vec3 rawCell = (
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.25, 0.25)).rgb +
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.75, 0.25)).rgb +
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.25, 0.75)).rgb +
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.75, 0.75)).rgb
      ) * 0.25;

      vec4 crispSample = texture(uSceneTex, sampleUV);
      vec3 rawCrisp = crispSample.rgb;
      float heroFocus = crispSample.a;
      vec3 bloom = texture(uBloomTex, sampleUV).rgb;

      vec3 colCell = 1.0 - exp(-rawCell * 2.15);
      vec3 colCrisp = 1.0 - exp(-rawCrisp * 2.05);
      float luma = dot(colCell, vec3(0.2126, 0.7152, 0.0722));

      float vig = smoothstep(0.98, 0.14, length((vUV - 0.5) * vec2(1.12, 1.04)));
      vec3 obsidianBase = vec3(0.0235, 0.0314, 0.0510); // Exact #06080d seam match
      vec3 finalCol = vec3(0.014, 0.019, 0.031) * (0.45 + 0.55 * vig);

      float cellHash = hash21(cellIndex);

      // 3.25s Sci-Fi Holographic Opening Emergence Ritual (converges cleanly to 1.0)
      // 1) Top-to-bottom electric-cyan laser scanner sweep (vUV.y = 1 top -> 0 bottom)
      float scanLineY = mix(1.06, -0.06, smoothstep(0.02, 0.54, uReveal));
      float behindScan = smoothstep(scanLineY - 0.06, scanLineY + 0.04, vUV.y);
      float laserBeam = exp(-pow((vUV.y - scanLineY) / 0.0085, 2.0)) * smoothstep(0.01, 0.07, uReveal) * (1.0 - smoothstep(0.47, 0.58, uReveal));
      float laserEcho = exp(-pow((vUV.y - (scanLineY + 0.055)) / 0.018, 2.0)) * smoothstep(0.05, 0.14, uReveal) * (1.0 - smoothstep(0.48, 0.62, uReveal));

      // 2) Radial holographic decode shockwave expanding outward from Zenyatta's brow
      float screenAspect = uResolution.x / max(uResolution.y, 1.0);
      float radialDist = length((vUV - vec2(0.515, 0.60)) * vec2(screenAspect, 1.0));
      float decodeRadius = mix(-0.08, 1.15, smoothstep(0.22, 0.86, uReveal));
      float radialLock = 1.0 - smoothstep(decodeRadius - 0.14, decodeRadius + 0.10, radialDist + cellHash * 0.14);
      float ringPulse = exp(-pow((radialDist - decodeRadius) / 0.032, 2.0)) * smoothstep(0.20, 0.30, uReveal) * (1.0 - smoothstep(0.76, 0.94, uReveal));

      // Cell visibility wakes up softly behind the laser scan, then locks in solidly behind the radial wave
      float earlyHoloAppear = behindScan * smoothstep(cellHash * 0.24, cellHash * 0.24 + 0.14, uReveal * 1.45);
      float cellAppear = max(earlyHoloAppear * 0.85, radialLock);
      cellAppear = mix(cellAppear, 1.0, smoothstep(0.84, 0.99, uReveal));

      // Active cryptographic glyph-scramble energy along laser & expanding ring front
      float scrambleZone = clamp(ringPulse * 1.35 + laserBeam * 0.9 + earlyHoloAppear * (1.0 - radialLock) * 0.72, 0.0, 1.0) * (1.0 - smoothstep(0.80, 0.96, uReveal));

      // Scroll-linked cinematic dissolve: glyphs gracefully scatter as hero exits viewport
      float scrollFade = 1.0 - smoothstep(0.10, 0.98, uScrollOut);
      float scrollScatter = 1.0 - smoothstep(cellHash * 0.55, cellHash * 0.55 + 0.38, uScrollOut * 0.92);
      float presence = cellAppear * scrollScatter;

      // Ambient telemetry matrix crosshairs (brighter sci-fi grid wake-up during boot, settles calmly after)
      float bootGridBoost = (1.0 - smoothstep(0.62, 0.96, uReveal)) * smoothstep(0.0, 0.16, uReveal);
      if (mod(cellIndex.x, 24.0) < 0.5 && mod(cellIndex.y, 18.0) < 0.5) {
        vec2 tickUV = vec2((7.0 + cellUV.x) / uGlyphCount, 1.0 - cellUV.y);
        float tickMask = texture(uFontAtlas, tickUV).r;
        float tickWake = smoothstep(0.0, 0.18, uReveal + (1.0 - vUV.y) * 0.08);
        finalCol += uBloomTint * vec3(0.05, 0.14, 0.26) * (0.28 + 0.95 * bootGridBoost) * vig * tickMask * tickWake * scrollFade;
      }

      // Faint holographic telemetry laser beam & radial decode ring directly in glyph space
      if (uReveal < 0.98) {
        float beamGlyph = hash21(vec2(cellIndex.x, floor(uTime * 28.0))) * 0.45 + 0.55;
        vec2 beamAtlasUV = vec2((clamp(floor(beamGlyph * (uGlyphCount - 2.0)) + 1.0, 1.0, uGlyphCount - 1.0) + cellUV.x) / uGlyphCount, 1.0 - cellUV.y);
        float beamMask = texture(uFontAtlas, beamAtlasUV).r;
        finalCol += vec3(0.12, 0.92, 1.35) * (laserBeam * (0.34 + 0.58 * beamMask) + laserEcho * 0.14 * beamMask) * vig * scrollFade;
        finalCol += vec3(0.14, 0.94, 1.38) * ringPulse * (0.12 + 0.44 * beamMask) * vig * scrollFade;
      }

      if (luma > 0.014 && presence > 0.005) {
        float flicker = (luma > 0.58 && heroFocus < 0.35) ? (sin(floor(uTime * 9.0) * 1.7 + cellHash * 40.0) * 0.4) : 0.0;
        float cipherStep = hash21(cellIndex + vec2(floor(uTime * 22.0), 7.13));
        float revealDensity = mix(0.32, 1.0, smoothstep(0.08, 0.92, radialLock));
        float mapped = pow(clamp(luma * revealDensity, 0.0, 1.0), 0.76);
        float baseGlyphIdx = floor(mapped * (uGlyphCount - 1.0) + 0.5 + flicker);
        float cipherGlyphIdx = floor(2.0 + cipherStep * (uGlyphCount - 3.0));
        float glyphIdx = clamp(mix(baseGlyphIdx, cipherGlyphIdx, step(0.34, scrambleZone) * 0.85), 1.0, uGlyphCount - 1.0);

        vec2 atlasUV = vec2((glyphIdx + cellUV.x) / uGlyphCount, 1.0 - cellUV.y);
        float glyphMask = texture(uFontAtlas, atlasUV).r;

        vec3 chroma = colCell / max(luma, 0.001);
        vec3 glyphCol = chroma * pow(luma, 0.66) * glyphMask * 1.06;
        // Holographic electric-cyan phosphor boost while decoding
        glyphCol += vec3(0.16, 0.96, 1.45) * glyphMask * scrambleZone * 0.42 * smoothstep(0.03, 0.32, luma);

        // Hold back solid photorealistic crisp layer until the radial shockwave passes, then resolve crisply!
        float crispReveal = smoothstep(0.46, 0.96, uReveal) * mix(0.25, 1.0, radialLock) * (1.0 - uScrollOut * 0.88);
        float glyphWeight = mix(0.92, 0.56, heroFocus * crispReveal);
        float crispWeight = mix(0.38, 0.76, heroFocus) * crispReveal;
        vec3 combined = (glyphCol * glyphWeight + colCrisp * crispWeight) * presence;
        finalCol = max(finalCol, combined);
      } else if (presence > 0.005) {
        float crispReveal = smoothstep(0.48, 0.96, uReveal) * mix(0.25, 1.0, radialLock) * (1.0 - uScrollOut * 0.88);
        finalCol = max(finalCol, colCrisp * mix(0.28, 0.65, heroFocus) * crispReveal * presence);
      }

      vec3 bloomMapped = 1.0 - exp(-bloom * 2.0);
      float bloomAtten = mix(0.28, 0.10, heroFocus) * smoothstep(0.06, 0.88, uReveal) * scrollFade;
      finalCol += bloomMapped * uBloomTint * bloomAtten;

      // Seamless obsidian gradient at bottom edge bridging directly into the marquee below
      float bottomFade = smoothstep(0.0, 0.14, vUV.y);
      finalCol = mix(obsidianBase, finalCol, bottomFade);
      finalCol = mix(finalCol, vec3(0.031, 0.043, 0.063), uScrollOut * 0.72);

      fragColor = vec4(finalCol, 1.0);
    }
  `;

  function createEngine(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance'
    });
    if (!gl) return null;

    const hasFloatColor = Boolean(gl.getExtension('EXT_color_buffer_float'));
    const hasFloatLinear = Boolean(gl.getExtension('OES_texture_float_linear'));
    let useHalfFloat = hasFloatColor && hasFloatLinear;

    function compileShader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(s) || 'Shader error');
      }
      return s;
    }

    function createProgram(vs, fs) {
      const p = gl.createProgram();
      gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(p) || 'Link error');
      }
      return p;
    }

    function createFontAtlasTexture() {
      const tile = 48;
      const c = document.createElement('canvas');
      c.width = tile * GLYPH_COUNT;
      c.height = tile;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 33px ui-monospace, "SF Mono", "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < GLYPH_COUNT; i++) {
        ctx.fillText(GLYPHS[i], i * tile + tile * 0.5, tile * 0.54);
      }

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    function createEmptyTex() {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    function createRT(w, h, halfFloat) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D, 0,
        halfFloat ? gl.RGBA16F : gl.RGBA8,
        w, h, 0, gl.RGBA,
        halfFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
        null
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fbo, tex, w, h, complete };
    }

    function destroyRT(rt) {
      if (!rt) return;
      gl.deleteFramebuffer(rt.fbo);
      gl.deleteTexture(rt.tex);
    }

    const sceneProg = createProgram(QUAD_VS, SCENE_FS);
    const sparkProg = createProgram(SPARK_VS, SPARK_FS);
    const blurProg  = createProgram(QUAD_VS, BLUR_FS);
    const asciiProg = createProgram(QUAD_VS, ASCII_FS);

    const fontAtlasTex = createFontAtlasTexture();
    const quadVao = gl.createVertexArray();

    const SPARK_COUNT = 2400;
    const sparkData = new Float32Array(SPARK_COUNT * 4);
    const rng = mulberry32(8848);
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (i < 1650) {
        sparkData[i * 4]     = (rng() * 2 - 1);
        sparkData[i * 4 + 1] = (rng() * 2 - 1);
        sparkData[i * 4 + 2] = i % MAX_ORBS;
        sparkData[i * 4 + 3] = rng();
      } else {
        sparkData[i * 4]     = (rng() * 2 - 1);
        sparkData[i * 4 + 1] = (rng() * 2 - 1);
        sparkData[i * 4 + 2] = -1.0;
        sparkData[i * 4 + 3] = rng();
      }
    }
    const sparkVao = gl.createVertexArray();
    gl.bindVertexArray(sparkVao);
    const sparkBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sparkData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const art = { tex: createEmptyTex(), w: 1920, h: 1080, ready: false };
    const img = new Image();
    img.decoding = 'async';
    img.onload = function () {
      art.w = img.naturalWidth || 1920;
      art.h = img.naturalHeight || 1080;
      gl.bindTexture(gl.TEXTURE_2D, art.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      art.ready = true;
    };
    img.src = PRESET.src;

    const uS = {
      artTex: gl.getUniformLocation(sceneProg, 'uArtTex'),
      res: gl.getUniformLocation(sceneProg, 'uResolution'),
      artSize: gl.getUniformLocation(sceneProg, 'uArtSize'),
      time: gl.getUniformLocation(sceneProg, 'uTime'),
      zoom: gl.getUniformLocation(sceneProg, 'uZoom'),
      centerY: gl.getUniformLocation(sceneProg, 'uCenterY'),
      orbCount: gl.getUniformLocation(sceneProg, 'uOrbCount'),
      orbs: gl.getUniformLocation(sceneProg, 'uOrbs'),
      orbEnergy: gl.getUniformLocation(sceneProg, 'uOrbEnergy'),
      orbPulse: gl.getUniformLocation(sceneProg, 'uOrbPulse'),
      avgEnergy: gl.getUniformLocation(sceneProg, 'uAvgEnergy'),
      harmony: gl.getUniformLocation(sceneProg, 'uHarmony'),
      parallax: gl.getUniformLocation(sceneProg, 'uParallax'),
      scrollOut: gl.getUniformLocation(sceneProg, 'uScrollOut'),
      reveal: gl.getUniformLocation(sceneProg, 'uReveal')
    };
    const uSp = {
      time: gl.getUniformLocation(sparkProg, 'uTime'),
      res: gl.getUniformLocation(sparkProg, 'uResolution'),
      artSize: gl.getUniformLocation(sparkProg, 'uArtSize'),
      zoom: gl.getUniformLocation(sparkProg, 'uZoom'),
      centerY: gl.getUniformLocation(sparkProg, 'uCenterY'),
      orbCount: gl.getUniformLocation(sparkProg, 'uOrbCount'),
      orbs: gl.getUniformLocation(sparkProg, 'uOrbs'),
      orbEnergy: gl.getUniformLocation(sparkProg, 'uOrbEnergy'),
      accent: gl.getUniformLocation(sparkProg, 'uAccent'),
      parallax: gl.getUniformLocation(sparkProg, 'uParallax'),
      scrollOut: gl.getUniformLocation(sparkProg, 'uScrollOut'),
      reveal: gl.getUniformLocation(sparkProg, 'uReveal')
    };
    const uBlur = {
      tex: gl.getUniformLocation(blurProg, 'uTex'),
      dir: gl.getUniformLocation(blurProg, 'uDirection')
    };
    const uAscii = {
      sceneTex: gl.getUniformLocation(asciiProg, 'uSceneTex'),
      bloomTex: gl.getUniformLocation(asciiProg, 'uBloomTex'),
      fontAtlas: gl.getUniformLocation(asciiProg, 'uFontAtlas'),
      res: gl.getUniformLocation(asciiProg, 'uResolution'),
      cellSize: gl.getUniformLocation(asciiProg, 'uCellSize'),
      glyphCount: gl.getUniformLocation(asciiProg, 'uGlyphCount'),
      time: gl.getUniformLocation(asciiProg, 'uTime'),
      bloomTint: gl.getUniformLocation(asciiProg, 'uBloomTint'),
      reveal: gl.getUniformLocation(asciiProg, 'uReveal'),
      scrollOut: gl.getUniformLocation(asciiProg, 'uScrollOut')
    };

    const orbVec4Flat = new Float32Array(MAX_ORBS * 4);
    for (let i = 0; i < MAX_ORBS; i++) {
      const o = PRESET.orbs[i] || [0, 0, 0.05, 0];
      orbVec4Flat[i * 4]     = o[0];
      orbVec4Flat[i * 4 + 1] = o[1];
      orbVec4Flat[i * 4 + 2] = o[2];
      orbVec4Flat[i * 4 + 3] = o[3];
    }

    // Non-exclusive dual-channel orb energies: Auto sequential + User clicks coexist seamlessly!
    const autoEnergies = new Float32Array(MAX_ORBS);
    const userEnergies = new Float32Array(MAX_ORBS);
    const userLitFlags = new Uint8Array(MAX_ORBS);
    const orbEnergies  = new Float32Array(MAX_ORBS);
    const orbPulses    = new Float32Array(MAX_ORBS);
    const orbPulseAges = new Float32Array(MAX_ORBS);
    orbPulseAges.fill(99);

    const cycle = {
      phase: 'lighting',
      phaseTime: 0,
      lastAutoIdx: -1
    };

    const zenAudio = createZenAudio();
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const REVEAL_DURATION = 3.25; // 3.25s unhurried sci-fi holographic emergence ritual

    let sceneRT = null;
    let blurTempRT = null;
    let bloomRT = null;
    let dpr = 1;
    let running = false;
    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;
    let artReadyFrames = 0;
    let revealTime = reducedMotion ? REVEAL_DURATION : 0;
    let scrollOutTarget = 0;
    let scrollOutSmooth = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(1, Math.round((rect.width || window.innerWidth) * dpr));
      const ch = Math.max(1, Math.round((rect.height || window.innerHeight) * dpr));
      if (canvas.width === cw && canvas.height === ch && sceneRT) return;

      canvas.width = cw;
      canvas.height = ch;

      destroyRT(sceneRT);
      destroyRT(blurTempRT);
      destroyRT(bloomRT);

      const sw = Math.max(2, cw);
      const sh = Math.max(2, ch);
      const bw = Math.max(2, Math.floor(cw / 4));
      const bh = Math.max(2, Math.floor(ch / 4));

      sceneRT = createRT(sw, sh, useHalfFloat);
      if (!sceneRT.complete && useHalfFloat) {
        useHalfFloat = false;
        destroyRT(sceneRT);
        sceneRT = createRT(sw, sh, false);
      }
      blurTempRT = createRT(bw, bh, useHalfFloat);
      bloomRT = createRT(bw, bh, useHalfFloat);
    }

    function clientToArtUV(clientX, clientY, elapsed) {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const screenUVx = (clientX - rect.left) / w;
      const screenUVy = 1.0 - (clientY - rect.top) / h;

      const screenAspect = w / h;
      const artAspect = art.w / Math.max(1, art.h);

      const breathY = Math.sin(elapsed * 0.68) * 0.0022;
      const px = (screenUVx - 0.5) + smoothX * 0.0032;
      const py = (screenUVy - 0.5) + breathY + smoothY * 0.0032;

      let sx = px / PRESET.zoom;
      let sy = py / PRESET.zoom;

      if (screenAspect > artAspect) sx *= (screenAspect / artAspect);
      else sy *= (artAspect / screenAspect);

      return [sx + 0.5, PRESET.centerY - sy];
    }

    function findOrbAtClient(clientX, clientY) {
      const elapsed = (performance.now() - startTime) * 0.001;
      const [u, v] = clientToArtUV(clientX, clientY, elapsed);
      if (u < 0 || u > 1 || v < 0 || v > 1) return -1;

      const artAspect = art.w / Math.max(1, art.h);
      let best = -1;
      let bestDist = Infinity;

      for (let i = 0; i < PRESET.orbs.length; i++) {
        const o = PRESET.orbs[i];
        const d = Math.hypot((u - o[0]) * artAspect, v - o[1]);
        const hitR = o[2] * 1.25;
        if (d <= hitR && d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      return best;
    }

    function onPointerMove(e) {
      if (e.pointerType === 'touch') return;
      pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      const idx = findOrbAtClient(e.clientX, e.clientY);
      canvas.style.cursor = idx >= 0 ? 'pointer' : 'default';
    }

    // Non-exclusive user click-to-light with ethereal pentatonic singing-bowl resonance!
    function onCanvasClick(e) {
      const idx = findOrbAtClient(e.clientX, e.clientY);
      if (idx < 0) return;

      let turningOn = true;
      if (userLitFlags[idx] === 1 && cycle.phase !== 'ult') {
        userLitFlags[idx] = 0;
        turningOn = false;
      } else {
        userLitFlags[idx] = 1;
        orbPulseAges[idx] = 0;
        userEnergies[idx] = Math.max(userEnergies[idx], 1.28);
      }
      zenAudio.playOrbNote(idx, turningOn, PRESET.orbs[idx][0]);

      if (cycle.phase === 'lighting') {
        let allLit = true;
        for (let i = 0; i < PRESET.orbs.length; i++) {
          const isAutoLit = i <= cycle.lastAutoIdx;
          if (!isAutoLit && userLitFlags[i] === 0) {
            allLit = false;
            break;
          }
        }
        if (allLit) {
          cycle.phase = 'ult';
          cycle.phaseTime = 0;
          for (let i = 0; i < PRESET.orbs.length; i++) {
            orbPulseAges[i] = 0;
          }
          zenAudio.playHarmonyChord();
        }
      }
    }

    function setScrollProgress(p) {
      scrollOutTarget = Math.max(0, Math.min(1, Number(p) || 0));
    }

    function render(now) {
      if (!running) return;
      rafId = requestAnimationFrame(render);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const elapsed = (now - startTime) * 0.001;

      // Wait 2 painted frames after 1080p artwork decodes so user sees the entire 3.25s sci-fi ritual from frame 0
      if (art.ready) {
        if (artReadyFrames < 2) {
          artReadyFrames += 1;
        } else if (revealTime < REVEAL_DURATION) {
          revealTime = Math.min(REVEAL_DURATION, revealTime + dt);
        }
      }
      const rawReveal = Math.max(0, Math.min(1, revealTime / REVEAL_DURATION));
      const revealProgress = rawReveal;

      smoothX += (pointerX - smoothX) * Math.min(1, dt * 2.6);
      smoothY += (pointerY - smoothY) * Math.min(1, dt * 2.6);
      scrollOutSmooth += (scrollOutTarget - scrollOutSmooth) * Math.min(1, dt * 7.5);

      const orbCount = PRESET.orbs.length;
      const lightingTotalSec = orbCount * PRESET.orbStepSec;
      // Hold sequential orb lighting calmly until sci-fi emergence stabilizes (~82% reveal)
      if (rawReveal >= 0.82) {
        cycle.phaseTime += dt;
      }

      let fullHarmony = 0;

      if (cycle.phase === 'lighting') {
        const stepFloat = cycle.phaseTime / PRESET.orbStepSec;
        const activeIdx = cycle.phaseTime > 0.001 ? Math.min(orbCount - 1, Math.floor(stepFloat)) : -1;

        if (activeIdx !== cycle.lastAutoIdx && activeIdx >= 0 && activeIdx < orbCount) {
          orbPulseAges[activeIdx] = 0;
          cycle.lastAutoIdx = activeIdx;
        }

        let allCollectiveLit = cycle.phaseTime >= lightingTotalSec;
        if (!allCollectiveLit && activeIdx >= 0) {
          allCollectiveLit = true;
          for (let i = 0; i < orbCount; i++) {
            if (i > activeIdx && userLitFlags[i] === 0) {
              allCollectiveLit = false;
              break;
            }
          }
        }

        for (let i = 0; i < orbCount; i++) {
          let target = 0.04;
          if (i < activeIdx) {
            target = 0.94 + 0.14 * Math.sin(elapsed * 2.2 + i * 0.85);
          } else if (i === activeIdx) {
            const frac = Math.min(1, Math.max(0, stepFloat - activeIdx));
            const flare = Math.sin(Math.min(1, frac * 2.0) * Math.PI) * 0.42;
            target = 0.12 + 0.90 * Math.min(1, frac * 1.65) + flare;
          }
          autoEnergies[i] += (target - autoEnergies[i]) * Math.min(1, dt * 4.8);
        }

        if (allCollectiveLit) {
          cycle.phase = 'ult';
          cycle.phaseTime = 0;
          for (let i = 0; i < orbCount; i++) {
            orbPulseAges[i] = 0;
          }
          zenAudio.playHarmonyChord();
        }
      } else if (cycle.phase === 'ult') {
        // Hold all orbs in radiant harmony for exact 5.0 seconds
        fullHarmony = 0.85 + 0.25 * Math.sin(elapsed * 3.0);
        for (let i = 0; i < orbCount; i++) {
          const target = 1.06 + 0.16 * Math.sin(elapsed * 2.8 + i * 0.65);
          autoEnergies[i] += (target - autoEnergies[i]) * Math.min(1, dt * 5.2);
        }
        if (cycle.phaseTime >= PRESET.ultHoldSec) {
          cycle.phase = 'exhale';
          cycle.phaseTime = 0;
          userLitFlags.fill(0);
        }
      } else if (cycle.phase === 'exhale') {
        const p = Math.min(1, cycle.phaseTime / PRESET.exhaleSec);
        const fade = Math.pow(1.0 - p, 1.45);
        for (let i = 0; i < orbCount; i++) {
          const target = 0.04 + 0.98 * fade;
          autoEnergies[i] += (target - autoEnergies[i]) * Math.min(1, dt * 4.2);
        }
        if (cycle.phaseTime >= PRESET.exhaleSec) {
          cycle.phase = 'rest';
          cycle.phaseTime = 0;
          cycle.lastAutoIdx = -1;
        }
      } else {
        for (let i = 0; i < orbCount; i++) {
          autoEnergies[i] += (0.03 - autoEnergies[i]) * Math.min(1, dt * 3.5);
        }
        if (cycle.phaseTime >= PRESET.restSec) {
          cycle.phase = 'lighting';
          cycle.phaseTime = 0;
          cycle.lastAutoIdx = -1;
        }
      }

      let sumE = 0;
      for (let i = 0; i < orbCount; i++) {
        orbPulseAges[i] += dt;
        const userTarget = userLitFlags[i] ? (0.98 + 0.16 * Math.sin(elapsed * 2.8 + i)) : 0.0;
        const uRate = userTarget > userEnergies[i] ? 8.5 : 2.6;
        userEnergies[i] += (userTarget - userEnergies[i]) * Math.min(1, dt * uRate);

        orbEnergies[i] = Math.max(autoEnergies[i], userEnergies[i]);
        sumE += Math.min(1, orbEnergies[i]);

        const age = orbPulseAges[i];
        orbPulses[i] = age < 0.92 ? Math.pow(1.0 - age / 0.92, 1.8) : 0.0;
      }
      const avgEnergy = sumE / Math.max(1, orbCount);

      // --- PASS 1: 1080p Obsidian Zenyatta -> sceneRT ---
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneRT.fbo);
      gl.viewport(0, 0, sceneRT.w, sceneRT.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      gl.useProgram(sceneProg);
      gl.bindVertexArray(quadVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, art.tex);
      gl.uniform1i(uS.artTex, 0);

      gl.uniform2f(uS.res, sceneRT.w, sceneRT.h);
      gl.uniform2f(uS.artSize, art.w, art.h);
      gl.uniform1f(uS.time, elapsed);
      gl.uniform1f(uS.zoom, PRESET.zoom);
      gl.uniform1f(uS.centerY, PRESET.centerY);
      gl.uniform1i(uS.orbCount, orbCount);
      gl.uniform4fv(uS.orbs, orbVec4Flat);
      gl.uniform1fv(uS.orbEnergy, orbEnergies);
      gl.uniform1fv(uS.orbPulse, orbPulses);
      gl.uniform1f(uS.avgEnergy, avgEnergy);
      gl.uniform1f(uS.harmony, fullHarmony);
      gl.uniform2f(uS.parallax, smoothX, smoothY);
      gl.uniform1f(uS.scrollOut, scrollOutSmooth);
      gl.uniform1f(uS.reveal, revealProgress);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // --- PASS 2: Additive GPU Code Sparks & Orb Embers ---
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.useProgram(sparkProg);
      gl.bindVertexArray(sparkVao);
      gl.uniform1f(uSp.time, elapsed);
      gl.uniform2f(uSp.res, sceneRT.w, sceneRT.h);
      gl.uniform2f(uSp.artSize, art.w, art.h);
      gl.uniform1f(uSp.zoom, PRESET.zoom);
      gl.uniform1f(uSp.centerY, PRESET.centerY);
      gl.uniform1i(uSp.orbCount, orbCount);
      gl.uniform4fv(uSp.orbs, orbVec4Flat);
      gl.uniform1fv(uSp.orbEnergy, orbEnergies);
      gl.uniform3fv(uSp.accent, PRESET.accent);
      gl.uniform2f(uSp.parallax, smoothX, smoothY);
      gl.uniform1f(uSp.scrollOut, scrollOutSmooth);
      gl.uniform1f(uSp.reveal, revealProgress);
      gl.drawArrays(gl.POINTS, 0, SPARK_COUNT);
      gl.disable(gl.BLEND);

      // --- PASS 3: Separable Gaussian Bloom (1/4 resolution) ---
      gl.useProgram(blurProg);
      gl.bindVertexArray(quadVao);

      gl.bindFramebuffer(gl.FRAMEBUFFER, blurTempRT.fbo);
      gl.viewport(0, 0, blurTempRT.w, blurTempRT.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneRT.tex);
      gl.uniform1i(uBlur.tex, 0);
      gl.uniform2f(uBlur.dir, 1.55 / blurTempRT.w, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomRT.fbo);
      gl.viewport(0, 0, bloomRT.w, bloomRT.h);
      gl.bindTexture(gl.TEXTURE_2D, blurTempRT.tex);
      gl.uniform2f(uBlur.dir, 0.0, 1.55 / bloomRT.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // --- PASS 4: Ultra-High-Clarity Fine ASCII Glyph-Field Post-Process -> Screen ---
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);

      const cellW = Math.max(3, Math.round(3.8 * dpr));
      const cellH = Math.max(4, Math.round(5.0 * dpr));

      gl.useProgram(asciiProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneRT.tex);
      gl.uniform1i(uAscii.sceneTex, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bloomRT.tex);
      gl.uniform1i(uAscii.bloomTex, 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, fontAtlasTex);
      gl.uniform1i(uAscii.fontAtlas, 2);

      gl.uniform2f(uAscii.res, canvas.width, canvas.height);
      gl.uniform2f(uAscii.cellSize, cellW, cellH);
      gl.uniform1f(uAscii.glyphCount, GLYPH_COUNT);
      gl.uniform1f(uAscii.time, elapsed);
      gl.uniform3fv(uAscii.bloomTint, PRESET.bloomTint);
      gl.uniform1f(uAscii.reveal, revealProgress);
      gl.uniform1f(uAscii.scrollOut, scrollOutSmooth);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    let observer = null;

    function start() {
      resize();
      if (running) return;
      running = true;
      startTime = performance.now();
      lastTime = startTime;
      zenAudio.preloadAll();
      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      canvas.addEventListener('click', onCanvasClick);

      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => {
          const visible = entries[0] && entries[0].isIntersecting;
          if (visible && !running) {
            running = true;
            lastTime = performance.now();
            rafId = requestAnimationFrame(render);
          } else if (!visible && running) {
            running = false;
            cancelAnimationFrame(rafId);
          }
        }, { threshold: 0.02 });
        observer.observe(canvas);
      }

      rafId = requestAnimationFrame(render);
    }

    function destroy() {
      running = false;
      cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('click', onCanvasClick);
      zenAudio.close();
      destroyRT(sceneRT);
      destroyRT(blurTempRT);
      destroyRT(bloomRT);
    }

    return {
      start,
      destroy,
      setScrollProgress,
      setPreset: function () {},
      getPreset: () => PRESET.id
    };
  }

  let activeEngine = null;

  window.ZenyattaGlyphHero = {
    mount: function (canvas) {
      if (activeEngine) {
        activeEngine.destroy();
        activeEngine = null;
      }
      if (!canvas) return;
      activeEngine = createEngine(canvas);
      if (activeEngine) activeEngine.start();
    },
    setScrollProgress: function (p) {
      if (activeEngine) activeEngine.setScrollProgress(p);
    },
    setPreset: function () {},
    unmount: function () {
      if (activeEngine) {
        activeEngine.destroy();
        activeEngine = null;
      }
    }
  };
})();
