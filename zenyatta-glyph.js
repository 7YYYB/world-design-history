/* ==========================================================================
   QILULU — WebGL2 High-Clarity ASCII Glyph-Field Obsidian Zenyatta Hero
   Original 1080p Head + Rigid 3D Depth-Relief Rotation (Local Preview):
     - 100% original photorealistic obsidian Zenyatta head & static eye slits
     - Surgical obsidian inpainting removes ONLY the '禅' kanji on the chin
     - Separate rigid 3D cutout head layer pivoted on neck joint (0.545, 0.618)
       using true 3D perspective rotation + convex skull depth-ray intersection
       (solid rigid 3D movement — ZERO liquid/jelly warp, ZERO fake 3D head!)
     - Stationary 1080p shoulders & 11 clickable glowing cobalt-cyan floating orbs
     - Slow sequential orb lighting (~2.0s/orb), 5.0s all-lit hold, no hover ring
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

  const PRESET = {
    id: 'obsidian',
    src: 'assets/zen-obsidian.jpg',
    orbStepSec: 2.0,     // Unhurried ~2.0s per orb
    ultHoldSec: 5.0,     // Exact 5.0s full-lit hold before smooth dim-down
    exhaleSec: 2.4,
    restSec: 1.0,
    zoom: 1.04,
    centerY: 0.52,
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

  // PASS 1: 1080p Obsidian Shoulders & 11 Orbs + Rigid 3D Cutout Original Head (No '禅')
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
    uniform vec2 uHeadRot; // (yawRad, pitchRad) slow rigid 3D head turn

    out vec4 fragColor;

    vec2 screenToArtUV(vec2 screenUV) {
      float screenAspect = uResolution.x / max(uResolution.y, 1.0);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

      float breathY = sin(uTime * 0.68) * 0.0014;
      vec2 p = screenUV - 0.5;
      p.y += breathY;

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

    mat2 rot2(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float sdSegment2D(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
      return length(pa - ba * h);
    }

    // Surgical inpaint of ONLY the glowing '禅' calligraphy on chin (u: 0.560..0.597, v: 0.583..0.645)
    // Samples clean matching matte obsidian chin armor directly above it — border & bars stay untouched!
    vec3 sampleCleanArt(vec2 p) {
      vec2 cp = clamp(p, 0.001, 0.999);
      vec3 orig = texture(uArtTex, cp).rgb;

      // Tight rounded box strictly enclosing '禅' inside the chin plate border
      vec2 zCenter = vec2(0.5785, 0.614);
      vec2 zHalf   = vec2(0.0175, 0.0305);
      vec2 q = abs(cp - zCenter) - zHalf;
      float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      float mask = 1.0 - smoothstep(-0.003, 0.0045, dBox);

      if (mask > 0.001) {
        // Sample clean unlettered obsidian chin plate directly above (v - 0.068)
        vec2 cleanUV = clamp(vec2(cp.x, cp.y - 0.068), 0.001, 0.999);
        vec3 patchCol = texture(uArtTex, cleanUV).rgb;
        // Slightly refine darkness to match lower-chin ambient shading seamlessly
        patchCol *= mix(1.0, 0.88, smoothstep(0.585, 0.642, cp.y));
        orig = mix(orig, patchCol, mask);
      }
      return orig;
    }

    // Exact tight signed distance to Zenyatta's REAL 1080p head silhouette in zen-obsidian.jpg
    // Covers crown, temples, left ear-pod + jaw hinges, and full chin down to v=0.668
    // Cuts cleanly ABOVE the bright collarbone highlight so zero collarbone sliver moves with the head!
    float sdRealHead(vec2 p, float artAspect) {
      // 1. Cranium dome + upper face
      vec2 pDome = (p - vec2(0.534, 0.368)) * vec2(artAspect / 0.174, 1.0 / 0.186);
      float dDome = (length(pDome) - 1.0) * 0.18;

      // 2. Left ear-pod & lower mechanical hinge housing (stops cleanly above collarbone at v=0.495)
      vec2 pA = vec2(p.x * artAspect, p.y);
      float dEar = sdSegment2D(pA, vec2(0.443 * artAspect, 0.355), vec2(0.456 * artAspect, 0.492)) - 0.040;

      // 3. Jawline & chin shield tapering cleanly down to chin tip (v = 0.668, right edge u <= 0.606)
      vec2 pChin = (p - vec2(0.558, 0.552)) * vec2(artAspect / 0.084, 1.0 / 0.118);
      float dChin = (length(pChin) - 1.0) * 0.105;

      // 4. Tight lower left jaw contour staying strictly above the stationary bright collarbone strut!
      float dJawL = sdSegment2D(pA, vec2(0.494 * artAspect, 0.522), vec2(0.545 * artAspect, 0.618)) - 0.042;

      float d = smin(dDome, dEar, 0.032);
      d = smin(d, dChin, 0.042);
      d = smin(d, dJawL, 0.032);

      // Strictly carve out the rear-right floating orb [0.648, 0.518] so it NEVER sticks to his cheek!
      float dCheekOrb = length((p - vec2(0.648, 0.518)) * vec2(artAspect, 1.0)) - 0.088;
      d = max(d, -dCheekOrb);

      // Strictly carve out the foreground lower-left shoulder orb [0.432, 0.695]
      float dFrontOrb = length((p - vec2(0.432, 0.695)) * vec2(artAspect, 1.0)) - 0.110;
      d = max(d, -dFrontOrb);

      return d;
    }

    // Crisp foreground alpha matte of the REAL 1080p head (feathering softly into dark background)
    float evalRealHeadAlpha(vec2 p, float artAspect, vec3 cleanRGB) {
      if (p.x < 0.38 || p.x > 0.68 || p.y < 0.14 || p.y > 0.71) return 0.0;
      float d = sdRealHead(p, artAspect);
      if (d > 0.016) return 0.0;
      float geoAlpha = 1.0 - smoothstep(-0.008, 0.014, d);

      // Near the outer boundary, let dark studio background pixels fall off cleanly so ZERO halo edge shows!
      float lum = lumaOf(cleanRGB);
      float blueSat = max(0.0, cleanRGB.b - cleanRGB.r);
      float isHeadPixel = smoothstep(0.022, 0.068, lum + blueSat * 0.65);
      float innerCore = 1.0 - smoothstep(-0.028, -0.004, d);
      return clamp(max(innerCore, geoAlpha * isHeadPixel) * geoAlpha, 0.0, 1.0);
    }

    // Smooth convex 3D skull relief height z(uv) in [-0.14 .. +0.18] (zero-centered -> 1:1 scale at rest!)
    // Gives true rigid 3D dome volume & natural parallax between face (protruding) and earpod (recessed)
    float headReliefZ(vec2 p, float artAspect) {
      // Main 3D cranium + face convex dome centered on forehead/eyes/nose
      vec2 pd = (p - vec2(0.546, 0.410)) * vec2(artAspect / 0.195, 1.0 / 0.235);
      float r2 = clamp(dot(pd, pd), 0.0, 1.0);
      float dome = sqrt(max(0.0, 1.0 - r2)) * 0.30 - 0.12;

      // Subtle proud chin shield protrusion matching 3D jaw curvature
      vec2 pc = (p - vec2(0.570, 0.585)) * vec2(artAspect / 0.085, 1.0 / 0.105);
      float chinBoost = exp(-dot(pc, pc) * 1.4) * 0.07;

      // Left ear-pod sits slightly further back along the side of the cranium
      vec2 pe = (p - vec2(0.448, 0.415)) * vec2(artAspect / 0.065, 1.0 / 0.125);
      float earRecess = exp(-dot(pe, pe) * 1.5) * 0.06;

      return dome + chinBoost - earRecess;
    }

    // Compute exact rigid 3D rotated ray intersection against the real 1080p head's curved 3D relief shell!
    // Returns vec4(shadedHeadRGB, headAlpha)
    vec4 renderRigid3DRealHead(vec2 cuv, float artAspect, float headPulse, float headBounce) {
      vec2 pivotUV = vec2(0.545, 0.625); // Real mechanical neck ball-joint beneath chin
      vec2 p2 = (cuv - pivotUV) * vec2(artAspect, -1.0) / 0.28;

      // Fast reject outside tight bounding box around the rotatable head
      if (p2.x < -1.15 || p2.x > 1.05 || p2.y < -0.55 || p2.y > 1.85) {
        return vec4(0.0);
      }

      // Telephoto portrait 3D camera (clean rigid 3D perspective, zero fisheye!)
      float camZ = 4.6;
      vec3 roW = vec3(0.0, 0.78, camZ);
      vec3 rdW = normalize(vec3(p2.x, p2.y - 0.78, -camZ));

      // Rigid 3D rotation around neck spine pivot (0, 0, -0.18)
      float yaw = uHeadRot.x;
      float pitch = uHeadRot.y;
      float roll = -yaw * 0.16; // Natural subtle 3D head tilt coupled with horizontal turn

      vec3 piv3 = vec3(0.0, 0.0, -0.18);
      vec3 ro = roW - piv3;
      vec3 rd = rdW;

      // Inverse rigid 3D rotation (exact verified signs!)
      ro.xy = rot2(roll) * ro.xy;
      rd.xy = rot2(roll) * rd.xy;

      ro.xz = rot2(-yaw) * ro.xz;
      rd.xz = rot2(-yaw) * rd.xz;

      ro.yz = rot2(pitch) * ro.yz;
      rd.yz = rot2(pitch) * rd.yz;

      ro += piv3;

      // Intersect rigidly rotated ray against the solid convex 3D skull relief surface z = headReliefZ(uv)
      float tStart = (0.24 - ro.z) / min(rd.z, -0.05);
      float tEnd   = (-0.24 - ro.z) / min(rd.z, -0.05);
      float tPrev  = tStart;
      float tHit   = tEnd;
      bool hitSurf = false;

      const int STEPS = 18;
      for (int i = 0; i <= STEPS; i++) {
        float frac = float(i) / float(STEPS);
        float t = mix(tStart, tEnd, frac);
        vec3 q = ro + rd * t;
        vec2 qUV = pivotUV + vec2(q.x * 0.28 / artAspect, -q.y * 0.28);
        float zSurf = headReliefZ(qUV, artAspect);
        if (q.z <= zSurf) {
          // 4-iteration binary search refinement for razor-sharp sub-pixel 3D intersection
          float lo = tPrev, hi = t;
          for (int k = 0; k < 4; k++) {
            float mid = 0.5 * (lo + hi);
            vec3 qm = ro + rd * mid;
            vec2 mUV = pivotUV + vec2(qm.x * 0.28 / artAspect, -qm.y * 0.28);
            if (qm.z <= headReliefZ(mUV, artAspect)) hi = mid;
            else lo = mid;
          }
          tHit = 0.5 * (lo + hi);
          hitSurf = true;
          break;
        }
        tPrev = t;
      }

      if (!hitSurf) {
        // Fallback planar intersection on z = -0.12 for grazing silhouette rim continuity
        tHit = (-0.12 - ro.z) / min(rd.z, -0.05);
      }

      vec3 qHit = ro + rd * tHit;
      vec2 hitUV = pivotUV + vec2(qHit.x * 0.28 / artAspect, -qHit.y * 0.28);

      vec3 cleanRGB = sampleCleanArt(hitUV);
      float alpha = evalRealHeadAlpha(hitUV, artAspect, cleanRGB);
      if (alpha <= 0.002) return vec4(0.0);

      // Compute crisp Sobel edges directly on the rigidly rotated real 1080p head!
      vec2 texel = 1.0 / uArtSize;
      float tl = lumaOf(sampleCleanArt(hitUV + vec2(-texel.x, -texel.y)));
      float t  = lumaOf(sampleCleanArt(hitUV + vec2( 0.0,     -texel.y)));
      float tr = lumaOf(sampleCleanArt(hitUV + vec2( texel.x, -texel.y)));
      float l  = lumaOf(sampleCleanArt(hitUV + vec2(-texel.x,  0.0    )));
      float r  = lumaOf(sampleCleanArt(hitUV + vec2( texel.x,  0.0    )));
      float bl = lumaOf(sampleCleanArt(hitUV + vec2(-texel.x,  texel.y)));
      float b  = lumaOf(sampleCleanArt(hitUV + vec2( 0.0,      texel.y)));
      float br = lumaOf(sampleCleanArt(hitUV + vec2( texel.x,  texel.y)));

      float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
      float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
      float edge = clamp(sqrt(gx * gx + gy * gy) * 1.65, 0.0, 1.0);

      // Identical obsidian color grading to original zen-obsidian.jpg + subtle 3D angle specular response!
      vec3 crushed = max(cleanRGB - vec3(0.036, 0.044, 0.068), vec3(0.0)) * 1.18;
      float lum = lumaOf(crushed);
      float blueSat = clamp((cleanRGB.b - cleanRGB.r) * 1.75, 0.0, 1.0);
      float isCyanGlow = smoothstep(0.16, 0.58, blueSat) * smoothstep(0.06, 0.36, lum);

      // Subtle 3D curved-dome specular shift responding cleanly to true 3D head orientation
      float eps = 0.008;
      float dzdx = (headReliefZ(hitUV + vec2(eps / artAspect, 0.0), artAspect) - headReliefZ(hitUV - vec2(eps / artAspect, 0.0), artAspect)) / (2.0 * eps);
      float dzdy = (headReliefZ(hitUV - vec2(0.0, eps), artAspect) - headReliefZ(hitUV + vec2(0.0, eps), artAspect)) / (2.0 * eps);
      vec3 Nhead = normalize(vec3(-dzdx * 0.9, -dzdy * 0.9, 1.0));
      // Rotate surface normal into world space to catch subtle key-light shift as head turns!
      Nhead.yz = rot2(-pitch) * Nhead.yz;
      Nhead.xz = rot2(yaw) * Nhead.xz;
      vec3 Lkey = normalize(vec3(-0.52, 0.62, 0.72));
      float specShift = pow(max(0.0, dot(Nhead, Lkey)), 6.0) * (1.0 - isCyanGlow) * 0.06;

      vec3 headCol = crushed * 1.13
                   + vec3(0.05, 0.22, 0.46) * edge * (0.72 + headBounce * 0.95)
                   + vec3(0.32, 0.58, 0.92) * specShift * smoothstep(0.04, 0.24, lum + 0.06);

      headCol *= mix(1.0, headPulse, isCyanGlow);

      // Gentle neck-base blend right at the very bottom collar seam (below chin tip v=0.665)
      float neckSeam = 1.0 - smoothstep(0.655, 0.695, hitUV.y);
      return vec4(headCol, clamp(alpha * neckSeam, 0.0, 1.0));
    }

    void main() {
      vec2 uv = screenToArtUV(vUV);

      float edgeX = smoothstep(0.01, 0.14, uv.x) * smoothstep(0.99, 0.86, uv.x);
      float topFeather = smoothstep(0.005, 0.10, uv.y);
      float botFeather = smoothstep(1.00, 0.93, uv.y);
      float inBounds = edgeX * topFeather * botFeather;

      if (inBounds <= 0.001) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      vec2 cuv = clamp(uv, 0.001, 0.999);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

      float maxOrbMask = 0.0;
      float frontOrbMask = 0.0;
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
        float radAdj = orad * 1.12;

        float mask = 1.0 - smoothstep(radAdj * 0.56, radAdj * 1.08, dist);
        if (mask > maxOrbMask) {
          maxOrbMask = mask;
          weightedEnergy = e;
        }
        // Front foreground lower-chest orbs sit cleanly in front of neck base
        if (i == 9 || i == 10) {
          frontOrbMask = max(frontOrbMask, mask);
        }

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

      // --- 1. STATIONARY 1080p SHOULDERS, NECK COLLAR & ALL 11 FLOATING ORBS ---
      vec3 src = sampleCleanArt(cuv);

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

      // Gentle obsidian grading that preserves full sculpted metallic shoulders, neck pistons & arms!
      vec3 crushed = max(src - vec3(0.018, 0.024, 0.042), vec3(0.0)) * 1.24;
      float lum = lumaOf(crushed);
      float blueSat = clamp((src.b - src.r) * 1.75, 0.0, 1.0);
      float isCyanGlow = smoothstep(0.16, 0.58, blueSat) * smoothstep(0.05, 0.34, lum);

      // Generous full-bust keep mask covering neck, collarbone, shoulders, chest & crossed forearms!
      vec2 bustVec = (cuv - vec2(0.515, 0.72)) * vec2(artAspect * 0.62, 0.68);
      float bustKeep = 1.0 - smoothstep(0.28, 0.66, length(bustVec));

      vec3 armorCol = crushed * (0.48 + 0.88 * max(bustKeep, maxOrbMask))
                    + vec3(0.08, 0.30, 0.60) * edge * bustKeep * (1.05 + headBounce * 1.15);
      armorCol *= mix(0.26, 1.0, max(bustKeep, maxOrbMask));

      // Keep unlit orb metal body sleekly visible (0.26) while dimming its cyan LED ring (0.09)
      // so sequential / clicked ignition keeps dramatic luminous contrast without blacking out the shoulders!
      float orbBodyGain = mix(0.26, 1.45, smoothstep(0.03, 1.25, weightedEnergy));
      float orbRingGain = mix(0.09, 1.88, smoothstep(0.03, 1.25, weightedEnergy));
      vec3 litOrbBoost = mix(vec3(0.01, 0.36, 1.48), vec3(0.24, 1.12, 1.65), smoothstep(0.24, 0.76, lum));
      vec3 orbCol = crushed * mix(orbBodyGain, orbRingGain, isCyanGlow)
                  + litOrbBoost * isCyanGlow * smoothstep(0.20, 1.12, weightedEnergy) * 0.94;

      vec3 bgCol = mix(armorCol, orbCol, maxOrbMask);

      // Erase ONLY the upper resting 2D head behind the moving rigid head — KEEP real 1080p neck/collarbone intact!
      float dOldHead = sdRealHead(cuv, artAspect);
      float oldHeadErase = (1.0 - smoothstep(-0.004, 0.020, dOldHead))
                         * (1.0 - smoothstep(0.575, 0.635, cuv.y))
                         * (1.0 - smoothstep(0.04, 0.40, maxOrbMask));

      float studioGlow = exp(-pow(length((cuv - vec2(0.535, 0.36)) * vec2(artAspect, 1.0)) / 0.42, 2.0));
      vec3 studioBg = vec3(0.008, 0.018, 0.046) * (0.55 + 0.75 * studioGlow) * (1.0 + uAvgEnergy * 0.24);
      bgCol = mix(bgCol, studioBg, oldHeadErase);

      // --- 2. RIGID 3D ROTATING REAL 1080p OBSIDIAN HEAD LAYER (ZERO LIQUID WARP!) ---
      float headPulse = 0.94 + 0.12 * sin(uTime * 1.6) + uAvgEnergy * 0.22 + uHarmony * 0.28;
      vec4 rigidHead = renderRigid3DRealHead(cuv, artAspect, headPulse, headBounce);
      float headA = rigidHead.a * (1.0 - frontOrbMask * 0.95);

      vec3 col = mix(bgCol, rigidHead.rgb, headA);
      col += vec3(0.08, 0.76, 1.55) * rippleSum;
      col += vec3(0.02, 0.38, 1.32) * orbHaloGlow;

      // Keep BOTH head AND lower bust/shoulders bright & exempt from outer edge vignette!
      float outerVig = smoothstep(0.94, 0.34, length((cuv - vec2(0.50, 0.54)) * vec2(0.98, 0.96)));
      float keepBright = max(max(headA, bustKeep * 0.92), maxOrbMask * smoothstep(0.18, 0.80, weightedEnergy));
      col *= mix(outerVig, 1.0, keepBright);

      // Preserve crisp obsidian detail across BOTH the head AND the sculpted lower shoulders/chest!
      float heroFocusMask = max(headA, bustKeep * 0.68);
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
        p.y -= sin(uTime * 0.68) * 0.0014;

        clipPos = p * 2.0;
        float env = sin(life * 3.14159265);
        col = mix(uAccent * 0.75, vec3(0.92, 0.98, 1.0), env * 0.45) * (0.02 + smoothstep(0.2, 1.2, e) * 0.75) * env;
        sizePx = (1.5 + 2.3 * env) * (0.65 + 0.55 * clamp(e, 0.0, 1.2));
      } else {
        float speed = 0.022 + fract(aSeed.w * 3.7) * 0.036;
        float y = mod(aSeed.y + 1.0 + uTime * speed, 2.0) - 1.0;
        float x = aSeed.x + sin(uTime * 0.35 + aSeed.w * 6.283) * 0.028;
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
      float heroFocus = crispSample.a;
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

        float glyphWeight = mix(0.88, 0.56, heroFocus);
        float crispWeight = mix(0.38, 0.76, heroFocus);
        vec3 combined = glyphCol * glyphWeight + colCrisp * crispWeight;
        finalCol = max(finalCol, combined);
      } else {
        finalCol = max(finalCol, colCrisp * mix(0.28, 0.65, heroFocus));
      }

      vec3 bloomMapped = 1.0 - exp(-bloom * 2.0);
      float bloomAtten = mix(0.28, 0.10, heroFocus);
      finalCol += bloomMapped * uBloomTint * bloomAtten;

      float bottomFade = smoothstep(0.0, 0.045, vUV.y);
      finalCol = mix(vec3(0.020, 0.024, 0.034), finalCol, 0.55 + 0.45 * bottomFade);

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
      headRot: gl.getUniformLocation(sceneProg, 'uHeadRot')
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
      accent: gl.getUniformLocation(sparkProg, 'uAccent')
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

    const orbVec4Flat = new Float32Array(MAX_ORBS * 4);
    for (let i = 0; i < MAX_ORBS; i++) {
      const o = PRESET.orbs[i] || [0, 0, 0.05, 0];
      orbVec4Flat[i * 4]     = o[0];
      orbVec4Flat[i * 4 + 1] = o[1];
      orbVec4Flat[i * 4 + 2] = o[2];
      orbVec4Flat[i * 4 + 3] = o[3];
    }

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

    // Tasteful rigid 3D rotation bounds keeping the real 1080p head 100% solid & photorealistic!
    const MAX_YAW   = 0.21; // ~12 deg smooth rigid 3D turn left/right
    const MAX_PITCH = 0.14; // ~8 deg smooth rigid 3D nod up/down

    let sceneRT = null;
    let blurTempRT = null;
    let bloomRT = null;
    let dpr = 1;
    let running = false;
    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let headYaw = 0;
    let headPitch = 0;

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

    function artUVToClient(u, v, elapsed) {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const screenAspect = w / h;
      const artAspect = art.w / Math.max(1, art.h);

      let sx = u - 0.5;
      let sy = PRESET.centerY - v;
      if (screenAspect > artAspect) sx /= (screenAspect / artAspect);
      else sy /= (artAspect / screenAspect);

      const breathY = Math.sin(elapsed * 0.68) * 0.0014;
      const screenUVx = sx * PRESET.zoom + 0.5;
      const screenUVy = sy * PRESET.zoom + 0.5 - breathY;

      return [
        rect.left + screenUVx * w,
        rect.top + (1.0 - screenUVy) * h,
        w,
        h
      ];
    }

    function clientToArtUV(clientX, clientY, elapsed) {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const screenUVx = (clientX - rect.left) / w;
      const screenUVy = 1.0 - (clientY - rect.top) / h;

      const screenAspect = w / h;
      const artAspect = art.w / Math.max(1, art.h);

      const breathY = Math.sin(elapsed * 0.68) * 0.0014;
      const px = screenUVx - 0.5;
      const py = (screenUVy - 0.5) + breathY;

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
      const elapsed = (performance.now() - startTime) * 0.001;

      // Measure cursor direction relative to Zenyatta's real head center on screen
      const [hx, hy, cw, ch] = artUVToClient(0.545, 0.405, elapsed);
      const dx = (e.clientX - hx) / Math.max(120, cw * 0.38);
      const dy = (e.clientY - hy) / Math.max(120, ch * 0.38);
      targetYaw = Math.tanh(dx * 1.15) * MAX_YAW;
      targetPitch = Math.tanh(dy * 1.15) * MAX_PITCH;

      const idx = findOrbAtClient(e.clientX, e.clientY);
      canvas.style.cursor = idx >= 0 ? 'pointer' : 'default';
    }

    function onPointerLeaveWindow(e) {
      if (!e.relatedTarget) {
        targetYaw = 0;
        targetPitch = 0;
      }
    }

    function onCanvasClick(e) {
      const idx = findOrbAtClient(e.clientX, e.clientY);
      if (idx < 0) return;

      if (userLitFlags[idx] === 1 && cycle.phase !== 'ult') {
        userLitFlags[idx] = 0;
      } else {
        userLitFlags[idx] = 1;
        orbPulseAges[idx] = 0;
        userEnergies[idx] = Math.max(userEnergies[idx], 1.28);
      }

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
        }
      }
    }

    function render(now) {
      if (!running) return;
      rafId = requestAnimationFrame(render);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const elapsed = (now - startTime) * 0.001;

      // Ultra-calm, slow, solid head rotation (rate = 0.65/s -> ~2s serene turn!)
      const turnEase = Math.min(1, dt * 0.65);
      headYaw += (targetYaw - headYaw) * turnEase;
      headPitch += (targetPitch - headPitch) * turnEase;

      const orbCount = PRESET.orbs.length;
      const lightingTotalSec = orbCount * PRESET.orbStepSec;
      cycle.phaseTime += dt;

      let fullHarmony = 0;

      if (cycle.phase === 'lighting') {
        const stepFloat = cycle.phaseTime / PRESET.orbStepSec;
        const activeIdx = Math.min(orbCount - 1, Math.floor(stepFloat));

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
        }
      } else if (cycle.phase === 'ult') {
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

      // --- PASS 1: 1080p Shoulders & Orbs + Rigid 3D Original Head Layer -> sceneRT ---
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
      gl.uniform2f(uS.headRot, headYaw, headPitch);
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
      document.addEventListener('pointerout', onPointerLeaveWindow, { passive: true });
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
      document.removeEventListener('pointerout', onPointerLeaveWindow);
      canvas.removeEventListener('click', onCanvasClick);
      destroyRT(sceneRT);
      destroyRT(blurTempRT);
      destroyRT(bloomRT);
    }

    return {
      start,
      destroy,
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
    setPreset: function () {},
    unmount: function () {
      if (activeEngine) {
        activeEngine.destroy();
        activeEngine = null;
      }
    }
  };
})();
