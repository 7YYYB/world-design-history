import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { ROOM, HALF_H, buildStudentRoom } from './room.js?v=20261206v5';
import { createGengarManager } from './gengar.js?v=20261206v5';
import { createParticleIntro } from './intro.js?v=20261206v5';

// ---------------------------------------------------------------------------
// Spotlight Optics Constants (Wheel-Adjustable Beam Radius)
// ---------------------------------------------------------------------------
const CONE_MIN_DEG = 7.5;
const CONE_MAX_DEG = 17.5;
const CONE_DEFAULT_DEG = 14.5;

function calcBeamOptics(deg) {
  const outerRad = THREE.MathUtils.degToRad(deg);
  const innerRad = THREE.MathUtils.degToRad(deg * 0.62);
  return {
    cosOuter: Math.cos(outerRad),
    cosInner: Math.cos(innerRad),
    tanHalf: Math.tan(outerRad),
  };
}

let targetConeDeg = CONE_DEFAULT_DEG;
let currentConeDeg = CONE_DEFAULT_DEG;
const initOptics = calcBeamOptics(CONE_DEFAULT_DEG);

// ---------------------------------------------------------------------------
// DOM Elements
// ---------------------------------------------------------------------------
const sceneCanvas = document.getElementById('scene');
const fxCanvas = document.getElementById('fx');
const fxCtx = fxCanvas.getContext('2d');
const hudEl = document.getElementById('hud');
const brandBtn = document.getElementById('brandBtn');
const azReadout = document.getElementById('azReadout');
const elReadout = document.getElementById('elReadout');
const beamReadout = document.getElementById('beamReadout');
const counterValueEl = document.getElementById('counterValue');
const counterBox = document.getElementById('counterBox');
const speciesTag = document.getElementById('speciesTag');
const soundBtn = document.getElementById('soundBtn');

// ---------------------------------------------------------------------------
// Procedural Midnight Desk & Handheld-Chiptune Audio (Pure Web Audio)
//   - Gentle CRT room hum & night hush while unmuted
//   - Particle genesis swell & desk-lamp flicker click-buzz on intro replay
//   - Retro Game Boy emergence blip
//   - Pentatonic combo escalation + celebratory sparkle chord for rare ghosts
// ---------------------------------------------------------------------------
const AudioFX = (() => {
  let ctx = null;
  let enabled = false;
  let ambientNodes = null;
  const PENTATONIC = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function startAmbient() {
    if (!ctx || ambientNodes) return;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(1.0, now + 0.6);
    master.connect(ctx.destination);

    // Subtle warm midnight CRT low hum (110 Hz + soft 220 Hz overtone)
    const hum1 = ctx.createOscillator();
    hum1.type = 'sine';
    hum1.frequency.value = 110;
    const hum1Gain = ctx.createGain();
    hum1Gain.gain.value = 0.009;
    hum1.connect(hum1Gain).connect(master);
    hum1.start(now);

    const hum2 = ctx.createOscillator();
    hum2.type = 'triangle';
    hum2.frequency.value = 220;
    const hum2Filter = ctx.createBiquadFilter();
    hum2Filter.type = 'lowpass';
    hum2Filter.frequency.value = 340;
    const hum2Gain = ctx.createGain();
    hum2Gain.gain.value = 0.004;
    hum2.connect(hum2Filter).connect(hum2Gain).connect(master);
    hum2.start(now);

    // Faint filtered bedroom CRT hush
    const noiseLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const hush = ctx.createBufferSource();
    hush.buffer = noiseBuf;
    hush.loop = true;
    const hushFilter = ctx.createBiquadFilter();
    hushFilter.type = 'bandpass';
    hushFilter.frequency.value = 720;
    hushFilter.Q.value = 0.7;
    const hushGain = ctx.createGain();
    hushGain.gain.value = 0.0055;
    hush.connect(hushFilter).connect(hushGain).connect(master);
    hush.start(now);

    ambientNodes = { master, hum1, hum2, hush };
  }

  function stopAmbient() {
    if (!ctx || !ambientNodes) return;
    const { master, hum1, hum2, hush } = ambientNodes;
    ambientNodes = null;
    const now = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      setTimeout(() => {
        try {
          hum1.stop();
          hum2.stop();
          hush.stop();
          master.disconnect();
        } catch {}
      }, 280);
    } catch {}
  }

  function toggle() {
    enabled = !enabled;
    if (enabled) {
      ensureCtx();
      startAmbient();
      playClick();
    } else {
      stopAmbient();
    }
    soundBtn.setAttribute('aria-pressed', String(enabled));
  }

  function playClick() {
    if (!enabled) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.setValueAtTime(1180, now + 0.03);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  function playIntroSwell() {
    if (!enabled) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(82, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 4.1);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 4.1);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.exponentialRampToValueAtTime(0.026, now + 2.4);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 4.35);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 4.4);
  }

  function playLampIgnite() {
    if (!enabled) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Tactile desk-lamp mechanical switch click + brief tungsten filament hum
    const clickBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.035), ctx.sampleRate);
    const cd = clickBuf.getChannelData(0);
    for (let i = 0; i < cd.length; i++) {
      cd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (cd.length * 0.22));
    }
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = clickBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    const cGain = ctx.createGain();
    cGain.gain.value = 0.07;
    clickSrc.connect(hp).connect(cGain).connect(ctx.destination);
    clickSrc.start(now);

    const buzz = ctx.createOscillator();
    const bGain = ctx.createGain();
    buzz.type = 'triangle';
    buzz.frequency.setValueAtTime(240, now + 0.03);
    buzz.frequency.exponentialRampToValueAtTime(120, now + 0.45);
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.setValueAtTime(0.03, now + 0.03);
    bGain.gain.setValueAtTime(0.008, now + 0.16);
    bGain.gain.setValueAtTime(0.036, now + 0.26);
    bGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);
    buzz.connect(bGain).connect(ctx.destination);
    buzz.start(now);
    buzz.stop(now + 0.75);
  }

  function playGameBoyChirp() {
    if (!enabled) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.setValueAtTime(520, now + 0.04);
    osc.frequency.setValueAtTime(760, now + 0.085);
    gain.gain.setValueAtTime(0.028, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  function playAlert(comboStep = 0, isRare = false) {
    if (!enabled) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isRare) {
      // Celebratory 3-note handheld sparkle arpeggio for rare radiant ghost
      const notes = [1046.5, 1318.51, 1567.98, 2093.0];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.048;
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.05, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.19);
      });
      return;
    }

    const baseFreq = PENTATONIC[Math.min(comboStep, PENTATONIC.length - 1)];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.setValueAtTime(baseFreq * 1.498, now + 0.045);
    gain.gain.setValueAtTime(0.052, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function playDissolve() {
    if (!enabled) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const sample = i % 3 === 0 ? Math.random() * 2 - 1 : data[i - 1] || 0;
      data[i] = sample * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.15);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  function playZap() {
    if (!enabled) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.setValueAtTime(125, now + 0.03);
    osc.frequency.setValueAtTime(280, now + 0.055);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  return {
    toggle,
    playIntroSwell,
    playLampIgnite,
    playGameBoyChirp,
    playAlert,
    playDissolve,
    playZap,
  };
})();

soundBtn.addEventListener('click', () => AudioFX.toggle());

// ---------------------------------------------------------------------------
// Three.js Renderer, Scene, Camera & Selective UnrealBloomPass
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas: sceneCanvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.56, 0.28, 0.88);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / Math.max(h, 1);

  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  fxCanvas.width = Math.floor(w * dpr);
  fxCanvas.height = Math.floor(h * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  camera.aspect = aspect;
  // Adaptive desk-seated framing across widescreen, square, and mobile portrait viewports
  const deskCamZ = aspect < 1.08 ? 6.15 / Math.max(aspect * 0.94, 0.54) : 6.0;
  camera.position.set(0, aspect < 0.75 ? 0.55 : 0.30, THREE.MathUtils.clamp(deskCamZ, 5.8, 10.6));
  camera.lookAt(0, -0.45, -1.8);
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// Shared Spotlight & Particle-Intro Uniforms
// ---------------------------------------------------------------------------
const spotUniforms = {
  uBulbPos: { value: new THREE.Vector3(0, 0.15, 0.30) },
  uConeDir: { value: new THREE.Vector3(0, -0.05, -1).normalize() },
  uCosOuter: { value: initOptics.cosOuter },
  uCosInner: { value: initOptics.cosInner },
  uTanHalf: { value: initOptics.tanHalf },
  uTime: { value: 0 },
};

const introUniforms = {
  uRevealY: { value: -HALF_H - 0.15 },
  uRevealActive: { value: 1.0 },
  uLampPower: { value: 0.0 },
  uLampReveal: { value: 0.0 },
};

const roomRig = buildStudentRoom(scene, spotUniforms, introUniforms);
const particleIntro = createParticleIntro(scene, introUniforms);

// ---------------------------------------------------------------------------
// Subtle Room-Clipped Volumetric Cone + Multi-Scale Square Dust Motes
// ---------------------------------------------------------------------------
function createVolumetricCone() {
  const length = 14.5;
  const tipRadius = 0.18;
  const geo = new THREE.CylinderGeometry(1.0, 1.0, length, 56, 1, true);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, length * 0.5);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: spotUniforms.uTime,
      uLampPower: introUniforms.uLampPower,
      uTanHalf: spotUniforms.uTanHalf,
    },
    vertexShader: /* glsl */ `
      uniform float uTanHalf;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float zFrac = clamp(position.z / 14.5, 0.0, 1.0);
        float endRad = 14.5 * uTanHalf;
        float coneRad = mix(0.18, endRad, zFrac);
        vec3 scaledPos = vec3(position.xy * coneRad, position.z);
        float slopeZ = -(endRad - 0.18) / 14.5;
        vec3 coneNormal = normalize(vec3(normal.xy, slopeZ));

        vLocalPos = scaledPos;
        vec4 wp = modelMatrix * vec4(scaledPos, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPos = viewMatrix * wp;
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * coneNormal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLampPower;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        if (uLampPower < 0.01) discard;
        if (abs(vWorldPos.x) > 5.59 || abs(vWorldPos.y) > 3.69 || vWorldPos.z < -4.49 || vWorldPos.z > 3.16) {
          discard;
        }
        float wallMarginX = smoothstep(5.59, 5.45, abs(vWorldPos.x));
        float wallMarginY = smoothstep(3.69, 3.55, abs(vWorldPos.y));
        float wallMarginZ = smoothstep(-4.49, -4.35, vWorldPos.z) * smoothstep(3.16, 3.00, vWorldPos.z);
        float wallFade = wallMarginX * wallMarginY * wallMarginZ;

        float t = clamp(vLocalPos.z / 14.5, 0.0, 1.0);
        float along = pow(1.0 - t, 1.55) * smoothstep(0.0, 0.04, t);
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.5);
        float alpha = along * fresnel * wallFade * 0.078 * uLampPower;
        gl_FragColor = vec4(vec3(1.0), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  return new THREE.Mesh(geo, mat);
}

function createDustParticles(count = 760) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * (ROOM.w - 0.6);
    positions[i * 3 + 1] = (Math.random() - 0.5) * (ROOM.h - 0.5);
    positions[i * 3 + 2] = THREE.MathUtils.randFloat(ROOM.backZ + 0.25, ROOM.glassZ - 0.15);

    const r = Math.random();
    let size;
    let hdrBoost;
    if (r < 0.66) {
      size = 1.7 + Math.random() * 2.1;
      hdrBoost = 0.85 + Math.random() * 0.45;
    } else if (r < 0.89) {
      size = 4.6 + Math.random() * 4.6;
      hdrBoost = 0.70 + Math.random() * 0.42;
    } else {
      size = 6.6 + Math.random() * 5.8;
      hdrBoost = 1.52 + Math.random() * 0.72;
    }

    seeds[i * 4] = Math.random() * Math.PI * 2;
    seeds[i * 4 + 1] = 0.25 + Math.random() * 0.85;
    seeds[i * 4 + 2] = size;
    seeds[i * 4 + 3] = hdrBoost;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBulbPos: spotUniforms.uBulbPos,
      uConeDir: spotUniforms.uConeDir,
      uCosOuter: spotUniforms.uCosOuter,
      uCosInner: spotUniforms.uCosInner,
      uTime: spotUniforms.uTime,
      uLampPower: introUniforms.uLampPower,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform vec3 uBulbPos;
      uniform vec3 uConeDir;
      uniform float uCosOuter;
      uniform float uCosInner;
      uniform float uTime;
      uniform float uLampPower;
      uniform float uPixelRatio;
      varying float vLum;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        pos.x += sin(uTime * 0.28 * aSeed.y + aSeed.x) * 0.20;
        pos.y += cos(uTime * 0.24 * aSeed.y + aSeed.x * 1.7) * 0.24;
        pos.z += sin(uTime * 0.21 * aSeed.y + aSeed.x * 0.9) * 0.18;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vec3 toP = wp.xyz - uBulbPos;
        float dist = length(toP);
        float align = dot(toP / max(dist, 0.0001), normalize(uConeDir));
        float lit = smoothstep(uCosOuter - 0.004, uCosInner, align) * uLampPower;
        float atten = 1.0 / (1.0 + 0.03 * dist * dist);

        float twinkle = 0.82 + 0.18 * sin(uTime * 2.6 + aSeed.x * 5.0);
        vLum = mix(0.20, aSeed.w * twinkle, lit);
        vAlpha = (lit * atten * 0.86 + 0.035) * (0.25 + 0.75 * uLampPower);

        vec4 mvPos = viewMatrix * wp;
        gl_PointSize = aSeed.z * uPixelRatio * (11.5 / max(-mvPos.z, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLum;
      varying float vAlpha;
      void main() {
        gl_FragColor = vec4(vec3(vLum), vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);
  return points;
}

createDustParticles();

// ---------------------------------------------------------------------------
// Obsidian Matte Metal Shader for Desk Lamp (Tight Hairline Fresnel Rim!)
// ---------------------------------------------------------------------------
function createLampShellMaterial({
  baseLum = 0.014,
  rimLum = 0.18,
  fresnelPow = 3.8,
  topSheen = 0.016,
  side = THREE.FrontSide,
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseLum: { value: baseLum },
      uRimLum: { value: rimLum },
      uFresnelPow: { value: fresnelPow },
      uTopSheen: { value: topSheen },
      uLampPower: introUniforms.uLampPower,
      uLampReveal: introUniforms.uLampReveal,
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldNormal;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        vNormalView = normalize(normalMatrix * normal);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBaseLum;
      uniform float uRimLum;
      uniform float uFresnelPow;
      uniform float uTopSheen;
      uniform float uLampPower;
      uniform float uLampReveal;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldNormal;

      void main() {
        if (uLampReveal < 0.01) discard;
        // Tight high-exponent Fresnel so flat horizontal base stays sleek obsidian dark while edges catch crisp rim light
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - ndotv, uFresnelPow);
        float topLift = max(0.0, vWorldNormal.y) * uTopSheen;
        float rimBoost = fresnel * uRimLum * (0.52 + 0.48 * uLampPower);
        float val = (uBaseLum + topLift + rimBoost) * uLampReveal;
        gl_FragColor = vec4(vec3(val), uLampReveal);
      }
    `,
    transparent: true,
    side,
  });
}

// ---------------------------------------------------------------------------
// Articulated Study Desk Lamp Mounted Directly on the Student's Desk
// ---------------------------------------------------------------------------
function buildDeskLamp() {
  const lampRoot = new THREE.Group();
  lampRoot.position.set(0, ROOM.deskY, 0.12);
  scene.add(lampRoot);

  // Separate obsidian material tuning for base (deep weighted dark metal) vs dome shade & anodized stems
  const baseShellMat = createLampShellMaterial({
    baseLum: 0.009,
    rimLum: 0.095,
    fresnelPow: 4.8,
    topSheen: 0.007,
    side: THREE.FrontSide,
  });
  const shadeShellMat = createLampShellMaterial({
    baseLum: 0.014,
    rimLum: 0.22,
    fresnelPow: 3.4,
    topSheen: 0.022,
    side: THREE.DoubleSide,
  });
  const armMat = createLampShellMaterial({
    baseLum: 0.032,
    rimLum: 0.14,
    fresnelPow: 3.6,
    topSheen: 0.012,
    side: THREE.FrontSide,
  });
  const jointMat = createLampShellMaterial({
    baseLum: 0.068,
    rimLum: 0.22,
    fresnelPow: 3.0,
    topSheen: 0.024,
    side: THREE.FrontSide,
  });

  const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.65, 0.11, 48), baseShellMat);
  baseMesh.position.y = 0.055;
  lampRoot.add(baseMesh);

  const baseRimMat = new THREE.MeshBasicMaterial({
    color: 0xc8c8c8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const baseRim = new THREE.Mesh(new THREE.RingGeometry(0.625, 0.65, 64), baseRimMat);
  baseRim.rotation.x = -Math.PI / 2;
  baseRim.position.y = 0.012;
  lampRoot.add(baseRim);

  const dialRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const dialRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 0.97, 72), dialRingMat);
  dialRing.rotation.x = -Math.PI / 2;
  dialRing.position.y = 0.01;
  lampRoot.add(dialRing);

  const tickVertices = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const inner = i % 3 === 0 ? 0.88 : 0.92;
    const outer = 0.96;
    tickVertices.push(Math.cos(a) * inner, 0.012, Math.sin(a) * inner);
    tickVertices.push(Math.cos(a) * outer, 0.012, Math.sin(a) * outer);
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickVertices, 3));
  const tickMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  lampRoot.add(new THREE.LineSegments(tickGeo, tickMat));

  const yawArcMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const yawArc = new THREE.Mesh(new THREE.RingGeometry(0.93, 0.99, 32, 1, -0.42, 0.84), yawArcMat);
  yawArc.rotation.x = -Math.PI / 2;
  yawArc.position.y = 0.016;
  lampRoot.add(yawArc);

  const yawPivot = new THREE.Group();
  yawPivot.position.y = 0.11;
  lampRoot.add(yawPivot);

  const lowerLen = 1.15;
  const lowerArmGroup = new THREE.Group();
  lowerArmGroup.rotation.x = -0.24;
  yawPivot.add(lowerArmGroup);

  const lowerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, lowerLen, 16), armMat);
  lowerStem.position.y = lowerLen * 0.5;
  lowerArmGroup.add(lowerStem);

  const elbowGroup = new THREE.Group();
  elbowGroup.position.y = lowerLen;
  elbowGroup.rotation.x = 0.52;
  lowerArmGroup.add(elbowGroup);

  elbowGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), jointMat));

  const upperLen = 0.96;
  const upperStem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, upperLen, 16), armMat);
  upperStem.position.y = upperLen * 0.5;
  elbowGroup.add(upperStem);

  const headPivot = new THREE.Group();
  headPivot.position.y = upperLen;
  elbowGroup.add(headPivot);

  headPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), jointMat));

  const shadeGeo = new THREE.SphereGeometry(0.36, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.56);
  shadeGeo.rotateX(-Math.PI / 2);
  const shadeMesh = new THREE.Mesh(shadeGeo, shadeShellMat);
  shadeMesh.position.z = 0.14;
  headPivot.add(shadeMesh);

  const rimRingMat = new THREE.MeshBasicMaterial({ color: 0xe6e6e6, transparent: true, opacity: 0 });
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.354, 0.01, 10, 48), rimRingMat);
  rimRing.position.z = 0.207;
  headPivot.add(rimRing);

  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), transparent: true, opacity: 0 });
  const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 24), bulbMat);
  bulbMesh.scale.set(1, 1, 0.62);
  bulbMesh.position.z = 0.10;
  headPivot.add(bulbMesh);

  const bulbOrigin = new THREE.Object3D();
  bulbOrigin.position.z = 0.18;
  headPivot.add(bulbOrigin);
  bulbOrigin.add(createVolumetricCone());

  return {
    lampRoot,
    yawPivot,
    yawArc,
    lowerArmGroup,
    elbowGroup,
    headPivot,
    bulbOrigin,
    bulbMat,
    baseRimMat,
    dialRingMat,
    tickMat,
    yawArcMat,
    rimRingMat,
  };
}

const lamp = buildDeskLamp();

// ---------------------------------------------------------------------------
// 2D Pure Monochrome Electronic Pixel-Block Dissolve & Emergence FX on #fx
// ---------------------------------------------------------------------------
const dissolveBlocks = [];

function spawnDissolveBurst(worldPos, isRare = false, isSmallPuff = false) {
  const projected = worldPos.clone().project(camera);
  const cx = (projected.x * 0.5 + 0.5) * window.innerWidth;
  const cy = (-projected.y * 0.5 + 0.5) * window.innerHeight;

  const count = isSmallPuff ? 16 : isRare ? 54 : 36;
  for (let i = 0; i < count; i++) {
    const isSquare = isSmallPuff ? true : Math.random() < (isRare ? 0.55 : 0.45);
    const speedScale = isSmallPuff ? 0.45 : isRare ? 1.28 : 1.0;
    const vx = (Math.random() - 0.5) * (isSquare ? 180 : 320) * speedScale;
    const vy = ((Math.random() - 0.5) * (isSquare ? 160 : 100) - (isSmallPuff ? 65 : 16)) * speedScale;
    const sq = (isSmallPuff ? 2.5 : 3) + Math.random() * (isRare ? 8 : 6);
    const shadeRoll = Math.random();
    let color = '#ffffff';
    if (!isRare && shadeRoll < 0.28) color = '#cccccc';
    else if (!isRare && shadeRoll < 0.45) color = '#949494';

    dissolveBlocks.push({
      x: cx + (Math.random() - 0.5) * (isSmallPuff ? 24 : 52),
      y: cy + (Math.random() - 0.5) * (isSmallPuff ? 24 : 52),
      vx,
      vy,
      w: isSquare ? sq : 10 + Math.random() * (isRare ? 34 : 26),
      h: isSquare ? sq : 2 + Math.random() * 2,
      life: 0,
      maxLife: (isSmallPuff ? 0.24 : 0.26) + Math.random() * 0.30,
      color,
    });
  }
}

// ---------------------------------------------------------------------------
// Counter + Combo Escalation + Electronic Ghost Gengar Swarm
// ---------------------------------------------------------------------------
let foundCount = 0;
let comboStep = 0;
let comboTimer = 0;
let rotomFlicker = 0;
let speciesTagTimer = null;

function showSpeciesTag(species) {
  if (!species || !speciesTag) return;
  speciesTag.textContent = species.name;
  speciesTag.classList.toggle('rare', Boolean(species.isRare));
  speciesTag.classList.add('show');
  if (speciesTagTimer) clearTimeout(speciesTagTimer);
  speciesTagTimer = setTimeout(() => {
    speciesTag.classList.remove('show');
    speciesTag.classList.remove('rare');
  }, 950);
}

function incrementCounter(isRare = false) {
  foundCount += 1;
  counterValueEl.textContent = String(foundCount).padStart(3, '0');
  counterBox.classList.remove('pulse');
  void counterBox.offsetWidth;
  counterBox.classList.add('pulse');
  setTimeout(() => counterBox.classList.remove('pulse'), isRare ? 340 : 210);
}

const gengarManager = createGengarManager(scene, camera, spotUniforms, introUniforms, {
  gameBoyScreenPos: roomRig.gameBoyScreenPos,
  onGameBoyEmerge: (screenPos) => {
    roomRig.triggerGameBoySurge();
    spawnDissolveBurst(screenPos, false, true);
    AudioFX.playGameBoyChirp();
  },
  onRotomZap: () => {
    rotomFlicker = 1.0;
    AudioFX.playZap();
  },
  onCatch: ({ isRare, species }) => {
    incrementCounter(isRare);
    showSpeciesTag(species);
    AudioFX.playAlert(comboStep, isRare);
    comboStep = Math.min(comboStep + 1, 5);
    comboTimer = 2.6;
  },
  onVanish: ({ pos, isRare }) => {
    spawnDissolveBurst(pos, isRare, false);
    AudioFX.playDissolve();
  },
});

// ---------------------------------------------------------------------------
// Nonlinear Ergonomic Zero-Click Pointer & Touch Control
//   Central 70% of viewport -> surgical precision across desk, hutch, window & poster
//   Outer 30% edges         -> smoothly accelerates around to 0° ("THANKS FOR PLAYING")
// ---------------------------------------------------------------------------
const PITCH_MAX = 1.04;

let currentYaw = Math.PI;
let targetYaw = Math.PI;
let currentPitch = -0.06;
let targetPitch = -0.06;

function updatePointerAim(clientX, clientY) {
  const nx = THREE.MathUtils.clamp((clientX / Math.max(window.innerWidth, 1)) * 2 - 1, -1, 1);
  const ny = THREE.MathUtils.clamp(-((clientY / Math.max(window.innerHeight, 1)) * 2 - 1), -1, 1);

  const sign = Math.sign(nx);
  const a = Math.abs(nx);
  const yawOffset = (0.44 * a + 0.74 * Math.pow(a, 3.2)) * Math.PI * sign;
  targetYaw = Math.PI - yawOffset;
  targetPitch = ny * PITCH_MAX;
}

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  updatePointerAim(e.clientX, e.clientY);
});

// Smooth 1-finger drag/glide control on mobile & touchscreens (prevent page scroll on canvas only)
sceneCanvas.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length > 0) {
      e.preventDefault();
      updatePointerAim(e.touches[0].clientX, e.touches[0].clientY);
    }
  },
  { passive: false }
);

sceneCanvas.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 0) {
      e.preventDefault();
      updatePointerAim(e.touches[0].clientX, e.touches[0].clientY);
    }
  },
  { passive: false }
);

// Smooth mouse-wheel control for spotlight beam radius (7.5° – 17.5°)
window.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * 0.012;
    targetConeDeg = THREE.MathUtils.clamp(targetConeDeg - delta, CONE_MIN_DEG, CONE_MAX_DEG);
  },
  { passive: false }
);

// Click "GENGAR LAMP" title anytime to replay the 5.6s particle-sculpted genesis intro
function replayIntro() {
  hudEl.classList.add('intro-hidden');
  gengarManager.setEnabled(false);
  particleIntro.reset();
  targetYaw = Math.PI;
  targetPitch = -0.06;
  targetConeDeg = CONE_DEFAULT_DEG;
  AudioFX.playIntroSwell();
}

brandBtn.addEventListener('click', replayIntro);

// ---------------------------------------------------------------------------
// Main Animation Loop
// ---------------------------------------------------------------------------
handleResize();
window.addEventListener('resize', handleResize);

const clock = new THREE.Clock();
let totalElapsed = 0;
const tmpBulbPos = new THREE.Vector3();
const tmpBulbFwd = new THREE.Vector3();
const tmpBulbQuat = new THREE.Quaternion();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  totalElapsed += dt;
  const elapsed = totalElapsed;
  spotUniforms.uTime.value = elapsed;

  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) comboStep = 0;
  }

  if (rotomFlicker > 0) {
    rotomFlicker = Math.max(0, rotomFlicker - dt * 5.2);
  }

  // Step 5.6s particle-sculpted opening reveal
  const introState = particleIntro.update(dt);
  if (introState.justIgnited) {
    AudioFX.playLampIgnite();
  }

  if (introState.done && rotomFlicker > 0.001) {
    const dip = rotomFlicker * 0.30 * (0.4 + 0.6 * Math.abs(Math.sin(elapsed * 95)));
    introUniforms.uLampPower.value = Math.max(0.55, 1.0 - dip);
  }

  const power = introUniforms.uLampPower.value;
  const lampReveal = introUniforms.uLampReveal.value;
  lamp.bulbMat.opacity = lampReveal;
  lamp.bulbMat.color.setScalar(0.15 + power * 2.35);
  lamp.baseRimMat.opacity = lampReveal;
  lamp.rimRingMat.opacity = lampReveal;
  lamp.dialRingMat.opacity = 0.20 * lampReveal;
  lamp.tickMat.opacity = 0.20 * lampReveal;
  lamp.yawArcMat.opacity = 0.82 * lampReveal;

  // Fade in HUD smoothly as lamp ignites; enable ghosts only AFTER intro settles (then 1.45s quiet pause!)
  if (introState.progress >= 0.78) {
    hudEl.classList.remove('intro-hidden');
  }
  if (introState.done) {
    gengarManager.setEnabled(true);
  }

  const smooth = 1 - Math.exp(-13 * dt);
  currentYaw += (targetYaw - currentYaw) * smooth;
  currentPitch += (targetPitch - currentPitch) * smooth;
  currentConeDeg += (targetConeDeg - currentConeDeg) * smooth;

  const beamOptics = calcBeamOptics(currentConeDeg);
  spotUniforms.uCosOuter.value = beamOptics.cosOuter;
  spotUniforms.uCosInner.value = beamOptics.cosInner;
  spotUniforms.uTanHalf.value = beamOptics.tanHalf;

  lamp.yawPivot.rotation.y = currentYaw;
  lamp.yawArc.rotation.z = currentYaw - Math.PI * 0.5;
  lamp.lowerArmGroup.rotation.x = -0.22 + currentPitch * 0.16;
  lamp.elbowGroup.rotation.x = 0.5 - currentPitch * 0.34;
  const stemPitchSum = lamp.lowerArmGroup.rotation.x + lamp.elbowGroup.rotation.x;
  lamp.headPivot.rotation.x = -currentPitch - stemPitchSum;

  lamp.lampRoot.updateMatrixWorld(true);

  lamp.bulbOrigin.getWorldPosition(tmpBulbPos);
  lamp.bulbOrigin.getWorldQuaternion(tmpBulbQuat);
  tmpBulbFwd.set(0, 0, 1).applyQuaternion(tmpBulbQuat).normalize();

  spotUniforms.uBulbPos.value.copy(tmpBulbPos);
  spotUniforms.uConeDir.value.copy(tmpBulbFwd);

  const azDeg = ((THREE.MathUtils.radToDeg(currentYaw) % 360) + 360) % 360;
  const elDeg = THREE.MathUtils.radToDeg(currentPitch);
  azReadout.textContent = `${azDeg.toFixed(1)}°`;
  elReadout.textContent = `${elDeg.toFixed(1)}°`;
  beamReadout.textContent = `${currentConeDeg.toFixed(1)}°`;

  roomRig.updateProps(dt, elapsed, gengarManager.getActiveGhosts());
  gengarManager.update(dt, elapsed);

  composer.render();

  fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (let i = dissolveBlocks.length - 1; i >= 0; i--) {
    const b = dissolveBlocks[i];
    b.life += dt;
    if (b.life >= b.maxLife) {
      dissolveBlocks.splice(i, 1);
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= Math.pow(0.18, dt);
    b.vy *= Math.pow(0.24, dt);
    const alpha = 1 - b.life / b.maxLife;
    fxCtx.globalAlpha = alpha;
    fxCtx.fillStyle = b.color;
    fxCtx.fillRect(b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h);
  }
  fxCtx.globalAlpha = 1;
}

animate();
