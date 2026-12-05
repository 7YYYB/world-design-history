import * as THREE from 'three';
import { ROOM, HALF_W, HALF_H } from './room.js?v=20261206v5';

// ---------------------------------------------------------------------------
// Particle-Sculpted Genesis Intro (Matches Reference Particle Dome + Rising Scan)
// 3 synchronized point clouds:
//   1. Lamp outline point cloud (base, dial, stem, dome shade, bulb)
//   2. Expanding shimmering 3D spherical particle shell emanating from the lamp
//   3. Room & desk edge/surface construction sparks igniting along the rising scan frontier
// ---------------------------------------------------------------------------
export function createParticleIntro(scene, introUniforms) {
  const introGroup = new THREE.Group();
  scene.add(introGroup);

  const lampCenter = new THREE.Vector3(0, ROOM.deskY + 2.1, 0.12);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  // -------------------------------------------------------------------------
  // 1. Expanding Shimmering 3D Spherical Particle Shell (4,200 micro squares)
  // -------------------------------------------------------------------------
  const sphereCount = 4200;
  const spDirs = new Float32Array(sphereCount * 3);
  const spMeta = new Float32Array(sphereCount * 4); // shellJitter, phase, size, brightness

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < sphereCount; i++) {
    const y = 1 - (i / (sphereCount - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i + (Math.random() - 0.5) * 0.15;

    const dx = Math.cos(theta) * radiusAtY;
    const dz = Math.sin(theta) * radiusAtY;
    const dy = y;

    spDirs[i * 3] = dx;
    spDirs[i * 3 + 1] = dy;
    spDirs[i * 3 + 2] = dz;

    spMeta[i * 4] = 0.86 + Math.random() * 0.24; // slight shell volume thickness
    spMeta[i * 4 + 1] = Math.random() * Math.PI * 2;
    spMeta[i * 4 + 2] = Math.random() < 0.85 ? 1.8 + Math.random() * 1.8 : 3.6 + Math.random() * 2.2;
    spMeta[i * 4 + 3] = 0.55 + Math.random() * 0.85;
  }

  const sphereGeo = new THREE.BufferGeometry();
  sphereGeo.setAttribute('position', new THREE.BufferAttribute(spDirs, 3));
  sphereGeo.setAttribute('aMeta', new THREE.BufferAttribute(spMeta, 4));

  const sphereMat = new THREE.ShaderMaterial({
    uniforms: {
      uCenter: { value: lampCenter },
      uRadius: { value: 0.2 },
      uAlpha: { value: 0.0 },
      uTime: { value: 0.0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform vec3 uCenter;
      uniform float uRadius;
      uniform float uAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vLum;

      void main() {
        // Gentle orbital rotation & organic radial shimmer matching reference particle dome
        float rot = uTime * 0.22;
        float c = cos(rot);
        float s = sin(rot);
        vec3 dir = vec3(
          position.x * c - position.z * s,
          position.y,
          position.x * s + position.z * c
        );

        float r = uRadius * aMeta.x + sin(uTime * 3.5 + aMeta.y) * 0.05;
        vec3 wp = uCenter + dir * r;

        // Concentrate brilliance along silhouette rim of the expanding particle sphere
        vec4 mvPos = viewMatrix * vec4(wp, 1.0);
        float twinkle = 0.65 + 0.35 * sin(uTime * 8.0 + aMeta.y * 4.0);
        vLum = aMeta.w * twinkle * uAlpha;

        gl_PointSize = aMeta.z * uPixelRatio * (8.5 / max(-mvPos.z, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLum;
      void main() {
        if (vLum < 0.01) discard;
        gl_FragColor = vec4(vec3(vLum * 1.15), clamp(vLum, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const spherePoints = new THREE.Points(sphereGeo, sphereMat);
  introGroup.add(spherePoints);

  // -------------------------------------------------------------------------
  // 2. Lamp Sculpting Point Cloud (950 points outlining base, dial, stem, dome)
  // -------------------------------------------------------------------------
  const lampPts = [];
  const lampMeta = [];

  function pushLampPt(x, y, z, size = 2.4, boost = 1.2) {
    lampPts.push(x, y, z);
    lampMeta.push(Math.random() * Math.PI * 2, size, boost);
  }

  // Lamp base rim & desktop dial rings
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    pushLampPt(Math.cos(a) * 0.64, ROOM.deskY + 0.03, 0.12 + Math.sin(a) * 0.64, 2.5, 1.35);
    if (i % 2 === 0) {
      pushLampPt(Math.cos(a) * 0.96, ROOM.deskY + 0.02, 0.12 + Math.sin(a) * 0.96, 2.0, 0.95);
    }
  }
  // Articulated stem & elbow
  for (let i = 0; i < 110; i++) {
    const t = i / 110;
    const y = ROOM.deskY + 0.1 + t * 1.98;
    const zOff = Math.sin(t * Math.PI) * -0.18;
    pushLampPt((Math.random() - 0.5) * 0.08, y, 0.12 + zOff + (Math.random() - 0.5) * 0.08, 2.1, 1.0);
  }
  // Hemispherical shade rim + dome + glowing bulb core
  for (let i = 0; i < 320; i++) {
    const a = (i / 320) * Math.PI * 2;
    // Crisp bright shade mouth ring
    if (i < 120) {
      const ra = (i / 120) * Math.PI * 2;
      pushLampPt(Math.cos(ra) * 0.36, lampCenter.y + Math.sin(ra) * 0.36, lampCenter.z - 0.12, 2.8, 1.65);
    } else {
      // Dome surface sparkles
      const phi = Math.acos(1 - Math.random() * 0.95);
      const r = 0.36;
      pushLampPt(
        Math.sin(phi) * Math.cos(a) * r,
        lampCenter.y + Math.sin(phi) * Math.sin(a) * r,
        lampCenter.z + Math.cos(phi) * r * 0.85,
        2.0,
        1.1
      );
    }
  }
  // Bulb cluster
  for (let i = 0; i < 140; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const rr = 0.18 * Math.cbrt(Math.random());
    const sr = Math.sqrt(Math.max(0, 1 - u * u));
    pushLampPt(
      sr * Math.cos(th) * rr,
      lampCenter.y + u * rr,
      lampCenter.z + sr * Math.sin(th) * rr,
      2.6,
      1.85
    );
  }

  const lampCloudGeo = new THREE.BufferGeometry();
  lampCloudGeo.setAttribute('position', new THREE.Float32BufferAttribute(lampPts, 3));
  lampCloudGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(lampMeta, 3));

  const lampCloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uAlpha: { value: 0.0 },
      uTime: { value: 0.0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vLum;

      void main() {
        vec3 pos = position;
        pos += vec3(
          sin(uTime * 5.0 + aMeta.x),
          cos(uTime * 4.2 + aMeta.x * 1.4),
          sin(uTime * 3.8 + aMeta.x * 0.8)
        ) * 0.012 * (1.0 - uAlpha * 0.5);

        vec4 mvPos = viewMatrix * vec4(pos, 1.0);
        float tw = 0.72 + 0.28 * sin(uTime * 11.0 + aMeta.x * 3.0);
        vLum = aMeta.z * tw * uAlpha;
        gl_PointSize = aMeta.y * uPixelRatio * (8.5 / max(-mvPos.z, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLum;
      void main() {
        if (vLum < 0.01) discard;
        gl_FragColor = vec4(vec3(vLum), clamp(vLum, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  introGroup.add(new THREE.Points(lampCloudGeo, lampCloudMat));

  // -------------------------------------------------------------------------
  // 3. Room & Desk Edge Construction Sparks (3,500 points along desk/hutch/walls)
  // -------------------------------------------------------------------------
  const buildPts = [];
  const buildMeta = []; // phase, size, boost

  function sampleBoxEdges(cx, cy, cz, w, h, d, count) {
    const hx = w * 0.5;
    const hy = h * 0.5;
    const hz = d * 0.5;
    for (let i = 0; i < count; i++) {
      const edge = Math.floor(Math.random() * 12);
      const t = (Math.random() - 0.5) * 2;
      let x = 0;
      let y = 0;
      let z = 0;
      if (edge < 4) {
        x = t * hx;
        y = edge & 1 ? hy : -hy;
        z = edge & 2 ? hz : -hz;
      } else if (edge < 8) {
        y = t * hy;
        x = edge & 1 ? hx : -hx;
        z = edge & 2 ? hz : -hz;
      } else {
        z = t * hz;
        x = edge & 1 ? hx : -hx;
        y = edge & 2 ? hy : -hy;
      }
      buildPts.push(cx + x, cy + y, cz + z);
      buildMeta.push(Math.random() * Math.PI * 2, 1.9 + Math.random() * 2.6, 0.9 + Math.random() * 1.1);
    }
  }

  function samplePlaneGrid(cx, cy, cz, w, d, count) {
    for (let i = 0; i < count; i++) {
      buildPts.push(
        cx + (Math.random() - 0.5) * w,
        cy + (Math.random() - 0.5) * 0.04,
        cz + (Math.random() - 0.5) * d
      );
      buildMeta.push(Math.random() * Math.PI * 2, 1.8 + Math.random() * 2.8, 0.8 + Math.random() * 1.2);
    }
  }

  // Floor & desktop construction glitter (exact glittering seam particles from reference!)
  samplePlaneGrid(0, -HALF_H + 0.02, 0.2, ROOM.w, 8.8, 700);
  samplePlaneGrid(0, ROOM.deskY + 0.02, -0.85, 7.8, 4.5, 650);
  // Wall bottom & vertical seams
  sampleBoxEdges(0, 0, -0.5, ROOM.w, ROOM.h, 8.0, 520);
  // Desk slab, drawers, hutch bookshelves
  sampleBoxEdges(0, ROOM.deskY - 0.08, -0.85, 7.8, 0.16, 4.5, 360);
  sampleBoxEdges(2.85, -2.95, -0.85, 1.85, 1.65, 4.1, 200);
  sampleBoxEdges(0, ROOM.deskY + 0.98, -2.65, 7.6, 1.95, 0.85, 420);
  // Books, notebook, Game Boy, clock, window frame, timetable poster
  sampleBoxEdges(-3.0, ROOM.deskY + 1.45, -2.62, 1.6, 0.72, 0.62, 160);
  sampleBoxEdges(2.25, ROOM.deskY + 1.40, -2.60, 1.2, 0.62, 0.54, 140);
  sampleBoxEdges(-1.58, ROOM.deskY + 0.04, 0.48, 1.85, 0.06, 1.2, 140);
  sampleBoxEdges(1.68, ROOM.deskY + 0.06, 0.42, 0.6, 0.12, 0.95, 100);
  sampleBoxEdges(-2.25, 1.38, ROOM.backZ + 0.05, 3.2, 2.45, 0.12, 260);
  sampleBoxEdges(2.45, 1.48, ROOM.backZ + 0.04, 2.15, 1.55, 0.05, 180);

  const buildGeo = new THREE.BufferGeometry();
  buildGeo.setAttribute('position', new THREE.Float32BufferAttribute(buildPts, 3));
  buildGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(buildMeta, 3));

  const buildMat = new THREE.ShaderMaterial({
    uniforms: {
      uRevealY: introUniforms.uRevealY,
      uAlpha: { value: 0.0 },
      uTime: { value: 0.0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uRevealY;
      uniform float uAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vLum;

      void main() {
        // Particles ignite brightly right as the rising scan wave passes their Y height
        float distY = uRevealY - position.y;
        float crest = exp(-pow(distY / 0.55, 2.0));
        float tail = smoothstep(-0.35, 0.05, distY) * (1.0 - smoothstep(0.25, 2.2, distY)) * 0.45;
        float activity = (crest + tail) * uAlpha;

        vec3 pos = position;
        // Subtle upward spark drift right at the scanline crest
        pos.y += crest * 0.08 * (0.5 + 0.5 * sin(uTime * 9.0 + aMeta.x));

        vec4 mvPos = viewMatrix * vec4(pos, 1.0);
        float tw = 0.70 + 0.30 * sin(uTime * 14.0 + aMeta.x * 5.0);
        vLum = activity * aMeta.z * tw * 1.55;

        gl_PointSize = aMeta.y * uPixelRatio * (9.0 / max(-mvPos.z, 1.0)) * (0.7 + crest * 0.65);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLum;
      void main() {
        if (vLum < 0.015) discard;
        gl_FragColor = vec4(vec3(vLum), clamp(vLum, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  introGroup.add(new THREE.Points(buildGeo, buildMat));

  // -------------------------------------------------------------------------
  // Choreography State Machine (5.6s unhurried cinematic particle genesis)
  //   0.00s - 1.35s : Lamp point-cloud coalesces & lamp solidifies from particles
  //   0.65s - 4.10s : Slow majestic 3D spherical particle dome expands outward
  //   1.10s - 4.45s : Leisurely bottom-to-top scanline constructs floor, desk, props & walls
  //   4.30s - 5.60s : Desk lamp flickers on, HUD fades in, Gengars awaken
  // -------------------------------------------------------------------------
  const DURATION = 5.6;
  let elapsed = 0;
  let active = true;
  let igniteFired = false;

  function reset() {
    elapsed = 0;
    active = true;
    igniteFired = false;
    introGroup.visible = true;
    introUniforms.uRevealActive.value = 1.0;
    introUniforms.uRevealY.value = -HALF_H - 0.15;
    introUniforms.uLampPower.value = 0.0;
    introUniforms.uLampReveal.value = 0.0;
  }

  reset();

  function update(dt) {
    if (!active) {
      introUniforms.uRevealActive.value = 0.0;
      introUniforms.uRevealY.value = 20.0;
      introUniforms.uLampPower.value = 1.0;
      introUniforms.uLampReveal.value = 1.0;
      return { done: true, progress: 1, elapsed: DURATION, justIgnited: false };
    }

    elapsed += dt;
    const t = Math.min(elapsed / DURATION, 1.0);

    // 1. Lamp point-cloud sculpts the lamp first (0.0 -> 0.85s), while solid lamp fades in (0.55 -> 1.65s)
    const lampIn = THREE.MathUtils.smoothstep(elapsed, 0.0, 0.75);
    const lampOut = 1.0 - THREE.MathUtils.smoothstep(elapsed, 2.85, 4.35);
    lampCloudMat.uniforms.uAlpha.value = lampIn * lampOut;
    lampCloudMat.uniforms.uTime.value = elapsed;
    introUniforms.uLampReveal.value = THREE.MathUtils.smoothstep(elapsed, 0.55, 1.75);

    // 2. Slow, mesmerizing 3D spherical particle dome expanding outward around the lamp
    const spProgress = THREE.MathUtils.clamp((elapsed - 0.50) / 3.95, 0, 1);
    const spEase = 1 - Math.pow(1 - spProgress, 2.25);
    sphereMat.uniforms.uRadius.value = THREE.MathUtils.lerp(0.25, 7.6, spEase);
    const spFadeIn = THREE.MathUtils.smoothstep(elapsed, 0.45, 1.15);
    const spFadeOut = 1.0 - THREE.MathUtils.smoothstep(elapsed, 3.30, 4.75);
    sphereMat.uniforms.uAlpha.value = spFadeIn * spFadeOut * 0.94;
    sphereMat.uniforms.uTime.value = elapsed;

    // 3. Unhurried bottom-to-top scanline frontier sweeping from floor -> desk -> hutch -> ceiling
    const riseProgress = THREE.MathUtils.clamp((elapsed - 0.95) / 3.50, 0, 1);
    const riseEase = riseProgress < 0.5
      ? 2 * riseProgress * riseProgress
      : 1 - Math.pow(-2 * riseProgress + 2, 2) * 0.5;
    introUniforms.uRevealY.value = THREE.MathUtils.lerp(-HALF_H - 0.1, HALF_H + 0.95, riseEase);
    introUniforms.uRevealActive.value = 1.0 - THREE.MathUtils.smoothstep(elapsed, 4.25, 5.10);

    const buildIn = THREE.MathUtils.smoothstep(elapsed, 0.85, 1.45);
    const buildOut = 1.0 - THREE.MathUtils.smoothstep(elapsed, 4.05, 5.05);
    buildMat.uniforms.uAlpha.value = buildIn * buildOut;
    buildMat.uniforms.uTime.value = elapsed;

    // 4. Desk lamp fluorescent/tungsten ignition flicker once room finishes forming (4.25s -> 5.50s)
    let power = 0.0;
    let justIgnited = false;
    if (elapsed > 4.25) {
      if (!igniteFired) {
        igniteFired = true;
        justIgnited = true;
      }
      const p = (elapsed - 4.25) / 1.25;
      if (p < 0.14) power = THREE.MathUtils.lerp(0, 0.50, p / 0.14);
      else if (p < 0.24) power = 0.14;
      else if (p < 0.36) power = 0.72;
      else if (p < 0.45) power = 0.34;
      else power = THREE.MathUtils.smoothstep(p, 0.45, 0.90) * 0.66 + 0.34;
    }
    introUniforms.uLampPower.value = THREE.MathUtils.clamp(power, 0, 1);

    if (t >= 1.0) {
      active = false;
      introGroup.visible = false;
      introUniforms.uRevealActive.value = 0.0;
      introUniforms.uRevealY.value = 20.0;
      introUniforms.uLampPower.value = 1.0;
      introUniforms.uLampReveal.value = 1.0;
    }

    return { done: !active, progress: t, elapsed, justIgnited };
  }

  return { update, reset };
}
