import * as THREE from './lib/three.module.min.js';

const FLOOR_Y = -1.56;
const SCROLL_RADIUS = 5.35;
const SCROLL_HEIGHT = 3.10;
const SCROLL_Y = 0.54;
const CAROUSEL_CENTER_Z = 0.18;

const canvas = document.getElementById('studioCanvas');
const trailCanvas = document.getElementById('trailCanvas');
const trailCtx = trailCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.NoToneMapping;

const mainScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 60);
const baseCamPos = new THREE.Vector3(0, 0.34, 9.75);
const baseLookAt = new THREE.Vector3(0, -0.10, -0.25);
camera.position.copy(baseCamPos);
camera.lookAt(baseLookAt);

let dpr = renderer.getPixelRatio();
let rtW = Math.max(2, Math.floor(window.innerWidth * dpr));
let rtH = Math.max(2, Math.floor(window.innerHeight * dpr));

const propNormalRT = new THREE.WebGLRenderTarget(rtW, rtH, {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  format: THREE.RGBAFormat,
  type: THREE.UnsignedByteType,
  depthBuffer: true
});

const sceneRT = new THREE.WebGLRenderTarget(rtW, rtH, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
  type: THREE.UnsignedByteType,
  depthBuffer: true
});

// ============================================================================
// 1. GLOSSY DARK STUDIO FLOOR WITH LIVE ROTATING SCROLL REFLECTIONS
// ============================================================================
const MAX_REFLECTORS = 8;
const reflectorPositions = Array.from({ length: MAX_REFLECTORS }, () => new THREE.Vector3());
const reflectorColors = Array.from({ length: MAX_REFLECTORS }, () => new THREE.Vector3());

const floorMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uRefPos: { value: reflectorPositions },
    uRefCol: { value: reflectorColors }
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uRefPos[8];
    uniform vec3 uRefCol[8];
    varying vec3 vWorldPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float contactShadow(vec2 p, vec2 c, vec2 r, float strength) {
      vec2 q = (p - c) / r;
      return 1.0 - strength * exp(-dot(q, q) * 1.9);
    }

    void main() {
      vec2 xz = vWorldPos.xz;

      // Subtle concrete studio floor texture & sheen variation
      float n1 = noise2(xz * 1.15);
      float n2 = noise2(xz * 4.2 + 7.1);
      float sheen = 0.78 + 0.22 * n1 + 0.08 * n2;

      vec3 col = vec3(0.036, 0.036, 0.042);

      // Soft warm/cool overhead studio bounce pools (matching steven.com floor sheen)
      float centerGlow = exp(-dot((xz - vec2(-0.95, 0.25)) * vec2(0.28, 0.58), (xz - vec2(-0.95, 0.25)) * vec2(0.28, 0.58)));
      float rightWarm = exp(-dot((xz - vec2(1.95, 0.42)) * vec2(0.36, 0.64), (xz - vec2(1.95, 0.42)) * vec2(0.36, 0.64)));
      col += vec3(0.21, 0.19, 0.17) * centerGlow * sheen * 0.85;
      col += vec3(0.30, 0.175, 0.08) * rightWarm * sheen * 0.82;

      // Live reflections from rotating Luoshenfu scroll screens
      for (int i = 0; i < 8; i++) {
        vec3 sp = uRefPos[i];
        // Pull reflection slightly inward toward camera specular line on floor
        vec2 target = mix(sp.xz, vec2(sp.x * 0.46, 0.55), 0.44);
        vec2 d = (xz - target) * vec2(0.48, 0.78);
        float pool = exp(-dot(d, d) * 1.15);
        float vis = smoothstep(2.4, -1.5, sp.z);
        col += uRefCol[i] * pool * vis * sheen * 0.34;
      }

      // Grounded contact shadows beneath cast & props
      float sh = 1.0;
      sh *= contactShadow(xz, vec2(0.0, -0.08), vec2(0.95, 0.65), 0.72);   // center table
      sh *= contactShadow(xz, vec2(-1.22, -0.20), vec2(0.85, 0.55), 0.65); // Luoshen
      sh *= contactShadow(xz, vec2(1.22, -0.18), vec2(0.85, 0.55), 0.65);  // Cao Zhi
      sh *= contactShadow(xz, vec2(-2.90, 1.45), vec2(0.95, 0.52), 0.70);  // Cameraman
      sh *= contactShadow(xz, vec2(2.85, 1.62), vec2(0.75, 0.46), 0.68);   // Producer
      sh *= contactShadow(xz, vec2(0.84, 2.15), vec2(0.62, 0.38), 0.72);   // Foreground tripod
      col *= sh;

      // Smooth fade into dark void at edges & rear horizon
      float radial = length(xz * vec2(0.115, 0.18));
      float vig = 1.0 - smoothstep(0.46, 1.12, radial);
      col = mix(vec3(0.032, 0.032, 0.038), col, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
  depthWrite: true,
  depthTest: true
});

const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), floorMaterial);
floorMesh.rotation.x = -Math.PI * 0.5;
floorMesh.position.set(0, FLOOR_Y, -1.5);
mainScene.add(floorMesh);

// ============================================================================
// 2. CONTINUOUS REVOLVING 《洛神赋图》 ANCIENT SILK HANDSCROLL (LEFT -> RIGHT)
// ============================================================================
const scrollCarouselGroup = new THREE.Group();
scrollCarouselGroup.position.set(0, 0, CAROUSEL_CENTER_Z);
// Start framed heroically on Act 1 (洛水驻马 on right) -> Act 2 (洛神初现 center) -> Act 3 (left)
scrollCarouselGroup.rotation.y = 0.62 * Math.PI;
mainScene.add(scrollCarouselGroup);

const texLoader = new THREE.TextureLoader();
const scrollMaterials = [];

const ancientScrollVertexShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vClipPos;
  varying float vWaveSlope;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Continuous integer-harmonic silk undulation (zero seam across 4 tile joints)
    float cylAngle = atan(pos.x, pos.z);
    float wave = sin(cylAngle * 5.0 - uTime * 0.52) * 0.068
               + sin(cylAngle * 9.0 + uTime * 0.34) * 0.026;
    float dWave = 5.0 * 0.068 * cos(cylAngle * 5.0 - uTime * 0.52)
                + 9.0 * 0.026 * cos(cylAngle * 9.0 + uTime * 0.34);

    vec2 radial = normalize(pos.xz);
    pos.xz += radial * wave;
    pos.y += sin(cylAngle * 4.0 + uTime * 0.38) * 0.022;
    vWaveSlope = dWave;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vec4 cp = projectionMatrix * viewMatrix * wp;
    vClipPos = cp.xyw;
    gl_Position = cp;
  }
`;

const ancientScrollFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uWaveScale;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vClipPos;
  varying float vWaveSlope;

  void main() {
    vec2 ndc = vClipPos.xy / max(0.0001, vClipPos.z);
    float edgeDist = abs(ndc.x);
    float edgeBlur = smoothstep(0.50, 1.02, edgeDist);

    // Sharp center gallery focus with optical peripheral softening
    float blurPx = 0.0007 + edgeBlur * 0.0065;
    vec3 rgb = texture2D(uMap, vUv).rgb * 0.36;
    rgb += texture2D(uMap, clamp(vUv + vec2(blurPx, 0.0), 0.0, 1.0)).rgb * 0.16;
    rgb += texture2D(uMap, clamp(vUv - vec2(blurPx, 0.0), 0.0, 1.0)).rgb * 0.16;
    rgb += texture2D(uMap, clamp(vUv + vec2(0.0, blurPx), 0.0, 1.0)).rgb * 0.10;
    rgb += texture2D(uMap, clamp(vUv - vec2(0.0, blurPx), 0.0, 1.0)).rgb * 0.10;
    rgb += texture2D(uMap, clamp(vUv + vec2(blurPx, blurPx) * 0.7, 0.0, 1.0)).rgb * 0.03;
    rgb += texture2D(uMap, clamp(vUv + vec2(-blurPx, blurPx) * 0.7, 0.0, 1.0)).rgb * 0.03;
    rgb += texture2D(uMap, clamp(vUv + vec2(blurPx, -blurPx) * 0.7, 0.0, 1.0)).rgb * 0.03;
    rgb += texture2D(uMap, clamp(vUv + vec2(-blurPx, -blurPx) * 0.7, 0.0, 1.0)).rgb * 0.03;

    // Warm museum backlighting across center + graceful studio shadow falloff on flanks
    float centerLight = exp(-pow(ndc.x * 1.05, 2.0) * 0.88);
    float lightEnvelope = mix(0.42, 0.96, centerLight);

    // Subtle grazing silk sheen from sculptural undulation
    float silkSheen = clamp(vWaveSlope * 0.14, -0.05, 0.08) * uWaveScale;
    rgb = rgb * (lightEnvelope + silkSheen);

    // Warm golden filament catchlight along inner mounting borders (y ≈ 0.088 & 0.912)
    float filletTop = exp(-pow((vUv.y - 0.912) * 58.0, 2.0));
    float filletBot = exp(-pow((vUv.y - 0.088) * 58.0, 2.0));
    rgb += vec3(0.11, 0.085, 0.048) * (filletTop + filletBot) * centerLight;

    // Soft outer brocade edge vignette + clean disappearance on front studio half
    float edgeV = smoothstep(0.0, 0.045, vUv.y) * smoothstep(1.0, 0.955, vUv.y);
    float backVis = smoothstep(0.65, -1.65, vWorldPos.z);
    float wingFade = 1.0 - smoothstep(0.72, 1.08, edgeDist) * 0.45;
    float alpha = backVis * wingFade * mix(0.35, 1.0, edgeV);

    if (alpha < 0.015) discard;
    gl_FragColor = vec4(rgb, alpha);
  }
`;

// Mineral pigment hues matching Acts 1..8 for synchronized floor reflections
const PLATE_COLORS = [
  new THREE.Vector3(0.84, 0.66, 0.39), // Act 1: warm autumn silk gold
  new THREE.Vector3(0.78, 0.71, 0.56), // Act 2: misty silk ivory
  new THREE.Vector3(0.46, 0.74, 0.62), // Act 3: jade waves & lotus
  new THREE.Vector3(0.84, 0.62, 0.42), // Act 4: warm riverbank ochre
  new THREE.Vector3(0.76, 0.54, 0.46), // Act 5: celestial rosy clouds
  new THREE.Vector3(0.44, 0.68, 0.70), // Act 6: azure six-dragon waves
  new THREE.Vector3(0.82, 0.68, 0.44), // Act 7: moonlit river gold
  new THREE.Vector3(0.56, 0.70, 0.54)  // Act 8: malachite hills & return
];

// 4 contiguous 90-degree segments forming one seamless 360° circular handscroll
// Ordered so increasing rotation.y unfolds Act1 -> Act2 -> ... -> Act8 strictly RIGHT -> LEFT!
const tileThetas = [1.5 * Math.PI, 1.0 * Math.PI, 0.5 * Math.PI, 0.0];

for (let tIdx = 0; tIdx < 4; tIdx++) {
  const tex = texLoader.load(`assets/ancient_scroll_${tIdx}.jpg`);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const geom = new THREE.CylinderGeometry(
    SCROLL_RADIUS,
    SCROLL_RADIUS,
    SCROLL_HEIGHT,
    48,
    8,
    true,
    tileThetas[tIdx],
    Math.PI * 0.5
  );
  // Flip X UV inside cylinder so artwork reads un-mirrored from viewer inside the ring
  const uvAttr = geom.attributes.uv;
  for (let k = 0; k < uvAttr.count; k++) {
    uvAttr.setX(k, 1.0 - uvAttr.getX(k));
  }

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uWaveScale: { value: 1.0 }
    },
    vertexShader: ancientScrollVertexShader,
    fragmentShader: ancientScrollFragmentShader,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide
  });

  const segMesh = new THREE.Mesh(geom, mat);
  segMesh.position.y = SCROLL_Y;
  scrollCarouselGroup.add(segMesh);
  scrollMaterials.push(mat);
}

// Soft backlit warm-gold atmospheric halo behind the ancient scroll
const scrollAuraMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldPos;
    void main() {
      float vert = sin(vUv.y * 3.14159265);
      vert = pow(max(0.0, vert), 1.8);
      float back = smoothstep(-0.8, -4.6, vWorldPos.z);
      float xFalloff = exp(-pow(vWorldPos.x * 0.24, 2.0));
      float glow = vert * back * xFalloff * 0.14;
      gl_FragColor = vec4(vec3(0.84, 0.64, 0.36) * glow, 1.0);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  depthTest: true,
  side: THREE.DoubleSide
});
const scrollAuraMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(SCROLL_RADIUS + 0.26, SCROLL_RADIUS + 0.26, SCROLL_HEIGHT + 1.25, 48, 1, true),
  scrollAuraMat
);
scrollAuraMesh.position.set(0, SCROLL_Y, CAROUSEL_CENTER_Z);
mainScene.add(scrollAuraMesh);

// ============================================================================
// 3. 3D STUDIO PROPS WITH DUAL-PASS NORMAL/ID SOBEL WHITE-LINE SHADER
// ============================================================================
const propsGroup = new THREE.Group();
mainScene.add(propsGroup);

const propMeshes = [];

const propNormalVertexShader = /* glsl */ `
  varying vec3 vViewNormal;
  void main() {
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const propNormalFragmentShader = /* glsl */ `
  uniform float uObjectId;
  varying vec3 vViewNormal;
  void main() {
    vec3 n = normalize(vViewNormal) * 0.5 + 0.5;
    gl_FragColor = vec4(n, uObjectId / 255.0);
  }
`;

const propSobelVertexShader = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vWorldPos;
  void main() {
    vViewNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const propSobelFragmentShader = /* glsl */ `
  uniform sampler2D tNormal;
  uniform vec2 uResolution;
  uniform float uStepTime;
  uniform float uSoftEdge;
  varying vec3 vViewNormal;
  varying vec3 vWorldPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float sampleEdge(vec2 uv, float radiusPx) {
    vec2 texel = radiusPx / uResolution;
    vec4 tl = texture2D(tNormal, uv + vec2(-texel.x,  texel.y));
    vec4 t  = texture2D(tNormal, uv + vec2(     0.0,  texel.y));
    vec4 tr = texture2D(tNormal, uv + vec2( texel.x,  texel.y));
    vec4 l  = texture2D(tNormal, uv + vec2(-texel.x,      0.0));
    vec4 r  = texture2D(tNormal, uv + vec2( texel.x,      0.0));
    vec4 bl = texture2D(tNormal, uv + vec2(-texel.x, -texel.y));
    vec4 b  = texture2D(tNormal, uv + vec2(     0.0, -texel.y));
    vec4 br = texture2D(tNormal, uv + vec2( texel.x, -texel.y));

    vec4 gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
    vec4 gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
    float normalEdge = length(gx.rgb) + length(gy.rgb);
    float idEdge = (abs(gx.a) + abs(gy.a)) * 3.0;
    return normalEdge + idEdge;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 jitter = vec2(
      hash12(vec2(uStepTime * 7.3, floor(gl_FragCoord.y * 0.08))) - 0.5,
      hash12(vec2(floor(gl_FragCoord.x * 0.08), uStepTime * 11.7)) - 0.5
    ) * (0.75 / uResolution);

    float rMain = mix(0.95, 1.85, uSoftEdge);
    float rSub  = mix(0.55, 1.25, uSoftEdge);
    float e1 = sampleEdge(uv, rMain);
    float e2 = sampleEdge(uv + jitter, rSub);

    float line = smoothstep(0.65, 1.85, e1) * 0.88 + smoothstep(0.70, 1.90, e2) * 0.38;
    line = clamp(line, 0.0, 1.0);
    line *= mix(1.0, 0.45, uSoftEdge);

    // Subtle directional lighting & animated diagonal hatching
    vec3 lightDir = normalize(vec3(-0.35, 0.72, 0.58));
    float ndotl = max(0.0, dot(normalize(vViewNormal), lightDir));
    float phase = uStepTime * 3.1;
    float hatchWave = 0.5 + 0.5 * sin((gl_FragCoord.x + gl_FragCoord.y) * 0.78 + phase);
    float hatch = step(0.55, hatchWave) * smoothstep(0.28, 0.92, ndotl) * 0.065 * (1.0 - uSoftEdge * 0.6);

    vec3 bodyCol = vec3(0.038, 0.038, 0.044) + vec3(hatch);
    vec3 lineCol = vec3(0.95, 0.95, 0.93);
    vec3 finalCol = mix(bodyCol, lineCol, line);

    // Subtle floor bounce near bottom feet
    float floorBounce = smoothstep(FLOOR_Y + 0.55, FLOOR_Y, vWorldPos.y) * 0.035;
    finalCol += vec3(0.08, 0.065, 0.05) * floorBounce;

    gl_FragColor = vec4(finalCol, 1.0);
  }
`.replace(/FLOOR_Y/g, FLOOR_Y.toFixed(3));

function addPropMesh(parent, geometry, objectId, softEdge = 0.0) {
  const normalMat = new THREE.ShaderMaterial({
    uniforms: { uObjectId: { value: objectId } },
    vertexShader: propNormalVertexShader,
    fragmentShader: propNormalFragmentShader
  });
  const sobelMat = new THREE.ShaderMaterial({
    uniforms: {
      tNormal: { value: propNormalRT.texture },
      uResolution: { value: new THREE.Vector2(rtW, rtH) },
      uStepTime: { value: 0 },
      uSoftEdge: { value: softEdge }
    },
    vertexShader: propSobelVertexShader,
    fragmentShader: propSobelFragmentShader
  });
  const mesh = new THREE.Mesh(geometry, sobelMat);
  mesh.userData.normalMat = normalMat;
  mesh.userData.sobelMat = sobelMat;
  parent.add(mesh);
  propMeshes.push(mesh);
  return mesh;
}

function buildCylinderBetween(pA, pB, rTop, rBot, segs = 12) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const geom = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  geom.applyQuaternion(quat);
  geom.translate(mid.x, mid.y, mid.z);
  return geom;
}

// 3A. Center Round Studio Table + Wei-Jin Ear-Cup (羽觞) & Jade Pendant (青玉佩)
const tableGroup = new THREE.Group();
tableGroup.position.set(0.0, 0.0, -0.10);
propsGroup.add(tableGroup);

const tableTopY = -0.58;
const topMesh = addPropMesh(tableGroup, new THREE.CylinderGeometry(0.92, 0.90, 0.065, 42), 10);
topMesh.position.y = tableTopY - 0.0325;

const stemMesh = addPropMesh(tableGroup, new THREE.CylinderGeometry(0.105, 0.14, 0.88, 20), 11);
stemMesh.position.y = (tableTopY - 0.065 + FLOOR_Y) * 0.5;

const footMesh = addPropMesh(tableGroup, new THREE.CylinderGeometry(0.32, 0.52, 0.075, 32), 12);
footMesh.position.y = FLOOR_Y + 0.0375;

// Ear-cup (羽觞) on left side of table
const cup = addPropMesh(tableGroup, new THREE.CylinderGeometry(0.055, 0.036, 0.125, 16), 13);
cup.position.set(-0.34, tableTopY + 0.0625, 0.14);

// Jade Bi pendant (青玉佩) standing upright on right side of table
const jadeStand = addPropMesh(tableGroup, new THREE.BoxGeometry(0.09, 0.03, 0.05), 14);
jadeStand.position.set(0.32, tableTopY + 0.015, 0.08);
const jadeDisc = addPropMesh(tableGroup, new THREE.TorusGeometry(0.068, 0.022, 10, 24), 15);
jadeDisc.position.set(0.32, tableTopY + 0.095, 0.08);
jadeDisc.rotation.y = -0.35;

// 3B. Overhead Diagonal Boom Pole & Shotgun Blimp Mic (matching steven.com framing)
const boomStart = new THREE.Vector3(-4.55, 0.88, 1.45);
const boomEnd = new THREE.Vector3(0.75, 2.38, 0.12);
addPropMesh(propsGroup, buildCylinderBetween(boomStart, boomEnd, 0.018, 0.024, 10), 20);

const micMountTop = new THREE.Vector3(-0.18, 2.11, 0.34);
const micMountBot = new THREE.Vector3(-0.08, 1.54, 0.16);
addPropMesh(propsGroup, buildCylinderBetween(micMountTop, micMountBot, 0.012, 0.012, 8), 21);

const blimpDirA = new THREE.Vector3(-0.15, 1.56, 0.16);
const blimpDirB = new THREE.Vector3(-0.02, 1.24, 0.06);
addPropMesh(propsGroup, buildCylinderBetween(blimpDirA, blimpDirB, 0.048, 0.042, 14), 22);

// 3C. Foreground Tall Tripod + Cinema Camera (framing right side of LUOSHEN RHAPSODY)
const fgCamGroup = new THREE.Group();
fgCamGroup.position.set(0.72, 0.0, 2.15);
propsGroup.add(fgCamGroup);

const headPos = new THREE.Vector3(0, -0.54, 0);
const legAnchors = [
  new THREE.Vector3(-0.32, FLOOR_Y,  0.22),
  new THREE.Vector3( 0.42, FLOOR_Y,  0.16),
  new THREE.Vector3(-0.04, FLOOR_Y, -0.40)
];
legAnchors.forEach((foot, idx) => {
  addPropMesh(fgCamGroup, buildCylinderBetween(headPos, foot, 0.020, 0.014, 10), 30 + idx);
});
// Tripod spread ring brace
const braceRing = addPropMesh(fgCamGroup, new THREE.CylinderGeometry(0.16, 0.16, 0.025, 18), 33);
braceRing.position.set(0.02, -1.16, 0.0);

const camHead = new THREE.Group();
camHead.position.set(0, -0.44, 0);
camHead.rotation.y = -0.62; // facing inward toward Luoshen
fgCamGroup.add(camHead);

addPropMesh(camHead, new THREE.CylinderGeometry(0.08, 0.09, 0.11, 14), 34).position.set(0, -0.08, 0);
addPropMesh(camHead, new THREE.BoxGeometry(0.22, 0.19, 0.34), 35).position.set(0, 0.05, 0);
addPropMesh(camHead, new THREE.BoxGeometry(0.07, 0.05, 0.24), 36).position.set(0, 0.18, -0.02);
const lensBarrel = addPropMesh(camHead, new THREE.CylinderGeometry(0.065, 0.06, 0.18, 16), 37);
lensBarrel.rotation.x = Math.PI * 0.5;
lensBarrel.position.set(0, 0.04, 0.24);
addPropMesh(camHead, new THREE.BoxGeometry(0.18, 0.15, 0.09), 38).position.set(0, 0.04, 0.35);

// 3D. Far-Left Blurred Light Stand & Far-Right Blurred Softbox
const leftStand = new THREE.Group();
leftStand.position.set(-3.88, 0, 1.85);
propsGroup.add(leftStand);
const lsTop = new THREE.Vector3(0, 0.85, 0);
[
  new THREE.Vector3(-0.48, FLOOR_Y,  0.22),
  new THREE.Vector3( 0.45, FLOOR_Y,  0.24),
  new THREE.Vector3( 0.02, FLOOR_Y, -0.45)
].forEach((f, idx) => {
  addPropMesh(leftStand, buildCylinderBetween(new THREE.Vector3(0, -0.68, 0), f, 0.022, 0.015, 8), 40 + idx, 1.0);
});
addPropMesh(leftStand, buildCylinderBetween(new THREE.Vector3(0, -0.70, 0), lsTop, 0.024, 0.024, 8), 43, 1.0);
const lampHead = addPropMesh(leftStand, new THREE.CylinderGeometry(0.18, 0.12, 0.26, 12), 44, 1.0);
lampHead.position.set(0.08, 0.94, 0);
lampHead.rotation.z = -0.65;

const rightStand = new THREE.Group();
rightStand.position.set(3.88, 0, 1.80);
propsGroup.add(rightStand);
[
  new THREE.Vector3(-0.44, FLOOR_Y,  0.22),
  new THREE.Vector3( 0.48, FLOOR_Y,  0.20),
  new THREE.Vector3(-0.02, FLOOR_Y, -0.44)
].forEach((f, idx) => {
  addPropMesh(rightStand, buildCylinderBetween(new THREE.Vector3(0, -0.78, 0), f, 0.022, 0.015, 8), 50 + idx, 1.0);
});
addPropMesh(rightStand, buildCylinderBetween(new THREE.Vector3(0, -0.80, 0), new THREE.Vector3(0, 0.72, 0), 0.024, 0.024, 8), 53, 1.0);
const softbox = addPropMesh(rightStand, new THREE.ConeGeometry(0.46, 0.62, 4), 54, 1.0);
softbox.position.set(-0.22, 0.85, 0);
softbox.rotation.z = -1.18;
softbox.rotation.x = 0.25;

// ============================================================================
// 4. WEI-JIN CHARACTER SILHOUETTE PLANES (OPAQUE Z-OCCLUDING WHITE LINEWORK)
// ============================================================================
const charactersGroup = new THREE.Group();
mainScene.add(charactersGroup);

const charVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uSwayAmp;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec3 pos = position;
    // Keep shoes/chair feet pinned at FLOOR_Y while upper torso/head/hands breathe naturally
    float pin = smoothstep(0.04, 0.88, uv.y);
    pos.y += sin(uTime * 1.45 + uSeed) * 0.011 * pin;
    pos.x += sin(uTime * 0.85 + uSeed * 1.3) * uSwayAmp * pin;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const charFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uStepTime;
  uniform float uSeed;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    // 7fps frame-by-frame organic hand-drawn line boiling
    vec2 boil = vec2(
      sin(uStepTime * 19.7 + vUv.y * 16.0 + uSeed),
      cos(uStepTime * 23.1 + vUv.x * 13.0 + uSeed * 1.7)
    ) * 0.00090;

    vec4 tex = texture2D(uMap, clamp(vUv + boil, 0.0, 1.0));
    float mask = tex.a;
    if (mask < 0.44) discard;

    // Sample primary & slightly offset ink channel for crisp facial & expressive line clarity
    vec4 texSub = texture2D(uMap, clamp(vUv - boil * 0.65, 0.0, 1.0));
    float line = max(tex.r, texSub.r * 0.65);
    float shade = tex.g;
    float rim = tex.b;

    // Sculptural diagonal chalk hatching accentuating faces, hands, and lively contours
    float hatchWave = 0.5 + 0.5 * sin((gl_FragCoord.x + gl_FragCoord.y) * 0.84 + uStepTime * 3.4);
    float hatch = step(0.50, hatchWave) * (shade * 0.095 + rim * 0.055);
    float upperGlow = shade * smoothstep(0.55, 0.90, vUv.y);

    vec3 bodyCol = vec3(0.036, 0.036, 0.042) + vec3(hatch) + vec3(0.034, 0.030, 0.026) * upperGlow;
    vec3 lineCol = vec3(0.96, 0.96, 0.935);

    vec3 col = mix(bodyCol, lineCol, smoothstep(0.11, 0.82, line));

    // Gentle warm floor bounce near the feet/chair bottoms
    float feetFade = smoothstep(FLOOR_Y + 0.45, FLOOR_Y, vWorldPos.y);
    col += vec3(0.06, 0.048, 0.036) * feetFade * (1.0 - line * 0.6);

    gl_FragColor = vec4(col, 1.0);
  }
`.replace(/FLOOR_Y/g, FLOOR_Y.toFixed(3));

const charMaterials = [];

async function loadCharacters() {
  const res = await fetch('assets/char_meta.json');
  const meta = await res.json();

  // Exact transmedia studio cast placement calibrated to match steven.com staging
  const placements = [
    { key: 'cameraman', x: -2.42, z:  1.45, height: 2.62, seed: 1.1 },
    { key: 'luoshen',   x: -1.12, z: -0.22, height: 2.08, seed: 2.7 },
    { key: 'caozhi',    x:  1.12, z: -0.18, height: 2.12, seed: 4.3 },
    { key: 'producer',  x:  2.48, z:  1.62, height: 2.70, seed: 6.1 }
  ];

  placements.forEach((cfg) => {
    const info = meta[cfg.key];
    if (!info) return;
    const tex = texLoader.load(info.file);
    tex.colorSpace = THREE.NoColorSpace;
    tex.premultiplyAlpha = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const width = cfg.height * info.aspect;
    const geom = new THREE.PlaneGeometry(width, cfg.height, 8, 12);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uStepTime: { value: 0 },
        uSeed: { value: cfg.seed },
        uSwayAmp: { value: 0.014 }
      },
      vertexShader: charVertexShader,
      fragmentShader: charFragmentShader,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(geom, mat);
    // Align bottom edge directly onto FLOOR_Y
    mesh.position.set(cfg.x, FLOOR_Y + cfg.height * 0.5, cfg.z);
    charactersGroup.add(mesh);
    charMaterials.push(mat);
  });
}

loadCharacters();

// ============================================================================
// 5. POST-PROCESS PASS (PERIPHERAL DOF BLUR + CHROMATIC ABERRATION + VIGNETTE)
// ============================================================================
const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const postMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tScene: { value: sceneRT.texture },
    uResolution: { value: new THREE.Vector2(rtW, rtH) },
    uTime: { value: 0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tScene;
    uniform vec2 uResolution;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      vec2 aspectVec = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
      float dist = length(centered * vec2(1.08, 0.85));

      // Keep central 60% sharp, gently soften peripheral corners
      float periph = smoothstep(0.38, 0.72, dist);
      float blurR = periph * 2.4;
      vec2 px = 1.0 / uResolution;

      // Subtle peripheral optical chromatic aberration
      vec2 caShift = normalize(centered + 0.0001) * periph * 2.1 * px;

      vec3 col = vec3(0.0);
      if (periph > 0.002) {
        vec2 o1 = vec2( blurR,  blurR) * px;
        vec2 o2 = vec2(-blurR,  blurR) * px;
        vec2 o3 = vec2( blurR, -blurR) * px;
        vec2 o4 = vec2(-blurR, -blurR) * px;

        float r = (
          texture2D(tScene, vUv + caShift).r * 0.4 +
          texture2D(tScene, vUv + caShift + o1).r * 0.15 +
          texture2D(tScene, vUv + caShift + o2).r * 0.15 +
          texture2D(tScene, vUv + caShift + o3).r * 0.15 +
          texture2D(tScene, vUv + caShift + o4).r * 0.15
        );
        float g = (
          texture2D(tScene, vUv).g * 0.4 +
          texture2D(tScene, vUv + o1).g * 0.15 +
          texture2D(tScene, vUv + o2).g * 0.15 +
          texture2D(tScene, vUv + o3).g * 0.15 +
          texture2D(tScene, vUv + o4).g * 0.15
        );
        float b = (
          texture2D(tScene, vUv - caShift).b * 0.4 +
          texture2D(tScene, vUv - caShift + o1).b * 0.15 +
          texture2D(tScene, vUv - caShift + o2).b * 0.15 +
          texture2D(tScene, vUv - caShift + o3).b * 0.15 +
          texture2D(tScene, vUv - caShift + o4).b * 0.15
        );
        col = vec3(r, g, b);
      } else {
        col = texture2D(tScene, vUv).rgb;
      }

      // Studio edge vignette
      float vig = 1.0 - smoothstep(0.45, 0.90, dist) * 0.52;
      col *= vig;

      // Subtle animated film grain
      float grain = (hash(vUv * uResolution + fract(uTime * 17.3) * 100.0) - 0.5) * 0.018;
      col += grain;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
  depthWrite: false,
  depthTest: false
});

postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial));

// ============================================================================
// 6. MOUSE PARALLAX & TEXTURED WHITE PENCIL CURSOR TRAIL (~0.6s FADE)
// ============================================================================
const pointerTarget = new THREE.Vector2(0, 0);
const pointerSmooth = new THREE.Vector2(0, 0);
const trailPoints = [];
const TRAIL_LIFETIME = 600; // ms

function resizeTrailCanvas() {
  const curDpr = Math.min(window.devicePixelRatio || 1, 2);
  trailCanvas.width = Math.floor(window.innerWidth * curDpr);
  trailCanvas.height = Math.floor(window.innerHeight * curDpr);
  trailCtx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
}
resizeTrailCanvas();

window.addEventListener('pointermove', (e) => {
  const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  pointerTarget.set(nx, ny);

  const now = performance.now();
  const prev = trailPoints[trailPoints.length - 1];
  if (prev) {
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2.0) return;
    // Subdivide fast sweeps so the chalk ribbon stays organic
    const steps = Math.min(4, Math.floor(dist / 16));
    for (let s = 1; s < steps; s++) {
      const f = s / steps;
      trailPoints.push({
        x: prev.x + dx * f + (Math.random() - 0.5) * 1.4,
        y: prev.y + dy * f + (Math.random() - 0.5) * 1.4,
        t: now - (1 - f) * 12,
        jit: (Math.random() - 0.5) * 2.2
      });
    }
  }
  trailPoints.push({
    x: e.clientX,
    y: e.clientY,
    t: now,
    jit: (Math.random() - 0.5) * 2.2
  });
});

function renderPencilTrail(now) {
  trailCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  while (trailPoints.length && now - trailPoints[0].t > TRAIL_LIFETIME) {
    trailPoints.shift();
  }
  if (trailPoints.length < 2) return;

  trailCtx.lineCap = 'round';
  trailCtx.lineJoin = 'round';

  for (let i = 1; i < trailPoints.length; i++) {
    const p0 = trailPoints[i - 1];
    const p1 = trailPoints[i];
    const age = (now - p1.t) / TRAIL_LIFETIME;
    const alpha = Math.pow(Math.max(0, 1 - age), 1.55);
    if (alpha <= 0.01) continue;

    // Primary jagged white chalk stroke
    trailCtx.strokeStyle = `rgba(246, 246, 242, ${(alpha * 0.58).toFixed(3)})`;
    trailCtx.lineWidth = Math.max(0.8, alpha * 2.5);
    trailCtx.beginPath();
    trailCtx.moveTo(p0.x, p0.y);
    trailCtx.lineTo(p1.x, p1.y);
    trailCtx.stroke();

    // Secondary offset dry-pencil grain filament
    trailCtx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.24).toFixed(3)})`;
    trailCtx.lineWidth = Math.max(0.5, alpha * 1.15);
    trailCtx.beginPath();
    trailCtx.moveTo(p0.x + p0.jit, p0.y - p0.jit * 0.6);
    trailCtx.lineTo(p1.x + p1.jit, p1.y - p1.jit * 0.6);
    trailCtx.stroke();
  }
}

// ============================================================================
// 7. RESIZE & ANIMATION LOOP
// ============================================================================
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);

  rtW = Math.max(2, Math.floor(w * dpr));
  rtH = Math.max(2, Math.floor(h * dpr));
  propNormalRT.setSize(rtW, rtH);
  sceneRT.setSize(rtW, rtH);

  camera.aspect = w / Math.max(1, h);
  // Gracefully pull camera slightly back on narrower viewports so cast stays unclipped
  const aspectFactor = Math.max(0, 1.56 - camera.aspect);
  baseCamPos.z = 9.75 + aspectFactor * 3.8;
  camera.updateProjectionMatrix();

  for (const m of propMeshes) {
    m.userData.sobelMat.uniforms.uResolution.value.set(rtW, rtH);
  }
  postMaterial.uniforms.uResolution.value.set(rtW, rtH);
  resizeTrailCanvas();
}
window.addEventListener('resize', onResize);
onResize();

let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;
  const elapsed = now * 0.001;
  const stepTime = Math.floor(elapsed * 7.0) / 7.0;

  // Rotate continuous《洛神赋图》ancient scroll LEFT -> RIGHT (unfolding right-to-left handscroll Act1 -> Act8)
  scrollCarouselGroup.rotation.y -= dt * 0.092;

  // Update 8 live floor reflection pools synchronized to reversed Acts 1..8
  for (let i = 0; i < MAX_REFLECTORS; i++) {
    const theta = (0.125 + i * 0.25) * Math.PI;
    const worldTheta = theta + scrollCarouselGroup.rotation.y;
    const wx = Math.sin(worldTheta) * SCROLL_RADIUS;
    const wz = CAROUSEL_CENTER_Z + Math.cos(worldTheta) * SCROLL_RADIUS;
    reflectorPositions[i].set(wx, 0.5, wz);
    reflectorColors[i].copy(PLATE_COLORS[i]);
  }

  // Smooth mouse camera parallax + gentle studio breathing drift
  pointerSmooth.lerp(pointerTarget, 1.0 - Math.exp(-dt * 4.5));
  const idleX = Math.sin(elapsed * 0.38) * 0.10;
  const idleY = Math.cos(elapsed * 0.29) * 0.05;
  camera.position.x = baseCamPos.x + pointerSmooth.x * 0.62 + idleX;
  camera.position.y = baseCamPos.y - pointerSmooth.y * 0.26 + idleY;
  camera.position.z = baseCamPos.z;
  camera.lookAt(baseLookAt.x + pointerSmooth.x * 0.12, baseLookAt.y, baseLookAt.z);

  // Update shader step uniforms
  floorMaterial.uniforms.uTime.value = elapsed;
  postMaterial.uniforms.uTime.value = elapsed;
  for (const mat of scrollMaterials) {
    mat.uniforms.uTime.value = elapsed;
  }
  for (const m of propMeshes) {
    m.userData.sobelMat.uniforms.uStepTime.value = stepTime;
  }
  for (const mat of charMaterials) {
    mat.uniforms.uTime.value = elapsed;
    mat.uniforms.uStepTime.value = stepTime;
  }

  // PASS 1: Render 3D studio props to Normal+ID buffer
  floorMesh.visible = false;
  scrollCarouselGroup.visible = false;
  scrollAuraMesh.visible = false;
  charactersGroup.visible = false;
  for (const m of propMeshes) {
    m.material = m.userData.normalMat;
  }
  renderer.setRenderTarget(propNormalRT);
  renderer.setClearColor(0x000000, 0.0);
  renderer.clear(true, true, false);
  renderer.render(mainScene, camera);

  // PASS 2: Render full studio scene (Floor + Continuous Ancient Scroll + Sobel Props + Wei-Jin Cast)
  floorMesh.visible = true;
  scrollCarouselGroup.visible = true;
  scrollAuraMesh.visible = true;
  charactersGroup.visible = true;
  for (const m of propMeshes) {
    m.material = m.userData.sobelMat;
  }
  renderer.setRenderTarget(sceneRT);
  renderer.setClearColor(0x09090b, 1.0);
  renderer.clear(true, true, false);
  renderer.render(mainScene, camera);

  // PASS 3: Fullscreen post-processing (peripheral DOF, subtle CA, vignette, grain)
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);

  // 2D white chalk cursor trail
  renderPencilTrail(now);
}

requestAnimationFrame(animate);
