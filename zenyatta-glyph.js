/* ==========================================================================
   QILULU — WebGL2 High-Clarity ASCII Glyph-Field Zenyatta Hero (Interactive)
   Features:
     - Calm, near-stationary Zenyatta framing (minimal mouse sway)
     - High-clarity central figure isolation (crisp face, crown & armor in all modes)
     - Slow, unhurried sequential orb lighting (~2.1s per orb)
     - Independent slow organic drifting on the spectral rear arms (Modes 02 & 03)
     - Full-lit Transcendence Ultimate Front-Hand Gesture (holds 5.0s, then lowers & dims)
     - Non-exclusive user click-to-light orbs (coexists harmoniously with auto lighting!)
   ========================================================================== */
(function () {
  'use strict';

  const GLYPHS = ' .,:;-~=+*x#%@';
  const GLYPH_COUNT = GLYPHS.length;
  const MAX_ORBS = 11;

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

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const PRESETS = {
    obsidian: {
      id: 'obsidian',
      modeInt: 0,
      src: 'assets/zen-obsidian.jpg',
      orbStepSec: 2.0,     // Unhurried ~2.0s per orb
      ultHoldSec: 5.0,     // Exact 5.0s full-lit hold!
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
    },
    'transcendence-cyan': {
      id: 'transcendence-cyan',
      modeInt: 1,
      src: 'assets/zen-transcendence.jpg',
      orbStepSec: 2.1,     // Unhurried ~2.1s per orb (~16.8s for 8 orbs!)
      ultHoldSec: 5.0,     // Exact 5.0s Transcendence ultimate gesture hold!
      exhaleSec: 2.5,
      restSec: 1.0,
      zoom: 1.28,
      centerY: 0.415,
      accent: [0.14, 0.88, 1.0],
      bloomTint: [0.64, 0.90, 1.40],
      orbs: [
        [0.197, 0.728, 0.084, 1.05],
        [0.173, 0.466, 0.084, 1.05],
        [0.218, 0.214, 0.084, 1.05],
        [0.400, 0.072, 0.086, 1.05],
        [0.598, 0.072, 0.086, 1.05],
        [0.778, 0.214, 0.084, 1.05],
        [0.822, 0.470, 0.084, 1.05],
        [0.784, 0.722, 0.084, 1.05]
      ]
    },
    'transcendence-gold': {
      id: 'transcendence-gold',
      modeInt: 2,
      src: 'assets/zen-transcendence.jpg',
      orbStepSec: 2.1,
      ultHoldSec: 5.0,
      exhaleSec: 2.5,
      restSec: 1.0,
      zoom: 1.28,
      centerY: 0.415,
      accent: [1.0, 0.78, 0.28],
      bloomTint: [1.22, 0.95, 0.62],
      orbs: [
        [0.197, 0.728, 0.084, 1.05],
        [0.173, 0.466, 0.084, 1.05],
        [0.218, 0.214, 0.084, 1.05],
        [0.400, 0.072, 0.086, 1.05],
        [0.598, 0.072, 0.086, 1.05],
        [0.778, 0.214, 0.084, 1.05],
        [0.822, 0.470, 0.084, 1.05],
        [0.784, 0.722, 0.084, 1.05]
      ]
    }
  };

  /* ------------------------------------------------------------------------
     Offscreen 2D Canvas Renderer for Zenyatta's Articulated Forearms &
     Iconic Overwatch Transcendence "合十" Prayer Seal (Pinned to Exact
     1080p Real Elbow Joints, Isotropic 960x594 matching u:[0.30,0.70] v:[0.40,0.84],
     Composited into sceneRT BEFORE Bloom & ASCII!)
     ------------------------------------------------------------------------ */
  function createUltArmsLayer() {
    // Exact 1:1 isotropic aspect ratio matching (0.40 * 1920) : (0.44 * 1080) = 1.6162
    const W = 960, H = 594;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Convert art UV (u, v) directly into isotropic 960x594 pixel coordinates (zero stretch!)
    function uvToPx(u, v) {
      return [((u - 0.30) / 0.40) * W, ((v - 0.40) / 0.44) * H];
    }

    function drawArmoredForearm(x0, y0, x1, y1, w0, w1, pal) {
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const ux = dx / len, uy = dy / len;

      // Tight, refined dark occlusion backing strictly behind forearm bracer
      ctx.save();
      ctx.strokeStyle = 'rgba(2, 5, 14, 0.78)';
      ctx.lineWidth = (w0 + w1) * 1.24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();

      // Sleek tapered Omnic metallic forearm casing
      const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;
      ctx.beginPath();
      ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
      ctx.quadraticCurveTo(mx + nx * (w0 + w1) * 0.54, my + ny * (w0 + w1) * 0.54, x1 + nx * w1, y1 + ny * w1);
      ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
      ctx.quadraticCurveTo(mx - nx * (w0 + w1) * 0.50, my - ny * (w0 + w1) * 0.50, x0 - nx * w0, y0 - ny * w0);
      ctx.closePath();
      ctx.fillStyle = pal.armorDark;
      ctx.fill();
      ctx.strokeStyle = pal.edgeBright;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Armor plate bevel & glowing energy seam down forearm centerline
      ctx.beginPath();
      ctx.moveTo(lerp(x0, x1, 0.14), lerp(y0, y1, 0.14));
      ctx.lineTo(lerp(x0, x1, 0.84), lerp(y0, y1, 0.84));
      ctx.strokeStyle = pal.coreGlow;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Segmented Omnic cuff bands near elbow & wrist
      [0.24, 0.78].forEach(frac => {
        const cx = lerp(x0, x1, frac), cy = lerp(y0, y1, frac);
        const w = lerp(w0, w1, frac) * 0.92;
        ctx.beginPath();
        ctx.moveTo(cx + nx * w - ux * 2, cy + ny * w - uy * 2);
        ctx.lineTo(cx - nx * w + ux * 2, cy - ny * w + uy * 2);
        ctx.strokeStyle = pal.edgeBright;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      });
    }

    // Tall, graceful, unmistakable Overwatch Zenyatta "合十" Steepled Prayer Hand (profile half)
    function drawSteepledPrayerHand(side, wx, wy, pose, t, pal) {
      ctx.save();
      ctx.translate(wx, wy);
      // Sweeps gracefully from relaxed downward angle into crisp vertical pressed-palm Anjali Mudra!
      const rot = side * lerp(0.88, -0.02, pose);
      ctx.rotate(rot);

      // Sleek tight dark obsidian shadow silhouette behind hand so fingers pop in crisp 3D relief over bright chest!
      ctx.save();
      ctx.shadowColor = 'rgba(1, 4, 14, 0.96)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(-side * 4, 8);
      ctx.lineTo(side * 16, 4);
      ctx.quadraticCurveTo(side * 26, -22, side * 22, -50);
      ctx.quadraticCurveTo(side * 17, -82, side * 6, -112);
      ctx.lineTo(-side * 2, -116);
      ctx.lineTo(-side * 5, -42);
      ctx.closePath();
      ctx.fillStyle = 'rgba(1, 5, 14, 0.94)';
      ctx.fill();
      ctx.restore();

      // Sculpted angular Omnic back-of-hand armor shell (profile view, pressed flush on inner edge!)
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(-side * 1, 2);
      ctx.lineTo(side * 13, 0);
      ctx.quadraticCurveTo(side * 21, -18, side * 18, -42);
      ctx.lineTo(side * 3, -45);
      ctx.lineTo(-side * 1, -2);
      ctx.closePath();
      ctx.fillStyle = pal.armorDark;
      ctx.fill();
      ctx.strokeStyle = pal.coreGlow;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Inner mechanical plate bevel on back of palm
      ctx.beginPath();
      ctx.moveTo(side * 4, -9);
      ctx.lineTo(side * 13, -11);
      ctx.lineTo(side * 12, -35);
      ctx.lineTo(side * 4, -37);
      ctx.closePath();
      ctx.fillStyle = pal.armorMid;
      ctx.fill();

      // 4 Graceful Elongated Stepped Omnic Fingers tapering cleanly into a sculpted lotus-spire silhouette!
      const sway = Math.sin(t * 2.1 + side * 0.4) * 1.0 * pose;
      const fingers = [
        // Pinky (outermost, gracefully stepped lower)
        { x0: side * 17, y0: -38, x1: side * 21, y1: -56, x2: side * 13 + side * sway * 0.6, y2: -76, w: 3.3 },
        // Ring finger
        { x0: side * 13, y0: -41, x1: side * 16, y1: -66, x2: side * 8 + side * sway * 0.5,  y2: -94, w: 3.7 },
        // Middle finger (tallest graceful spire meeting at tip!)
        { x0: side * 7,  y0: -43, x1: side * 8,  y1: -76, x2: side * 2.5 + side * sway * 0.3, y2: -110, w: 4.0 },
        // Index finger (pressed flush along centerline seam)
        { x0: side * 2,  y0: -43, x1: side * 2.5,y1: -74, x2: side * 0.8,                    y2: -105, w: 3.8 }
      ];

      fingers.forEach(f => {
        // Outer luminous mechanical contour
        ctx.beginPath();
        ctx.moveTo(f.x0, f.y0);
        ctx.quadraticCurveTo(f.x1, f.y1, f.x2, f.y2);
        ctx.strokeStyle = pal.coreGlow;
        ctx.lineWidth = f.w + 2.6;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Deep dark sculpted Omnic finger core for razor-sharp readability
        ctx.beginPath();
        ctx.moveTo(f.x0, f.y0);
        ctx.quadraticCurveTo(f.x1, f.y1, f.x2, f.y2);
        ctx.strokeStyle = pal.armorDark;
        ctx.lineWidth = f.w * 0.92;
        ctx.stroke();

        // Crisp glowing knuckle joint accent
        ctx.beginPath();
        ctx.arc(f.x1, f.y1, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = pal.coreGlow;
        ctx.fill();
      });

      // Near-side articulated thumb resting serenely inward toward heart
      ctx.beginPath();
      ctx.moveTo(side * 11, -10);
      ctx.quadraticCurveTo(side * 15, -28, side * 7, -51);
      ctx.strokeStyle = pal.coreGlow;
      ctx.lineWidth = 5.6;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 11, -10);
      ctx.quadraticCurveTo(side * 15, -28, side * 7, -51);
      ctx.strokeStyle = pal.armorDark;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    function update(poseRaw, t, modeInt) {
      ctx.clearRect(0, 0, W, H);
      // Mode 0 ('01 曜石禅') is a close-up 3/4 bust portrait where arms are out of frame
      if (poseRaw <= 0.005 || modeInt === 0) return canvas;

      const pose = easeInOutCubic(clamp(poseRaw, 0, 1));
      const isGold = modeInt === 2;
      const pal = isGold
        ? {
            armorDark: 'rgba(38, 15, 2, 0.96)',
            armorMid: 'rgba(134, 72, 10, 0.96)',
            edgeBright: 'rgba(255, 222, 108, 1.0)',
            coreGlow: 'rgba(255, 250, 204, 1.0)',
            haloA: 'rgba(255, 226, 128, 0.72)',
            haloB: 'rgba(255, 138, 18, 0.28)',
            haloC: 'rgba(180, 62, 0, 0.0)'
          }
        : {
            armorDark: 'rgba(4, 16, 40, 0.96)',
            armorMid: 'rgba(14, 72, 154, 0.96)',
            edgeBright: 'rgba(116, 244, 255, 1.0)',
            coreGlow: 'rgba(228, 254, 255, 1.0)',
            haloA: 'rgba(128, 248, 255, 0.72)',
            haloB: 'rgba(0, 114, 255, 0.28)',
            haloC: 'rgba(0, 32, 140, 0.0)'
          };

      ctx.save();
      ctx.globalAlpha = clamp(pose * 1.18, 0, 1);

      // Exact center of Zenyatta's glowing sternum orb in zen-transcendence.jpg
      const [heartX, heartY] = uvToPx(0.500, 0.562);

      // 1. Delicate Rotating Sacred Overwatch Transcendence Lotus Mandala behind pressed hands
      if (pose > 0.22) {
        const mS = clamp((pose - 0.22) / 0.78, 0, 1);
        const pulse = 1.0 + 0.045 * Math.sin(t * 3.0);
        const rMax = 128 * mS * pulse;

        const g = ctx.createRadialGradient(heartX, heartY, 4, heartX, heartY, rMax);
        g.addColorStop(0.0, pal.haloA);
        g.addColorStop(0.42, pal.haloB);
        g.addColorStop(1.0, pal.haloC);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(heartX, heartY, rMax, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(heartX, heartY);
        ctx.strokeStyle = pal.edgeBright;
        ctx.globalAlpha = mS * 0.72;

        // Inner rotating sacred iris ring
        ctx.save();
        ctx.rotate(t * 0.34);
        ctx.lineWidth = 2.0;
        ctx.setLineDash([12, 9]);
        ctx.beginPath();
        ctx.arc(0, 0, 62 * mS * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Outer counter-rotating geometric seal + 8 delicate lotus rays
        ctx.save();
        ctx.rotate(-t * 0.42);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([22, 12]);
        ctx.beginPath();
        ctx.arc(0, 0, 92 * mS * pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.lineWidth = 1.3;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 34 * mS, Math.sin(a) * 34 * mS);
          ctx.lineTo(Math.cos(a) * 102 * mS * pulse, Math.sin(a) * 102 * mS * pulse);
          ctx.stroke();
        }
        ctx.restore();
        ctx.restore();
      }

      // 2. Articulated Forearms & "合十" Steepled Prayer Hands Pinned to Exact Real Elbows!
      //    Real elbows measured on zen-transcendence.jpg: (0.429, 0.649) & (0.571, 0.649)
      [-1, 1].forEach(side => {
        const [elbX, elbY] = uvToPx(0.500 + side * 0.071, 0.649);
        const [restWrX, restWrY] = uvToPx(0.500 + side * 0.105, 0.768);
        const [ultWrX, ultWrY]   = uvToPx(0.500 + side * 0.008, 0.614);

        // Natural elbow-hinge sweep arc as forearms raise & converge smoothly to chest center
        const arcOut = Math.sin(pose * Math.PI) * side * 26;
        const wrX = lerp(restWrX, ultWrX, pose) + arcOut;
        const wrY = lerp(restWrY, ultWrY, pose) + Math.sin(t * 1.8) * 1.8 * pose;

        ctx.save();
        ctx.shadowBlur = 0;

        // Compact metallic elbow ball bridging seamlessly onto Zenyatta's real 1080p upper arm
        ctx.beginPath();
        ctx.arc(elbX, elbY, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = pal.armorDark;
        ctx.fill();
        ctx.strokeStyle = pal.edgeBright;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Sleek tapered Omnic forearm from real elbow -> raised wrist
        drawArmoredForearm(elbX, elbY, wrX, wrY, 11.0, 7.6, pal);

        // Compact articulated wrist joint ring
        ctx.beginPath();
        ctx.arc(wrX, wrY, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = pal.armorDark;
        ctx.fill();
        ctx.strokeStyle = pal.coreGlow;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Graceful tall steepled prayer hand (pressed flush with twin hand at full Ult pose!)
        drawSteepledPrayerHand(side, wrX, wrY - 2, pose, t, pal);
        ctx.restore();
      });

      // 3. Crisp Luminous Energy Seam rising vertically between the two pressed palms at full seal!
      if (pose > 0.78) {
        const seamA = clamp((pose - 0.78) / 0.22, 0, 1);
        const [cx, cy] = uvToPx(0.500, 0.614);
        ctx.save();
        ctx.globalAlpha = seamA * (0.72 + 0.24 * Math.sin(t * 4.2));
        ctx.strokeStyle = pal.coreGlow;
        ctx.shadowColor = pal.edgeBright;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx, cy - 108);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      return canvas;
    }

    return { canvas, update, width: W, height: H };
  }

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

  // PASS 1: High-Clarity 1080p Artwork + Independent Slow-Drifting Rear Arms +
  //         Sharp Central Hero Relief + Non-Exclusive User/Auto Orb Lighting +
  //         Animated Front-Arm Ultimate Gesture Composite
  const SCENE_FS = `#version 300 es
    precision highp float;

    in vec2 vUV;
    uniform sampler2D uArtTex;
    uniform sampler2D uUltArmsTex;
    uniform vec2 uResolution;
    uniform vec2 uArtSize;
    uniform float uTime;
    uniform int uMode;
    uniform float uZoom;
    uniform float uCenterY;
    uniform int uOrbCount;
    uniform vec4 uOrbs[11];
    uniform float uOrbEnergy[11];
    uniform float uOrbPulse[11];
    uniform int uHoverOrb;
    uniform float uAvgEnergy;
    uniform float uHarmony;
    uniform float uUltPose;
    uniform vec2 uParallax;

    out vec4 fragColor;

    // Exact screen -> 1080p art UV mapping (kept rock-steady with minimal Zen parallax!)
    vec2 screenToArtUV(vec2 screenUV) {
      float screenAspect = uResolution.x / max(uResolution.y, 1.0);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

      // Ultra-calm subtle Zen breath & minimal parallax so Zenyatta stays rock-steady
      float breathY = sin(uTime * 0.68) * 0.0022;
      vec2 p = screenUV - 0.5;
      p.y += breathY;
      p += uParallax * 0.0032;

      vec2 scaled = p / uZoom;
      if (screenAspect > artAspect) {
        scaled.x *= (screenAspect / artAspect);
      } else {
        scaled.y *= (artAspect / screenAspect);
      }
      return vec2(scaled.x + 0.5, uCenterY - scaled.y);
    }

    float lumaOf(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    float sdSegment(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
      return length(pa - ba * h);
    }

    void main() {
      vec2 uv = screenToArtUV(vUV);

      float edgeX = smoothstep(0.01, 0.14, uv.x) * smoothstep(0.99, 0.86, uv.x);
      float topFeather = (uMode == 0) ? smoothstep(0.005, 0.11, uv.y) : smoothstep(0.002, 0.045, uv.y);
      float botFeather = (uMode == 0) ? smoothstep(0.995, 0.89, uv.y) : smoothstep(0.84, 0.66, uv.y);
      float inBounds = edgeX * topFeather * botFeather;

      if (inBounds <= 0.001) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      vec2 cuv = clamp(uv, 0.001, 0.999);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

      // Compute exact orb masks BEFORE sampling so rear-arm sway NEVER distorts any orb!
      float maxOrbMask = 0.0;
      float weightedEnergy = 0.0;
      float rippleSum = 0.0;
      float orbHaloGlow = 0.0;
      float hoverRingSum = 0.0;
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

        // Crisp expanding shockwave energy ring on ignition or user click
        if (pulse > 0.01) {
          float progress = 1.0 - pulse;
          float waveR = radAdj * (0.38 + progress * 1.65);
          float ring = exp(-pow((dist - waveR) / (radAdj * 0.12), 2.0));
          rippleSum += ring * pulse * pulse * 1.48;
        }

        // Subtle interactive hover indicator ring when user hovers near an orb
        if (i == uHoverOrb) {
          float hRing = exp(-pow((dist - radAdj * 0.86) / (radAdj * 0.075), 2.0));
          hoverRingSum += hRing * 0.85;
        }

        float halo = exp(-pow(dist / (radAdj * 1.22), 2.0));
        orbHaloGlow += halo * smoothstep(0.28, 1.15, e) * 0.46;
        headBounce += (e / (1.0 + dist * dist * 7.2)) * 0.22;
      }

      // ----------------------------------------------------------------------
      // SLOW INDEPENDENT RANDOM-FEELING DRIFT ON REAR SPECTRAL ARMS (MODES 1 & 2)
      // Central Zenyatta head/torso & outer orbs remain 100% locked and distortion-free!
      // ----------------------------------------------------------------------
      vec2 sampleUV = cuv;
      float armShimmer = 1.0;
      if (uMode != 0) {
        vec2 armRel = (cuv - vec2(0.498, 0.47)) * vec2(artAspect, 1.0);
        float armDist = length(armRel);
        float armAng = atan(armRel.y, armRel.x);

        // Strictly zero on central torso/head (|x - 0.50| < 0.088) AND zero on outer orbs!
        float outsideBody = smoothstep(0.082, 0.145, abs(cuv.x - 0.498));
        float radialArmBand = smoothstep(0.11, 0.22, armDist) * (1.0 - smoothstep(0.36, 0.46, armDist));
        // Only above waist where the 8 spectral arms radiate outward
        float upperZone = smoothstep(0.74, 0.56, cuv.y) * smoothstep(0.06, 0.18, cuv.y);
        float armZoneMask = outsideBody * radialArmBand * upperZone * (1.0 - maxOrbMask);

        if (armZoneMask > 0.002) {
          // Multi-harmonic irrational slow waves give each arm its own organic slow float!
          float sideSign = (cuv.x >= 0.498) ? 1.0 : -1.0;
          float waveA = sin(uTime * 0.43 + armAng * 3.7 + sideSign * 1.1);
          float waveB = sin(uTime * 0.67 - armAng * 6.3 + 2.4);
          float waveC = cos(uTime * 0.29 + armAng * 9.1 - sideSign * 0.8);
          float swayAmt = (waveA * 0.55 + waveB * 0.30 + waveC * 0.15) * armZoneMask;

          // Tangential flutter perpendicular to radial arm direction + tiny radial breath
          vec2 tangDir = normalize(vec2(-armRel.y, armRel.x) + vec2(0.0001));
          vec2 radDir  = normalize(armRel + vec2(0.0001));
          float radialFlutter = sin(uTime * 0.52 + armAng * 5.2 + 0.7) * armZoneMask;

          vec2 disp = (tangDir * swayAmt * 0.0155 + radDir * radialFlutter * 0.0055);
          disp.x /= artAspect;
          sampleUV = clamp(cuv + disp, 0.001, 0.999);
          armShimmer = 0.88 + 0.22 * (0.5 + 0.5 * sin(uTime * 0.85 + armAng * 4.5));
        }
      }

      vec3 src = texture(uArtTex, sampleUV).rgb;

      // High-precision Sobel edge detection on 1080p artwork
      vec2 texel = 1.0 / uArtSize;
      float tl = lumaOf(texture(uArtTex, clamp(sampleUV + vec2(-texel.x, -texel.y), 0.0, 1.0)).rgb);
      float t  = lumaOf(texture(uArtTex, clamp(sampleUV + vec2( 0.0,     -texel.y), 0.0, 1.0)).rgb);
      float tr = lumaOf(texture(uArtTex, clamp(sampleUV + vec2( texel.x, -texel.y), 0.0, 1.0)).rgb);
      float l  = lumaOf(texture(uArtTex, clamp(sampleUV + vec2(-texel.x,  0.0    ), 0.0, 1.0)).rgb);
      float r  = lumaOf(texture(uArtTex, clamp(sampleUV + vec2( texel.x,  0.0    ), 0.0, 1.0)).rgb);
      float bl = lumaOf(texture(uArtTex, clamp(sampleUV + vec2(-texel.x,  texel.y), 0.0, 1.0)).rgb);
      float b  = lumaOf(texture(uArtTex, clamp(sampleUV + vec2( 0.0,      texel.y), 0.0, 1.0)).rgb);
      float br = lumaOf(texture(uArtTex, clamp(sampleUV + vec2( texel.x,  texel.y), 0.0, 1.0)).rgb);

      float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
      float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
      float edge = clamp(sqrt(gx * gx + gy * gy) * 1.65, 0.0, 1.0);

      vec3 col = vec3(0.0);
      float heroFocusMask = 0.0;

      if (uMode == 0) {
        // ------------------------------------------------------------------
        // MODE 0: OBSIDIAN CYAN ('zen-obsidian.jpg')
        // ------------------------------------------------------------------
        vec3 crushed = max(src - vec3(0.036, 0.044, 0.068), vec3(0.0)) * 1.18;
        float lum = lumaOf(crushed);
        float blueSat = clamp((src.b - src.r) * 1.75, 0.0, 1.0);
        float isCyanGlow = smoothstep(0.16, 0.58, blueSat) * smoothstep(0.06, 0.36, lum);

        vec2 headVec = (cuv - vec2(0.518, 0.39)) * vec2(artAspect, 1.0);
        float headProtect = 1.0 - smoothstep(0.16, 0.27, length(headVec));
        vec2 bustVec = (cuv - vec2(0.515, 0.56)) * vec2(artAspect * 0.92, 0.85);
        float bustKeep = 1.0 - smoothstep(0.28, 0.58, length(bustVec));
        heroFocusMask = headProtect;

        vec3 armorCol = crushed * (0.35 + 0.78 * max(bustKeep, maxOrbMask)) + vec3(0.05, 0.22, 0.46) * edge * bustKeep * (0.72 + headBounce * 0.95);

        float effectiveOrbMask = maxOrbMask * (1.0 - headProtect * 0.88);
        armorCol *= mix(0.22, 1.0, max(bustKeep, effectiveOrbMask));

        float orbGain = mix(0.07, 1.85, smoothstep(0.03, 1.25, weightedEnergy));
        vec3 litOrbBoost = mix(vec3(0.01, 0.36, 1.48), vec3(0.24, 1.12, 1.65), smoothstep(0.28, 0.78, lum));
        vec3 orbCol = crushed * orbGain + litOrbBoost * isCyanGlow * smoothstep(0.22, 1.15, weightedEnergy) * 0.92;

        float headPulse = 0.94 + 0.12 * sin(uTime * 1.6) + uAvgEnergy * 0.22 + uHarmony * 0.28;
        vec3 heroCol = armorCol * mix(1.0, headPulse, headProtect * isCyanGlow);

        col = mix(heroCol, orbCol, effectiveOrbMask);
        col += vec3(0.08, 0.76, 1.55) * (rippleSum + hoverRingSum * 0.7);
        col += vec3(0.02, 0.38, 1.32) * orbHaloGlow;

        float outerVig = smoothstep(0.88, 0.28, length((cuv - vec2(0.50, 0.50)) * vec2(1.02, 1.08)));
        col *= mix(outerVig, 1.0, effectiveOrbMask * smoothstep(0.2, 0.8, weightedEnergy));
      } else {
        // ------------------------------------------------------------------
        // MODE 1 (COBALT/CYAN) & MODE 2 (SACRED GOLD): HIGH-CLARITY TRANSCENDENCE
        // ------------------------------------------------------------------
        float lum = lumaOf(src);
        vec2 cVec = (cuv - vec2(0.498, 0.49)) * vec2(artAspect, 1.0);
        float cDist = length(cVec);

        float ellipDist = length((cuv - vec2(0.50, 0.44)) * vec2(2.02, 2.02));
        float mandalaFade = 1.0 - smoothstep(0.76, 1.02, ellipDist);
        float regionKeep = max(mandalaFade, maxOrbMask * smoothstep(0.16, 0.92, weightedEnergy) * 0.96);

        // CRISP FIGURE-GROUND SEPARATION: isolate Zenyatta's central body & head from the bright Enso circle!
        vec2 heroEl = vec2((cuv.x - 0.498) / 0.115, (cuv.y - 0.515) / 0.245);
        heroFocusMask = 1.0 - smoothstep(0.68, 1.12, length(heroEl));

        // Subdue bright Enso ring wash behind him so Zenyatta pops forward with crystal clarity!
        float ensoBand = exp(-pow((cDist - 0.31) / 0.13, 2.0)) * (1.0 - heroFocusMask) * (1.0 - maxOrbMask);
        float bgDampen = mix(1.0, 0.54, ensoBand);

        // Tight slender capsule SDF erasing ONLY the resting lower forearms below real elbows while Ult arms raise!
        vec2 pA = vec2(cuv.x * artAspect, cuv.y);
        float dForeL = sdSegment(pA, vec2(0.424 * artAspect, 0.668), vec2(0.386 * artAspect, 0.798));
        float dForeR = sdSegment(pA, vec2(0.576 * artAspect, 0.668), vec2(0.614 * artAspect, 0.798));
        float restingForearms = max(
          1.0 - smoothstep(0.015, 0.032, dForeL),
          1.0 - smoothstep(0.015, 0.032, dForeR)
        );
        float restFade = 1.0 - restingForearms * uUltPose * 0.82;

        // High-contrast crisp shading on Zenyatta's body + sharp Sobel armor/facial linework!
        float cleanLum = smoothstep(0.16, 0.94, lum);
        float bodyContrast = pow(cleanLum, 1.48) * 0.74 + edge * 0.92;
        float outerVal = (pow(cleanLum, 1.18) * 0.68 + edge * 0.46) * bgDampen * armShimmer;
        float baseRelief = mix(outerVal, bodyContrast, heroFocusMask) * restFade;

        float orbGain = mix(0.07, 1.82, smoothstep(0.03, 1.25, weightedEnergy));
        float bodyPulse = 0.88 + 0.14 * uAvgEnergy + 0.22 * uHarmony;

        float lumMod = baseRelief * mix(bodyPulse, orbGain, maxOrbMask) * regionKeep;

        if (uMode == 1) {
          // Deep Obsidian -> Royal Cobalt -> Electric Cyan -> Razor Ice-White Highlights on Zenyatta!
          vec3 deepBlue   = vec3(0.01, 0.09, 0.40);
          vec3 royalBlue  = vec3(0.02, 0.40, 1.28);
          vec3 neonCyan   = vec3(0.16, 0.96, 1.54);
          vec3 iceWhite   = vec3(0.84, 1.42, 1.68);

          vec3 graded = mix(deepBlue, royalBlue, smoothstep(0.04, 0.38, lumMod));
          graded = mix(graded, neonCyan, smoothstep(0.36, 0.76, lumMod));
          graded = mix(graded, iceWhite, smoothstep(0.76, 1.24, lumMod));
          col = graded * smoothstep(0.025, 0.14, lumMod);

          // High-clarity crisp silver-cyan linework strictly on Zenyatta's head, face, crown & chest!
          col += vec3(0.52, 1.18, 1.58) * edge * heroFocusMask * restFade * 0.62;
          col += vec3(0.10, 0.80, 1.58) * (rippleSum + hoverRingSum * 0.75);
          col += vec3(0.02, 0.38, 1.32) * orbHaloGlow;
        } else {
          vec3 deepAmber  = vec3(0.26, 0.07, 0.01);
          vec3 goldMid    = vec3(1.10, 0.50, 0.06);
          vec3 brightGold = vec3(1.42, 1.10, 0.30);
          vec3 whiteGold  = vec3(1.65, 1.56, 1.18);

          vec3 graded = mix(deepAmber, goldMid, smoothstep(0.04, 0.38, lumMod));
          graded = mix(graded, brightGold, smoothstep(0.36, 0.76, lumMod));
          graded = mix(graded, whiteGold, smoothstep(0.76, 1.24, lumMod));
          col = graded * smoothstep(0.025, 0.14, lumMod);

          col += vec3(1.55, 1.26, 0.62) * edge * heroFocusMask * restFade * 0.56;
          col += vec3(1.52, 1.16, 0.44) * (rippleSum + hoverRingSum * 0.75);
          col += vec3(1.08, 0.56, 0.08) * orbHaloGlow;
        }
      }

      // ----------------------------------------------------------------------
      // COMPOSITE ANIMATED FRONT-ARM TRANSCENDENCE ULTIMATE GESTURE (BEFORE BLOOM & ASCII!)
      // ----------------------------------------------------------------------
      if (uUltPose > 0.005 && uMode != 0) {
        // Map centered elbow-to-heart box (art UV x: 0.30..0.70, y: 0.40..0.84) to isotropic 960x594 ult-arms texture
        vec2 ultUV = vec2((cuv.x - 0.30) / 0.40, (cuv.y - 0.40) / 0.44);
        if (ultUV.x > 0.0 && ultUV.x < 1.0 && ultUV.y > 0.0 && ultUV.y < 1.0) {
          vec4 armsSample = texture(uUltArmsTex, ultUV);
          col = mix(col, armsSample.rgb * 1.18, armsSample.a * 0.97);
          heroFocusMask = max(heroFocusMask, armsSample.a * 0.95);
        }
      }

      // Pack heroFocusMask into alpha channel so ASCII_FS gives Zenyatta's body extra razor clarity!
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

        vec2 p = vec2(artUV.x - 0.5, uCenterY - artUV.y);
        if (screenAspect > artAspect) p.x /= (screenAspect / artAspect);
        else p.y /= (artAspect / screenAspect);
        p *= uZoom;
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
      vCol = col;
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
  //         Uses sceneTex.a (heroFocusMask) to keep Zenyatta's central body & face
  //         RAZOR-SHARP while preserving lush glowing code glyphs across the entire scene!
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

    out vec4 fragColor;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 cellIndex = floor(gl_FragCoord.xy / uCellSize);
      vec2 cellUV = fract(gl_FragCoord.xy / uCellSize);

      vec2 cellOriginUV = (cellIndex * uCellSize) / uResolution;
      vec2 cellSpanUV = uCellSize / uResolution;

      vec3 rawCell = (
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.25, 0.25)).rgb +
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.75, 0.25)).rgb +
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.25, 0.75)).rgb +
        texture(uSceneTex, cellOriginUV + cellSpanUV * vec2(0.75, 0.75)).rgb
      ) * 0.25;

      vec4 crispSample = texture(uSceneTex, vUV);
      vec3 rawCrisp = crispSample.rgb;
      float heroFocus = crispSample.a; // 1.0 on Zenyatta's central face/torso/ult-hands!
      vec3 bloom = texture(uBloomTex, vUV).rgb;

      vec3 colCell = 1.0 - exp(-rawCell * 2.15);
      vec3 colCrisp = 1.0 - exp(-rawCrisp * 2.05);
      float luma = dot(colCell, vec3(0.2126, 0.7152, 0.0722));

      float vig = smoothstep(0.98, 0.14, length((vUV - 0.5) * vec2(1.12, 1.04)));
      vec3 finalCol = vec3(0.013, 0.016, 0.025) * (0.45 + 0.55 * vig);

      if (mod(cellIndex.x, 24.0) < 0.5 && mod(cellIndex.y, 18.0) < 0.5) {
        vec2 tickUV = vec2((7.0 + cellUV.x) / uGlyphCount, 1.0 - cellUV.y);
        float tickMask = texture(uFontAtlas, tickUV).r;
        finalCol += uBloomTint * vec3(0.04, 0.10, 0.20) * 0.28 * vig * tickMask;
      }

      if (luma > 0.014) {
        float flicker = (luma > 0.58 && heroFocus < 0.35) ? (sin(floor(uTime * 9.0) * 1.7 + hash21(cellIndex) * 40.0) * 0.4) : 0.0;
        float mapped = pow(clamp(luma, 0.0, 1.0), 0.76);
        float glyphIdx = clamp(floor(mapped * (uGlyphCount - 1.0) + 0.5 + flicker), 1.0, uGlyphCount - 1.0);
        vec2 atlasUV = vec2((glyphIdx + cellUV.x) / uGlyphCount, 1.0 - cellUV.y);
        float glyphMask = texture(uFontAtlas, atlasUV).r;

        vec3 chroma = colCell / max(luma, 0.001);
        vec3 glyphCol = chroma * pow(luma, 0.66) * glyphMask * 1.06;

        // On Zenyatta's central body & face (heroFocus -> 1.0): boost crisp 1080p detail to 72%
        // while keeping fine monospace code glyphs visible across the armor & surrounding halo!
        float glyphWeight = mix(0.88, 0.56, heroFocus);
        float crispWeight = mix(0.38, 0.76, heroFocus);
        vec3 combined = glyphCol * glyphWeight + colCrisp * crispWeight;
        finalCol = max(finalCol, combined);
      } else {
        finalCol = max(finalCol, colCrisp * mix(0.28, 0.65, heroFocus));
      }

      // Reduce haze/bloom strictly over Zenyatta's central face/torso so he stays razor-sharp!
      vec3 bloomMapped = 1.0 - exp(-bloom * 2.0);
      float bloomAtten = mix(0.28, 0.10, heroFocus);
      finalCol += bloomMapped * uBloomTint * bloomAtten;

      float bottomFade = smoothstep(0.0, 0.09, vUV.y);
      finalCol = mix(vec3(0.020, 0.024, 0.034), finalCol, 0.25 + 0.75 * bottomFade);

      fragColor = vec4(finalCol, 1.0);
    }
  `;

  function createEngine(canvas, initialPresetId) {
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
    const ultArmsLayer = createUltArmsLayer();
    const ultArmsTex   = createEmptyTex();
    const quadVao      = gl.createVertexArray();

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

    const textures = {};
    function getArtTexture(src) {
      if (textures[src]) return textures[src];
      const entry = { tex: createEmptyTex(), w: 1920, h: 1080, ready: false };
      textures[src] = entry;
      const img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        entry.w = img.naturalWidth || 1920;
        entry.h = img.naturalHeight || 1080;
        gl.bindTexture(gl.TEXTURE_2D, entry.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        entry.ready = true;
      };
      img.src = src;
      return entry;
    }
    getArtTexture(PRESETS.obsidian.src);
    getArtTexture(PRESETS['transcendence-cyan'].src);

    const uS = {
      artTex: gl.getUniformLocation(sceneProg, 'uArtTex'),
      ultArmsTex: gl.getUniformLocation(sceneProg, 'uUltArmsTex'),
      res: gl.getUniformLocation(sceneProg, 'uResolution'),
      artSize: gl.getUniformLocation(sceneProg, 'uArtSize'),
      time: gl.getUniformLocation(sceneProg, 'uTime'),
      mode: gl.getUniformLocation(sceneProg, 'uMode'),
      zoom: gl.getUniformLocation(sceneProg, 'uZoom'),
      centerY: gl.getUniformLocation(sceneProg, 'uCenterY'),
      orbCount: gl.getUniformLocation(sceneProg, 'uOrbCount'),
      orbs: gl.getUniformLocation(sceneProg, 'uOrbs'),
      orbEnergy: gl.getUniformLocation(sceneProg, 'uOrbEnergy'),
      orbPulse: gl.getUniformLocation(sceneProg, 'uOrbPulse'),
      hoverOrb: gl.getUniformLocation(sceneProg, 'uHoverOrb'),
      avgEnergy: gl.getUniformLocation(sceneProg, 'uAvgEnergy'),
      harmony: gl.getUniformLocation(sceneProg, 'uHarmony'),
      ultPose: gl.getUniformLocation(sceneProg, 'uUltPose'),
      parallax: gl.getUniformLocation(sceneProg, 'uParallax')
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
      parallax: gl.getUniformLocation(sparkProg, 'uParallax')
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
      bloomTint: gl.getUniformLocation(asciiProg, 'uBloomTint')
    };

    let preset = PRESETS[initialPresetId] || PRESETS.obsidian;
    let sceneRT = null;
    let blurTempRT = null;
    let bloomRT = null;
    let dpr = 1;
    let cssW = 1, cssH = 1;

    const orbVec4Flat  = new Float32Array(MAX_ORBS * 4);
    const autoEnergies = new Float32Array(MAX_ORBS);
    const userEnergies = new Float32Array(MAX_ORBS);
    const userLitFlags = new Uint8Array(MAX_ORBS);
    const orbEnergies  = new Float32Array(MAX_ORBS);
    const orbPulseAges = new Float32Array(MAX_ORBS).fill(99);
    const orbPulses    = new Float32Array(MAX_ORBS);

    // State machine for slow sequential lighting + EXACT 5.0s Transcendence Ult Pose!
    // Phases: 'lighting' (slow 1-by-1) -> 'ult' (all lit + hands raised 5.0s!) -> 'exhale' (dim + lower hands) -> 'rest'
    const cycle = {
      phase: 'lighting',
      phaseTime: 0,
      lastAutoIdx: -1,
      ultPose: 0
    };

    function resetCycle() {
      orbVec4Flat.fill(0);
      preset.orbs.forEach((o, i) => {
        orbVec4Flat[i * 4]     = o[0];
        orbVec4Flat[i * 4 + 1] = o[1];
        orbVec4Flat[i * 4 + 2] = o[2];
        orbVec4Flat[i * 4 + 3] = o[3];
      });
      autoEnergies.fill(0.03);
      userEnergies.fill(0.0);
      userLitFlags.fill(0);
      orbEnergies.fill(0.03);
      orbPulseAges.fill(99);
      orbPulses.fill(0);
      cycle.phase = 'lighting';
      cycle.phaseTime = 0;
      cycle.lastAutoIdx = -1;
      cycle.ultPose = 0;
    }
    resetCycle();

    function resize() {
      const rect = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = Math.max(1, Math.round(rect.width || window.innerWidth));
      cssH = Math.max(1, Math.round(rect.height || window.innerHeight));

      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);

      destroyRT(sceneRT);
      destroyRT(blurTempRT);
      destroyRT(bloomRT);

      const w = canvas.width;
      const h = canvas.height;
      const bw = Math.max(2, Math.floor(w / 4));
      const bh = Math.max(2, Math.floor(h / 4));

      sceneRT = createRT(w, h, useHalfFloat);
      if (!sceneRT.complete) {
        useHalfFloat = false;
        destroyRT(sceneRT);
        sceneRT = createRT(w, h, false);
      }
      blurTempRT = createRT(bw, bh, useHalfFloat);
      bloomRT = createRT(bw, bh, useHalfFloat);
    }

    let running = false;
    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;
    let pointerX = 0, pointerY = 0;
    let smoothX = 0, smoothY = 0;
    let hoverOrbIdx = -1;

    // Exact JS mirror of GLSL screenToArtUV so orb hover & click hit-testing is pixel-accurate!
    function clientToArtUV(clientX, clientY, elapsed) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return [-1, -1];
      const screenU = (clientX - rect.left) / rect.width;
      const screenV = 1.0 - (clientY - rect.top) / rect.height; // WebGL bottom-up vUV

      const art = getArtTexture(preset.src);
      const screenAspect = rect.width / Math.max(1, rect.height);
      const artAspect = art.w / Math.max(1, art.h);

      let px = screenU - 0.5 + smoothX * 0.0032;
      let py = screenV - 0.5 + Math.sin(elapsed * 0.68) * 0.0022 + smoothY * 0.0032;
      let sx = px / preset.zoom;
      let sy = py / preset.zoom;

      if (screenAspect > artAspect) sx *= (screenAspect / artAspect);
      else sy *= (artAspect / screenAspect);

      return [sx + 0.5, preset.centerY - sy];
    }

    function findOrbAtClient(clientX, clientY) {
      const elapsed = (performance.now() - startTime) * 0.001;
      const [u, v] = clientToArtUV(clientX, clientY, elapsed);
      if (u < 0 || u > 1 || v < 0 || v > 1) return -1;

      const art = getArtTexture(preset.src);
      const artAspect = art.w / Math.max(1, art.h);
      let best = -1;
      let bestDist = Infinity;

      for (let i = 0; i < preset.orbs.length; i++) {
        const o = preset.orbs[i];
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
      hoverOrbIdx = findOrbAtClient(e.clientX, e.clientY);
      canvas.style.cursor = hoverOrbIdx >= 0 ? 'pointer' : 'default';
    }

    // Non-exclusive user click-to-light: works alongside auto lighting without fighting it!
    function onCanvasClick(e) {
      const idx = findOrbAtClient(e.clientX, e.clientY);
      if (idx < 0) return;

      // Toggle user-lit state if user clicks an already user-lit orb; otherwise ignite it cleanly!
      if (userLitFlags[idx] === 1 && cycle.phase !== 'ult') {
        userLitFlags[idx] = 0;
      } else {
        userLitFlags[idx] = 1;
        orbPulseAges[idx] = 0; // Immediate crisp ignition shockwave!
        userEnergies[idx] = Math.max(userEnergies[idx], 1.28);
      }

      // If all orbs are now collectively lit (auto + user combined!) while in lighting phase,
      // immediately transition into the 5-second Transcendence Ultimate Gesture!
      if (cycle.phase === 'lighting') {
        let allLit = true;
        for (let i = 0; i < preset.orbs.length; i++) {
          const isAutoLit = i <= cycle.lastAutoIdx;
          if (!isAutoLit && userLitFlags[i] === 0) {
            allLit = false;
            break;
          }
        }
        if (allLit) {
          cycle.phase = 'ult';
          cycle.phaseTime = 0;
          for (let i = 0; i < preset.orbs.length; i++) {
            orbPulseAges[i] = 0;
          }
        }
      }
    }

    function setPreset(id) {
      if (!PRESETS[id]) return;
      preset = PRESETS[id];
      resetCycle();
      startTime = performance.now();
      hoverOrbIdx = -1;
    }

    function triggerUltNowForQA() {
      for (let i = 0; i < preset.orbs.length; i++) {
        userLitFlags[i] = 1;
        autoEnergies[i] = 1.05;
        userEnergies[i] = 1.05;
        orbPulseAges[i] = 0;
      }
      cycle.phase = 'ult';
      cycle.phaseTime = 1.2;
      cycle.ultPose = 1.0;
    }

    function render(now) {
      if (!running) return;
      rafId = requestAnimationFrame(render);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const elapsed = (now - startTime) * 0.001;

      // Very gentle slow damping for minimal calm parallax
      smoothX += (pointerX - smoothX) * Math.min(1, dt * 2.6);
      smoothY += (pointerY - smoothY) * Math.min(1, dt * 2.6);

      const orbCount = preset.orbs.length;
      const lightingTotalSec = orbCount * preset.orbStepSec;
      cycle.phaseTime += dt;

      // ----------------------------------------------------------------------
      // PHASE STATE MACHINE:
      //   1) 'lighting': Slow sequential orb-by-orb lighting (~2.1s/orb)
      //   2) 'ult':      All orbs stay lit + front hands raise into Overwatch
      //                  Transcendence Ultimate gesture for EXACTLY 5.0 seconds!
      //   3) 'exhale':   All orbs smoothly dim down & front hands lower smoothly!
      //   4) 'rest':     Brief calm obsidian pause before next slow cycle
      // ----------------------------------------------------------------------
      let fullHarmony = 0;
      let targetUltPose = 0;

      if (cycle.phase === 'lighting') {
        const stepFloat = cycle.phaseTime / preset.orbStepSec;
        const activeIdx = Math.min(orbCount - 1, Math.floor(stepFloat));

        if (activeIdx !== cycle.lastAutoIdx && activeIdx >= 0 && activeIdx < orbCount) {
          orbPulseAges[activeIdx] = 0;
          cycle.lastAutoIdx = activeIdx;
        }

        // Check if sequential lighting reached the final orb (or all orbs collectively lit)
        let allEffectivelyLit = true;
        for (let i = 0; i < orbCount; i++) {
          let targetAuto = 0.03;
          if (i < activeIdx) {
            const recency = Math.max(0, 1.0 - (activeIdx - i) * 0.06);
            targetAuto = 0.66 + recency * 0.24;
          } else if (i === activeIdx) {
            const lf = stepFloat - Math.floor(stepFloat);
            // Smooth unhurried ignition bloom over ~2.1s!
            const rise = Math.sin(Math.min(1, lf * 1.15) * Math.PI * 0.85);
            targetAuto = 0.78 + rise * 0.56;
          } else if (i === activeIdx + 1) {
            const lf = stepFloat - Math.floor(stepFloat);
            targetAuto = 0.03 + Math.max(0, lf - 0.72) * 0.34;
          }
          const rate = targetAuto > autoEnergies[i] ? 5.2 : 2.6;
          autoEnergies[i] += (targetAuto - autoEnergies[i]) * Math.min(1, dt * rate);

          if (i > activeIdx && userLitFlags[i] === 0) allEffectivelyLit = false;
        }

        // Transition into 5.0s Transcendence Ultimate when final orb completes ignition
        if (cycle.phaseTime >= lightingTotalSec || (allEffectivelyLit && stepFloat >= 0.4 && userLitFlags.some(v => v === 1))) {
          cycle.phase = 'ult';
          cycle.phaseTime = 0;
          for (let i = 0; i < orbCount; i++) orbPulseAges[i] = 0;
        }
      } else if (cycle.phase === 'ult') {
        // HOLD FOR EXACTLY 5.0 SECONDS with all orbs glowing + front hands raised in Ult gesture!
        targetUltPose = 1.0;
        fullHarmony = 0.5 + 0.5 * Math.sin(clamp(cycle.phaseTime / preset.ultHoldSec, 0, 1) * Math.PI);

        for (let i = 0; i < orbCount; i++) {
          const ripple = 0.5 + 0.5 * Math.sin(elapsed * 3.4 - i * 0.62);
          const targetAuto = 0.94 + ripple * 0.28 + fullHarmony * 0.16;
          autoEnergies[i] += (targetAuto - autoEnergies[i]) * Math.min(1, dt * 4.5);
        }

        if (cycle.phaseTime >= preset.ultHoldSec) {
          cycle.phase = 'exhale';
          cycle.phaseTime = 0;
          // Clear user-lit flags gracefully as the full-orb Transcendence concludes and dims!
          userLitFlags.fill(0);
        }
      } else if (cycle.phase === 'exhale') {
        // Orbs smoothly dim down & front hands gracefully lower back to resting sides
        targetUltPose = 0.0;
        const p = clamp(cycle.phaseTime / preset.exhaleSec, 0, 1);
        const dimCurve = Math.pow(1.0 - p, 1.8);
        for (let i = 0; i < orbCount; i++) {
          const targetAuto = 0.03 + 0.85 * dimCurve;
          autoEnergies[i] += (targetAuto - autoEnergies[i]) * Math.min(1, dt * 4.2);
        }
        if (cycle.phaseTime >= preset.exhaleSec) {
          cycle.phase = 'rest';
          cycle.phaseTime = 0;
          cycle.lastAutoIdx = -1;
        }
      } else {
        // Brief calm rest before next unhurried cycle
        targetUltPose = 0.0;
        for (let i = 0; i < orbCount; i++) {
          autoEnergies[i] += (0.03 - autoEnergies[i]) * Math.min(1, dt * 3.5);
        }
        if (cycle.phaseTime >= preset.restSec) {
          cycle.phase = 'lighting';
          cycle.phaseTime = 0;
          cycle.lastAutoIdx = -1;
        }
      }

      // Smoothly interpolate front-arm Ult pose (~0.85s raise, ~1.1s graceful lower)
      const poseSpeed = targetUltPose > cycle.ultPose ? 2.6 : 1.9;
      cycle.ultPose += (targetUltPose - cycle.ultPose) * Math.min(1, dt * poseSpeed);
      if (cycle.ultPose < 0.004 && targetUltPose === 0) cycle.ultPose = 0;

      // Combine independent Auto + User orb energies non-exclusively (Math.max!)
      let sumE = 0;
      for (let i = 0; i < orbCount; i++) {
        orbPulseAges[i] += dt;
        const userTarget = userLitFlags[i] ? (0.98 + 0.16 * Math.sin(elapsed * 2.8 + i)) : 0.0;
        const uRate = userTarget > userEnergies[i] ? 8.5 : 2.6;
        userEnergies[i] += (userTarget - userEnergies[i]) * Math.min(1, dt * uRate);

        // Non-exclusive union: whichever channel is brighter owns that bead smoothly!
        orbEnergies[i] = Math.max(autoEnergies[i], userEnergies[i]);
        sumE += Math.min(1, orbEnergies[i]);

        const age = orbPulseAges[i];
        orbPulses[i] = age < 0.92 ? Math.pow(1.0 - age / 0.92, 1.8) : 0.0;
      }
      const avgEnergy = sumE / Math.max(1, orbCount);
      const art = getArtTexture(preset.src);

      // Update animated Ult front-arm overlay texture ONLY when ultPose > 0
      if (cycle.ultPose > 0.005) {
        ultArmsLayer.update(cycle.ultPose, elapsed, preset.modeInt);
        gl.bindTexture(gl.TEXTURE_2D, ultArmsTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ultArmsLayer.canvas);
      }

      // --- PASS 1: 1080p Zenyatta + Drifting Rear Arms + Crisp Hero + Ult Front Hands -> sceneRT ---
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

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, ultArmsTex);
      gl.uniform1i(uS.ultArmsTex, 1);

      gl.uniform2f(uS.res, sceneRT.w, sceneRT.h);
      gl.uniform2f(uS.artSize, art.w, art.h);
      gl.uniform1f(uS.time, elapsed);
      gl.uniform1i(uS.mode, preset.modeInt);
      gl.uniform1f(uS.zoom, preset.zoom);
      gl.uniform1f(uS.centerY, preset.centerY);
      gl.uniform1i(uS.orbCount, orbCount);
      gl.uniform4fv(uS.orbs, orbVec4Flat);
      gl.uniform1fv(uS.orbEnergy, orbEnergies);
      gl.uniform1fv(uS.orbPulse, orbPulses);
      gl.uniform1i(uS.hoverOrb, hoverOrbIdx);
      gl.uniform1f(uS.avgEnergy, avgEnergy);
      gl.uniform1f(uS.harmony, fullHarmony);
      gl.uniform1f(uS.ultPose, cycle.ultPose);
      gl.uniform2f(uS.parallax, smoothX, smoothY);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // --- PASS 2: Additive GPU Code Sparks & Orb Embers -> sceneRT (preserve alpha!) ---
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.useProgram(sparkProg);
      gl.bindVertexArray(sparkVao);
      gl.uniform1f(uSp.time, elapsed);
      gl.uniform2f(uSp.res, sceneRT.w, sceneRT.h);
      gl.uniform2f(uSp.artSize, art.w, art.h);
      gl.uniform1f(uSp.zoom, preset.zoom);
      gl.uniform1f(uSp.centerY, preset.centerY);
      gl.uniform1i(uSp.orbCount, orbCount);
      gl.uniform4fv(uSp.orbs, orbVec4Flat);
      gl.uniform1fv(uSp.orbEnergy, orbEnergies);
      gl.uniform3fv(uSp.accent, preset.accent);
      gl.uniform2f(uSp.parallax, smoothX, smoothY);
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
      gl.uniform3fv(uAscii.bloomTint, preset.bloomTint);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    let observer = null;

    function start() {
      resize();
      if (running) return;
      running = true;
      startTime = performance.now();
      lastTime = startTime;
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
      destroyRT(sceneRT);
      destroyRT(blurTempRT);
      destroyRT(bloomRT);
    }

    return {
      start,
      destroy,
      setPreset,
      getPreset: () => preset.id,
      getState: () => ({
        phase: cycle.phase,
        phaseTime: Number(cycle.phaseTime.toFixed(2)),
        ultPose: Number(cycle.ultPose.toFixed(2)),
        userLitCount: userLitFlags.reduce((a, b) => a + b, 0)
      }),
      triggerUltNow: triggerUltNowForQA
    };
  }

  let activeEngine = null;

  window.ZenyattaGlyphHero = {
    mount: function (canvas, presetId) {
      if (activeEngine) {
        activeEngine.destroy();
        activeEngine = null;
      }
      if (!canvas) return;
      activeEngine = createEngine(canvas, presetId || 'obsidian');
      if (activeEngine) activeEngine.start();
    },
    setPreset: function (presetId) {
      if (activeEngine) activeEngine.setPreset(presetId);
    },
    getState: function () {
      return activeEngine ? activeEngine.getState() : null;
    },
    triggerUltNow: function () {
      if (activeEngine) activeEngine.triggerUltNow();
    },
    unmount: function () {
      if (activeEngine) {
        activeEngine.destroy();
        activeEngine = null;
      }
    }
  };
})();
