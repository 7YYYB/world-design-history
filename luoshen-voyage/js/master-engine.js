import * as THREE from 'three';
import { MediaRoomAct, SpottedTunnelAct, LayeredScrollAct, FourRingsAct } from './acts-1-to-4.js?v=20261211g';
import { DotscapeAct, PortalSanctuaryAct, StarrySilkLineAct, RollerFinaleAct } from './acts-5-to-8.js?v=20261211g';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-5, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ============================================================================
// 8 CONTINUOUS ACTS & USER-CURATED 2:14 (134s) CINEMATIC PACING TIMELINE
// Default (easeStop ON, 1.00x): 7s -> 6s -> 60s -> 8s -> 12s -> 11s -> 23s -> 8s = 2:14
// Transition types:
//   0=inkBloom, 1=portalExpand, 2=cloudWave, 4=fastSilkCurtain,
//   5=scrollToRing, 6=ringToPixel, 7=jadeZoomPortal
// ============================================================================
const TIMELINE = [
  { name: '一 · 演播室环卷', start: 0.000, end: 0.088, center: 0.036, tone: 'dark',  transOut: 1, baseSec: 5.00 },
  { name: '二 · 粒子漩涡',   start: 0.068, end: 0.160, center: 0.114, tone: 'dark',  transOut: 0, baseSec: 4.29 },
  { name: '三 · 十二幕长卷', start: 0.138, end: 0.376, center: 0.256, tone: 'light', transOut: 5, baseSec: 47.00 },
  { name: '四 · 洛神四环',   start: 0.352, end: 0.464, center: 0.408, tone: 'dark',  transOut: 6, baseSec: 5.71 },
  { name: '五 · 像素叙事',   start: 0.440, end: 0.588, center: 0.514, tone: 'dark',  transOut: 7, baseSec: 9.09 },
  { name: '六 · 游丝活画',   start: 0.562, end: 0.688, center: 0.625, tone: 'dark',  transOut: 4, baseSec: 7.86 },
  { name: '七 · 星河长廊',   start: 0.662, end: 0.896, center: 0.777, tone: 'dark',  transOut: 2, baseSec: 17.65 },
  { name: '八 · 紫檀卷轴',   start: 0.858, end: 1.000, center: 0.945, tone: 'light', transOut: 0, baseSec: 6.08 },
];

// Curated Calligraphic Verses for Act 3's 12 Handscroll Scenes (Pure Calligraphy, Zero Red Seals)
const SCROLL_POETRY = [
  { verse: '日既西倾，车殆马烦', verse2: '余从京域，言归东藩，背伊阙，越轘辕', pos: 'top-left' },
  { verse: '容与乎阳林，流眄乎洛川', verse2: '尔乃税驾乎蘅皋，秣驷乎芝田', pos: 'bottom-left' },
  { verse: '睹一丽人，于岩之畔', verse2: '精移神骇，忽焉思散，俯则未察，仰以殊观', pos: 'top-right' },
  { verse: '仿佛兮若轻云之蔽月', verse2: '飘飖兮若流风之回雪，翩若惊鸿，婉若游龙', pos: 'vertical-left' },
  { verse: '凌波微步，罗袜生尘', verse2: '动无常则，若危若安；进止难期，若往若还', pos: 'vertical-left' },
  { verse: '托微波而通辞', verse2: '无良媒以接欢兮，愿诚素之先达', pos: 'top-left' },
  { verse: '解玉佩以要之', verse2: '抗琼珶以和予兮，指潜渊而为期', pos: 'top-left' },
  { verse: '神光离合，乍阴乍阳', verse2: '竦轻躯以鹤立，若将飞而未翔', pos: 'bottom-right' },
  { verse: '戏清流，翔神渚', verse2: '采明珠，拾翠羽；从南湘之二妃，携汉滨之游女', pos: 'vertical-left' },
  { verse: '六龙俨其齐首，载云车之容裔', verse2: '屏翳收风，川后静波，冯夷鸣鼓', pos: 'vertical-left' },
  { verse: '浮长川而忘反，思绵绵而增慕', verse2: '夜耿耿而不寐，沾繁霜而至曙', pos: 'bottom-right' },
  { verse: '背下陵高，足往神留', verse2: '遗情想像，顾望怀愁', pos: 'vertical-right' },
];

// Exact contiguous primary-act intervals matching resolveTimeline() handoffs (sum = 1.000)
const ACT_BOUNDS = TIMELINE.map((act, i) => {
  const pStart = i === 0 ? 0.0 : 0.5 * (TIMELINE[i].start + TIMELINE[i - 1].end);
  const pEnd = i === TIMELINE.length - 1 ? 1.0 : 0.5 * (TIMELINE[i + 1].start + TIMELINE[i].end);
  return { pStart, pEnd, span: pEnd - pStart };
});

// ============================================================================
// DOM & AUDIO SETUP
// ============================================================================
const stageCanvas = document.getElementById('stage');
const chalkCanvas = document.getElementById('chalkCanvas');
const chalkCtx = chalkCanvas.getContext('2d');
const cursorEl = document.getElementById('cursor');
const preloader = document.getElementById('preloader');
const loadArc = document.getElementById('loadArc');
const enterBtn = document.getElementById('enterBtn');
const scrollCue = document.getElementById('scrollCue');
const rewindBtn = document.getElementById('rewindBtn');
const hudTopSeal = document.getElementById('hudTopSeal');
const autoBtn = document.getElementById('autoBtn');
const autoIcon = document.getElementById('autoIcon');
const soundBtn = document.getElementById('soundBtn');
const wavePath = document.getElementById('wavePath');
const bgAudio = document.getElementById('bgAudio');
const actDotBtns = Array.from(document.querySelectorAll('.act-dot'));
const paceBtn = document.getElementById('paceBtn');
const pacePanel = document.getElementById('pacePanel');
const paceClose = document.getElementById('paceClose');
const paceTotalBadge = document.getElementById('paceTotalBadge');
const paceSlidersEl = document.getElementById('paceSliders');
const easeStopToggle = document.getElementById('easeStopToggle');
const easeStopHint = document.getElementById('easeStopHint');
const paceSaveBtn = document.getElementById('paceSave');
const paceResetBtn = document.getElementById('paceReset');
const paceToast = document.getElementById('paceToast');
const scrollPoetryCard = document.getElementById('scrollPoetryCard');
const scrollPoetryMain = document.getElementById('scrollPoetryMain');
const scrollPoetrySub = document.getElementById('scrollPoetrySub');

const ORIGINAL_TITLE = document.title;

// ============================================================================
// SINGLE UNIFIED WEBGL2 RENDERER + DUAL OFFSCREEN RENDER TARGETS
// ============================================================================
const renderer = new THREE.WebGLRenderer({
  canvas: stageCanvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;

let vw = window.innerWidth;
let vh = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

const makeRT = (w, h) => new THREE.WebGLRenderTarget(w, h, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
  type: THREE.UnsignedByteType,
  depthBuffer: true,
});

const rtA = makeRT(Math.max(2, Math.floor(vw * dpr)), Math.max(2, Math.floor(vh * dpr)));
const rtB = makeRT(Math.max(2, Math.floor(vw * dpr)), Math.max(2, Math.floor(vh * dpr)));

const texLoader = new THREE.TextureLoader();
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

// Instantiate All 8 Visual Worlds
const mediaRoomAct = new MediaRoomAct(renderer, texLoader, maxAniso);
const tunnelAct = new SpottedTunnelAct();
const scrollAct = new LayeredScrollAct(texLoader, maxAniso);
const ringsAct = new FourRingsAct(renderer, maxAniso);
const dotscapeAct = new DotscapeAct();
const sanctuaryAct = new PortalSanctuaryAct(texLoader, maxAniso);
const silkLineAct = new StarrySilkLineAct(texLoader, maxAniso);
const rollerAct = new RollerFinaleAct(texLoader, maxAniso);

const ACTS = [
  mediaRoomAct,
  tunnelAct,
  scrollAct,
  ringsAct,
  dotscapeAct,
  sanctuaryAct,
  silkLineAct,
  rollerAct,
];

// ============================================================================
// MASTER COMPOSITOR SHADER (5 Artistic Transitions + Ink-Bloom Entry + Grain)
// ============================================================================
const compScene = new THREE.Scene();
const compCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const compMat = new THREE.ShaderMaterial({
  uniforms: {
    tA: { value: rtA.texture },
    tB: { value: rtB.texture },
    uBlend: { value: 0.0 },
    uTransType: { value: 0 },
    uReveal: { value: 0.0 },
    uTime: { value: 0.0 },
    uRes: { value: new THREE.Vector2(vw * dpr, vh * dpr) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
  fragmentShader: `
    uniform sampler2D tA, tB;
    uniform float uBlend, uReveal, uTime;
    uniform int uTransType;
    uniform vec2 uRes;
    varying vec2 vUv;

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    float fbm(vec2 p){
      float v=0.0, a=0.5;
      for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.04+vec2(11.3,5.7); a*=0.5; }
      return v;
    }

    void main() {
      vec3 col;
      vec2 c = vUv - 0.5;
      vec2 aspectC = vec2(c.x * (uRes.x / max(1.0, uRes.y)), c.y);

      if (uBlend <= 0.001) {
        col = texture2D(tA, vUv).rgb;
      } else if (uBlend >= 0.999) {
        col = texture2D(tB, vUv).rgb;
      } else {
        float b = uBlend;

        if (uTransType == 0) {
          // 0 · Sleep-Well Dual-Pass Organic Ink-Bloom Expansion
          float dist = length(aspectC);
          float n = (fbm(vUv * 5.2 + vec2(0.0, uTime * 0.06)) - 0.5) * 0.26;
          float rad = b * 1.48;
          float mask = smoothstep(rad + 0.06, rad - 0.06, dist + n);
          float rim = smoothstep(0.10, 0.0, abs((dist + n) - rad)) * sin(b * 3.14159);
          vec3 colA = texture2D(tA, vUv).rgb;
          vec3 colB = texture2D(tB, vUv).rgb;
          col = mix(colA, colB, mask);
          col = mix(col, vec3(0.89, 0.70, 0.32), rim * 0.65);

        } else if (uTransType == 1) {
          // 1 · Concentric Portal Expand & Gentle Zoom-Through (Studio -> Tunnel)
          float dist = length(aspectC);
          float ang = atan(c.y, c.x);
          float jag = sin(ang * 9.0 + uTime * 0.8) * 0.03 + cos(ang * 15.0 - b * 5.0) * 0.015;
          float rad = pow(b, 1.15) * 1.45;
          vec2 uvA = 0.5 + c * (1.0 - b * 0.28);
          vec2 uvB = 0.5 + c * (1.18 - b * 0.18);
          vec3 colA = texture2D(tA, clamp(uvA, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(tB, clamp(uvB, 0.001, 0.999)).rgb;
          float m = smoothstep(rad + 0.07, rad - 0.05, dist + jag);
          float rim = smoothstep(0.08, 0.0, abs((dist + jag) - rad)) * sin(b * 3.14159);
          col = mix(colA, colB, m);
          col = mix(col, vec3(0.95, 0.91, 0.82), rim * 0.72);

        } else if (uTransType == 2) {
          // 2 · Silky Feathered Six-Dynasties Cloud-Mist Lift (Act 7 Starfield -> Act 8 Rosewood Scroll!)
          float eB = smoothstep(0.0, 1.0, b);
          float wave = sin(vUv.x * 5.8 + uTime * 0.55) * 0.048 + cos(vUv.x * 10.5 - eB * 3.0) * 0.022;
          float yLine = mix(-0.24, 1.24, eB) + wave;
          float m = smoothstep(yLine + 0.18, yLine - 0.16, vUv.y);
          float mistGlow = smoothstep(0.24, 0.0, abs(vUv.y - yLine)) * sin(eB * 3.14159);
          // Subtle soft upward arrival float for Act 8 silk paper so entry feels weightless & fluid!
          vec2 uvA = vec2(vUv.x, clamp(vUv.y + eB * 0.025, 0.001, 0.999));
          vec2 uvB = vec2(vUv.x, clamp(vUv.y - (1.0 - eB) * 0.040, 0.001, 0.999));
          vec3 colA = texture2D(tA, uvA).rgb;
          vec3 colB = texture2D(tB, uvB).rgb;
          float crossSoft = smoothstep(0.18, 0.94, eB) * 0.28;
          col = mix(colA, colB, clamp(max(m, crossSoft), 0.0, 1.0));
          col = mix(col, vec3(0.95, 0.87, 0.68), mistGlow * 0.42);

        } else if (uTransType == 3) {
          // 3 · Dot-Matrix Crystallization Dissolve (4 Rings -> Luminous Dotscape!)
          float pitch = max(4.0, floor(uRes.y / 148.0));
          vec2 cellUv = (floor(gl_FragCoord.xy / pitch) + 0.5) * pitch / uRes;
          vec2 local = fract(gl_FragCoord.xy / pitch) - 0.5;
          float d = length(local);
          float k = clamp((0.64 - d) / 0.28, 0.0, 1.0);
          float dotMask = 0.42 + 0.58 * k * k * (3.0 - 2.0 * k);

          float pixelate = smoothstep(0.0, 0.55, b);
          vec2 uvA = mix(vUv, cellUv, pixelate);
          vec3 colA = texture2D(tA, uvA).rgb * mix(1.0, dotMask, pixelate);
          vec3 colB = texture2D(tB, vUv).rgb;
          float crossF = smoothstep(0.28, 0.92, b);
          col = mix(colA, colB, crossF);

        } else if (uTransType == 4) {
          // 4 · Fast Analytic Luminous Golden Silk Curtain Sweep (Right -> Left, Zero FBM Jank!)
          float wave = sin(vUv.y * 11.0 + uTime * 1.4) * 0.055 + cos(vUv.y * 19.0 - b * 6.0) * 0.025;
          float edge = mix(1.16, -0.16, b) + wave;
          float m = smoothstep(edge - 0.055, edge + 0.055, vUv.x);
          float streak = smoothstep(0.075, 0.0, abs(vUv.x - edge)) * sin(b * 3.14159);
          vec3 colA = texture2D(tA, vUv).rgb;
          vec3 colB = texture2D(tB, vUv).rgb;
          col = mix(colA, colB, m);
          col += vec3(0.95, 0.78, 0.38) * streak * 0.55;

        } else if (uTransType == 5) {
          // 5 · Flat Handscroll Curls & Wraps Into Act 4's Painted Ring (Act 3 -> Act 4!)
          float r = length(aspectC);
          float ang = atan(aspectC.y, aspectC.x);
          float ringR = mix(0.88, 0.31, smoothstep(0.0, 0.85, b));
          float bandHalf = mix(0.55, 0.115, smoothstep(0.0, 0.82, b));

          // Seamless mirrored polar mapping eliminates any 12:00 seam line!
          float triAng = 1.0 - abs(fract((ang / 6.2831853) + 0.5 + b * 0.34) * 2.0 - 1.0);
          vec2 polarUv = vec2(clamp(triAng, 0.01, 0.99), clamp(0.5 + (r - ringR) / max(0.08, bandHalf * 2.0), 0.01, 0.99));
          float warpK = smoothstep(0.04, 0.72, b);
          vec2 uvA = mix(vUv, polarUv, warpK);
          vec3 colA = texture2D(tA, clamp(uvA, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(tB, vUv).rgb;

          // Isolate the curling silk band against Act 4's emerging indigo ring space
          float inBand = 1.0 - smoothstep(bandHalf * 0.85, bandHalf * 1.28, abs(r - ringR));
          float bandMask = mix(1.0, inBand, smoothstep(0.08, 0.55, b));
          float goldRim = smoothstep(0.032, 0.0, abs(abs(r - ringR) - bandHalf)) * sin(b * 3.14159);

          vec3 curled = mix(colB, colA, bandMask * (1.0 - smoothstep(0.58, 0.96, b)));
          col = curled + vec3(0.92, 0.74, 0.34) * goldRim * 0.65;

        } else if (uTransType == 6) {
          // 6 · Painted Ring Uncurls Outward & Crystallizes Into Pixel World (Act 4 -> Act 5!)
          float r = length(aspectC);
          float ang = atan(aspectC.y, aspectC.x);
          float ringR = mix(0.31, 0.96, smoothstep(0.0, 0.82, b));
          float bandHalf = mix(0.14, 0.62, smoothstep(0.0, 0.82, b));

          // Seamless mirrored uncurl mapping eliminates any radial seam!
          float triAng2 = 1.0 - abs(fract((ang / 6.2831853) + 0.5 - b * 0.30) * 2.0 - 1.0);
          vec2 uncurlUv = vec2(clamp(triAng2, 0.01, 0.99), clamp(0.5 + (r - ringR) / max(0.12, bandHalf * 2.0), 0.01, 0.99));
          vec2 uvA = mix(vUv, uncurlUv, smoothstep(0.0, 0.60, b) * (1.0 - smoothstep(0.65, 1.0, b)));

          // Dot-matrix crystallization mask aligning directly with Act 5's pixel grid
          float pitch = max(4.0, floor(uRes.y / 126.0));
          vec2 cellUv = (floor(gl_FragCoord.xy / pitch) + 0.5) * pitch / uRes;
          vec2 local = fract(gl_FragCoord.xy / pitch) - 0.5;
          float k = clamp((0.64 - length(local)) / 0.28, 0.0, 1.0);
          float dotMask = mix(0.42, 1.0, k * k * (3.0 - 2.0 * k));

          float pix = smoothstep(0.12, 0.62, b);
          vec3 colA = texture2D(tA, clamp(mix(uvA, cellUv, pix * 0.65), 0.001, 0.999)).rgb * mix(1.0, dotMask, pix);
          vec3 colB = texture2D(tB, vUv).rgb;

          float expandMask = smoothstep(ringR + 0.14, ringR - 0.12, r);
          float crossF = clamp(mix(expandMask * smoothstep(0.10, 0.72, b), 1.0, smoothstep(0.62, 0.95, b)), 0.0, 1.0);
          float goldRim = smoothstep(0.045, 0.0, abs(r - ringR)) * sin(b * 3.14159);
          col = mix(colA, colB, crossF) + vec3(0.55, 0.92, 0.78) * goldRim * 0.55;

        } else {
          // 7 · Luminous Pixel Jade Bi Zoom-Through Portal (Act 5 -> Act 6 Fig 10 Painting!)
          float dist = length(aspectC);
          float rad = pow(b, 1.08) * 1.48;
          vec2 uvA = 0.5 + c * (1.0 - b * 0.42);
          vec2 uvB = 0.5 + c * (1.14 - b * 0.14);
          vec3 colA = texture2D(tA, clamp(uvA, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(tB, clamp(uvB, 0.001, 0.999)).rgb;

          float m = smoothstep(rad + 0.09, rad - 0.08, dist);
          float jadeRim = smoothstep(0.11, 0.0, abs(dist - rad)) * sin(b * 3.14159);
          col = mix(colA, colB, m);
          col += mix(vec3(0.45, 0.90, 0.76), vec3(0.96, 0.86, 0.58), b) * jadeRim * 0.68;
        }
      }

      // Opening Preloader -> Act 1 Dual-Pass Sleep-Well Ink-Bloom Reveal!
      if (uReveal < 0.999) {
        float dist = length(aspectC);
        float n = (fbm(vUv * 5.0 + vec2(0.0, uTime * 0.05)) - 0.5) * 0.22;
        float sil = smoothstep(uReveal * 2.15 - 0.08, uReveal * 2.15, dist + n);
        float rev = smoothstep(max(0.0, uReveal - 0.10) * 2.30 - 0.08, max(0.0, uReveal - 0.10) * 2.30, dist + n);
        vec3 indigoInk = vec3(0.047, 0.102, 0.200);
        vec3 silkPaper = vec3(0.957, 0.922, 0.843);
        col = mix(col, indigoInk, rev);
        col = mix(col, silkPaper, sil);
      }

      // Subtle Sleep-Well Paper-Grain Luminosity Cohesion across ALL 8 Acts!
      float grain = (hash(vUv * uRes * 0.65 + fract(uTime * 7.0) * 50.0) - 0.5) * 0.022;
      col += grain;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
  depthTest: false,
  depthWrite: false,
});
compScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compMat));

// ============================================================================
// PRELOADER ASSET PROGRESS & ENTRY
// ============================================================================
const CIRCUM = 502.65;
const corePromises = [
  ...mediaRoomAct.loadPromises,
  ...scrollAct.loadPromises,
  ...ringsAct.loadPromises,
  ...sanctuaryAct.loadPromises,
  ...silkLineAct.loadPromises,
  ...rollerAct.loadPromises,
];
let loadedCount = 0;
let revealStarted = false;
let revealProg = 0;

function warmupAllActsGPU() {
  // Compile EVERY shader & upload EVERY decoded texture (incl. all 10 Act-7 plates!) to GPU VRAM upfront
  // -> Completely eliminates first-frame hitches/stutters on transitions (especially Act 6 -> Act 7)!
  const warmRT = makeRT(256, 144);
  const zeroPtr = new THREE.Vector2(0, 0);
  for (let i = 0; i < ACTS.length; i++) {
    try {
      renderer.compile(ACTS[i].scene, ACTS[i].camera);
      const samples = (i === 2 || i === 6) ? [0.05, 0.35, 0.65, 0.95] : (i === 7 ? [0.0, 0.35, 0.75] : [0.25]);
      for (const sp of samples) {
        ACTS[i].render(renderer, warmRT, 0.016, 0.1, sp, zeroPtr);
      }
    } catch (_) {}
  }
  renderer.setRenderTarget(null);
  warmRT.dispose();
}

Promise.all(corePromises.map((p) => p.finally(() => {
  loadedCount++;
  const ratio = loadedCount / Math.max(1, corePromises.length);
  loadArc.style.strokeDashoffset = (CIRCUM * (1 - ratio)).toFixed(2);
}))).then(() => {
  warmupAllActsGPU();
  loadArc.style.strokeDashoffset = '0';
  enterBtn.hidden = false;
});

function enterExperience() {
  if (revealStarted) return;
  revealStarted = true;
  preloader.classList.add('is-leaving');
  document.body.classList.remove('is-locked');
  setAudio(true);
  setTimeout(() => { preloader.style.display = 'none'; }, 900);
}

enterBtn.addEventListener('click', enterExperience);

// ============================================================================
// AUDIO, AUTO-GLIDE & NAVIGATION CONTROLS
// ============================================================================
let audioOn = false;
let targetVol = 0;
let autoGlide = false;
let autoP = 0;

function setAudio(next) {
  audioOn = Boolean(next);
  soundBtn.setAttribute('aria-pressed', String(audioOn));
  if (audioOn) {
    bgAudio.play().catch(() => {});
    targetVol = 0.42;
  } else {
    targetVol = 0;
  }
}

function setAutoGlide(next) {
  const enable = Boolean(next);
  if (enable) {
    const maxS = Math.max(1, document.documentElement.scrollHeight - vh);
    if (window.scrollY >= maxS - 6) {
      window.scrollTo(0, 0);
      smoothP = 0;
      autoP = 0;
    } else {
      autoP = clamp(window.scrollY / maxS, 0, 1);
    }
  }
  autoGlide = enable;
  autoBtn.classList.toggle('is-active', autoGlide);
  autoIcon.innerHTML = autoGlide
    ? '<rect x="6" y="5" width="4" height="14" fill="currentColor"/><rect x="14" y="5" width="4" height="14" fill="currentColor"/>'
    : '<polygon points="8,5 19,12 8,19" fill="currentColor"/>';
}

soundBtn.addEventListener('click', () => setAudio(!audioOn));
autoBtn.addEventListener('click', () => setAutoGlide(!autoGlide));

// ============================================================================
// PERSISTENT PER-ACT SPEED & EASE-STOP CONTROLLER (2:14 Curated Default!)
// ============================================================================
const PACING_STORAGE_KEY = 'luoshen_voyage_pacing_v3';
const DEFAULT_SPEEDS = [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
let pacingConfig = {
  speeds: [...DEFAULT_SPEEDS],
  easeStop: true,
};

function findPrimaryActForProgress(p) {
  for (let i = 0; i < ACT_BOUNDS.length; i++) {
    if (p <= ACT_BOUNDS[i].pEnd || i === ACT_BOUNDS.length - 1) return i;
  }
  return ACT_BOUNDS.length - 1;
}

function getActRawDpPerSec(idx, p) {
  const mult = pacingConfig.speeds[idx] ?? 1.0;
  const targetSec = TIMELINE[idx].baseSec / Math.max(0.1, mult);
  let dpPerSec = ACT_BOUNDS[idx].span / Math.max(0.5, targetSec);
  if (pacingConfig.easeStop) {
    const actCfg = TIMELINE[idx];
    const localActP = clamp((p - actCfg.start) / Math.max(1e-5, actCfg.end - actCfg.start), 0, 1);
    const centerDip = Math.exp(-Math.pow((localActP - 0.5) / 0.18, 2.0));
    dpPerSec *= (1.0 - 0.52 * centerDip);
  }
  return dpPerSec;
}

function getAutoDpPerSec(p) {
  const idx = findPrimaryActForProgress(p);
  let v = getActRawDpPerSec(idx, p);
  // Smooth velocity cross-blend across act boundaries (+/-0.012) -> ZERO abrupt speed jumps entering Act 8 or any act!
  const hw = 0.012;
  if (idx > 0 && p - ACT_BOUNDS[idx].pStart < hw) {
    const t = smoothstep(-hw, hw, p - ACT_BOUNDS[idx].pStart);
    v = lerp(getActRawDpPerSec(idx - 1, p), v, t);
  } else if (idx < ACT_BOUNDS.length - 1 && ACT_BOUNDS[idx].pEnd - p < hw) {
    const t = smoothstep(-hw, hw, p - ACT_BOUNDS[idx].pEnd);
    v = lerp(v, getActRawDpPerSec(idx + 1, p), t);
  }
  return v;
}

function estimateActSec(idx) {
  const b = ACT_BOUNDS[idx];
  const steps = 40;
  const dp = b.span / steps;
  let sum = 0;
  for (let k = 0; k < steps; k++) {
    const p = b.pStart + (k + 0.5) * dp;
    sum += dp / Math.max(1e-6, getAutoDpPerSec(p));
  }
  return sum;
}

function formatDurationMMSS(totalSec) {
  const rounded = Math.max(1, Math.round(totalSec));
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function refreshPaceReadouts() {
  let totalSec = 0;
  const inputs = paceSlidersEl ? paceSlidersEl.querySelectorAll('.pace-slider') : [];
  inputs.forEach((inp, idx) => {
    const val = pacingConfig.speeds[idx];
    const sec = estimateActSec(idx);
    totalSec += sec;
    const valSpan = inp.parentElement.querySelector('.pace-row__val');
    if (valSpan) valSpan.textContent = `${Math.round(sec)}s · ${val.toFixed(2)}×`;
  });
  if (paceTotalBadge) {
    paceTotalBadge.textContent = `总长 ${formatDurationMMSS(totalSec)}`;
  }
}

function loadPacingConfig() {
  try {
    const raw = localStorage.getItem(PACING_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.speeds) && parsed.speeds.length === TIMELINE.length) {
      pacingConfig.speeds = parsed.speeds.map((v) => clamp(Number(v) || 1.0, 0.3, 2.8));
    }
    if (typeof parsed.easeStop === 'boolean') {
      pacingConfig.easeStop = parsed.easeStop;
    }
  } catch (_) {}
}

function applyPacingToUI() {
  if (easeStopToggle) {
    easeStopToggle.checked = pacingConfig.easeStop;
    easeStopHint.textContent = pacingConfig.easeStop ? '当前：各幕节点轻缓停呼吸' : '当前：严格匀速连播';
  }
  scrollAct.easeStop = pacingConfig.easeStop;
  const inputs = paceSlidersEl ? paceSlidersEl.querySelectorAll('.pace-slider') : [];
  inputs.forEach((inp, idx) => {
    inp.value = pacingConfig.speeds[idx].toFixed(2);
  });
  refreshPaceReadouts();
}

let toastTimer = null;
function showPaceToast(msg) {
  if (!paceToast) return;
  paceToast.textContent = msg;
  paceToast.classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => paceToast.classList.remove('is-shown'), 2200);
}

function savePacingConfig(msg = '已保存，下次打开自动沿用') {
  try {
    localStorage.setItem(PACING_STORAGE_KEY, JSON.stringify(pacingConfig));
    showPaceToast(msg);
  } catch (_) {
    showPaceToast('本地存储不可用，本次会话仍生效');
  }
}

function togglePacePanel(force) {
  if (!pacePanel) return;
  const open = typeof force === 'boolean' ? force : !pacePanel.classList.contains('is-open');
  pacePanel.classList.toggle('is-open', open);
  pacePanel.setAttribute('aria-hidden', String(!open));
  paceBtn.classList.toggle('is-active', open);
  paceBtn.setAttribute('aria-expanded', String(open));
}

if (paceSlidersEl) {
  TIMELINE.forEach((act, idx) => {
    const row = document.createElement('div');
    row.className = 'pace-row';
    row.innerHTML = `
      <div class="pace-row__meta">
        <button type="button" class="pace-row__name" data-jump="${idx}" title="点击跳转预览">${act.name}</button>
        <span class="pace-row__val">1.00×</span>
      </div>
      <input class="pace-slider" type="range" min="0.30" max="2.80" step="0.05" value="1.00" data-act="${idx}" aria-label="${act.name} 速度" />
    `;
    const slider = row.querySelector('.pace-slider');
    const valSpan = row.querySelector('.pace-row__val');
    slider.addEventListener('input', () => {
      const v = clamp(Number(slider.value) || 1.0, 0.3, 2.8);
      pacingConfig.speeds[idx] = v;
      refreshPaceReadouts();
    });
    row.querySelector('.pace-row__name').addEventListener('click', () => {
      glideToProgress(TIMELINE[idx].center);
    });
    paceSlidersEl.appendChild(row);
  });
}

loadPacingConfig();
applyPacingToUI();

if (easeStopToggle) {
  easeStopToggle.addEventListener('change', () => {
    pacingConfig.easeStop = Boolean(easeStopToggle.checked);
    scrollAct.easeStop = pacingConfig.easeStop;
    easeStopHint.textContent = pacingConfig.easeStop ? '当前：各幕节点轻缓停呼吸' : '当前：严格匀速连播';
    refreshPaceReadouts();
  });
}
if (paceBtn) paceBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePacePanel(); });
if (paceClose) paceClose.addEventListener('click', () => togglePacePanel(false));
document.addEventListener('pointerdown', (e) => {
  if (!pacePanel || !pacePanel.classList.contains('is-open')) return;
  if (!pacePanel.contains(e.target) && e.target !== paceBtn && !paceBtn.contains(e.target)) {
    togglePacePanel(false);
  }
});
if (paceSaveBtn) paceSaveBtn.addEventListener('click', () => savePacingConfig());
if (paceResetBtn) {
  paceResetBtn.addEventListener('click', () => {
    pacingConfig = { speeds: [...DEFAULT_SPEEDS], easeStop: true };
    applyPacingToUI();
    savePacingConfig('已恢复 2:14 默认节奏并保存');
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    document.title = '洛水烟起，卷尚半展 · QILULU';
    if (audioOn) bgAudio.pause();
  } else {
    document.title = ORIGINAL_TITLE;
    if (audioOn) bgAudio.play().catch(() => {});
  }
});

function glideToProgress(p) {
  setAutoGlide(false);
  const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  window.scrollTo({ top: clamp(p, 0, 1) * maxS, behavior: 'smooth' });
}

actDotBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.act);
    if (TIMELINE[idx]) glideToProgress(TIMELINE[idx].center);
  });
});

hudTopSeal.addEventListener('click', () => glideToProgress(0));
rewindBtn.addEventListener('click', () => glideToProgress(0));

window.addEventListener('wheel', () => { if (autoGlide) setAutoGlide(false); }, { passive: true });
window.addEventListener('touchstart', () => { if (autoGlide) setAutoGlide(false); }, { passive: true });

window.addEventListener('keydown', (e) => {
  if (document.body.classList.contains('is-locked')) {
    if ((e.code === 'Space' || e.code === 'Enter') && !enterBtn.hidden) {
      e.preventDefault();
      enterExperience();
    }
    return;
  }
  if (e.code === 'KeyH') {
    e.preventDefault();
    togglePacePanel();
    return;
  }
  if (e.code === 'Escape' && pacePanel && pacePanel.classList.contains('is-open')) {
    togglePacePanel(false);
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    setAutoGlide(!autoGlide);
  } else if (e.key >= '1' && e.key <= '8') {
    glideToProgress(TIMELINE[Number(e.key) - 1].center);
  } else if (e.key === '0' || e.key === 'Home') {
    glideToProgress(0);
  }
});

// ============================================================================
// POINTER PARALLAX, RING HOVER INTERACTION & ACT 1 CHALK TRAIL
// ============================================================================
const ptrTarget = new THREE.Vector2(0, 0);
const ptrSmooth = new THREE.Vector2(0, 0);
let curX = -100, curY = -100, tgtX = -100, tgtY = -100;
const trailPts = [];
const TRAIL_LIFE = 600;
let currentPrimaryAct = 0;

window.addEventListener('pointermove', (e) => {
  tgtX = e.clientX;
  tgtY = e.clientY;
  cursorEl.classList.add('is-visible');

  const nx = (e.clientX / Math.max(1, vw)) * 2 - 1;
  const ny = (e.clientY / Math.max(1, vh)) * 2 - 1;
  ptrTarget.set(nx, ny);

  // Interactive hover spin-flourish on Act 4 Four Rings!
  if (currentPrimaryAct === 3) {
    const hit = ringsAct.onPointerHover(nx, ny);
    cursorEl.classList.toggle('is-active', hit);
  } else {
    cursorEl.classList.toggle('is-active', Boolean(e.target?.closest?.('button, a')));
  }

  // Dry-chalk trail in Act 1 Media Room
  if (currentPrimaryAct === 0 && !document.body.classList.contains('is-locked')) {
    const now = performance.now();
    const prev = trailPts[trailPts.length - 1];
    if (prev) {
      const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
      if (dist < 2.2) return;
      const steps = Math.min(4, Math.floor(dist / 16));
      for (let s = 1; s < steps; s++) {
        const f = s / steps;
        trailPts.push({
          x: lerp(prev.x, e.clientX, f) + (Math.random() - 0.5) * 1.4,
          y: lerp(prev.y, e.clientY, f) + (Math.random() - 0.5) * 1.4,
          t: now - (1 - f) * 12,
          jit: (Math.random() - 0.5) * 2.2,
        });
      }
    }
    trailPts.push({ x: e.clientX, y: e.clientY, t: now, jit: (Math.random() - 0.5) * 2.2 });
  }
});

function renderChalk(now) {
  chalkCtx.clearRect(0, 0, vw, vh);
  while (trailPts.length && now - trailPts[0].t > TRAIL_LIFE) trailPts.shift();
  if (trailPts.length < 2) return;
  chalkCtx.lineCap = 'round';
  chalkCtx.lineJoin = 'round';
  for (let i = 1; i < trailPts.length; i++) {
    const p0 = trailPts[i - 1], p1 = trailPts[i];
    const alpha = Math.pow(Math.max(0, 1 - (now - p1.t) / TRAIL_LIFE), 1.55);
    if (alpha <= 0.01) continue;
    chalkCtx.strokeStyle = `rgba(244, 235, 215, ${(alpha * 0.55).toFixed(3)})`;
    chalkCtx.lineWidth = Math.max(0.8, alpha * 2.3);
    chalkCtx.beginPath();
    chalkCtx.moveTo(p0.x, p0.y);
    chalkCtx.lineTo(p1.x, p1.y);
    chalkCtx.stroke();

    chalkCtx.strokeStyle = `rgba(226, 179, 82, ${(alpha * 0.25).toFixed(3)})`;
    chalkCtx.lineWidth = Math.max(0.5, alpha * 1.0);
    chalkCtx.beginPath();
    chalkCtx.moveTo(p0.x + p0.jit, p0.y - p0.jit * 0.6);
    chalkCtx.lineTo(p1.x + p1.jit, p1.y - p1.jit * 0.6);
    chalkCtx.stroke();
  }
}

// ============================================================================
// RESIZE HANDLER
// ============================================================================
function onResize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  renderer.setPixelRatio(dpr);
  renderer.setSize(vw, vh, false);

  const rtW = Math.max(2, Math.floor(vw * dpr));
  const rtH = Math.max(2, Math.floor(vh * dpr));
  rtA.setSize(rtW, rtH);
  rtB.setSize(rtW, rtH);
  compMat.uniforms.uRes.value.set(rtW, rtH);

  chalkCanvas.width = rtW;
  chalkCanvas.height = rtH;
  chalkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  for (const act of ACTS) act.resize(vw, vh, dpr);
}
window.addEventListener('resize', onResize);
onResize();

// ============================================================================
// SILKY 60FPS MASTER RENDER LOOP (Exponential Damping on Native Scroll!)
// ============================================================================
let smoothP = 0;
let lastTime = performance.now();

function resolveTimeline(p) {
  // Check if p sits inside an overlap zone between act i and act i+1
  for (let i = 0; i < TIMELINE.length - 1; i++) {
    const a = TIMELINE[i];
    const b = TIMELINE[i + 1];
    if (p >= b.start && p <= a.end) {
      const blend = smoothstep(b.start, a.end, p);
      return {
        idxA: i,
        localA: clamp((p - a.start) / Math.max(1e-5, a.end - a.start), 0, 1),
        idxB: i + 1,
        localB: clamp((p - b.start) / Math.max(1e-5, b.end - b.start), 0, 1),
        blend,
        transType: a.transOut,
      };
    }
  }
  // Single active act (zero double-render overhead!)
  for (let i = 0; i < TIMELINE.length; i++) {
    const a = TIMELINE[i];
    if (p >= a.start && p <= a.end) {
      return {
        idxA: i,
        localA: clamp((p - a.start) / Math.max(1e-5, a.end - a.start), 0, 1),
        idxB: -1,
        localB: 0,
        blend: 0,
        transType: 0,
      };
    }
  }
  return { idxA: 7, localA: 1, idxB: -1, localB: 0, blend: 0, transType: 0 };
}

let activePoetryIdx = -1;
function updateScrollPoetry(state) {
  if (!scrollPoetryCard || !revealStarted) return;
  let act3Vis = 0;
  let act3Local = 0;
  if (state.idxA === 2) {
    act3Vis = 1 - state.blend;
    act3Local = state.localA;
  } else if (state.idxB === 2) {
    act3Vis = state.blend;
    act3Local = state.localB;
  }
  // Hide cleanly outside Act 3 or during transitions
  if (act3Vis < 0.04 || act3Local > 0.905) {
    scrollPoetryCard.style.opacity = '0';
    scrollPoetryCard.style.visibility = 'hidden';
    return;
  }

  const fIdx = typeof scrollAct.activeSceneFloat === 'number'
    ? scrollAct.activeSceneFloat
    : clamp((act3Local - 0.095) / 0.800, 0, 1) * (SCROLL_POETRY.length - 1);
  const nearest = clamp(Math.round(fIdx), 0, SCROLL_POETRY.length - 1);
  const dist = Math.abs(fIdx - nearest);

  // Smooth ink-mist appear & dissolve around each scene's focal center (JS smoothstep requires lo < hi!)
  const sceneAlpha = 1.0 - smoothstep(0.16, 0.46, dist);
  const edgeFade = smoothstep(0.04, 0.11, act3Local) * (1.0 - smoothstep(0.855, 0.915, act3Local));
  const alpha = sceneAlpha * smoothstep(0.04, 0.35, act3Vis) * edgeFade;

  if (alpha < 0.008) {
    scrollPoetryCard.style.opacity = '0';
    scrollPoetryCard.style.visibility = 'hidden';
    return;
  }

  if (nearest !== activePoetryIdx) {
    activePoetryIdx = nearest;
    const item = SCROLL_POETRY[nearest];
    scrollPoetryCard.dataset.pos = item.pos;
    scrollPoetryMain.textContent = item.verse;
    scrollPoetrySub.textContent = item.verse2;
  }

  const inv = 1 - alpha;
  scrollPoetryCard.style.visibility = 'visible';
  scrollPoetryCard.style.opacity = alpha.toFixed(3);
  scrollPoetryCard.style.filter = inv > 0.02 ? `blur(${(inv * 10).toFixed(2)}px)` : 'none';
  scrollPoetryCard.style.transform = `translate3d(0, ${(inv * 16).toFixed(2)}px, 0)`;
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;
  const elapsed = now * 0.001;

  // Resolution-independent floating-point Auto-Glide (Exact 3:00 default across 60Hz/144Hz & any projector DPI!)
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  if (autoGlide && !document.body.classList.contains('is-locked')) {
    const dpPerSec = getAutoDpPerSec(autoP);
    autoP = Math.min(1, autoP + dt * dpPerSec);
    window.scrollTo(0, autoP * maxScroll);
    if (autoP >= 1) {
      setAutoGlide(false);
    }
  }

  // Silky Lenis-grade damped virtual progress (full float64 precision during auto-glide -> zero pixel-rounding stutter on 144Hz!)
  const rawP = autoGlide ? autoP : clamp(window.scrollY / maxScroll, 0, 1);
  const dampRate = autoGlide ? 16.0 : 5.8;
  smoothP += (rawP - smoothP) * (1 - Math.exp(-dt * dampRate));
  if (Math.abs(rawP - smoothP) < 0.000015) smoothP = rawP;

  // Dual-pass opening ink-bloom reveal (~1.4s crisp bloom)
  if (revealStarted && revealProg < 1) {
    revealProg = Math.min(1, revealProg + dt * 0.85);
  }

  // Smooth pointer & custom cursor
  ptrSmooth.lerp(ptrTarget, 1 - Math.exp(-dt * 4.8));
  curX = lerp(curX, tgtX, 1 - Math.exp(-dt * 12));
  curY = lerp(curY, tgtY, 1 - Math.exp(-dt * 12));
  cursorEl.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;

  // Resolve active Act(s) & seamless GPU transition blend
  const state = resolveTimeline(smoothP);
  const primary = (state.idxB >= 0 && state.blend > 0.5) ? state.idxB : state.idxA;

  if (primary !== currentPrimaryAct) {
    currentPrimaryAct = primary;
    actDotBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === primary));
    document.body.dataset.tone = TIMELINE[primary].tone;
  }

  // Whisper scroll cue & finale rewind orb visibility
  scrollCue.classList.toggle('is-hidden', smoothP > 0.015 || !revealStarted);
  rewindBtn.classList.toggle('is-visible', smoothP > 0.96);

  // Render Act A to rtA (ALWAYS active)
  ACTS[state.idxA].render(renderer, rtA, dt, elapsed, state.localA, ptrSmooth);

  // Render Act B to rtB ONLY inside transition overlap windows!
  if (state.idxB >= 0 && state.blend > 0.001) {
    ACTS[state.idxB].render(renderer, rtB, dt, elapsed, state.localB, ptrSmooth);
  }

  // Update Act 3 Calligraphic Poetry Overlay (synced directly to live scroll camera!)
  updateScrollPoetry(state);

  // Master Compositor Pass to Screen
  renderer.setRenderTarget(null);
  renderer.setViewport(0, 0, vw, vh);
  compMat.uniforms.uBlend.value = state.blend;
  compMat.uniforms.uTransType.value = state.transType;
  compMat.uniforms.uReveal.value = revealProg;
  compMat.uniforms.uTime.value = elapsed;
  renderer.render(compScene, compCam);

  // Dry-chalk trail (Act 1)
  renderChalk(now);

  // Smooth acoustic guqin volume & waveform icon
  if (bgAudio) {
    bgAudio.volume = clamp(lerp(bgAudio.volume, targetVol, 1 - Math.exp(-dt * 4.5)), 0, 1);
    if (!audioOn && bgAudio.volume < 0.008 && !bgAudio.paused) bgAudio.pause();
    const amp = audioOn ? 7.2 : 0.2;
    const ph = elapsed * 4.5;
    const y1 = (11 + Math.sin(ph) * amp).toFixed(1);
    const y2 = (11 - Math.sin(ph + 1.2) * amp).toFixed(1);
    wavePath.setAttribute('d', `M2 11 Q 6 ${y1}, 10 11 T 18 11 T 26 ${y2} T 34 11`);
  }
}

requestAnimationFrame(animate);
