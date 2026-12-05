import * as THREE from 'three';

export const ROOM = {
  w: 11.2,
  h: 7.4,
  d: 12.0,
  backZ: -4.5,
  frontZ: 7.5,
  glassZ: 3.15,
  deskY: -1.95,
};

export const HALF_W = ROOM.w * 0.5;
export const HALF_H = ROOM.h * 0.5;
export const HALF_D = ROOM.d * 0.5;

// ---------------------------------------------------------------------------
// Unified Spotlight + Rising Particle-Scan Reveal Surface Shader
// ---------------------------------------------------------------------------
function createSpotlightSurfaceMaterial(spotUniforms, introUniforms, opts = {}) {
  const {
    baseShade = 0.010,
    litFill = 0.24,
    gridStep = 0.0,
    fineStep = 0.0,
    baseGridAlpha = 0.07,
    litGridAlpha = 0.65,
    litFineAlpha = 0.25,
  } = opts;

  return new THREE.ShaderMaterial({
    uniforms: {
      uBulbPos: spotUniforms.uBulbPos,
      uConeDir: spotUniforms.uConeDir,
      uCosOuter: spotUniforms.uCosOuter,
      uCosInner: spotUniforms.uCosInner,
      uRevealY: introUniforms.uRevealY,
      uRevealActive: introUniforms.uRevealActive,
      uLampPower: introUniforms.uLampPower,
      uBaseShade: { value: baseShade },
      uLitFill: { value: litFill },
      uGridStep: { value: gridStep },
      uFineStep: { value: fineStep },
      uBaseGridAlpha: { value: baseGridAlpha },
      uLitGridAlpha: { value: litGridAlpha },
      uLitFineAlpha: { value: litFineAlpha },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBulbPos;
      uniform vec3 uConeDir;
      uniform float uCosOuter;
      uniform float uCosInner;
      uniform float uRevealY;
      uniform float uRevealActive;
      uniform float uLampPower;
      uniform float uBaseShade;
      uniform float uLitFill;
      uniform float uGridStep;
      uniform float uFineStep;
      uniform float uBaseGridAlpha;
      uniform float uLitGridAlpha;
      uniform float uLitFineAlpha;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float gridLine(vec2 coord, float stepSize, float thickness) {
        if (stepSize <= 0.001) return 0.0;
        vec2 p = coord / stepSize;
        vec2 g = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0004));
        float line = min(g.x, g.y);
        return 1.0 - smoothstep(0.0, thickness, line);
      }

      void main() {
        // Rising scanline materialization during opening particle genesis intro
        if (uRevealActive > 0.001 && vWorldPos.y > uRevealY) {
          discard;
        }

        vec3 nAbs = abs(vWorldNormal);
        vec2 uvPlane;
        if (nAbs.y > 0.6) {
          uvPlane = vWorldPos.xz;
        } else if (nAbs.x > 0.6) {
          uvPlane = vWorldPos.zy;
        } else {
          uvPlane = vWorldPos.xy;
        }

        float coarse = gridLine(uvPlane, uGridStep, 1.05);
        float fine   = gridLine(uvPlane, uFineStep, 0.82);

        vec3 toFrag = vWorldPos - uBulbPos;
        float dist = length(toFrag);
        vec3 dir = toFrag / max(dist, 0.0001);
        float align = dot(dir, normalize(uConeDir));

        float ndotl = dot(-dir, normalize(vWorldNormal));
        float facing = smoothstep(-0.08, 0.08, ndotl);
        float shade3d = 0.40 + 0.60 * clamp(ndotl, 0.0, 1.0);

        float penumbra = smoothstep(uCosOuter, uCosInner, align) * facing;
        float inside = pow(penumbra, 0.72);
        float core = smoothstep(mix(uCosOuter, uCosInner, 0.35), 1.0, align) * facing;

        float distAtten = 1.0 / (1.0 + 0.015 * dist * dist);

        // Glowing construction crest along the rising intro scanline (matches reference!)
        float scanGlow = 0.0;
        if (uRevealActive > 0.001) {
          float dy = max(0.0, uRevealY - vWorldPos.y);
          float crest = exp(-pow(dy / 0.22, 2.0));
          float skirt = exp(-dy * 2.2) * 0.28;
          float constructGrid = gridLine(uvPlane, 0.26, 0.95);
          scanGlow = (crest * (0.78 + constructGrid * 0.65) + skirt * (0.35 + constructGrid * 0.55)) * uRevealActive;
        }

        float baseVal = uBaseShade + coarse * uBaseGridAlpha;
        float litSurface = inside * (uLitFill * shade3d + core * 0.14) * distAtten * uLampPower;
        float litLines = inside * (fine * uLitFineAlpha + coarse * uLitGridAlpha) * distAtten * uLampPower;

        float val = baseVal + litSurface + litLines + scanGlow;
        gl_FragColor = vec4(vec3(val), 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

// Spotlight + Rising Scan Reveal Edge Shader for Furniture & Desk Items
function createSpotlightEdgeMaterial(spotUniforms, introUniforms, baseOpacity = 0.11, litOpacity = 1.02) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBulbPos: spotUniforms.uBulbPos,
      uConeDir: spotUniforms.uConeDir,
      uCosOuter: spotUniforms.uCosOuter,
      uCosInner: spotUniforms.uCosInner,
      uRevealY: introUniforms.uRevealY,
      uRevealActive: introUniforms.uRevealActive,
      uLampPower: introUniforms.uLampPower,
      uBaseOpacity: { value: baseOpacity },
      uLitOpacity: { value: litOpacity },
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
      uniform vec3 uBulbPos;
      uniform vec3 uConeDir;
      uniform float uCosOuter;
      uniform float uCosInner;
      uniform float uRevealY;
      uniform float uRevealActive;
      uniform float uLampPower;
      uniform float uBaseOpacity;
      uniform float uLitOpacity;
      varying vec3 vWorldPos;

      void main() {
        if (uRevealActive > 0.001 && vWorldPos.y > uRevealY) {
          discard;
        }

        vec3 toFrag = vWorldPos - uBulbPos;
        float dist = length(toFrag);
        vec3 dir = toFrag / max(dist, 0.0001);
        float align = dot(dir, normalize(uConeDir));
        float lit = smoothstep(uCosOuter - 0.004, uCosInner, align) * uLampPower;
        float atten = 1.0 / (1.0 + 0.015 * dist * dist);

        float scanEdge = 0.0;
        if (uRevealActive > 0.001) {
          float dy = max(0.0, uRevealY - vWorldPos.y);
          scanEdge = exp(-pow(dy / 0.30, 2.0)) * 1.15 * uRevealActive;
        }

        float lum = mix(uBaseOpacity, uLitOpacity * (0.72 + 0.48 * atten), lit) + scanEdge;
        gl_FragColor = vec4(vec3(lum), 1.0);
      }
    `,
  });
}

// Interactive Retro Game Boy LCD Screen Shader (Wakes with Pixel Static under Spotlight & Surges when a Ghost Emerges!)
function createGameBoyScreenMaterial(spotUniforms, introUniforms, gbSurgeUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBulbPos: spotUniforms.uBulbPos,
      uConeDir: spotUniforms.uConeDir,
      uCosOuter: spotUniforms.uCosOuter,
      uCosInner: spotUniforms.uCosInner,
      uTime: spotUniforms.uTime,
      uRevealY: introUniforms.uRevealY,
      uRevealActive: introUniforms.uRevealActive,
      uLampPower: introUniforms.uLampPower,
      uSurge: gbSurgeUniform,
    },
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
      uniform vec3 uBulbPos;
      uniform vec3 uConeDir;
      uniform float uCosOuter;
      uniform float uCosInner;
      uniform float uTime;
      uniform float uRevealY;
      uniform float uRevealActive;
      uniform float uLampPower;
      uniform float uSurge;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        if (uRevealActive > 0.001 && vWorldPos.y > uRevealY) discard;

        vec3 dir = normalize(vWorldPos - uBulbPos);
        float align = dot(dir, normalize(uConeDir));
        float lit = smoothstep(uCosOuter - 0.004, uCosInner, align) * uLampPower;
        float wake = max(lit, uSurge);

        // Crisp 16x14 handheld LCD pixel grid that flickers alive under light OR during ghost emergence
        vec2 cell = floor(vUv * vec2(16.0, 14.0));
        float tick = floor(uTime * (10.0 + uSurge * 14.0));
        float staticPx = hash(cell + vec2(tick * 0.7, tick * 1.3));
        float scanBar = exp(-pow(fract(vUv.y - uTime * (0.45 + uSurge * 0.9)) - 0.5, 2.0) / 0.04) * 0.35;

        // Tiny pixelated ghost eyes peeking subtly on the Game Boy screen
        float eye1 = step(4.5, cell.x) * step(cell.x, 6.5) * step(7.5, cell.y) * step(cell.y, 9.5);
        float eye2 = step(9.5, cell.x) * step(cell.x, 11.5) * step(7.5, cell.y) * step(cell.y, 9.5);
        float eyes = max(eye1, eye2);

        float idleLum = 0.022 + eyes * 0.055 * (0.5 + 0.5 * sin(uTime * 3.0));
        float activeLum = 0.24 + staticPx * (0.28 + uSurge * 0.55) + scanBar + eyes * 0.85 + uSurge * 0.78;
        float val = mix(idleLum, activeLum, wake);

        gl_FragColor = vec4(vec3(val), 1.0);
      }
    `,
  });
}

// Interactive Poké-Sphere Button Shader (Subtle Bloom Pulse when Hit by Spotlight OR Ghost Proximity!)
function createPokeButtonMaterial(spotUniforms, introUniforms, pokeSurgeUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBulbPos: spotUniforms.uBulbPos,
      uConeDir: spotUniforms.uConeDir,
      uCosOuter: spotUniforms.uCosOuter,
      uCosInner: spotUniforms.uCosInner,
      uTime: spotUniforms.uTime,
      uRevealY: introUniforms.uRevealY,
      uRevealActive: introUniforms.uRevealActive,
      uLampPower: introUniforms.uLampPower,
      uSurge: pokeSurgeUniform,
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
      uniform vec3 uBulbPos;
      uniform vec3 uConeDir;
      uniform float uCosOuter;
      uniform float uCosInner;
      uniform float uTime;
      uniform float uRevealY;
      uniform float uRevealActive;
      uniform float uLampPower;
      uniform float uSurge;
      varying vec3 vWorldPos;

      void main() {
        if (uRevealActive > 0.001 && vWorldPos.y > uRevealY) discard;
        vec3 dir = normalize(vWorldPos - uBulbPos);
        float align = dot(dir, normalize(uConeDir));
        float lit = smoothstep(uCosOuter - 0.015, uCosInner, align) * uLampPower;
        float wake = max(lit, uSurge);
        float pulse = 0.85 + 0.15 * sin(uTime * 6.0);
        float lum = mix(0.06, 1.65 * pulse, wake);
        gl_FragColor = vec4(vec3(lum), 1.0);
      }
    `,
  });
}

// Opaque Pitch-Black Night-Sky Window Glass Shader (Blocks Wall Grid Bleed + Subtle Glass Reflection)
function createNightSkyWindowMaterial(spotUniforms, introUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBulbPos: spotUniforms.uBulbPos,
      uConeDir: spotUniforms.uConeDir,
      uCosOuter: spotUniforms.uCosOuter,
      uCosInner: spotUniforms.uCosInner,
      uRevealY: introUniforms.uRevealY,
      uRevealActive: introUniforms.uRevealActive,
      uLampPower: introUniforms.uLampPower,
    },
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
      uniform vec3 uBulbPos;
      uniform vec3 uConeDir;
      uniform float uCosOuter;
      uniform float uCosInner;
      uniform float uRevealY;
      uniform float uRevealActive;
      uniform float uLampPower;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        if (uRevealActive > 0.001 && vWorldPos.y > uRevealY) discard;

        vec3 toFrag = vWorldPos - uBulbPos;
        float dist = length(toFrag);
        vec3 dir = toFrag / max(dist, 0.0001);
        float align = dot(dir, normalize(uConeDir));
        float inside = pow(smoothstep(uCosOuter, uCosInner, align), 0.78);

        // Subtle diagonal glass reflection streaks only when illuminated
        float streak1 = smoothstep(0.05, 0.0, abs((vUv.x - vUv.y * 0.65) - 0.22));
        float streak2 = smoothstep(0.025, 0.0, abs((vUv.x - vUv.y * 0.65) - 0.31));
        float glassSheen = (streak1 * 0.07 + streak2 * 0.04 + 0.03) * inside * uLampPower;

        float val = 0.003 + glassSheen;
        gl_FragColor = vec4(vec3(val), 1.0);
      }
    `,
  });
}

// Procedural scanline-ready "THANKS FOR PLAYING" texture revealed on the front glass plane
function createFrontMessageTexture() {
  const w = 1024;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  function drawTrackedText(context, text, centerX, y, tracking) {
    const chars = Array.from(text);
    const widths = chars.map((ch) => context.measureText(ch).width);
    const total = widths.reduce((sum, cw) => sum + cw, 0) + tracking * Math.max(0, chars.length - 1);
    let x = centerX - total * 0.5;
    for (let i = 0; i < chars.length; i++) {
      context.fillText(chars[i], x + widths[i] * 0.5, y);
      x += widths[i] + tracking;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '700 44px "Unbounded", "JetBrains Mono", sans-serif';
    drawTrackedText(ctx, 'THANKS FOR', w * 0.5, 118, 12);

    ctx.font = '800 112px "Unbounded", sans-serif';
    drawTrackedText(ctx, 'PLAYING', w * 0.5, 246, 8);

    tex.needsUpdate = true;
  }

  draw();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(draw).catch(() => {});
  }
  return tex;
}

function createFrontGlassMaterial(spotUniforms, introUniforms, msgTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBulbPos: spotUniforms.uBulbPos,
      uConeDir: spotUniforms.uConeDir,
      uCosOuter: spotUniforms.uCosOuter,
      uCosInner: spotUniforms.uCosInner,
      uTime: spotUniforms.uTime,
      uLampPower: introUniforms.uLampPower,
      uMsgMap: { value: msgTex },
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
      uniform vec3 uBulbPos;
      uniform vec3 uConeDir;
      uniform float uCosOuter;
      uniform float uCosInner;
      uniform float uTime;
      uniform float uLampPower;
      uniform sampler2D uMsgMap;
      varying vec3 vWorldPos;

      float gridLine(vec2 coord, float stepSize, float thickness) {
        vec2 p = coord / stepSize;
        vec2 g = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0004));
        float line = min(g.x, g.y);
        return 1.0 - smoothstep(0.0, thickness, line);
      }

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        if (uLampPower < 0.01) discard;

        vec3 toFrag = vWorldPos - uBulbPos;
        float dist = length(toFrag);
        vec3 dir = toFrag / max(dist, 0.0001);

        float facing = step(0.02, dir.z);
        float align = dot(dir, normalize(uConeDir));

        float inside = pow(smoothstep(uCosOuter, uCosInner, align), 0.78) * facing;
        if (inside < 0.002) discard;

        float coarse = gridLine(vWorldPos.xy, 1.04, 1.05);
        float fine   = gridLine(vWorldPos.xy, 0.208, 0.85);
        float distAtten = 1.0 / (1.0 + 0.014 * dist * dist);

        vec2 msgUv = vec2(
          (vWorldPos.x + 0.76) / 1.52,
          (vWorldPos.y - 0.45) / 0.46
        );
        float msgGlow = 0.0;
        if (msgUv.x >= 0.0 && msgUv.x <= 1.0 && msgUv.y >= 0.0 && msgUv.y <= 1.0) {
          float row = floor(msgUv.y * 26.0);
          float rowFrac = fract(msgUv.y * 26.0);
          float bar = smoothstep(0.20, 0.30, rowFrac) * (1.0 - smoothstep(0.82, 0.92, rowFrac));
          float tick = floor(uTime * 14.0);
          float microShift = (hash(vec2(floor(row * 0.5), tick)) - 0.5) * 0.006;
          vec4 mTex = texture2D(uMsgMap, vec2(clamp(msgUv.x + microShift, 0.0, 1.0), msgUv.y));
          float hotBar = step(0.84, hash(vec2(floor(row * 0.5), tick + 7.1))) * 0.32;
          msgGlow = mTex.a * bar * inside * (1.16 + hotBar);
        }

        float gridGlow = inside * (fine * 0.16 + coarse * 0.36 + 0.035) * distAtten;
        float val = (gridGlow + msgGlow) * uLampPower;

        gl_FragColor = vec4(vec3(val), clamp(val, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

function addSolidProp(parent, geo, surfaceMat, edgeMat, pos, rot = [0, 0, 0], edgeThreshold = 20) {
  const mesh = new THREE.Mesh(geo, surfaceMat);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  if (edgeMat) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeThreshold), edgeMat);
    mesh.add(edges);
  }
  parent.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Build Complete Elementary Schooler's Midnight Study Desk Room
// ---------------------------------------------------------------------------
export function buildStudentRoom(scene, spotUniforms, introUniforms) {
  const root = new THREE.Group();
  scene.add(root);

  // Moody high-contrast dark-room materials (deep shadows in dark, crisp reveal under spotlight!)
  const wallMat = createSpotlightSurfaceMaterial(spotUniforms, introUniforms, {
    baseShade: 0.003,
    litFill: 0.14,
    gridStep: 1.04,
    fineStep: 0.208,
    baseGridAlpha: 0.068,
    litGridAlpha: 0.68,
    litFineAlpha: 0.26,
  });

  // Clean matte dark wooden desktop (NO busy coarse grid lines!)
  const deskWoodMat = createSpotlightSurfaceMaterial(spotUniforms, introUniforms, {
    baseShade: 0.010,
    litFill: 0.22,
    gridStep: 0.0,
    fineStep: 0.0,
  });

  // Subtle cutting-mat fine grid reserved strictly for the center desk pad
  const deskPadMat = createSpotlightSurfaceMaterial(spotUniforms, introUniforms, {
    baseShade: 0.013,
    litFill: 0.20,
    gridStep: 0.44,
    fineStep: 0.11,
    baseGridAlpha: 0.032,
    litGridAlpha: 0.24,
    litFineAlpha: 0.09,
  });

  const propMat = createSpotlightSurfaceMaterial(spotUniforms, introUniforms, {
    baseShade: 0.010,
    litFill: 0.30,
    gridStep: 0.0,
    fineStep: 0.0,
  });

  const paperMat = createSpotlightSurfaceMaterial(spotUniforms, introUniforms, {
    baseShade: 0.016,
    litFill: 0.45,
    gridStep: 0.14,
    fineStep: 0.0,
    baseGridAlpha: 0.022,
    litGridAlpha: 0.18,
  });

  const edgeCrisp = createSpotlightEdgeMaterial(spotUniforms, introUniforms, 0.125, 1.06);
  const edgeSoft = createSpotlightEdgeMaterial(spotUniforms, introUniforms, 0.075, 0.85);
  const edgeSubtle = createSpotlightEdgeMaterial(spotUniforms, introUniforms, 0.048, 0.58);

  // 1. Enclosed Bedroom Shell
  const roomCenterZ = (ROOM.backZ + ROOM.frontZ) * 0.5;
  const wallSpecs = [
    { w: ROOM.w, h: ROOM.d, pos: [0, -HALF_H, roomCenterZ], rot: [-Math.PI / 2, 0, 0] },
    { w: ROOM.w, h: ROOM.d, pos: [0, HALF_H, roomCenterZ], rot: [Math.PI / 2, 0, 0] },
    { w: ROOM.w, h: ROOM.h, pos: [0, 0, ROOM.backZ], rot: [0, 0, 0] },
    { w: ROOM.d, h: ROOM.h, pos: [-HALF_W, 0, roomCenterZ], rot: [0, Math.PI / 2, 0] },
    { w: ROOM.d, h: ROOM.h, pos: [HALF_W, 0, roomCenterZ], rot: [0, -Math.PI / 2, 0] },
  ];
  for (const spec of wallSpecs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), wallMat);
    m.position.set(...spec.pos);
    m.rotation.set(...spec.rot);
    root.add(m);
  }

  const cornerVerts = [
    -HALF_W, -HALF_H, ROOM.backZ, -HALF_W, HALF_H, ROOM.backZ,
    HALF_W, -HALF_H, ROOM.backZ, HALF_W, HALF_H, ROOM.backZ,
    -HALF_W, HALF_H, ROOM.backZ, HALF_W, HALF_H, ROOM.backZ,
    -HALF_W, -HALF_H, ROOM.backZ, HALF_W, -HALF_H, ROOM.backZ,
    -HALF_W, HALF_H, ROOM.backZ, -HALF_W, HALF_H, ROOM.frontZ,
    HALF_W, HALF_H, ROOM.backZ, HALF_W, HALF_H, ROOM.frontZ,
    -HALF_W, -HALF_H, ROOM.backZ, -HALF_W, -HALF_H, ROOM.frontZ,
    HALF_W, -HALF_H, ROOM.backZ, HALF_W, -HALF_H, ROOM.frontZ,
  ];
  const cornerGeo = new THREE.BufferGeometry();
  cornerGeo.setAttribute('position', new THREE.Float32BufferAttribute(cornerVerts, 3));
  root.add(new THREE.LineSegments(cornerGeo, edgeSoft));

  addSolidProp(root, new THREE.BoxGeometry(ROOM.w, 0.24, 0.08), propMat, edgeSubtle, [0, -HALF_H + 0.12, ROOM.backZ + 0.04]);

  // 2. Bedroom Night-Sky Window (Opaque Black Night Backing + Crescent Moon + Twinkling Stars + Blinds)
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-2.25, 1.38, ROOM.backZ + 0.04);
  root.add(windowGroup);

  const winW = 3.1;
  const winH = 2.4;

  // True opaque night-sky pane blocking the back wall wireframe grid
  const skyPane = new THREE.Mesh(
    new THREE.PlaneGeometry(winW - 0.04, winH - 0.04),
    createNightSkyWindowMaterial(spotUniforms, introUniforms)
  );
  skyPane.position.set(0, 0, -0.015);
  windowGroup.add(skyPane);

  // Subtle twinkling night stars inside the window sky
  const starPos = [];
  const starPhase = [];
  for (let i = 0; i < 16; i++) {
    starPos.push(
      THREE.MathUtils.randFloat(-winW * 0.44, winW * 0.44),
      THREE.MathUtils.randFloat(-winH * 0.42, winH * 0.25),
      0.005
    );
    starPhase.push(Math.random() * Math.PI * 2, 1.5 + Math.random() * 2.0);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(starPhase, 2));
  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: spotUniforms.uTime,
      uRevealY: introUniforms.uRevealY,
      uRevealActive: introUniforms.uRevealActive,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vLum;
      varying float vWorldY;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldY = wp.y;
        vLum = 0.26 + 0.26 * sin(uTime * 1.8 + aMeta.x);
        gl_PointSize = aMeta.y * uPixelRatio;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRevealY;
      uniform float uRevealActive;
      varying float vLum;
      varying float vWorldY;
      void main() {
        if (uRevealActive > 0.001 && vWorldY > uRevealY) discard;
        gl_FragColor = vec4(vec3(vLum), 1.0);
      }
    `,
  });
  windowGroup.add(new THREE.Points(starGeo, starMat));

  // Crisp glowing crescent moon visible through the dark night pane
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.22, 0.45, Math.PI * 1.85, false);
  moonShape.absarc(0.085, 0.035, 0.185, Math.PI * 1.72, 0.58, true);
  const moonMat = new THREE.ShaderMaterial({
    uniforms: {
      uRevealY: introUniforms.uRevealY,
      uRevealActive: introUniforms.uRevealActive,
    },
    vertexShader: /* glsl */ `
      varying float vWorldY;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldY = wp.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRevealY;
      uniform float uRevealActive;
      varying float vWorldY;
      void main() {
        if (uRevealActive > 0.001 && vWorldY > uRevealY) discard;
        gl_FragColor = vec4(vec3(0.72), 0.72);
      }
    `,
    transparent: true,
  });
  const moonMesh = new THREE.Mesh(new THREE.ShapeGeometry(moonShape, 24), moonMat);
  moonMesh.position.set(0.76, 0.26, 0.008);
  windowGroup.add(moonMesh);

  // Window frame & mullions
  addSolidProp(windowGroup, new THREE.BoxGeometry(winW + 0.18, 0.12, 0.12), propMat, edgeCrisp, [0, winH * 0.5, 0]);
  addSolidProp(windowGroup, new THREE.BoxGeometry(winW + 0.24, 0.14, 0.18), propMat, edgeCrisp, [0, -winH * 0.5, 0.04]);
  addSolidProp(windowGroup, new THREE.BoxGeometry(0.12, winH, 0.12), propMat, edgeCrisp, [-winW * 0.5, 0, 0]);
  addSolidProp(windowGroup, new THREE.BoxGeometry(0.12, winH, 0.12), propMat, edgeCrisp, [winW * 0.5, 0, 0]);
  addSolidProp(windowGroup, new THREE.BoxGeometry(0.07, winH, 0.08), propMat, edgeSoft, [0, 0, 0.015]);
  addSolidProp(windowGroup, new THREE.BoxGeometry(winW, 0.06, 0.08), propMat, edgeSoft, [0, 0.05, 0.015]);

  // Venetian blinds across upper pane
  const blindMeshes = [];
  for (let i = 0; i < 5; i++) {
    const slat = addSolidProp(
      windowGroup,
      new THREE.BoxGeometry(winW - 0.12, 0.035, 0.07),
      propMat,
      edgeSubtle,
      [0, winH * 0.5 - 0.15 - i * 0.11, 0.045],
      [0.24, 0, 0]
    );
    blindMeshes.push(slat);
  }

  // Study Schedule / Timetable Poster pinned with masking-tape corners (moody dark until illuminated!)
  const posterGroup = new THREE.Group();
  posterGroup.position.set(2.45, 1.48, ROOM.backZ + 0.03);
  root.add(posterGroup);
  addSolidProp(posterGroup, new THREE.BoxGeometry(2.05, 1.48, 0.03), paperMat, edgeCrisp, [0, 0, 0]);
  // Corner masking tape tabs
  addSolidProp(posterGroup, new THREE.BoxGeometry(0.32, 0.08, 0.02), paperMat, edgeSoft, [-0.92, 0.68, 0.02], [0, 0, 0.58]);
  addSolidProp(posterGroup, new THREE.BoxGeometry(0.32, 0.08, 0.02), paperMat, edgeSoft, [0.92, 0.68, 0.02], [0, 0, -0.58]);
  // Timetable header rule + grid
  const schedVerts = [-0.84, 0.52, 0.02, 0.84, 0.52, 0.02];
  for (let c = -3; c <= 3; c++) {
    const x = c * 0.28;
    schedVerts.push(x, -0.56, 0.02, x, 0.44, 0.02);
  }
  for (let r = -2; r <= 2; r++) {
    const y = r * 0.24 - 0.06;
    schedVerts.push(-0.84, y, 0.02, 0.84, y, 0.02);
  }
  const schedGeo = new THREE.BufferGeometry();
  schedGeo.setAttribute('position', new THREE.Float32BufferAttribute(schedVerts, 3));
  posterGroup.add(new THREE.LineSegments(schedGeo, edgeSubtle));

  // 3. Elementary Schooler's Study Desk (Clean Matte Desktop + Recessed Center Cutting Mat)
  const deskGroup = new THREE.Group();
  root.add(deskGroup);

  const deskW = 7.8;
  const deskD = 4.5;
  const deskTopH = 0.16;
  const deskCenterZ = -0.85;
  const deskTopY = ROOM.deskY;

  addSolidProp(deskGroup, new THREE.BoxGeometry(deskW, deskTopH, deskD), deskWoodMat, edgeCrisp, [0, deskTopY - deskTopH * 0.5, deskCenterZ]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(3.8, 0.28, 3.8), propMat, edgeSoft, [-0.85, deskTopY - deskTopH - 0.15, deskCenterZ - 0.1]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(0.7, 0.05, 0.08), propMat, edgeCrisp, [-0.85, deskTopY - deskTopH - 0.16, deskCenterZ + 1.82]);

  const legH = deskTopY - deskTopH - (-HALF_H);
  addSolidProp(deskGroup, new THREE.BoxGeometry(0.16, legH, deskD - 0.3), propMat, edgeSoft, [-deskW * 0.5 + 0.18, -HALF_H + legH * 0.5, deskCenterZ]);

  const cabW = 1.85;
  const cabX = deskW * 0.5 - cabW * 0.5 - 0.12;
  addSolidProp(deskGroup, new THREE.BoxGeometry(cabW, legH, deskD - 0.35), propMat, edgeSoft, [cabX, -HALF_H + legH * 0.5, deskCenterZ]);
  for (let d = 0; d < 3; d++) {
    const dy = -HALF_H + 0.32 + d * 0.52;
    addSolidProp(deskGroup, new THREE.BoxGeometry(cabW - 0.14, 0.44, 0.06), propMat, edgeCrisp, [cabX, dy, deskCenterZ + (deskD - 0.35) * 0.5 + 0.03]);
    addSolidProp(deskGroup, new THREE.BoxGeometry(0.42, 0.045, 0.07), propMat, edgeCrisp, [cabX, dy + 0.04, deskCenterZ + (deskD - 0.35) * 0.5 + 0.08]);
  }

  addSolidProp(deskGroup, new THREE.BoxGeometry(deskW - 0.4, legH * 0.65, 0.1), propMat, edgeSubtle, [0, deskTopY - deskTopH - legH * 0.325, deskCenterZ - deskD * 0.5 + 0.18]);

  // Center cutting-mat inset (the ONLY place on the desktop with a subtle fine grid!)
  addSolidProp(deskGroup, new THREE.BoxGeometry(4.4, 0.014, 2.35), deskPadMat, edgeSubtle, [-0.08, deskTopY + 0.007, 0.12]);

  // 4. Desk Hutch / Upper Student Bookshelf
  const hutchZ = deskCenterZ - deskD * 0.5 + 0.45;
  const hutchH = 1.95;
  const hutchD = 0.85;

  addSolidProp(deskGroup, new THREE.BoxGeometry(0.12, hutchH, hutchD), propMat, edgeCrisp, [-deskW * 0.5 + 0.12, deskTopY + hutchH * 0.5, hutchZ]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(0.12, hutchH, hutchD), propMat, edgeCrisp, [deskW * 0.5 - 0.12, deskTopY + hutchH * 0.5, hutchZ]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(0.10, 0.85, hutchD - 0.08), propMat, edgeSoft, [-1.05, deskTopY + 1.52, hutchZ]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(0.10, 0.85, hutchD - 0.08), propMat, edgeSoft, [1.55, deskTopY + 1.52, hutchZ]);

  const midShelfY = deskTopY + 1.08;
  const topShelfY = deskTopY + hutchH;
  addSolidProp(deskGroup, new THREE.BoxGeometry(deskW - 0.24, 0.10, hutchD), propMat, edgeCrisp, [0, midShelfY, hutchZ]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(deskW - 0.24, 0.10, hutchD + 0.06), propMat, edgeCrisp, [0, topShelfY, hutchZ + 0.02]);

  const bookSpecs = [
    { x: -3.55, w: 0.16, h: 0.72, d: 0.62, tilt: 0 },
    { x: -3.37, w: 0.14, h: 0.66, d: 0.58, tilt: 0 },
    { x: -3.20, w: 0.18, h: 0.76, d: 0.64, tilt: 0 },
    { x: -3.00, w: 0.15, h: 0.68, d: 0.60, tilt: 0 },
    { x: -2.81, w: 0.17, h: 0.74, d: 0.62, tilt: 0 },
    { x: -2.58, w: 0.15, h: 0.69, d: 0.58, tilt: -0.18 },
    { x: -2.36, w: 0.14, h: 0.64, d: 0.58, tilt: -0.24 },
  ];
  const hutchBooks = [];
  for (const b of bookSpecs) {
    const mesh = addSolidProp(deskGroup, new THREE.BoxGeometry(b.w, b.h, b.d), propMat, edgeCrisp, [b.x, midShelfY + 0.05 + b.h * 0.5, hutchZ + 0.04], [0, 0, b.tilt]);
    hutchBooks.push({ mesh, baseTilt: b.tilt, worldPos: new THREE.Vector3(), energy: 0 });
  }

  for (let i = 0; i < 6; i++) {
    const bh = 0.56 + (i % 3) * 0.05;
    const mesh = addSolidProp(deskGroup, new THREE.BoxGeometry(0.14, bh, 0.52), propMat, edgeCrisp, [1.82 + i * 0.165, midShelfY + 0.05 + bh * 0.5, hutchZ + 0.06]);
    hutchBooks.push({ mesh, baseTilt: 0, worldPos: new THREE.Vector3(), energy: 0 });
  }

  // Interactive Poké-Sphere Ornament on Upper Left Shelf (Pulses & wobbles when lit OR ghost passes!)
  const pokeSurgeUniform = { value: 0.0 };
  const ballGroup = new THREE.Group();
  ballGroup.position.set(-2.35, topShelfY + 0.30, hutchZ + 0.05);
  deskGroup.add(ballGroup);
  addSolidProp(ballGroup, new THREE.SphereGeometry(0.24, 20, 14), propMat, edgeCrisp, [0, 0, 0], [0, 0, 0], 18);
  addSolidProp(ballGroup, new THREE.TorusGeometry(0.245, 0.015, 8, 28), propMat, edgeCrisp, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const pokeBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.045, 16),
    createPokeButtonMaterial(spotUniforms, introUniforms, pokeSurgeUniform)
  );
  pokeBtn.position.set(0, 0, 0.235);
  pokeBtn.rotation.set(Math.PI / 2, 0, 0);
  ballGroup.add(pokeBtn);

  // Mini Study Globe on Right Upper Shelf
  const globeGroup = new THREE.Group();
  globeGroup.position.set(2.55, topShelfY + 0.05, hutchZ + 0.04);
  deskGroup.add(globeGroup);
  addSolidProp(globeGroup, new THREE.CylinderGeometry(0.20, 0.26, 0.08, 18), propMat, edgeCrisp, [0, 0.04, 0]);
  addSolidProp(globeGroup, new THREE.CylinderGeometry(0.03, 0.03, 0.24, 10), propMat, edgeSoft, [0, 0.18, 0]);
  const globeSphere = addSolidProp(globeGroup, new THREE.SphereGeometry(0.32, 16, 12), propMat, edgeCrisp, [0, 0.56, 0], [0, 0, 0.32], 14);
  addSolidProp(globeGroup, new THREE.TorusGeometry(0.37, 0.016, 8, 28, Math.PI * 1.15), propMat, edgeCrisp, [0, 0.56, 0], [0, 0, -Math.PI * 0.58 + 0.32]);

  // 5. Desktop Props
  // Stacked Textbooks on Left
  addSolidProp(deskGroup, new THREE.BoxGeometry(1.18, 0.16, 0.88), propMat, edgeCrisp, [-3.05, deskTopY + 0.08, -0.35], [0, 0.12, 0]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(1.10, 0.14, 0.82), propMat, edgeCrisp, [-3.02, deskTopY + 0.23, -0.32], [0, -0.06, 0]);
  addSolidProp(deskGroup, new THREE.BoxGeometry(0.98, 0.12, 0.74), propMat, edgeCrisp, [-3.08, deskTopY + 0.36, -0.36], [0, 0.22, 0]);

  // Pencil Cup with Pencils & Ruler
  const cupGroup = new THREE.Group();
  cupGroup.position.set(-2.65, deskTopY, -1.48);
  deskGroup.add(cupGroup);
  addSolidProp(cupGroup, new THREE.CylinderGeometry(0.21, 0.18, 0.48, 16), propMat, edgeCrisp, [0, 0.24, 0]);
  addSolidProp(cupGroup, new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), propMat, edgeCrisp, [-0.06, 0.42, 0.02], [0.14, 0, 0.18]);
  addSolidProp(cupGroup, new THREE.CylinderGeometry(0.022, 0.022, 0.68, 6), propMat, edgeCrisp, [0.05, 0.40, -0.04], [-0.16, 0, -0.14]);
  addSolidProp(cupGroup, new THREE.BoxGeometry(0.09, 0.76, 0.02), propMat, edgeCrisp, [0.02, 0.44, 0.05], [0.1, 0.3, -0.08]);

  // Open Homework Notebook + Pencil + Eraser
  const nbGroup = new THREE.Group();
  nbGroup.position.set(-1.58, deskTopY + 0.03, 0.48);
  nbGroup.rotation.y = 0.16;
  deskGroup.add(nbGroup);
  addSolidProp(nbGroup, new THREE.BoxGeometry(0.92, 0.04, 1.18), paperMat, edgeCrisp, [-0.47, 0, 0], [0, 0, -0.03]);
  addSolidProp(nbGroup, new THREE.BoxGeometry(0.92, 0.04, 1.18), paperMat, edgeCrisp, [0.47, 0, 0], [0, 0, 0.03]);
  addSolidProp(nbGroup, new THREE.CylinderGeometry(0.022, 0.022, 0.85, 6), propMat, edgeCrisp, [1.08, 0.025, 0.12], [Math.PI / 2, 0, -0.35]);
  addSolidProp(nbGroup, new THREE.BoxGeometry(0.18, 0.06, 0.28), paperMat, edgeCrisp, [0.95, 0.03, -0.42], [0, 0.2, 0]);

  // Interactive Retro Game Boy Handheld (LCD pixel static + ghostly eyes wake under spotlight & ghost emergence!)
  const gbSurgeUniform = { value: 0.0 };
  const gbGroup = new THREE.Group();
  gbGroup.position.set(1.62, deskTopY + 0.055, 0.42);
  gbGroup.rotation.y = -0.28;
  deskGroup.add(gbGroup);
  addSolidProp(gbGroup, new THREE.BoxGeometry(0.56, 0.11, 0.92), propMat, edgeCrisp, [0, 0, 0]);
  const gbScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.41, 0.37),
    createGameBoyScreenMaterial(spotUniforms, introUniforms, gbSurgeUniform)
  );
  gbScreen.rotation.x = -Math.PI / 2;
  gbScreen.position.set(0, 0.061, -0.18);
  gbGroup.add(gbScreen);
  addSolidProp(gbGroup, new THREE.BoxGeometry(0.14, 0.025, 0.045), propMat, edgeCrisp, [-0.14, 0.06, 0.20]);
  addSolidProp(gbGroup, new THREE.BoxGeometry(0.045, 0.025, 0.14), propMat, edgeCrisp, [-0.14, 0.06, 0.20]);
  addSolidProp(gbGroup, new THREE.CylinderGeometry(0.035, 0.035, 0.025, 12), propMat, edgeCrisp, [0.16, 0.06, 0.15]);
  addSolidProp(gbGroup, new THREE.CylinderGeometry(0.035, 0.035, 0.025, 12), propMat, edgeCrisp, [0.08, 0.06, 0.23]);

  // Interactive Twin-Bell Alarm Clock (Live ticking hands + subtle bell jiggle when lit!)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(2.38, deskTopY, -1.35);
  clockGroup.rotation.y = -0.32;
  deskGroup.add(clockGroup);
  addSolidProp(clockGroup, new THREE.CylinderGeometry(0.28, 0.28, 0.18, 22), propMat, edgeCrisp, [0, 0.34, 0], [Math.PI / 2, 0, 0]);
  const bellL = addSolidProp(clockGroup, new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), propMat, edgeCrisp, [-0.21, 0.62, 0], [0, 0, 0.52]);
  const bellR = addSolidProp(clockGroup, new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), propMat, edgeCrisp, [0.21, 0.62, 0], [0, 0, -0.52]);
  addSolidProp(clockGroup, new THREE.CylinderGeometry(0.03, 0.04, 0.10, 8), propMat, edgeCrisp, [-0.15, 0.05, 0]);
  addSolidProp(clockGroup, new THREE.CylinderGeometry(0.03, 0.04, 0.10, 8), propMat, edgeCrisp, [0.15, 0.05, 0]);

  const handPivot = new THREE.Group();
  handPivot.position.set(0, 0.34, 0.10);
  clockGroup.add(handPivot);
  addSolidProp(handPivot, new THREE.BoxGeometry(0.024, 0.15, 0.015), paperMat, edgeCrisp, [0, 0.065, 0]);
  const secPivot = new THREE.Group();
  secPivot.position.set(0, 0.34, 0.108);
  clockGroup.add(secPivot);
  addSolidProp(secPivot, new THREE.BoxGeometry(0.015, 0.19, 0.01), paperMat, edgeCrisp, [0, 0.085, 0]);

  // Repositioned Potted Cactus cleanly inside the seated viewport beside the alarm clock!
  const potGroup = new THREE.Group();
  potGroup.position.set(2.92, deskTopY, -0.52);
  deskGroup.add(potGroup);
  addSolidProp(potGroup, new THREE.CylinderGeometry(0.19, 0.14, 0.28, 12), propMat, edgeCrisp, [0, 0.14, 0]);
  addSolidProp(potGroup, new THREE.CapsuleGeometry(0.095, 0.21, 6, 10), propMat, edgeCrisp, [0, 0.40, 0]);
  addSolidProp(potGroup, new THREE.CapsuleGeometry(0.052, 0.095, 4, 8), propMat, edgeCrisp, [0.125, 0.40, 0], [0, 0, -0.55]);

  // 6. Front Transparent Glass Projection Plane (z = ROOM.glassZ) with "THANKS FOR PLAYING"
  const frontMsgTex = createFrontMessageTexture();
  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM.w, ROOM.h),
    createFrontGlassMaterial(spotUniforms, introUniforms, frontMsgTex)
  );
  frontGlass.position.set(0, 0, ROOM.glassZ);
  frontGlass.renderOrder = 25;
  root.add(frontGlass);

  // Cache static world positions for organic Ghost <-> Desk-Scene interactions
  const clockWorldPos = new THREE.Vector3();
  const gbScreenWorldPos = new THREE.Vector3();
  const pokeWorldPos = new THREE.Vector3();
  const globeWorldPos = new THREE.Vector3();
  const windowWorldPos = new THREE.Vector3();
  const posterWorldPos = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();

  root.updateMatrixWorld(true);
  gbScreen.getWorldPosition(gbScreenWorldPos);
  gbScreenWorldPos.y += 0.08;
  ballGroup.getWorldPosition(pokeWorldPos);
  globeSphere.getWorldPosition(globeWorldPos);
  windowGroup.getWorldPosition(windowWorldPos);
  windowWorldPos.y += 0.55;
  posterGroup.getWorldPosition(posterWorldPos);
  clockGroup.getWorldPosition(clockWorldPos);
  clockWorldPos.y += 0.34;
  for (const book of hutchBooks) {
    book.mesh.getWorldPosition(book.worldPos);
  }

  let globeSpinVel = 0.12;
  let clockHaunt = 0;
  let pokeEnergy = 0;
  let blindsEnergy = 0;
  let posterEnergy = 0;
  let handAngle = -0.6;

  function triggerGameBoySurge() {
    gbSurgeUniform.value = 1.0;
  }

  function updateProps(dt, elapsed, activeGhosts = []) {
    // Decay Game Boy ghost-emergence LCD surge smoothly
    if (gbSurgeUniform.value > 0.001) {
      gbSurgeUniform.value = Math.max(0, gbSurgeUniform.value - dt * 1.15);
    }

    // Decay prop interaction energies smoothly
    globeSpinVel += (0.12 - globeSpinVel) * (1 - Math.exp(-1.8 * dt));
    clockHaunt = Math.max(0, clockHaunt - dt * 0.9);
    pokeEnergy = Math.max(0, pokeEnergy - dt * 1.1);
    blindsEnergy = Math.max(0, blindsEnergy - dt * 0.85);
    posterEnergy = Math.max(0, posterEnergy - dt * 1.0);
    for (const book of hutchBooks) {
      book.energy = Math.max(0, book.energy - dt * 1.6);
    }

    // Evaluate Ghost proximity to desk & room landmarks
    for (const g of activeGhosts) {
      const gp = g.group.position;
      if (gp.distanceTo(globeWorldPos) < 1.50) {
        globeSpinVel = Math.max(globeSpinVel, 6.8);
      }
      if (gp.distanceTo(clockWorldPos) < 1.55) {
        clockHaunt = Math.min(1, clockHaunt + dt * 3.8);
      }
      if (gp.distanceTo(pokeWorldPos) < 1.35) {
        pokeEnergy = Math.min(1, pokeEnergy + dt * 4.2);
      }
      if (gp.distanceTo(windowWorldPos) < 2.15) {
        blindsEnergy = Math.min(1, blindsEnergy + dt * 3.2);
      }
      if (gp.distanceTo(posterWorldPos) < 1.45) {
        posterEnergy = Math.min(1, posterEnergy + dt * 3.6);
      }
      for (const book of hutchBooks) {
        if (gp.distanceTo(book.worldPos) < 1.15) {
          book.energy = Math.min(1, book.energy + dt * 4.5);
        }
      }
    }

    // Globe spin
    globeSphere.rotation.y += dt * globeSpinVel;

    // Alarm clock: ticking seconds + spotlight or haunted bell rattle + haunted reverse hand spin
    const steppedSec = Math.floor(elapsed);
    secPivot.rotation.z = -(steppedSec / 60) * Math.PI * 2;
    if (clockHaunt > 0.05) {
      handAngle += dt * 7.5 * clockHaunt;
    } else {
      handAngle -= (dt / 360) * Math.PI * 2;
    }
    handPivot.rotation.z = handAngle;

    tmpDir.copy(clockWorldPos).sub(spotUniforms.uBulbPos.value).normalize();
    const clockLit = tmpDir.dot(spotUniforms.uConeDir.value) > spotUniforms.uCosOuter && introUniforms.uLampPower.value > 0.5;
    if (clockHaunt > 0.05 || clockLit) {
      const amp = clockHaunt > 0.05 ? 0.17 * clockHaunt : 0.08;
      const vib = Math.sin(elapsed * 58) * amp;
      bellL.rotation.z = 0.52 + vib;
      bellR.rotation.z = -0.52 - vib;
    } else {
      bellL.rotation.z = 0.52;
      bellR.rotation.z = -0.52;
    }

    // Poké-sphere wobble + button glow surge
    ballGroup.rotation.z = Math.sin(elapsed * 20) * 0.22 * pokeEnergy;
    pokeSurgeUniform.value = pokeEnergy;

    // Bookshelf books rustle
    for (let idx = 0; idx < hutchBooks.length; idx++) {
      const book = hutchBooks[idx];
      book.mesh.rotation.z = book.baseTilt + Math.sin(elapsed * 16 + idx * 1.3) * 0.08 * book.energy;
    }

    // Venetian blinds sway as if brushed by a spectral breeze
    for (let i = 0; i < blindMeshes.length; i++) {
      blindMeshes[i].rotation.x = 0.24 + Math.sin(elapsed * 6.2 + i * 0.55) * 0.28 * blindsEnergy;
    }

    // Timetable poster gentle flutter
    posterGroup.rotation.z = Math.sin(elapsed * 18) * 0.032 * posterEnergy;
  }

  return { root, updateProps, gameBoyScreenPos: gbScreenWorldPos, triggerGameBoySurge };
}
