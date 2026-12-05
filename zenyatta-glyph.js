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

    out vec4 fragColor;

    // Exact screen -> 1080p art UV mapping (kept rock-steady with minimal Zen parallax)
    vec2 screenToArtUV(vec2 screenUV) {
      float screenAspect = uResolution.x / max(uResolution.y, 1.0);
      float artAspect = uArtSize.x / max(uArtSize.y, 1.0);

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

      float bottomFade = smoothstep(0.0, 0.09, vUV.y);
      finalCol = mix(vec3(0.020, 0.024, 0.034), finalCol, 0.25 + 0.75 * bottomFade);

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

    let sceneRT = null;
    let blurTempRT = null;
    let bloomRT = null;
    let dpr = 1;
    let running = false;
    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;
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

    // Non-exclusive user click-to-light: coexists cleanly with slow auto lighting!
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

      smoothX += (pointerX - smoothX) * Math.min(1, dt * 2.6);
      smoothY += (pointerY - smoothY) * Math.min(1, dt * 2.6);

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
