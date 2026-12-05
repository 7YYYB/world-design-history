(function () {
  'use strict';

  /**
   * Photorealistic Living Courtyard 3D Environment:
   * - 4-Phase Dynamic Outdoor PMREM Environment Maps (Dawn / Noon / Dusk / Night)
   * - Physical Atmospheric Sky Dome with Drifting Volumetric-Style Clouds & Night Stars
   * - Passing Cloud-Shadow Modulation + Unified Traveling Wind-Gust Field
   * - 4096x4096 Tight-Bias Self-Shadowing + 10-Tap SSAO + Gentle f/4.5 DoF + Optical Bloom + Film Grain
   * - Lived-In Countryside Yard: Timber Woodshed Awning, Split-Rail Fence, Oak Rain Barrel,
   *   Wheelbarrow, Distant Wooded Grove, Fallen Leaves, Wild Clover, Mossy Stones
   * - Living Ecosystem: Sunbeam Pollen Motes, Spiraling Falling Leaves, Night Fireflies,
   *   and an Interactive Perching Courtyard Sparrow startled by heavy chops
   * - Progressive Stump Chop-Scar Wear Overlay accumulating real axe marks on the chopping block
   */

  const STUMP_TOP_Y = 0.56;
  const STUMP_RADIUS = 0.50;

  // Photographic 24-hour lighting & sky keyframes
  const DAY_KEYFRAMES = [
    {
      h: 0.0,
      bg: 0x0a101c,
      fog: 0x0e1624,
      skyTop: 0x050914,
      skyHorizon: 0x162238,
      sunCol: 0x86a8ea,
      sunInt: 0.54,
      hemiSky: 0x223458,
      hemiGnd: 0x0b110e,
      hemiInt: 0.34,
      rimCol: 0x5678b8,
      rimInt: 0.20,
      grade: [0.89, 0.94, 1.06],
      exposure: 1.06,
      lantern: 2.65,
      firefly: 1.0,
      motes: 0.0,
      night: 1.0,
      cloudTint: 0x1e2c44
    },
    {
      h: 4.8,
      bg: 0x0f1728,
      fog: 0x162033,
      skyTop: 0x0b1326,
      skyHorizon: 0x273552,
      sunCol: 0x94b4f0,
      sunInt: 0.50,
      hemiSky: 0x283c63,
      hemiGnd: 0x0d1410,
      hemiInt: 0.35,
      rimCol: 0x6688c6,
      rimInt: 0.20,
      grade: [0.91, 0.95, 1.05],
      exposure: 1.06,
      lantern: 2.35,
      firefly: 0.85,
      motes: 0.05,
      night: 0.92,
      cloudTint: 0x2a3954
    },
    {
      h: 6.3,
      bg: 0x4b4a3e,
      fog: 0x6e6250,
      skyTop: 0x3b6396,
      skyHorizon: 0xebb182,
      sunCol: 0xffc488,
      sunInt: 2.05,
      hemiSky: 0xc2d4ec,
      hemiGnd: 0x28331a,
      hemiInt: 0.50,
      rimCol: 0xffb878,
      rimInt: 0.30,
      grade: [1.03, 0.98, 0.93],
      exposure: 1.04,
      lantern: 0.55,
      firefly: 0.08,
      motes: 0.82,
      night: 0.08,
      cloudTint: 0xffd5b0
    },
    {
      h: 9.0,
      bg: 0x324628,
      fog: 0x4d6242,
      skyTop: 0x3d7bc4,
      skyHorizon: 0xb9d6ea,
      sunCol: 0xfff3de,
      sunInt: 2.75,
      hemiSky: 0xb4d7f7,
      hemiGnd: 0x223216,
      hemiInt: 0.52,
      rimCol: 0xd8ecff,
      rimInt: 0.22,
      grade: [0.99, 1.00, 0.98],
      exposure: 1.02,
      lantern: 0.0,
      firefly: 0.0,
      motes: 0.52,
      night: 0.0,
      cloudTint: 0xf7f5ee
    },
    {
      h: 13.5,
      bg: 0x304424,
      fog: 0x485c3a,
      skyTop: 0x316cb8,
      skyHorizon: 0xaecde2,
      sunCol: 0xfff0d4,
      sunInt: 2.90,
      hemiSky: 0xa2c8f0,
      hemiGnd: 0x202f14,
      hemiInt: 0.50,
      rimCol: 0xffe0b2,
      rimInt: 0.22,
      grade: [1.01, 0.99, 0.96],
      exposure: 1.01,
      lantern: 0.0,
      firefly: 0.0,
      motes: 0.65,
      night: 0.0,
      cloudTint: 0xf9f6ee
    },
    {
      h: 17.2,
      bg: 0x423824,
      fog: 0x624e31,
      skyTop: 0x36558a,
      skyHorizon: 0xf0a668,
      sunCol: 0xffb864,
      sunInt: 2.65,
      hemiSky: 0xf5c496,
      hemiGnd: 0x282212,
      hemiInt: 0.46,
      rimCol: 0xff9448,
      rimInt: 0.34,
      grade: [1.06, 0.96, 0.88],
      exposure: 1.04,
      lantern: 0.42,
      firefly: 0.14,
      motes: 1.0,
      night: 0.0,
      cloudTint: 0xffc78e
    },
    {
      h: 18.7,
      bg: 0x241f2a,
      fog: 0x3b2f38,
      skyTop: 0x1c2648,
      skyHorizon: 0xc26e52,
      sunCol: 0xff8c50,
      sunInt: 1.22,
      hemiSky: 0x7274a0,
      hemiGnd: 0x181713,
      hemiInt: 0.38,
      rimCol: 0xf2793c,
      rimInt: 0.26,
      grade: [1.01, 0.93, 0.94],
      exposure: 1.08,
      lantern: 2.15,
      firefly: 0.78,
      motes: 0.24,
      night: 0.38,
      cloudTint: 0xc87a62
    },
    {
      h: 20.2,
      bg: 0x0b1220,
      fog: 0x10192a,
      skyTop: 0x060b16,
      skyHorizon: 0x17243c,
      sunCol: 0x86a8ea,
      sunInt: 0.54,
      hemiSky: 0x223458,
      hemiGnd: 0x0b110e,
      hemiInt: 0.34,
      rimCol: 0x5678b8,
      rimInt: 0.20,
      grade: [0.89, 0.94, 1.06],
      exposure: 1.06,
      lantern: 2.65,
      firefly: 1.0,
      motes: 0.0,
      night: 1.0,
      cloudTint: 0x1e2c44
    },
    {
      h: 24.0,
      bg: 0x0a101c,
      fog: 0x0e1624,
      skyTop: 0x050914,
      skyHorizon: 0x162238,
      sunCol: 0x86a8ea,
      sunInt: 0.54,
      hemiSky: 0x223458,
      hemiGnd: 0x0b110e,
      hemiInt: 0.34,
      rimCol: 0x5678b8,
      rimInt: 0.20,
      grade: [0.89, 0.94, 1.06],
      exposure: 1.06,
      lantern: 2.65,
      firefly: 1.0,
      motes: 0.0,
      night: 1.0,
      cloudTint: 0x1e2c44
    }
  ];

  const PILE_BAYS = [
    { x: 0.14,  z: -2.40, rotY: 0.04 },   // Bay 0: Back-Center (under woodshed awning)
    { x: -1.28, z: -2.18, rotY: 0.34 },   // Bay 1: Back-Left
    { x: -2.22, z: -1.28, rotY: 0.76 },   // Bay 2: Far-Left
    { x: -0.66, z: -3.10, rotY: 0.18 },   // Bay 3: Deep Mid-Left
    { x: 1.32,  z: -2.32, rotY: -0.36 }   // Bay 4: Back-Right by Brick Wall
  ];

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

  function terrainHeightAt(x, z) {
    const r = Math.hypot(x, z);
    if (r <= 1.15) return 0;
    return (
      (Math.sin(x * 0.55) * Math.cos(z * 0.48) * 0.065 + Math.sin(x * 1.1 + z * 0.9) * 0.022) *
      Math.min(1, (r - 1.15) / 2.4)
    );
  }

  /**
   * Generates 4 physically-grounded outdoor PMREM environment maps so metallic blades,
   * bark, obsidian, and grass reflect the real sky & bounce light of Dawn, Noon, Dusk, and Night.
   */
  function createDynamicEnvMaps(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    function bakePreset(cfg) {
      const envScene = new THREE.Scene();
      const domeGeom = new THREE.SphereGeometry(10, 32, 24);
      const pos = domeGeom.attributes.position;
      const cols = [];
      const col = new THREE.Color();
      const skyTop = new THREE.Color().setRGB(cfg.top[0], cfg.top[1], cfg.top[2]);
      const skyHor = new THREE.Color().setRGB(cfg.hor[0], cfg.hor[1], cfg.hor[2]);
      const sunTint = new THREE.Color().setRGB(cfg.sun[0], cfg.sun[1], cfg.sun[2]);
      const gndCol = new THREE.Color().setRGB(cfg.gnd[0], cfg.gnd[1], cfg.gnd[2]);
      const lanternTint = new THREE.Color(1.4, 0.72, 0.24);
      const sunDir = new THREE.Vector3(cfg.sunDir[0], cfg.sunDir[1], cfg.sunDir[2]).normalize();
      const lanternDir = new THREE.Vector3(0.45, 0.25, -0.82).normalize();
      const vDir = new THREE.Vector3();

      for (let i = 0; i < pos.count; i++) {
        vDir.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
        const y = vDir.y;
        if (y >= 0.0) {
          const t = Math.pow(y, 0.55);
          col.copy(skyHor).lerp(skyTop, t);
          const sunAmt = Math.pow(Math.max(0, vDir.dot(sunDir)), cfg.sunPow);
          col.lerp(sunTint, Math.min(1, sunAmt * cfg.sunGain));
          if (cfg.lanternGlow > 0) {
            const lAmt = Math.pow(Math.max(0, vDir.dot(lanternDir)), 10);
            col.lerp(lanternTint, Math.min(0.8, lAmt * cfg.lanternGlow));
          }
        } else {
          const gt = Math.min(1, -y * 3.5);
          col.copy(skyHor).multiplyScalar(0.55).lerp(gndCol, gt);
        }
        cols.push(col.r, col.g, col.b);
      }

      domeGeom.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
      envScene.add(new THREE.Mesh(domeGeom, domeMat));

      const envRT = pmrem.fromScene(envScene, 0.04);
      domeGeom.dispose();
      domeMat.dispose();
      return envRT.texture;
    }

    const maps = {
      dawn: bakePreset({
        top: [0.30, 0.48, 0.78],
        hor: [0.95, 0.66, 0.44],
        sun: [2.1, 1.45, 0.92],
        gnd: [0.16, 0.20, 0.10],
        sunDir: [0.76, 0.34, 0.35],
        sunPow: 14,
        sunGain: 1.0,
        lanternGlow: 0.2
      }),
      noon: bakePreset({
        top: [0.28, 0.56, 0.94],
        hor: [0.76, 0.87, 0.95],
        sun: [2.2, 1.95, 1.55],
        gnd: [0.15, 0.22, 0.10],
        sunDir: [0.35, 0.85, 0.32],
        sunPow: 18,
        sunGain: 0.95,
        lanternGlow: 0.0
      }),
      dusk: bakePreset({
        top: [0.18, 0.26, 0.50],
        hor: [0.98, 0.52, 0.30],
        sun: [2.25, 1.15, 0.55],
        gnd: [0.14, 0.14, 0.09],
        sunDir: [-0.72, 0.28, 0.38],
        sunPow: 12,
        sunGain: 1.0,
        lanternGlow: 0.55
      }),
      night: bakePreset({
        top: [0.05, 0.09, 0.18],
        hor: [0.11, 0.17, 0.30],
        sun: [0.65, 0.82, 1.20],
        gnd: [0.05, 0.07, 0.06],
        sunDir: [0.28, 0.72, 0.42],
        sunPow: 20,
        sunGain: 0.75,
        lanternGlow: 0.95
      })
    };

    pmrem.dispose();
    return maps;
  }

  /**
   * Physical Atmospheric Sky Dome with Horizon Scattering, Soft Sun/Moon Halo,
   * Drifting Procedural Cloud Layers, and Twinkling Night Stars.
   */
  function createSkyDome(scene) {
    const geom = new THREE.SphereGeometry(48, 40, 28);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x316cb8) },
        uHorizonColor: { value: new THREE.Color(0xaecde2) },
        uGroundColor: { value: new THREE.Color(0x28381d) },
        uSunColor: { value: new THREE.Color(0xfff0d4) },
        uCloudColor: { value: new THREE.Color(0xf9f6ee) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.78, 0.35).normalize() },
        uTime: { value: 0 },
        uNight: { value: 0 },
        uCloudCover: { value: 0.42 }
      },
      vertexShader: [
        'varying vec3 vWorldDir;',
        'void main() {',
        '  vWorldDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uTopColor;',
        'uniform vec3 uHorizonColor;',
        'uniform vec3 uGroundColor;',
        'uniform vec3 uSunColor;',
        'uniform vec3 uCloudColor;',
        'uniform vec3 uSunDir;',
        'uniform float uTime;',
        'uniform float uNight;',
        'uniform float uCloudCover;',
        'varying vec3 vWorldDir;',
        '',
        'float hash21(vec2 p) {',
        '  p = fract(p * vec2(123.34, 456.21));',
        '  p += dot(p, p + 45.32);',
        '  return fract(p.x * p.y);',
        '}',
        '',
        'float noise(vec2 p) {',
        '  vec2 i = floor(p);',
        '  vec2 f = fract(p);',
        '  f = f * f * (3.0 - 2.0 * f);',
        '  float a = hash21(i);',
        '  float b = hash21(i + vec2(1.0, 0.0));',
        '  float c = hash21(i + vec2(0.0, 1.0));',
        '  float d = hash21(i + vec2(1.0, 1.0));',
        '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
        '}',
        '',
        'float fbm(vec2 p) {',
        '  float v = 0.0;',
        '  float amp = 0.5;',
        '  for (int i = 0; i < 4; i++) {',
        '    v += amp * noise(p);',
        '    p = p * 2.05 + vec2(17.1, 31.7);',
        '    amp *= 0.5;',
        '  }',
        '  return v;',
        '}',
        '',
        'void main() {',
        '  vec3 dir = normalize(vWorldDir);',
        '  float h = dir.y;',
        '  vec3 col;',
        '  if (h >= 0.0) {',
        '    col = mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.58));',
        '  } else {',
        '    col = mix(uHorizonColor * 0.72, uGroundColor, smoothstep(0.0, -0.22, h));',
        '  }',
        '',
        '  // Soft Mie scattering glow around sun/moon',
        '  float sunDot = max(0.0, dot(dir, normalize(uSunDir)));',
        '  float mie = pow(sunDot, 10.0) * 0.38 + pow(sunDot, 120.0) * 0.72;',
        '  col += uSunColor * mie * smoothstep(-0.08, 0.14, h);',
        '',
        '  // Drifting layered natural clouds',
        '  if (h > 0.015) {',
        '    vec2 cloudUv = dir.xz / (h + 0.24) * 1.15;',
        '    cloudUv += vec2(uTime * 0.011, uTime * 0.004);',
        '    float c1 = fbm(cloudUv);',
        '    float c2 = fbm(cloudUv * 2.1 - vec2(uTime * 0.006, 0.0));',
        '    float density = smoothstep(0.54 - uCloudCover * 0.16, 0.84, c1 * 0.72 + c2 * 0.28);',
        '    density *= smoothstep(0.015, 0.24, h);',
        '    vec3 litCloud = mix(uCloudColor * 0.78, uCloudColor + uSunColor * 0.26, pow(sunDot, 3.0) * 0.7 + 0.25);',
        '    col = mix(col, litCloud, density * 0.72);',
        '  }',
        '',
        '  // Subtle twinkling starfield at night',
        '  if (uNight > 0.05 && h > 0.08) {',
        '    vec2 starGrid = floor(dir.xz / (h + 0.42) * 115.0);',
        '    float rnd = hash21(starGrid);',
        '    if (rnd > 0.992) {',
        '      float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + rnd * 4.0) + rnd * 90.0);',
        '      col += vec3(0.82, 0.90, 1.0) * twinkle * uNight * smoothstep(0.08, 0.35, h) * 0.85;',
        '    }',
        '  }',
        '',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n'),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.renderOrder = -10;
    scene.add(mesh);
    return { mesh, mat };
  }

  function createStumpMesh(stumpMaterials) {
    const radialSegs = 84;
    const heightSegs = 22;
    const geom = new THREE.CylinderGeometry(
      STUMP_RADIUS * 0.98,
      STUMP_RADIUS * 1.20,
      STUMP_TOP_Y,
      radialSegs,
      heightSegs,
      false
    );
    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      let rC = 1.0;
      let gC = 1.0;
      let bC = 1.0;

      if (rad > 0.04) {
        const ang = Math.atan2(z, x);
        const ny = Math.max(0, Math.min(1, (y + STUMP_TOP_Y * 0.5) / STUMP_TOP_Y));
        const rootWave = 0.068 * Math.sin(ang * 5 + 0.4) + 0.042 * Math.cos(ang * 7 - 0.8);
        const rootFlute = Math.pow(1 - ny, 1.45) * rootWave;
        const barkRidge =
          (0.0085 * Math.sin(ang * 24 + ny * 0.35) + 0.0045 * Math.cos(ang * 43 - ny * 0.50)) *
          (0.35 + 0.65 * Math.sin(ny * Math.PI));
        const rimMod = 0.016 * Math.sin(ang * 3 + 1.1) + 0.010 * Math.cos(ang * 6);
        const scale = 1 + rootFlute + barkRidge + rimMod;
        pos.setX(i, x * scale);
        pos.setZ(i, z * scale);

        if (ny > 0.96 && rad > STUMP_RADIUS * 0.88) {
          pos.setY(i, y - 0.005 + Math.sin(ang * 9) * 0.0025);
          rC = gC = bC = 0.88;
        } else {
          const baseDark = ny < 0.25 ? 0.60 + (ny / 0.25) * 0.40 : 1.0;
          const fluteHollow = rootFlute < 0 ? 1.0 + rootFlute * 2.1 : 1.0;
          const ao = Math.max(0.50, Math.min(1.0, baseDark * fluteHollow));
          // Subtle natural mossy dampness along shady back-left root crevices
          const northSide = Math.max(0, Math.sin(ang - 1.9));
          const mossPatch = ny < 0.36 ? northSide * Math.pow(1 - ny / 0.36, 1.4) * 0.32 : 0;
          rC = ao * (1 - mossPatch * 0.32);
          gC = ao * (1 + mossPatch * 0.14);
          bC = ao * (1 - mossPatch * 0.38);
        }
      }
      colors[i * 3] = rC;
      colors[i * 3 + 1] = gC;
      colors[i * 3 + 2] = bC;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.translate(0, STUMP_TOP_Y * 0.5, 0);
    geom.computeVertexNormals();

    const sideMat = stumpMaterials[0].clone();
    sideMat.vertexColors = true;
    const topMat = stumpMaterials[1].clone();
    topMat.vertexColors = true;

    const mesh = new THREE.Mesh(geom, [sideMat, topMat, topMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * Live Chopping-Block Wear Overlay:
   * Accumulates subtle weathered axe scores, wedge nicks, and fine sawdust flecks directly
   * on the stump surface as the player chops logs — giving authentic lived-in history!
   */
  function createStumpWearOverlay(scene) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rng = mulberry32(3197);

    // Pre-seed a few weathered old chop scars so the chopping block already has lived-in character
    function drawScar(worldX, worldZ, cutDirX, cutDirZ, lengthPx, strength, isFresh) {
      const u = 0.5 + worldX / (STUMP_RADIUS * 1.92);
      const v = 0.5 + worldZ / (STUMP_RADIUS * 1.92);
      if (Math.hypot(u - 0.5, v - 0.5) > 0.44) return;
      const cx = u * size;
      const cy = v * size;
      const ang = Math.atan2(cutDirZ, cutDirX);
      const halfL = lengthPx * 0.5;
      const dx = Math.cos(ang) * halfL;
      const dy = Math.sin(ang) * halfL;

      ctx.save();
      ctx.lineCap = 'round';
      // Dark carved groove shadow
      ctx.strokeStyle = isFresh
        ? 'rgba(42, 24, 10, ' + (0.26 * strength).toFixed(3) + ')'
        : 'rgba(34, 21, 10, ' + (0.16 * strength).toFixed(3) + ')';
      ctx.lineWidth = isFresh ? 2.1 : 1.7;
      ctx.beginPath();
      ctx.moveTo(cx - dx, cy - dy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();

      // Subtle pale torn-fiber highlight along one lip of the axe score
      ctx.strokeStyle = isFresh
        ? 'rgba(218, 186, 134, ' + (0.20 * strength).toFixed(3) + ')'
        : 'rgba(182, 152, 108, ' + (0.10 * strength).toFixed(3) + ')';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(cx - dx + 1.2, cy - dy + 1.2);
      ctx.lineTo(cx + dx + 1.2, cy + dy + 1.2);
      ctx.stroke();

      // Tiny sawdust flecks scattered around fresh strike
      if (isFresh) {
        for (let i = 0; i < 6; i++) {
          const sx = cx + (Math.random() - 0.5) * lengthPx * 1.3;
          const sy = cy + (Math.random() - 0.5) * lengthPx * 1.3;
          if (Math.hypot(sx / size - 0.5, sy / size - 0.5) > 0.45) continue;
          ctx.fillStyle = 'rgba(224, 198, 146, ' + (0.18 + Math.random() * 0.16).toFixed(3) + ')';
          ctx.fillRect(sx, sy, 1.5 + Math.random() * 1.8, 1.2 + Math.random() * 1.4);
        }
      }
      ctx.restore();
    }

    for (let i = 0; i < 24; i++) {
      const r = rng() * STUMP_RADIUS * 0.58;
      const a = rng() * Math.PI * 2;
      const ca = rng() * Math.PI;
      drawScar(Math.cos(a) * r, Math.sin(a) * r, Math.cos(ca), Math.sin(ca), 18 + rng() * 34, 0.7, false);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.94,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });

    const disc = new THREE.Mesh(new THREE.CircleGeometry(STUMP_RADIUS * 0.95, 48), mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = STUMP_TOP_Y + 0.0018;
    disc.receiveShadow = true;
    scene.add(disc);

    let scarCount = 0;
    return {
      addScar: function (worldPos, lineNormal, weapon) {
        // Cut line direction is perpendicular to lineNormal
        const cutDirX = -lineNormal.z;
        const cutDirZ = lineNormal.x;
        const isFiery = weapon && (weapon.vfxType === 'ember' || weapon.vfxType === 'saber');
        drawScar(
          worldPos.x,
          worldPos.z,
          cutDirX,
          cutDirZ,
          28 + Math.random() * 26,
          isFiery ? 1.25 : 0.95,
          true
        );
        // Gentle slow fade after many chops so marks remain readable rather than turning solid black
        scarCount++;
        if (scarCount % 40 === 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'destination-out';
          ctx.fillStyle = 'rgba(0,0,0,0.08)';
          ctx.fillRect(0, 0, size, size);
          ctx.restore();
        }
        tex.needsUpdate = true;
      }
    };
  }

  /**
   * Realistic worn backyard chopping apron around the stump base:
   * dark damp humus soil + trampled bark mulch + fine pale sawdust flecks + contact AO.
   */
  function createStumpEarthApron(scene) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const rng = mulberry32(4409);

    for (let y = 0; y < size; y++) {
      const ny = (y / size) * 2 - 1;
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * 2 - 1;
        const r = Math.hypot(nx, ny);
        const ang = Math.atan2(ny, nx);
        const idx = (y * size + x) * 4;

        const edgeJitter = Math.sin(ang * 7 + 0.5) * 0.06 + Math.cos(ang * 13) * 0.04 + (rng() - 0.5) * 0.06;
        const rw = r + edgeJitter;

        if (rw >= 0.96) {
          data[idx + 3] = 0;
          continue;
        }

        const underStump = Math.max(0, 1 - Math.max(0, (r - 0.36) / 0.16));
        const grit = rng();
        let cr = 52 + grit * 24;
        let cg = 40 + grit * 19;
        let cb = 25 + grit * 13;

        if (grit > 0.91 && r > 0.38 && r < 0.84) {
          cr = 158 + rng() * 32;
          cg = 136 + rng() * 26;
          cb = 96 + rng() * 20;
        }

        cr *= 1 - underStump * 0.80;
        cg *= 1 - underStump * 0.80;
        cb *= 1 - underStump * 0.80;

        const alpha = rw < 0.45 ? 0.93 : Math.pow(Math.max(0, 1 - (rw - 0.45) / 0.51), 1.5) * 0.84;
        data[idx] = Math.round(cr);
        data[idx + 1] = Math.round(cg);
        data[idx + 2] = Math.round(cb);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.95,
      metalness: 0.0,
      depthWrite: false
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.70, 2.70), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.004;
    plane.receiveShadow = true;
    scene.add(plane);
  }

  function createGroundMesh(grassTex) {
    const geom = new THREE.CircleGeometry(15.5, 96);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeightAt(x, z));
    }
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: grassTex.diff,
      normalMap: grassTex.normal,
      normalScale: new THREE.Vector2(0.78, 0.78),
      roughnessMap: grassTex.rough,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.30
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * 39,000 natural blades with traveling directional wind-gust waves across the lawn!
   */
  function createInstancedGrass(scene, windTimeUniform, windStrengthUniform) {
    const count = 13000;
    const rng = mulberry32(2026);

    const positions = [];
    const colors = [];
    const indices = [];

    function addBlade(ox, oz, yaw, h, lean, wBase) {
      const baseIdx = positions.length / 3;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      function pushP(lx, ly, lz, ao) {
        const rx = ox + lx * cosY - lz * sinY;
        const rz = oz + lx * sinY + lz * cosY;
        positions.push(rx, ly, rz);
        colors.push(ao * 0.68, ao * 0.84, ao * 0.50);
      }

      const wMid = wBase * 0.58;
      pushP(-wBase, 0, 0, 0.20);
      pushP(wBase, 0, 0, 0.20);
      pushP(-wMid, h * 0.48, lean * 0.36, 0.62);
      pushP(wMid, h * 0.48, lean * 0.36, 0.62);
      pushP(0, h, lean, 1.0);

      indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
      indices.push(baseIdx + 1, baseIdx + 3, baseIdx + 2);
      indices.push(baseIdx + 2, baseIdx + 3, baseIdx + 4);
    }

    addBlade(0, 0, 0.0, 0.125, 0.044, 0.0052);
    addBlade(-0.011, 0.008, 2.0, 0.102, 0.038, 0.0048);
    addBlade(0.010, -0.007, 4.2, 0.088, 0.032, 0.0045);

    const tuftGeom = new THREE.BufferGeometry();
    tuftGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tuftGeom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    tuftGeom.setIndex(indices);
    tuftGeom.computeVertexNormals();

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.01,
      side: THREE.DoubleSide,
      envMapIntensity: 0.36
    });

    // Traveling multi-wave wind gusts sweeping diagonally across the lawn
    bladeMat.onBeforeCompile = function (shader) {
      shader.uniforms.uWindTime = windTimeUniform;
      shader.uniforms.uWindStrength = windStrengthUniform;
      shader.vertexShader = 'uniform float uWindTime;\nuniform float uWindStrength;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          '#ifdef USE_INSTANCING',
          '  vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);',
          '  float bendMask = clamp(position.y * 7.8, 0.0, 1.0);',
          '  float wavePhase = instPos.x * 0.82 + instPos.z * 0.56 - uWindTime * 1.95;',
          '  float rollingGust = (sin(wavePhase) * 0.65 + sin(wavePhase * 2.1 + 1.3) * 0.35);',
          '  float microFlutter = sin(uWindTime * 4.2 + instPos.x * 3.7 - instPos.z * 2.9) * 0.005;',
          '  float disp = (0.008 + uWindStrength * 0.026) * (0.35 + 0.65 * rollingGust) + microFlutter;',
          '  transformed.x += disp * 0.86 * bendMask * bendMask;',
          '  transformed.z += disp * 0.50 * bendMask * bendMask;',
          '  transformed.y -= abs(disp) * 0.24 * bendMask * bendMask;',
          '#endif'
        ].join('\n')
      );
    };

    const inst = new THREE.InstancedMesh(tuftGeom, bladeMat, count);
    inst.receiveShadow = true;
    inst.castShadow = false;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const u = rng();
      const r = 0.62 + Math.pow(u, 0.68) * 6.0;
      const ang = rng() * Math.PI * 2;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const swell = terrainHeightAt(x, z);

      const apronShorten = r < 1.05 ? 0.55 + ((r - 0.62) / 0.43) * 0.45 : 1.0;
      dummy.position.set(x, swell - 0.005, z);
      dummy.rotation.set((rng() - 0.5) * 0.34, rng() * Math.PI * 2, (rng() - 0.5) * 0.34);
      const hScale = (0.58 + rng() * 0.94) * apronShorten;
      dummy.scale.set(0.8 + rng() * 0.45, hScale, 0.8 + rng() * 0.45);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      const patch = Math.sin(x * 0.9) * Math.cos(z * 0.85) * 0.5 + 0.5;
      const t = rng();
      if (t < 0.19) {
        color.setRGB(0.46 + rng() * 0.12, 0.39 + rng() * 0.10, 0.21 + rng() * 0.06);
      } else {
        const gTone = 0.28 + patch * 0.14 + rng() * 0.14;
        color.setRGB(gTone * 0.62, gTone, gTone * 0.32);
      }
      inst.setColorAt(i, color);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
    return inst;
  }

  function createSplinterGeometry() {
    const verts = new Float32Array([
      -0.028, -0.002, 0.0,
      -0.008, 0.004, 0.008,
       0.016, 0.003, 0.006,
       0.029, -0.002, -0.002,
       0.014, 0.002, -0.007,
      -0.010, 0.004, -0.006,
       0.0, -0.005, 0.0
    ]);
    const idx = [
      0, 1, 5, 1, 2, 4, 1, 4, 5, 2, 3, 4,
      0, 5, 6, 5, 4, 6, 4, 3, 6, 3, 2, 6, 2, 1, 6, 1, 0, 6
    ];
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    return geom;
  }

  function createCurledLeafGeometry() {
    const verts = new Float32Array([
      -0.032, 0.003, 0.0,
      -0.010, 0.006, 0.014,
       0.016, 0.005, 0.012,
       0.034, 0.009, 0.0,
       0.016, 0.005, -0.012,
      -0.010, 0.006, -0.014,
       0.0,   0.000, 0.0
    ]);
    const idx = [
      0, 1, 6, 1, 2, 6, 2, 3, 6,
      3, 4, 6, 4, 5, 6, 5, 0, 6
    ];
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    return geom;
  }

  function createScatteredWoodChips(scene, splinterGeom) {
    const count = 900;
    const rng = mulberry32(8831);

    const chipMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.90,
      metalness: 0.01,
      envMapIntensity: 0.32
    });

    const inst = new THREE.InstancedMesh(splinterGeom, chipMat, count);
    inst.castShadow = true;
    inst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const r = 0.54 + Math.pow(rng(), 1.35) * 3.1;
      const ang = rng() * Math.PI * 2;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const swell = terrainHeightAt(x, z);

      dummy.position.set(x, swell + 0.006, z);
      dummy.rotation.set((rng() - 0.5) * 0.26, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
      dummy.scale.set(0.55 + rng() * 1.45, 0.65 + rng() * 0.9, 0.55 + rng() * 1.3);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      const roll = rng();
      if (roll < 0.62) {
        color.setRGB(0.50 + rng() * 0.14, 0.40 + rng() * 0.11, 0.26 + rng() * 0.08);
      } else if (roll < 0.85) {
        color.setRGB(0.38 + rng() * 0.10, 0.27 + rng() * 0.08, 0.17 + rng() * 0.05);
      } else {
        color.setRGB(0.22 + rng() * 0.08, 0.18 + rng() * 0.06, 0.14 + rng() * 0.05);
      }
      inst.setColorAt(i, color);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
    return inst;
  }

  /**
   * Natural ground detritus: curled dry oak/birch leaves + understated wild white meadow blossoms
   * tucked organically around rocks, stump apron, and fence rails.
   */
  function createGroundDetritus(scene, leafGeom) {
    const rng = mulberry32(5521);

    // 1. 320 scattered fallen autumn/dry leaves
    const leafCount = 320;
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.01,
      side: THREE.DoubleSide,
      envMapIntensity: 0.30
    });
    const leafInst = new THREE.InstancedMesh(leafGeom, leafMat, leafCount);
    leafInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < leafCount; i++) {
      const r = 0.65 + Math.pow(rng(), 0.82) * 4.8;
      const ang = rng() * Math.PI * 2;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const y = terrainHeightAt(x, z) + 0.008;

      dummy.position.set(x, y, z);
      dummy.rotation.set((rng() - 0.5) * 0.30, rng() * Math.PI * 2, (rng() - 0.5) * 0.30);
      const s = 0.52 + rng() * 0.62;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);

      const pick = rng();
      if (pick < 0.45) {
        // Damp weathered russet oak leaf
        color.setRGB(0.28 + rng() * 0.10, 0.16 + rng() * 0.06, 0.08 + rng() * 0.04);
      } else if (pick < 0.78) {
        // Muted dried ochre leaf (never glaring white)
        color.setRGB(0.36 + rng() * 0.10, 0.25 + rng() * 0.07, 0.11 + rng() * 0.04);
      } else {
        // Dark olive-brown mulch leaf
        color.setRGB(0.19 + rng() * 0.06, 0.18 + rng() * 0.06, 0.09 + rng() * 0.04);
      }
      leafInst.setColorAt(i, color);
    }
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    scene.add(leafInst);

    // 2. 75 very understated, natural tiny wild meadow clover blossoms in outer lawn
    const flowerCount = 75;
    const flowerGeom = new THREE.OctahedronGeometry(0.012, 0);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      envMapIntensity: 0.35
    });
    const flowerInst = new THREE.InstancedMesh(flowerGeom, flowerMat, flowerCount);
    for (let i = 0; i < flowerCount; i++) {
      const r = 1.45 + rng() * 3.8;
      const ang = rng() * Math.PI * 2;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const y = terrainHeightAt(x, z) + 0.055 + rng() * 0.055;
      dummy.position.set(x, y, z);
      dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      const s = 0.65 + rng() * 0.65;
      dummy.scale.set(s, s * 0.6, s);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(i, dummy.matrix);

      if (rng() < 0.72) {
        color.setRGB(0.84, 0.83, 0.76); // soft daisy cream
      } else {
        color.setRGB(0.82, 0.72, 0.34); // tiny muted buttercup
      }
      flowerInst.setColorAt(i, color);
    }
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    scene.add(flowerInst);
  }

  /**
   * Generates a procedural speckled mossy fieldstone texture pair (albedo + bump)
   * so courtyard rocks look weathered & natural instead of flat polygonal grey.
   */
  function createMossyStoneMaterial() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rng = mulberry32(9187);

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;
        const idx = (y * size + x) * 4;
        const grain =
          Math.sin(nx * 24 + ny * 17) * 0.22 +
          Math.cos(nx * 53 - ny * 41) * 0.14 +
          (rng() - 0.5) * 0.38;
        let r = 88 + grain * 42;
        let g = 86 + grain * 40;
        let b = 78 + grain * 36;

        // Subtle organic lichen & moss patches
        const mossWave = Math.sin(nx * 11.0 + Math.cos(ny * 9.0) * 1.6) * Math.cos(ny * 13.0);
        if (mossWave > 0.32) {
          const m = Math.min(1, (mossWave - 0.32) * 2.2);
          r = r * (1 - m * 0.55) + 46 * m * 0.55;
          g = g * (1 - m * 0.40) + 74 * m * 0.40;
          b = b * (1 - m * 0.60) + 34 * m * 0.60;
        }
        d[idx] = Math.max(20, Math.min(220, Math.round(r)));
        d[idx + 1] = Math.max(20, Math.min(220, Math.round(g)));
        d[idx + 2] = Math.max(20, Math.min(220, Math.round(b)));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;

    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.018,
      roughness: 0.94,
      metalness: 0.01,
      envMapIntensity: 0.28
    });
  }

  /**
   * Builds a multi-blade 3D botanical leaf-cluster geometry and scatters thousands of
   * wind-swaying instanced foliage tufts across perimeter shrubs and distant wooded trees,
   * eliminating all low-poly green blob silhouettes under gentle optical DoF!
   */
  function createInstancedFoliageCanopies(scene, windTimeUniform, windStrengthUniform) {
    const rng = mulberry32(8423);
    const positions = [];
    const colors = [];
    const indices = [];

    function addLeafBlade(ox, oy, oz, yaw, pitch, len, wid, shade) {
      const base = positions.length / 3;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      function pushLocal(lx, ly, lz, ao) {
        // Rotate pitch around X, then yaw around Y
        const py = ly * cp - lz * sp;
        const pz = ly * sp + lz * cp;
        const rx = lx * cy + pz * sy;
        const rz = -lx * sy + pz * cy;
        positions.push(ox + rx, oy + py, oz + rz);
        const s = shade * ao;
        colors.push(s, s, s);
      }

      pushLocal(0, 0, 0, 0.58);
      pushLocal(-wid, len * 0.06, len * 0.44, 0.88);
      pushLocal(wid, len * 0.06, len * 0.44, 0.88);
      pushLocal(0, -len * 0.05, len, 1.0);

      indices.push(base, base + 1, base + 3);
      indices.push(base, base + 3, base + 2);
    }

    // 7 overlapping angled botanical leaves per cluster tuft
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + (k % 2) * 0.35;
      const p = -0.35 + (k % 3) * 0.32;
      addLeafBlade(
        Math.cos(a) * 0.04,
        (k % 3 - 1) * 0.04,
        Math.sin(a) * 0.04,
        a,
        p,
        0.22 + (k % 2) * 0.06,
        0.075 + (k % 3) * 0.014,
        0.82 + (k % 3) * 0.09
      );
    }

    const clusterGeom = new THREE.BufferGeometry();
    clusterGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    clusterGeom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    clusterGeom.setIndex(indices);
    clusterGeom.computeVertexNormals();

    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.28
    });

    foliageMat.onBeforeCompile = function (shader) {
      shader.uniforms.uWindTime = windTimeUniform;
      shader.uniforms.uWindStrength = windStrengthUniform;
      shader.vertexShader = 'uniform float uWindTime;\nuniform float uWindStrength;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          '#ifdef USE_INSTANCING',
          '  vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);',
          '  float sway = sin(uWindTime * 1.65 + instPos.x * 0.9 + instPos.z * 0.7) * (0.012 + uWindStrength * 0.032);',
          '  transformed.x += sway;',
          '  transformed.y += sway * 0.35;',
          '#endif'
        ].join('\n')
      );
    };

    const placements = [];
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x35291e,
      roughness: 0.95,
      metalness: 0.0
    });

    // A. 20 perimeter garden hedgerow shrubs built from dense woody cores + ~1,500 leafy clusters
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const dist = 4.9 + (rng() - 0.5) * 1.05;
      const sx = Math.cos(ang) * dist;
      const sz = Math.sin(ang) * dist;
      const sy = terrainHeightAt(sx, sz);
      const radX = 0.65 + rng() * 0.52;
      const radY = 0.52 + rng() * 0.46;

      // Dark shadowed woody branches inside the shrub base
      for (let b = 0; b < 3; b++) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, radY * 0.95, 5), stemMat);
        stem.position.set(sx + (rng() - 0.5) * 0.25, sy + radY * 0.42, sz + (rng() - 0.5) * 0.25);
        stem.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI, (rng() - 0.5) * 0.5);
        scene.add(stem);
      }

      const tuftsPerShrub = 72;
      for (let t = 0; t < tuftsPerShrub; t++) {
        const u = Math.pow(rng(), 0.48); // bias slightly toward lush outer surface
        const theta = rng() * Math.PI * 2;
        const phi = rng() * Math.PI * 0.68;
        const lx = sx + Math.sin(phi) * Math.cos(theta) * radX * u;
        const ly = sy + 0.08 + Math.cos(phi) * radY * u;
        const lz = sz + Math.sin(phi) * Math.sin(theta) * radX * u;
        const heightNorm = Math.max(0, Math.min(1, (ly - sy) / (radY + 0.1)));
        placements.push({
          x: lx,
          y: ly,
          z: lz,
          rx: (rng() - 0.5) * 1.4,
          ry: rng() * Math.PI * 2,
          rz: (rng() - 0.5) * 1.4,
          scale: 0.72 + rng() * 0.72,
          sunLit: 0.45 + heightNorm * 0.55,
          isAutumnAccent: rng() < 0.09
        });
      }
    }

    // B. 24 encircling distant woodland trees with gnarled trunks & leafy crowns (~1,440 clusters)
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const dist = 8.2 + rng() * 3.8;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      const ty = terrainHeightAt(tx, tz);
      const h = 3.4 + rng() * 2.5;

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, h * 0.62, 7), stemMat);
      trunk.position.set(tx, ty + h * 0.30, tz);
      trunk.rotation.z = (rng() - 0.5) * 0.08;
      scene.add(trunk);

      const crownR = 1.25 + rng() * 0.65;
      const crownY = ty + h * 0.68;
      const tuftsPerTree = 60;
      for (let t = 0; t < tuftsPerTree; t++) {
        const u = Math.pow(rng(), 0.45);
        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(2 * rng() - 1);
        const lx = tx + Math.sin(phi) * Math.cos(theta) * crownR * u;
        const ly = crownY + Math.cos(phi) * crownR * 0.78 * u;
        const lz = tz + Math.sin(phi) * Math.sin(theta) * crownR * u;
        const topFactor = Math.max(0, Math.min(1, (ly - (crownY - crownR * 0.6)) / (crownR * 1.35)));
        placements.push({
          x: lx,
          y: ly,
          z: lz,
          rx: (rng() - 0.5) * 1.6,
          ry: rng() * Math.PI * 2,
          rz: (rng() - 0.5) * 1.6,
          scale: 1.55 + rng() * 1.15,
          sunLit: 0.36 + topFactor * 0.58,
          isAutumnAccent: rng() < 0.07
        });
      }
    }

    const inst = new THREE.InstancedMesh(clusterGeom, foliageMat, placements.length);
    inst.castShadow = true;
    inst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      if (p.isAutumnAccent) {
        const a = 0.24 + p.sunLit * 0.22;
        color.setRGB(a * 1.25, a * 0.88, a * 0.36);
      } else {
        const g = (0.14 + p.sunLit * 0.22) * (0.85 + rng() * 0.30);
        color.setRGB(g * 0.60, g * 1.0, g * 0.34);
      }
      inst.setColorAt(i, color);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
    return inst;
  }

  /**
   * Lived-in Countryside Backyard Architecture & Storytelling Props:
   * - Rustic timber woodshed lean-to awning over Back-Center rack (real weathered wood PBR)
   * - Organic hand-split wooden fence around left/back yard perimeter (real bark/wood PBR)
   * - Oak rain barrel with rusted iron bands near brick wall
   * - Rustic wooden wheelbarrow resting on back-left grass with split logs
   * - Textured mossy garden fieldstones + real 3D leafy shrubs & woodland trees
   */
  function createCourtyardProps(scene, texAssets, windTimeUniform, windStrengthUniform) {
    const rng = mulberry32(6421);
    const stumpBarkMat = texAssets.postBarkMaterial || texAssets.stumpMaterials[0];

    // Real photographic weathered wood PBR cloned from split oak/walnut grain (zero plastic look!)
    const oakSet = texAssets.getSpeciesMaterials ? texAssets.getSpeciesMaterials('oak') : texAssets.speciesMats.oak;
    const walnutSet = texAssets.getSpeciesMaterials ? texAssets.getSpeciesMaterials('walnut') : oakSet;
    const agedWoodMat = (oakSet && oakSet.materials ? oakSet.materials[2] : stumpBarkMat).clone();
    agedWoodMat.color = new THREE.Color(0x6e5f4e);
    agedWoodMat.roughness = 0.94;
    agedWoodMat.metalness = 0.01;
    agedWoodMat.envMapIntensity = 0.26;
    agedWoodMat.vertexColors = false;

    const weatheredFenceMat = stumpBarkMat.clone();
    weatheredFenceMat.color = new THREE.Color(0x9a8f82);
    weatheredFenceMat.roughness = 0.96;
    weatheredFenceMat.envMapIntensity = 0.26;

    const darkRoofMat = (walnutSet && walnutSet.materials ? walnutSet.materials[2] : agedWoodMat).clone();
    darkRoofMat.color = new THREE.Color(0x52453a);
    darkRoofMat.roughness = 0.92;
    darkRoofMat.metalness = 0.02;
    darkRoofMat.envMapIntensity = 0.28;
    darkRoofMat.vertexColors = false;

    const rustIronMat = new THREE.MeshStandardMaterial({
      color: 0x3a2a22,
      roughness: 0.70,
      metalness: 0.62,
      envMapIntensity: 0.55
    });
    const stoneMat = createMossyStoneMaterial();

    // 1. Rustic Timber Woodshed Awning sheltering Bay 0 (Back-Center)
    const shed = new THREE.Group();
    shed.position.set(0.14, 0, -2.55);
    shed.rotation.y = 0.04;
    const postGeoFront = new THREE.CylinderGeometry(0.045, 0.054, 1.56, 10);
    const postGeoBack = new THREE.CylinderGeometry(0.045, 0.054, 1.32, 10);
    const postCoords = [
      [-0.82, 0.78, 0.34, postGeoFront],
      [ 0.82, 0.78, 0.34, postGeoFront],
      [-0.82, 0.66, -0.44, postGeoBack],
      [ 0.82, 0.66, -0.44, postGeoBack]
    ];
    for (let i = 0; i < postCoords.length; i++) {
      const pc = postCoords[i];
      const post = new THREE.Mesh(pc[3], stumpBarkMat);
      post.position.set(pc[0], pc[1], pc[2]);
      post.castShadow = true;
      post.receiveShadow = true;
      shed.add(post);
    }
    const roofGroup = new THREE.Group();
    roofGroup.position.set(0, 1.48, -0.05);
    roofGroup.rotation.x = -0.28;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.06, 0.07), agedWoodMat);
    beam.position.set(0, -0.04, 0.34);
    roofGroup.add(beam);
    for (let p = 0; p < 7; p++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.028, 0.155), darkRoofMat);
      plank.position.set(0, 0.01 + (p % 2) * 0.005, -0.46 + p * 0.152);
      plank.castShadow = true;
      plank.receiveShadow = true;
      roofGroup.add(plank);
    }
    shed.add(roofGroup);
    scene.add(shed);

    // 2. Hand-Hewn Weathered Split-Rail Fence with Real Bark/Timber Grain
    const fencePts = [
      [-3.95, 1.25],
      [-3.85, -0.45],
      [-3.45, -2.05],
      [-2.45, -3.35],
      [-1.10, -4.05],
      [ 0.45, -4.15]
    ];
    const fPostGeo = new THREE.CylinderGeometry(0.050, 0.062, 1.04, 9, 4);
    const fpPos = fPostGeo.attributes.position;
    for (let k = 0; k < fpPos.count; k++) {
      const px = fpPos.getX(k);
      const py = fpPos.getY(k);
      const pz = fpPos.getZ(k);
      const wobble = 1 + Math.sin(py * 7.5 + Math.atan2(pz, px) * 3) * 0.07;
      fpPos.setX(k, px * wobble);
      fpPos.setZ(k, pz * wobble);
    }
    fPostGeo.computeVertexNormals();

    for (let i = 0; i < fencePts.length; i++) {
      const fx = fencePts[i][0];
      const fz = fencePts[i][1];
      const fy = terrainHeightAt(fx, fz);
      const post = new THREE.Mesh(fPostGeo, weatheredFenceMat);
      post.position.set(fx, fy + 0.48, fz);
      post.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI, (rng() - 0.5) * 0.08);
      post.castShadow = true;
      post.receiveShadow = true;
      scene.add(post);

      if (i < fencePts.length - 1) {
        const nx = fencePts[i + 1][0];
        const nz = fencePts[i + 1][1];
        const ny = terrainHeightAt(nx, nz);
        const segLen = Math.hypot(nx - fx, nz - fz);
        const segAng = Math.atan2(nx - fx, nz - fz);
        const railGeo = new THREE.CylinderGeometry(0.032, 0.038, segLen + 0.14, 8, 6);
        const rp = railGeo.attributes.position;
        for (let k = 0; k < rp.count; k++) {
          const ry = rp.getY(k);
          rp.setX(k, rp.getX(k) + Math.sin(ry * 4.2) * 0.008);
          rp.setZ(k, rp.getZ(k) + Math.cos(ry * 3.6) * 0.006);
        }
        railGeo.computeVertexNormals();
        railGeo.rotateX(Math.PI / 2);

        [0.42, 0.78].forEach(function (rh) {
          const rail = new THREE.Mesh(railGeo, weatheredFenceMat);
          rail.position.set((fx + nx) * 0.5, (fy + ny) * 0.5 + rh, (fz + nz) * 0.5);
          rail.rotation.y = segAng;
          rail.rotation.z = (rng() - 0.5) * 0.04;
          rail.castShadow = true;
          rail.receiveShadow = true;
          scene.add(rail);
        });
      }
    }

    // 3. Weathered Oak Rain Barrel with Rusted Iron Hoops beside Brick Wall
    const barrel = new THREE.Group();
    const bx = 2.68;
    const bz = -1.68;
    barrel.position.set(bx, terrainHeightAt(bx, bz), bz);
    const barrelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.68, 18), agedWoodMat);
    barrelBody.position.y = 0.34;
    barrelBody.castShadow = true;
    barrelBody.receiveShadow = true;
    barrel.add(barrelBody);
    [0.14, 0.52].forEach(function (hy) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.011, 6, 20), rustIronMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      barrel.add(hoop);
    });
    const waterTop = new THREE.Mesh(
      new THREE.CircleGeometry(0.215, 16),
      new THREE.MeshStandardMaterial({ color: 0x162228, roughness: 0.12, metalness: 0.15, envMapIntensity: 1.2 })
    );
    waterTop.rotation.x = -Math.PI / 2;
    waterTop.position.y = 0.64;
    barrel.add(waterTop);
    scene.add(barrel);

    // 4. Rustic Wooden Wheelbarrow resting on Left Lawn Edge
    const barrow = new THREE.Group();
    const wx = -2.75;
    const wz = 0.18;
    barrow.position.set(wx, terrainHeightAt(wx, wz), wz);
    barrow.rotation.y = 1.15;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.20, 0.68), agedWoodMat);
    tray.position.set(0, 0.38, 0);
    tray.rotation.x = -0.10;
    tray.castShadow = true;
    tray.receiveShadow = true;
    barrow.add(tray);
    [-0.17, 0.17].forEach(function (hx) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 1.26, 6), agedWoodMat);
      handle.rotation.x = Math.PI / 2 - 0.12;
      handle.position.set(hx, 0.30, 0.16);
      handle.castShadow = true;
      barrow.add(handle);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6), agedWoodMat);
      leg.position.set(hx, 0.16, 0.24);
      leg.castShadow = true;
      barrow.add(leg);
    });
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 16), rustIronMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.18, -0.44);
    wheel.castShadow = true;
    barrow.add(wheel);
    for (let l = 0; l < 3; l++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.42, 7), stumpBarkMat);
      log.rotation.set(Math.PI / 2 - 0.15, (l - 1) * 0.2, 0.3);
      log.position.set((l - 1) * 0.10, 0.48 + (l % 2) * 0.04, -0.02);
      log.castShadow = true;
      barrow.add(log);
    }
    scene.add(barrow);

    // 5. Smooth Organic Weathered Mossy Fieldstones (Icosahedron sub-2, zero sharp low-poly facets)
    const stoneSpots = [
      [1.05, -1.92, 0.14],
      [1.82, -1.78, 0.11],
      [-1.92, -1.85, 0.15],
      [-0.58, -2.28, 0.10],
      [2.45, -1.55, 0.17],
      [-2.15, 0.92, 0.13]
    ];
    for (let i = 0; i < stoneSpots.length; i++) {
      const s = stoneSpots[i];
      const g = new THREE.IcosahedronGeometry(s[2], 2);
      const p = g.attributes.position;
      const seedOff = i * 3.1;
      for (let k = 0; k < p.count; k++) {
        const vx = p.getX(k);
        const vy = p.getY(k);
        const vz = p.getZ(k);
        const n = 1 + 0.14 * Math.sin(vx * 18 + seedOff) * Math.cos(vz * 16 - seedOff) + 0.08 * Math.sin(vy * 22);
        p.setXYZ(k, vx * n * 1.12, vy * n * 0.56, vz * n * 0.96);
      }
      g.computeVertexNormals();
      const rock = new THREE.Mesh(g, stoneMat);
      rock.position.set(s[0], terrainHeightAt(s[0], s[1]) + s[2] * 0.24, s[1]);
      rock.rotation.y = rng() * Math.PI;
      rock.castShadow = true;
      rock.receiveShadow = true;
      scene.add(rock);
    }

    // 6. Real Multi-Leaf Organic Shrubs & Distant Woodland Tree Crowns (~2,900 instanced 3D leaf clusters)
    createInstancedFoliageCanopies(scene, windTimeUniform, windStrengthUniform);
  }

  function createOverheadCanopyShadowRig(scene, sunPos) {
    const positions = [];
    const indices = [];

    function addLeaf(cx, cz, ang, len, wid) {
      const base = positions.length / 3;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      function p(lx, lz) {
        positions.push(cx + lx * ca - lz * sa, 0, cz + lx * sa + lz * ca);
      }
      p(0, 0);
      p(len * 0.45, wid);
      p(len, 0);
      p(len * 0.45, -wid);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    addLeaf(0, 0, 0.0, 0.40, 0.11);
    addLeaf(0, 0, 0.9, 0.34, 0.10);
    addLeaf(0, 0, -0.9, 0.34, 0.10);
    addLeaf(0.1, 0, 2.2, 0.28, 0.09);
    addLeaf(0.1, 0, -2.2, 0.28, 0.09);

    const sprigGeom = new THREE.BufferGeometry();
    sprigGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    sprigGeom.setIndex(indices);
    sprigGeom.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const count = 540;
    const inst = new THREE.InstancedMesh(sprigGeom, mat, count);
    inst.castShadow = true;
    inst.receiveShadow = false;
    inst.frustumCulled = false;

    const rng = mulberry32(7109);
    const dummy = new THREE.Object3D();
    const boughs = [];
    for (let b = 0; b < 24; b++) {
      const ang = (b / 24) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      const dist = 1.15 + rng() * 2.85;
      boughs.push({ x: Math.cos(ang) * dist, z: Math.sin(ang) * dist });
    }

    for (let i = 0; i < count; i++) {
      const b = boughs[i % boughs.length];
      const lx = b.x + (rng() - 0.5) * 1.45;
      const lz = b.z + (rng() - 0.5) * 1.45;
      const ly = (rng() - 0.5) * 0.65;

      dummy.position.set(lx, ly, lz);
      dummy.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
      const s = 0.75 + rng() * 0.85;
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;

    const group = new THREE.Group();
    group.add(inst);
    group.position.set(sunPos[0] * 0.54, sunPos[1] * 0.54, sunPos[2] * 0.54);
    scene.add(group);
    return group;
  }

  function createBrickWall(scene, brickTex) {
    const group = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      map: brickTex.diff,
      normalMap: brickTex.normal,
      normalScale: new THREE.Vector2(1.9, 1.9),
      roughnessMap: brickTex.rough,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.36
    });
    const copingMat = new THREE.MeshStandardMaterial({
      color: 0x625b52,
      roughness: 0.92,
      metalness: 0.02
    });

    const wallBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.35, 0.42), wallMat);
    wallBody.position.y = 0.65;
    wallBody.castShadow = true;
    wallBody.receiveShadow = true;
    group.add(wallBody);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.11, 0.50), copingMat);
    coping.position.y = 1.35;
    coping.castShadow = true;
    coping.receiveShadow = true;
    group.add(coping);

    group.position.set(2.05, -0.02, -2.55);
    group.rotation.y = -0.62;
    scene.add(group);
    return group;
  }

  function createCourtyardLantern(scene) {
    const group = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x201e1d, roughness: 0.58, metalness: 0.64 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffd592,
      emissive: 0xffa638,
      emissiveIntensity: 0.0,
      roughness: 0.22
    });

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.048, 1.48, 12), ironMat);
    post.position.y = 0.74;
    post.castShadow = true;
    group.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.030, 0.030), ironMat);
    arm.position.set(-0.10, 1.44, 0);
    group.add(arm);

    // Swinging lantern pivot suspended from bracket tip
    const pivot = new THREE.Group();
    pivot.position.set(-0.20, 1.44, 0);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), ironMat);
    chain.position.y = -0.025;
    pivot.add(chain);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.075, 10), ironMat);
    cap.position.y = -0.05;
    pivot.add(cap);

    const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.050, 0.14, 10), glassMat);
    globe.position.y = -0.14;
    pivot.add(globe);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.028, 10), ironMat);
    base.position.y = -0.22;
    pivot.add(base);

    group.add(pivot);
    group.position.set(1.52, 0, -1.90);
    scene.add(group);

    const light = new THREE.PointLight(0xffac46, 0, 10.5, 1.45);
    light.position.set(1.32, 1.30, -1.90);
    scene.add(light);

    return { group, pivot, glassMat, light };
  }

  /**
   * Soft sunlit dust & pollen motes floating lazily in golden-hour / afternoon sunlight.
   */
  function createAirborneMotes(scene) {
    const count = 72;
    const rng = mulberry32(4093);
    const positions = new Float32Array(count * 3);
    const data = [];

    for (let i = 0; i < count; i++) {
      const r = 0.25 + rng() * 3.1;
      const a = rng() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = 0.35 + rng() * 1.95;
      const z = Math.sin(a) * r - 0.35;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      data.push({ x, y, z, phase: rng() * Math.PI * 2, spd: 0.35 + rng() * 0.55 });
    }

    // Soft radial glow dot sprite so motes look airy rather than harsh square pixels
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255, 245, 212, 1.0)');
    g.addColorStop(0.45, 'rgba(255, 232, 185, 0.42)');
    g.addColorStop(1, 'rgba(255, 220, 160, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    const spriteTex = new THREE.CanvasTexture(c);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: spriteTex,
      color: 0xfff0c8,
      size: 0.036,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const points = new THREE.Points(geom, mat);
    scene.add(points);
    return { points, mat, data, spriteTex };
  }

  /**
   * 18 real 3D curled leaves detaching from the overhead tree canopy and gently
   * spiraling downward in the breeze before resting briefly on the grass.
   */
  function createFallingLeaves(scene, leafGeom) {
    const count = 18;
    const rng = mulberry32(7717);
    const leaves = [];

    const palette = [0x8b4c24, 0xa86f2c, 0x6f5a29, 0x7b3e1f];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        roughness: 0.82,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95
      });
      const mesh = new THREE.Mesh(leafGeom, mat);
      const s = 0.85 + rng() * 0.75;
      mesh.scale.set(s, s, s);
      scene.add(mesh);

      const item = {
        mesh,
        mat,
        x: (rng() - 0.5) * 4.8,
        y: 0.4 + rng() * 3.4,
        z: (rng() - 0.5) * 4.4 - 0.4,
        phase: rng() * Math.PI * 2,
        fallSpd: 0.20 + rng() * 0.16,
        swayAmp: 0.25 + rng() * 0.35,
        restTimer: 0
      };
      mesh.position.set(item.x, item.y, item.z);
      leaves.push(item);
    }

    return {
      update: function (dt, time, windStrength) {
        for (let i = 0; i < leaves.length; i++) {
          const lf = leaves[i];
          const floorY = terrainHeightAt(lf.x, lf.z) + 0.012;
          if (lf.y > floorY) {
            lf.y -= lf.fallSpd * dt;
            lf.x += (Math.sin(time * 1.4 + lf.phase) * lf.swayAmp + windStrength * 0.38) * dt;
            lf.z += (Math.cos(time * 1.1 + lf.phase) * lf.swayAmp * 0.65 + windStrength * 0.22) * dt;
            lf.mesh.position.set(lf.x, lf.y, lf.z);
            lf.mesh.rotation.set(
              Math.sin(time * 2.3 + lf.phase) * 0.85,
              time * 1.2 + lf.phase,
              Math.cos(time * 1.9 + lf.phase) * 0.65
            );
            lf.mat.opacity = Math.min(0.95, Math.max(0, (3.9 - lf.y) * 0.9));
          } else {
            lf.restTimer += dt;
            lf.mat.opacity = Math.max(0, 0.95 * (1 - lf.restTimer / 2.2));
            if (lf.restTimer >= 2.2) {
              lf.x = (Math.random() - 0.5) * 4.6 - windStrength * 0.8;
              lf.y = 3.2 + Math.random() * 1.2;
              lf.z = (Math.random() - 0.5) * 4.2 - 0.4;
              lf.restTimer = 0;
              lf.mat.opacity = 0;
            }
          }
        }
      }
    };
  }

  /**
   * Subtle Living Courtyard Sparrow:
   * Perches quietly on a background firewood stake or wooden fence post, bobbing its head.
   * Startled by loud chops into fluttering up into the canopy, returning later to another perch.
   */
  function createCourtyardBird(scene) {
    const bird = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6b5340, roughness: 0.86 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xc2b39d, roughness: 0.88 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.85 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xd49c46, roughness: 0.65 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), bodyMat);
    body.scale.set(0.9, 0.85, 1.35);
    body.castShadow = true;
    bird.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 6), bellyMat);
    belly.position.set(0, -0.008, 0.008);
    belly.scale.set(0.86, 0.78, 1.15);
    bird.add(belly);

    const head = new THREE.Group();
    head.position.set(0, 0.028, 0.036);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), bodyMat);
    head.add(headMesh);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.020, 6), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.002, 0.025);
    head.add(beak);
    bird.add(head);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.006, 0.052), wingMat);
    tail.position.set(0, 0.004, -0.056);
    tail.rotation.x = 0.25;
    bird.add(tail);

    const wingGeo = new THREE.BoxGeometry(0.048, 0.006, 0.036);
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(-0.028, 0.008, -0.002);
    bird.add(leftWing);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0.028, 0.008, -0.002);
    bird.add(rightWing);

    const perches = [
      new THREE.Vector3(-0.42, 0.63, -2.38),   // Back-Center rack left stake
      new THREE.Vector3(0.70, 0.63, -2.42),    // Back-Center rack right stake
      new THREE.Vector3(-1.76, 0.63, -2.02),   // Back-Left rack stake
      new THREE.Vector3(1.52, 1.50, -1.90),    // Lantern post top
      new THREE.Vector3(-2.45, 1.02, -3.35)    // Split-rail fence post
    ];

    let state = 'perched'; // 'perched' | 'flying_away' | 'away' | 'returning'
    let perchIdx = 0;
    let stateTimer = 0;
    let awayDuration = 12;
    let flyStart = new THREE.Vector3();
    let flyEnd = new THREE.Vector3();
    let hopPhase = 0;

    bird.position.copy(perches[0]);
    bird.lookAt(0, STUMP_TOP_Y + 0.2, 0);
    scene.add(bird);

    return {
      startle: function (isNight) {
        if (state !== 'perched' || isNight) return false;
        state = 'flying_away';
        stateTimer = 0;
        flyStart.copy(bird.position);
        const side = Math.random() < 0.5 ? -1 : 1;
        flyEnd.set(side * (4.2 + Math.random() * 2.5), 3.6 + Math.random() * 1.4, -3.5 - Math.random() * 2.5);
        return true;
      },
      update: function (dt, time, isNight) {
        // Birds roost away at night
        if (isNight && state === 'perched') {
          state = 'away';
          bird.visible = false;
          return;
        }
        if (state === 'perched') {
          bird.visible = true;
          hopPhase += dt;
          head.rotation.y = Math.sin(time * 2.1) * 0.45 + Math.sin(time * 0.7) * 0.22;
          head.rotation.x = Math.sin(time * 3.4) * 0.12;
          const tinyHop = Math.max(0, Math.sin(hopPhase * 1.6)) > 0.96 ? 0.015 : 0;
          bird.position.y = perches[perchIdx].y + tinyHop;
          leftWing.rotation.z = -0.35;
          rightWing.rotation.z = 0.35;
        } else if (state === 'flying_away') {
          stateTimer += dt;
          const t = Math.min(1, stateTimer / 1.45);
          const ease = 1 - Math.pow(1 - t, 2);
          bird.position.lerpVectors(flyStart, flyEnd, ease);
          bird.position.y += Math.sin(t * Math.PI) * 0.65;
          bird.lookAt(flyEnd);
          const flap = Math.sin(time * 34) * 0.95;
          leftWing.rotation.z = flap;
          rightWing.rotation.z = -flap;
          if (t >= 1) {
            state = 'away';
            stateTimer = 0;
            awayDuration = 11 + Math.random() * 12;
            bird.visible = false;
          }
        } else if (state === 'away') {
          if (isNight) return;
          stateTimer += dt;
          if (stateTimer >= awayDuration) {
            perchIdx = (perchIdx + 1 + Math.floor(Math.random() * (perches.length - 1))) % perches.length;
            flyStart.set((Math.random() < 0.5 ? -1 : 1) * 4.5, 3.4, -4.5);
            flyEnd.copy(perches[perchIdx]);
            bird.position.copy(flyStart);
            bird.visible = true;
            state = 'returning';
            stateTimer = 0;
          }
        } else if (state === 'returning') {
          stateTimer += dt;
          const t = Math.min(1, stateTimer / 1.65);
          const ease = 1 - Math.pow(1 - t, 3);
          bird.position.lerpVectors(flyStart, flyEnd, ease);
          bird.position.y += Math.sin(t * Math.PI) * 0.42;
          bird.lookAt(flyEnd);
          const flap = Math.sin(time * 28) * 0.85 * (1 - t * 0.5);
          leftWing.rotation.z = flap;
          rightWing.rotation.z = -flap;
          if (t >= 1) {
            bird.position.copy(perches[perchIdx]);
            bird.lookAt(0, STUMP_TOP_Y + 0.2, 0);
            state = 'perched';
            stateTimer = 0;
          }
        }
      }
    };
  }

  function createNightFireflies(scene, spriteTex) {
    const count = 30;
    const rng = mulberry32(9907);
    const positions = new Float32Array(count * 3);
    const baseData = [];
    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 6.5;
      const y = 0.35 + rng() * 1.45;
      const z = -1.2 - rng() * 3.4;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      baseData.push({ x, y, z, phase: rng() * Math.PI * 2, spd: 0.7 + rng() * 1.1 });
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: spriteTex,
      color: 0xffe478,
      size: 0.085,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const points = new THREE.Points(geom, mat);
    scene.add(points);
    return { points, mat, baseData };
  }

  function createPileRacks(scene, stumpBarkMat) {
    const sleeperGeom = new THREE.CylinderGeometry(0.048, 0.048, 1.12, 10);
    sleeperGeom.rotateZ(Math.PI / 2);
    const stakeGeom = new THREE.CylinderGeometry(0.032, 0.036, 0.62, 8);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 64;
    const sctx = shadowCanvas.getContext('2d');
    const sgrad = sctx.createRadialGradient(64, 32, 8, 64, 32, 58);
    sgrad.addColorStop(0, 'rgba(8, 12, 6, 0.65)');
    sgrad.addColorStop(1, 'rgba(8, 12, 6, 0.0)');
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 128, 64);
    const rackShadowMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false
    });
    const rackShadowGeom = new THREE.PlaneGeometry(1.55, 0.82);
    rackShadowGeom.rotateX(-Math.PI / 2);

    [0, 1, 2, 4].forEach(function (bayIdx) {
      const bay = PILE_BAYS[bayIdx];
      const rack = new THREE.Group();
      rack.position.set(bay.x, 0, bay.z);
      rack.rotation.y = bay.rotY;

      const aoShadow = new THREE.Mesh(rackShadowGeom, rackShadowMat);
      aoShadow.position.y = 0.005;
      rack.add(aoShadow);

      const s1 = new THREE.Mesh(sleeperGeom, stumpBarkMat);
      s1.position.set(0, 0.035, -0.12);
      s1.castShadow = true;
      s1.receiveShadow = true;
      rack.add(s1);

      const s2 = new THREE.Mesh(sleeperGeom, stumpBarkMat);
      s2.position.set(0, 0.035, 0.12);
      s2.castShadow = true;
      s2.receiveShadow = true;
      rack.add(s2);

      const stL = new THREE.Mesh(stakeGeom, stumpBarkMat);
      stL.position.set(-0.56, 0.30, 0);
      stL.castShadow = true;
      rack.add(stL);

      const stR = new THREE.Mesh(stakeGeom, stumpBarkMat);
      stR.position.set(0.56, 0.30, 0);
      stR.castShadow = true;
      rack.add(stR);

      scene.add(rack);
    });
  }

  function getNextPileSlot(index) {
    let bayIdx;
    let localIndex;
    if (index < 40) {
      const block = Math.floor(index / 4);
      bayIdx = block % 2 === 0 ? 0 : 1;
      localIndex = Math.floor(block / 2) * 4 + (index % 4);
    } else {
      const remAfter40 = index - 40;
      const cycleBayOrder = [0, 1, 2, 4, 3];
      bayIdx = cycleBayOrder[Math.floor(remAfter40 / 5) % cycleBayOrder.length];
      localIndex = 20 + Math.floor(remAfter40 / 25) * 5 + (remAfter40 % 5);
    }

    const bay = PILE_BAYS[bayIdx];
    const rowCols = [5, 5, 4, 4, 3, 2, 1];
    let rem = localIndex % 24;
    const stackCycle = Math.floor(localIndex / 24);
    let row = 0;
    while (row < rowCols.length && rem >= rowCols[row]) {
      rem -= rowCols[row];
      row++;
    }
    const cols = rowCols[row] || 3;
    const xSpacing = 0.20;
    const ySpacing = 0.12;
    const lx = (rem - (cols - 1) * 0.5) * xSpacing + (row % 2) * 0.028 + (stackCycle > 0 ? ((stackCycle % 3) - 1) * 0.03 : 0);
    const ly = 0.105 + row * ySpacing;
    const lz = ((index % 3) - 1) * 0.022;

    const c = Math.cos(bay.rotY);
    const s = Math.sin(bay.rotY);
    const wx = bay.x + lx * c + lz * s;
    const wz = bay.z - lx * s + lz * c;
    const rotY = bay.rotY + (((index * 1.7) % 0.36) - 0.18);

    return { x: wx, y: ly, z: wz, rotY: rotY };
  }

  function VFXManager(scene, splinterGeom) {
    this.scene = scene;
    this.chips = [];
    this.embers = [];
    this.bolts = [];
    this.rings = [];
    this.slashes = [];
    this.voxels = [];
    this.pillars = [];
    this.dustPuffs = [];

    this.chipGeom = splinterGeom;
    this.emberGeom = new THREE.SphereGeometry(0.014, 6, 5);
    this.dustGeom = new THREE.SphereGeometry(0.022, 6, 5);
    this.voxelGeom = new THREE.BoxGeometry(0.028, 0.028, 0.028);
    this.frostGeom = new THREE.OctahedronGeometry(0.024, 0);
    this.pillarGeom = new THREE.CylinderGeometry(0.14, 0.28, 2.8, 16, 1, true);
    this.ringGeom = new THREE.RingGeometry(0.08, 0.115, 28);
    this.ringGeom.rotateX(-Math.PI / 2);

    this.flashLight = new THREE.PointLight(0x7beeff, 0, 4.5);
    this.flashLight.position.set(0, 1.0, 0);
    this.scene.add(this.flashLight);
  }

  VFXManager.prototype.spawnSawdustMist = function (origin, tintRgb, count) {
    const n = count || 9;
    const col = new THREE.Color(
      Math.min(1, (tintRgb[0] / 255) * 1.08),
      Math.min(1, (tintRgb[1] / 255) * 1.05),
      Math.min(1, (tintRgb[2] / 255) * 1.02)
    );
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: col,
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.dustGeom, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.16,
        origin.y + (Math.random() - 0.3) * 0.16,
        origin.z + (Math.random() - 0.5) * 0.16
      );
      const s = 0.8 + Math.random() * 1.2;
      mesh.scale.setScalar(s);
      this.scene.add(mesh);

      const ang = Math.random() * Math.PI * 2;
      const spd = 0.25 + Math.random() * 0.55;
      this.dustPuffs.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 0.35 + Math.random() * 0.55, Math.sin(ang) * spd),
        baseScale: s,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35
      });
    }
  };

  VFXManager.prototype.spawnChips = function (origin, cutNormal, tintRgb, count, powerBoost) {
    const n = count || 16;
    const boost = powerBoost || 1;
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tintRgb[0] / 255, tintRgb[1] / 255, tintRgb[2] / 255),
        roughness: 0.78,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(this.chipGeom, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.14,
        origin.y + (Math.random() - 0.2) * 0.18,
        origin.z + (Math.random() - 0.5) * 0.14
      );
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const s = 0.65 + Math.random() * 0.95;
      mesh.scale.set(s, s, s);
      this.scene.add(mesh);

      const sideSign = Math.random() < 0.5 ? 1 : -1;
      const spread = 0.8 + Math.random() * 1.4;
      const vx = (cutNormal.x * sideSign * spread + (Math.random() - 0.5) * 1.4) * boost;
      const vz = (cutNormal.z * sideSign * spread + (Math.random() - 0.5) * 1.4) * boost;
      const vy = (1.35 + Math.random() * 1.8) * boost;

      this.chips.push({
        mesh,
        vel: new THREE.Vector3(vx, vy, vz),
        angVel: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18),
        life: 0,
        maxLife: 1.5 + Math.random() * 0.7
      });
    }
    this.spawnSawdustMist(origin, tintRgb, 8);
  };

  VFXManager.prototype.spawnEmbers = function (origin, count) {
    const n = count || 24;
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: Math.random() < 0.5 ? 0xff7b29 : 0xffd054,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.emberGeom, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.18,
        origin.y + (Math.random() - 0.3) * 0.2,
        origin.z + (Math.random() - 0.5) * 0.18
      );
      this.scene.add(mesh);

      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.9;
      this.embers.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 1.3 + Math.random() * 2.2, Math.sin(ang) * spd),
        life: 0,
        maxLife: 0.7 + Math.random() * 0.65
      });
    }
    this.flashLight.color.setHex(0xff7722);
    this.flashLight.intensity = 2.8;
    this.flashLight.position.set(origin.x, origin.y + 0.25, origin.z);
  };

  VFXManager.prototype.spawnShockwave = function (origin, hexColor) {
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor || 0xffcc66,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.ringGeom, mat);
    mesh.position.set(origin.x, STUMP_TOP_Y + 0.014, origin.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0, maxLife: 0.34 });
  };

  VFXManager.prototype.spawnLightningBolt = function (fromPos, toPos) {
    const segs = 9;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(fromPos, toPos, t);
      if (i > 0 && i < segs) {
        const amp = 0.11 * Math.sin(t * Math.PI);
        p.x += (Math.random() - 0.5) * amp;
        p.y += (Math.random() - 0.5) * amp + 0.06;
        p.z += (Math.random() - 0.5) * amp;
      }
      pts.push(p);
    }
    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0x8ef5ff,
      transparent: true,
      opacity: 0.92
    });
    const line = new THREE.Line(geom, mat);
    this.scene.add(line);
    this.bolts.push({ line, life: 0, maxLife: 0.26 });

    this.flashLight.color.setHex(0x66e6ff);
    this.flashLight.intensity = 3.2;
    this.flashLight.position.set(toPos.x, toPos.y + 0.3, toPos.z);
  };

  VFXManager.prototype.spawnSlashArc = function (origin, yaw, hexColor, scale) {
    const geom = new THREE.RingGeometry(0.24, 0.32, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor || 0xeaf6ff,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(origin.x, origin.y + 0.05, origin.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw + Math.PI * 0.5;
    mesh.rotation.z = 0.25;
    const s = scale || 1.0;
    mesh.scale.set(s, s, s);
    this.scene.add(mesh);
    this.slashes.push({ mesh, life: 0, maxLife: 0.22, baseScale: s });
  };

  VFXManager.prototype.spawnVoxelCubes = function (origin, hexColor, count) {
    const n = count || 18;
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: hexColor || 0x45e8e0,
        emissive: hexColor || 0x45e8e0,
        emissiveIntensity: 0.32,
        roughness: 0.25,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(this.voxelGeom, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.16,
        origin.y + (Math.random() - 0.2) * 0.2,
        origin.z + (Math.random() - 0.5) * 0.16
      );
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.9 + Math.random() * 1.8;
      this.voxels.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 1.4 + Math.random() * 2.0, Math.sin(ang) * spd),
        angVel: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
        life: 0,
        maxLife: 0.9 + Math.random() * 0.45
      });
    }
  };

  VFXManager.prototype.spawnFrostShards = function (origin, count) {
    const n = count || 18;
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xbef6ff,
        emissive: 0x3ad6ff,
        emissiveIntensity: 0.55,
        roughness: 0.15,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(this.frostGeom, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.18,
        origin.y + (Math.random() - 0.2) * 0.2,
        origin.z + (Math.random() - 0.5) * 0.18
      );
      mesh.scale.set(0.7 + Math.random() * 0.7, 1.3 + Math.random() * 0.8, 0.7 + Math.random() * 0.7);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 2.0;
      this.voxels.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 1.3 + Math.random() * 1.9, Math.sin(ang) * spd),
        angVel: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12),
        life: 0,
        maxLife: 0.85 + Math.random() * 0.4
      });
    }
    this.spawnShockwave(origin, 0x8beeff);
    this.flashLight.color.setHex(0x6ee7ff);
    this.flashLight.intensity = 2.6;
    this.flashLight.position.set(origin.x, origin.y + 0.3, origin.z);
  };

  VFXManager.prototype.spawnLightPillar = function (origin, hexColor) {
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor || 0xffe07a,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.pillarGeom, mat);
    mesh.position.set(origin.x, STUMP_TOP_Y + 1.35, origin.z);
    this.scene.add(mesh);
    this.pillars.push({ mesh, life: 0, maxLife: 0.40 });

    this.flashLight.color.setHex(hexColor || 0xffe07a);
    this.flashLight.intensity = 3.8;
    this.flashLight.position.set(origin.x, origin.y + 0.5, origin.z);
  };

  VFXManager.prototype.update = function (dt, windStrength) {
    const wPush = (windStrength || 0.3) * 0.4;
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const d = this.dustPuffs[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.scene.remove(d.mesh);
        d.mesh.material.dispose();
        this.dustPuffs.splice(i, 1);
        continue;
      }
      d.vel.multiplyScalar(Math.pow(0.08, dt));
      d.vel.x += wPush * dt;
      d.vel.y -= 0.45 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      const p = d.life / d.maxLife;
      d.mesh.scale.setScalar(d.baseScale * (1 + p * 2.1));
      d.mesh.material.opacity = (1 - p) * 0.24;
    }

    for (let i = this.chips.length - 1; i >= 0; i--) {
      const c = this.chips[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.scene.remove(c.mesh);
        c.mesh.material.dispose();
        this.chips.splice(i, 1);
        continue;
      }
      c.vel.y -= 12.5 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.angVel.x * dt;
      c.mesh.rotation.y += c.angVel.y * dt;
      c.mesh.rotation.z += c.angVel.z * dt;
      if (c.mesh.position.y < 0.012) {
        c.mesh.position.y = 0.012;
        c.vel.y = Math.abs(c.vel.y) * 0.25;
        c.vel.x *= 0.60;
        c.vel.z *= 0.60;
        c.angVel.multiplyScalar(0.5);
      }
      const fade = 1 - Math.max(0, (c.life - c.maxLife * 0.65) / (c.maxLife * 0.35));
      c.mesh.material.opacity = fade;
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life += dt;
      if (e.life >= e.maxLife) {
        this.scene.remove(e.mesh);
        e.mesh.material.dispose();
        this.embers.splice(i, 1);
        continue;
      }
      e.vel.y -= 1.8 * dt;
      e.vel.multiplyScalar(0.98);
      e.mesh.position.addScaledVector(e.vel, dt);
      const t = 1 - e.life / e.maxLife;
      e.mesh.material.opacity = t;
      e.mesh.scale.setScalar(t);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      r.mesh.scale.setScalar(1 + p * 5.2);
      r.mesh.material.opacity = (1 - p) * 0.62;
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.scene.remove(b.line);
        b.line.geometry.dispose();
        b.line.material.dispose();
        this.bolts.splice(i, 1);
        continue;
      }
      b.line.material.opacity = 1 - b.life / b.maxLife;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      s.mesh.scale.setScalar(s.baseScale * (0.9 + p * 0.55));
      s.mesh.material.opacity = (1 - p) * 0.88;
    }

    for (let i = this.voxels.length - 1; i >= 0; i--) {
      const v = this.voxels[i];
      v.life += dt;
      if (v.life >= v.maxLife) {
        this.scene.remove(v.mesh);
        v.mesh.material.dispose();
        this.voxels.splice(i, 1);
        continue;
      }
      v.vel.y -= 11.5 * dt;
      v.mesh.position.addScaledVector(v.vel, dt);
      v.mesh.rotation.x += v.angVel.x * dt;
      v.mesh.rotation.y += v.angVel.y * dt;
      v.mesh.rotation.z += v.angVel.z * dt;
      if (v.mesh.position.y < 0.02) {
        v.mesh.position.y = 0.02;
        v.vel.y = Math.abs(v.vel.y) * 0.30;
        v.vel.x *= 0.62;
        v.vel.z *= 0.62;
      }
      v.mesh.material.opacity = 1 - Math.max(0, (v.life - v.maxLife * 0.55) / (v.maxLife * 0.45));
    }

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i];
      pl.life += dt;
      if (pl.life >= pl.maxLife) {
        this.scene.remove(pl.mesh);
        pl.mesh.material.dispose();
        this.pillars.splice(i, 1);
        continue;
      }
      const p = pl.life / pl.maxLife;
      pl.mesh.scale.set(1 + p * 1.15, 1, 1 + p * 1.15);
      pl.mesh.material.opacity = (1 - p) * 0.58;
    }

    if (this.flashLight.intensity > 0.01) {
      this.flashLight.intensity *= Math.pow(0.02, dt);
    } else {
      this.flashLight.intensity = 0;
    }
  };

  /**
   * 2-Pass Cinematic Post-Processing Pipeline:
   * - 10-Tap Screen-Space Ambient Occlusion (SSAO) for contact & split-seam grounding
   * - Gentler f/4.5 Optical Bokeh DoF
   * - Selective Soft Highlight Halation Bloom (reusing half-res bokeh buffer at zero extra pass cost!)
   * - Subtle 35mm Luma-Weighted Film Grain + Adaptive Exposure + ACES Filmic Tone Mapping
   */
  function createDoFPostPass(renderer) {
    const gl = renderer.getContext();
    const isWebGL2 = renderer.capabilities && renderer.capabilities.isWebGL2;
    const hasDepth = isWebGL2 || !!gl.getExtension('WEBGL_depth_texture');
    if (!hasDepth) return null;

    const w = Math.max(4, renderer.domElement.width);
    const h = Math.max(4, renderer.domElement.height);
    const hw = Math.max(2, Math.floor(w * 0.5));
    const hh = Math.max(2, Math.floor(h * 0.5));

    const depthTex = new THREE.DepthTexture(w, h);
    depthTex.type = isWebGL2 ? THREE.UnsignedIntType : THREE.UnsignedShortType;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      depthTexture: depthTex
    });

    const halfRT = new THREE.WebGLRenderTarget(hw, hh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false
    });

    const sharedVert = [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  gl_Position = vec4(position.xy, 0.0, 1.0);',
      '}'
    ].join('\n');

    const blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: rt.texture },
        tDepth: { value: depthTex },
        uResolution: { value: new THREE.Vector2(w, h) },
        uCameraNear: { value: 0.1 },
        uCameraFar: { value: 65.0 },
        uFocusDist: { value: 2.35 },
        uInspectBlend: { value: 0.0 }
      },
      vertexShader: sharedVert,
      fragmentShader: [
        '#include <packing>',
        'uniform sampler2D tDiffuse;',
        'uniform sampler2D tDepth;',
        'uniform vec2 uResolution;',
        'uniform float uCameraNear;',
        'uniform float uCameraFar;',
        'uniform float uFocusDist;',
        'uniform float uInspectBlend;',
        'varying vec2 vUv;',
        '',
        'float getLinearDepth(vec2 uv) {',
        '  float fragCoordZ = texture2D(tDepth, uv).x;',
        '  return -perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);',
        '}',
        '',
        'float computeCoC(float dist) {',
        '  float diff = abs(dist - uFocusDist);',
        '  float nearBand = mix(1.05, 0.36, uInspectBlend);',
        '  float farBand = mix(3.85, 1.85, uInspectBlend);',
        '  return smoothstep(nearBand, farBand, diff);',
        '}',
        '',
        'void main() {',
        '  vec2 texel = 1.0 / uResolution;',
        '  float centerDepth = getLinearDepth(vUv);',
        '  float centerCoc = computeCoC(centerDepth);',
        '  vec3 accum = texture2D(tDiffuse, vUv).rgb;',
        '  float totalW = 1.0;',
        '  float maxRadius = mix(1.4, mix(6.2, 10.5, uInspectBlend), centerCoc);',
        '  float goldenAngle = 2.39996323;',
        '  for (int i = 1; i <= 18; i++) {',
        '    float fi = float(i);',
        '    float r = sqrt(fi / 18.0) * maxRadius;',
        '    float ang = fi * goldenAngle;',
        '    vec2 suv = clamp(vUv + vec2(cos(ang), sin(ang)) * r * texel, 0.002, 0.998);',
        '    float sDepth = getLinearDepth(suv);',
        '    float sCoc = computeCoC(sDepth);',
        '    float w = (sDepth >= centerDepth - 0.16) ? 1.0 : sCoc;',
        '    accum += texture2D(tDiffuse, suv).rgb * w;',
        '    totalW += w;',
        '  }',
        '  gl_FragColor = vec4(accum / totalW, centerCoc);',
        '}'
      ].join('\n'),
      depthTest: false,
      depthWrite: false
    });

    const compMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: rt.texture },
        tBokeh: { value: halfRT.texture },
        tDepth: { value: depthTex },
        uResolution: { value: new THREE.Vector2(w, h) },
        uCameraNear: { value: 0.1 },
        uCameraFar: { value: 65.0 },
        uFocusDist: { value: 2.35 },
        uInspectBlend: { value: 0.0 },
        uGradeTint: { value: new THREE.Vector3(1.01, 0.99, 0.96) },
        uExposure: { value: 1.04 },
        uTime: { value: 0.0 }
      },
      vertexShader: sharedVert,
      fragmentShader: [
        '#include <packing>',
        'uniform sampler2D tDiffuse;',
        'uniform sampler2D tBokeh;',
        'uniform sampler2D tDepth;',
        'uniform vec2 uResolution;',
        'uniform float uCameraNear;',
        'uniform float uCameraFar;',
        'uniform float uFocusDist;',
        'uniform float uInspectBlend;',
        'uniform vec3 uGradeTint;',
        'uniform float uExposure;',
        'uniform float uTime;',
        'varying vec2 vUv;',
        '',
        'float getLinearDepth(vec2 uv) {',
        '  float fragCoordZ = texture2D(tDepth, uv).x;',
        '  return -perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);',
        '}',
        '',
        'float computeCoC(float dist) {',
        '  float diff = abs(dist - uFocusDist);',
        '  float nearBand = mix(1.05, 0.36, uInspectBlend);',
        '  float farBand = mix(3.85, 1.85, uInspectBlend);',
        '  return smoothstep(nearBand, farBand, diff);',
        '}',
        '',
        'float luma(vec3 c) {',
        '  return dot(c, vec3(0.299, 0.587, 0.114));',
        '}',
        '',
        'float computeSSAO(vec2 uv, float centerDepth, vec2 texel) {',
        '  if (centerDepth > 14.0) return 1.0;',
        '  float occ = 0.0;',
        '  float goldenAngle = 2.39996323;',
        '  float jitter = fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318;',
        '  float radiusScale = clamp(2.4 / max(centerDepth, 0.6), 0.35, 1.45);',
        '  for (int i = 1; i <= 10; i++) {',
        '    float fi = float(i);',
        '    float r = mix(2.5, 13.5, fi / 10.0) * radiusScale;',
        '    float ang = fi * goldenAngle + jitter;',
        '    vec2 suv = clamp(uv + vec2(cos(ang), sin(ang)) * r * texel, 0.001, 0.999);',
        '    float sDepth = getLinearDepth(suv);',
        '    float dd = centerDepth - sDepth;',
        '    float rangeCheck = smoothstep(0.26, 0.04, dd);',
        '    occ += step(0.006, dd) * rangeCheck;',
        '  }',
        '  return clamp(1.0 - (occ / 10.0) * 0.58, 0.42, 1.0);',
        '}',
        '',
        'vec3 fxaaSample(vec2 uv, vec2 texel) {',
        '  vec3 rgbM = texture2D(tDiffuse, uv).rgb;',
        '  vec3 rgbNW = texture2D(tDiffuse, uv + vec2(-1.0, -1.0) * texel).rgb;',
        '  vec3 rgbNE = texture2D(tDiffuse, uv + vec2(1.0, -1.0) * texel).rgb;',
        '  vec3 rgbSW = texture2D(tDiffuse, uv + vec2(-1.0, 1.0) * texel).rgb;',
        '  vec3 rgbSE = texture2D(tDiffuse, uv + vec2(1.0, 1.0) * texel).rgb;',
        '',
        '  float lumaM = luma(rgbM);',
        '  float lumaNW = luma(rgbNW);',
        '  float lumaNE = luma(rgbNE);',
        '  float lumaSW = luma(rgbSW);',
        '  float lumaSE = luma(rgbSE);',
        '  float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));',
        '  float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));',
        '  if (lumaMax - lumaMin < max(0.0312, lumaMax * 0.125)) return rgbM;',
        '',
        '  vec2 dir;',
        '  dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));',
        '  dir.y = ((lumaNW + lumaSW) - (lumaNE + lumaSE));',
        '  float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);',
        '  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);',
        '  dir = clamp(dir * rcpDirMin, vec2(-6.0), vec2(6.0)) * texel;',
        '',
        '  vec3 rgbA = 0.5 * (texture2D(tDiffuse, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tDiffuse, uv + dir * (2.0 / 3.0 - 0.5)).rgb);',
        '  vec3 rgbB = rgbA * 0.5 + 0.25 * (texture2D(tDiffuse, uv + dir * -0.5).rgb + texture2D(tDiffuse, uv + dir * 0.5).rgb);',
        '  float lumaB = luma(rgbB);',
        '  if (lumaB < lumaMin || lumaB > lumaMax) return rgbA;',
        '  return rgbB;',
        '}',
        '',
        'vec3 acesFilmic(vec3 x) {',
        '  float a = 2.51;',
        '  float b = 0.03;',
        '  float c = 2.43;',
        '  float d = 0.59;',
        '  float e = 0.14;',
        '  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);',
        '}',
        '',
        'void main() {',
        '  vec2 texel = 1.0 / uResolution;',
        '  float centerDepth = getLinearDepth(vUv);',
        '  float coc = computeCoC(centerDepth);',
        '  float ao = computeSSAO(vUv, centerDepth, texel);',
        '',
        '  vec3 sharpCol = fxaaSample(vUv, texel) * ao;',
        '',
        '  vec2 bTexel = texel * 1.6;',
        '  vec3 bokehRaw = (',
        '    texture2D(tBokeh, vUv + vec2(-bTexel.x, -bTexel.y)).rgb +',
        '    texture2D(tBokeh, vUv + vec2( bTexel.x, -bTexel.y)).rgb +',
        '    texture2D(tBokeh, vUv + vec2(-bTexel.x,  bTexel.y)).rgb +',
        '    texture2D(tBokeh, vUv + vec2( bTexel.x,  bTexel.y)).rgb',
        '  ) * 0.25;',
        '  vec3 bokehCol = bokehRaw * mix(1.0, ao, 0.45);',
        '',
        '  // Gentler f/4.5 optical DoF blend (smoothly tightens to portrait bokeh during weapon inspection)',
        '  vec3 col = mix(sharpCol, bokehCol, smoothstep(0.06, 0.95, coc) * mix(0.62, 0.90, uInspectBlend));',
        '',
        '  // Selective soft optical highlight halation bloom (sunlit edges, embers, dusk lantern)',
        '  vec2 wideTex = texel * 5.2;',
        '  vec3 bloomTap = (',
        '    texture2D(tBokeh, clamp(vUv + vec2( wideTex.x,  wideTex.y), 0.002, 0.998)).rgb +',
        '    texture2D(tBokeh, clamp(vUv + vec2(-wideTex.x,  wideTex.y), 0.002, 0.998)).rgb +',
        '    texture2D(tBokeh, clamp(vUv + vec2( wideTex.x, -wideTex.y), 0.002, 0.998)).rgb +',
        '    texture2D(tBokeh, clamp(vUv + vec2(-wideTex.x, -wideTex.y), 0.002, 0.998)).rgb',
        '  ) * 0.25;',
        '  float bLuma = luma(bloomTap);',
        '  float bloomMask = smoothstep(0.76, 1.45, bLuma);',
        '  col += bloomTap * bloomMask * 0.22;',
        '',
        '  // Natural filmic color balance & gentle lens vignette',
        '  col *= uGradeTint;',
        '  float lum = luma(col);',
        '  col = mix(vec3(lum), col, 0.93);',
        '  vec2 dv = vUv - 0.5;',
        '  col *= 1.0 - dot(dv, dv) * 0.20;',
        '  col = acesFilmic(col * uExposure);',
        '  col = pow(col, vec3(1.0 / 2.2));',
        '',
        '  // Ultra-subtle animated 35mm organic film grain (breaks up shadow banding cleanly)',
        '  float grain = fract(sin(dot(vUv * uResolution + fract(uTime * 17.3) * 113.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;',
        '  col += grain * 0.014 * (1.0 - smoothstep(0.35, 0.95, luma(col)) * 0.55);',
        '',
        '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
        '}'
      ].join('\n'),
      depthTest: false,
      depthWrite: false
    });

    const quadGeom = new THREE.PlaneGeometry(2, 2);
    const blurScene = new THREE.Scene();
    blurScene.add(new THREE.Mesh(quadGeom, blurMat));

    const compScene = new THREE.Scene();
    compScene.add(new THREE.Mesh(quadGeom, compMat));

    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    return {
      rt,
      halfRT,
      blurScene,
      compScene,
      postCam,
      blurMat,
      compMat,
      resize: function (nw, nh) {
        rt.setSize(nw, nh);
        halfRT.setSize(Math.max(2, Math.floor(nw * 0.5)), Math.max(2, Math.floor(nh * 0.5)));
        blurMat.uniforms.uResolution.value.set(nw, nh);
        compMat.uniforms.uResolution.value.set(nw, nh);
      }
    };
  }

  function FirewoodScene(canvas, texAssets) {
    this.canvas = canvas;
    this.texAssets = texAssets;
    this.dofEnabled = true;

    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputEncoding = THREE.sRGBEncoding;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(DAY_KEYFRAMES[4].bg);
    this.scene.fog = new THREE.FogExp2(DAY_KEYFRAMES[4].fog, 0.068);

    this.envMaps = createDynamicEnvMaps(this.renderer);
    this.activeEnvKey = 'noon';
    this.scene.environment = this.envMaps.noon;

    this.camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 65);
    this.skyDome = createSkyDome(this.scene);

    this.hemiLight = new THREE.HemisphereLight(DAY_KEYFRAMES[4].hemiSky, DAY_KEYFRAMES[4].hemiGnd, DAY_KEYFRAMES[4].hemiInt);
    this.scene.add(this.hemiLight);

    const maxTex = (this.renderer.capabilities && this.renderer.capabilities.maxTextureSize) || 2048;
    const shadowRes = Math.min(4096, maxTex);

    this.sunLight = new THREE.DirectionalLight(DAY_KEYFRAMES[4].sunCol, DAY_KEYFRAMES[4].sunInt);
    this.sunLight.position.set(6.2, 11.2, 5.0);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.left = -4.2;
    this.sunLight.shadow.camera.right = 4.2;
    this.sunLight.shadow.camera.top = 4.2;
    this.sunLight.shadow.camera.bottom = -4.2;
    this.sunLight.shadow.camera.near = 2.0;
    this.sunLight.shadow.camera.far = 26.0;
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.0045;
    this.sunLight.shadow.radius = 1.45;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(DAY_KEYFRAMES[4].rimCol, DAY_KEYFRAMES[4].rimInt);
    this.rimLight.position.set(-5.0, 4.5, -4.5);
    this.scene.add(this.rimLight);

    this.canopyGroup = createOverheadCanopyShadowRig(this.scene, [6.2, 11.2, 5.0]);
    this.canopyBasePos = this.canopyGroup.position.clone();

    this.ground = createGroundMesh(texAssets.grass);
    this.scene.add(this.ground);

    createStumpEarthApron(this.scene);
    this.stump = createStumpMesh(texAssets.stumpMaterials);
    this.scene.add(this.stump);
    this.stumpWear = createStumpWearOverlay(this.scene);

    this.windUniform = { value: 0 };
    this.windStrengthUniform = { value: 0.35 };
    createInstancedGrass(this.scene, this.windUniform, this.windStrengthUniform);

    const splinterGeom = createSplinterGeometry();
    const leafGeom = createCurledLeafGeometry();
    createScatteredWoodChips(this.scene, splinterGeom);
    createGroundDetritus(this.scene, leafGeom);
    createBrickWall(this.scene, texAssets.brick);
    createPileRacks(this.scene, texAssets.postBarkMaterial || texAssets.stumpMaterials[0]);
    createCourtyardProps(this.scene, texAssets, this.windUniform, this.windStrengthUniform);

    // Subtle studio key & rim lights that gently illuminate weapons during close-up right-click inspection
    this.inspectKeyLight = new THREE.PointLight(0xfff1dc, 0, 3.8, 1.4);
    this.inspectRimLight = new THREE.PointLight(0xbadbff, 0, 3.4, 1.5);
    this.scene.add(this.inspectKeyLight);
    this.scene.add(this.inspectRimLight);
    this._camFwd = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();

    this.lantern = createCourtyardLantern(this.scene);
    this.airMotes = createAirborneMotes(this.scene);
    this.fireflies = createNightFireflies(this.scene, this.airMotes.spriteTex);
    this.fallingLeaves = createFallingLeaves(this.scene, leafGeom);
    this.bird = createCourtyardBird(this.scene);

    this.fireflyTargetOpacity = 0;
    this.moteTargetOpacity = 0.45;
    this.lanternTargetIntensity = 0;
    this.baseSunIntensity = DAY_KEYFRAMES[4].sunInt;
    this.isNightMode = false;
    this.currentWindStrength = 0.35;
    this.currentCloudTransmission = 1.0;

    this.vfx = new VFXManager(this.scene, splinterGeom);
    this.dofPass = createDoFPostPass(this.renderer);
    this.time = 0;

    this._c1 = new THREE.Color();
    this._c2 = new THREE.Color();
    this._sunDir = new THREE.Vector3(0.4, 0.78, 0.35).normalize();

    window.addEventListener('resize', this.handleResize.bind(this));
  }

  FirewoodScene.prototype.recordStumpScar = function (worldPos, lineNormal, weapon) {
    if (this.stumpWear && worldPos && lineNormal) {
      this.stumpWear.addScar(worldPos, lineNormal, weapon);
    }
  };

  FirewoodScene.prototype.notifyChopActivity = function (strength) {
    if (this.bird && Math.random() < Math.min(0.42, 0.14 + (strength || 1) * 0.16)) {
      if (this.bird.startle(this.isNightMode)) {
        if (window.FirewoodAudio && window.FirewoodAudio.playBirdFlutter) {
          window.FirewoodAudio.playBirdFlutter();
        }
      }
    }
  };

  FirewoodScene.prototype.getWindStrength = function () {
    return this.currentWindStrength;
  };

  FirewoodScene.prototype.setInspectState = function (blend) {
    const b = Math.max(0, Math.min(1, blend || 0));
    if (this.dofPass) {
      this.dofPass.blurMat.uniforms.uInspectBlend.value = b;
      this.dofPass.compMat.uniforms.uInspectBlend.value = b;
    }
    if (b > 0.005) {
      this.camera.getWorldDirection(this._camFwd);
      this._camRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
      this._camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();

      this.inspectKeyLight.position
        .copy(this.camera.position)
        .addScaledVector(this._camFwd, 0.88)
        .addScaledVector(this._camRight, 0.82)
        .addScaledVector(this._camUp, 0.56);
      this.inspectRimLight.position
        .copy(this.camera.position)
        .addScaledVector(this._camFwd, 1.75)
        .addScaledVector(this._camRight, -0.82)
        .addScaledVector(this._camUp, -0.25);

      // Balanced showcase key & rim light so dark grips stay rich while forged steel gleams
      const nightBoost = this.isNightMode ? 1.45 : 0.68;
      this.inspectKeyLight.intensity = b * 1.20 * nightBoost;
      this.inspectRimLight.intensity = b * 0.85 * nightBoost;
    } else {
      this.inspectKeyLight.intensity = 0;
      this.inspectRimLight.intensity = 0;
    }
  };

  FirewoodScene.prototype.handleResize = function () {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.dofPass) {
      const pr = this.renderer.getPixelRatio();
      this.dofPass.resize(Math.max(4, Math.floor(w * pr)), Math.max(4, Math.floor(h * pr)));
    }
  };

  FirewoodScene.prototype.updateTimeOfDay = function (dayHours) {
    const h = ((dayHours % 24) + 24) % 24;

    // Pick matching dynamic outdoor PMREM environment map for metallic/bark/glass reflections
    let desiredEnv = 'night';
    if (h >= 5.6 && h < 8.4) desiredEnv = 'dawn';
    else if (h >= 8.4 && h < 16.4) desiredEnv = 'noon';
    else if (h >= 16.4 && h < 19.6) desiredEnv = 'dusk';
    if (desiredEnv !== this.activeEnvKey) {
      this.activeEnvKey = desiredEnv;
      this.scene.environment = this.envMaps[desiredEnv];
    }

    let k0 = DAY_KEYFRAMES[0];
    let k1 = DAY_KEYFRAMES[DAY_KEYFRAMES.length - 1];
    for (let i = 0; i < DAY_KEYFRAMES.length - 1; i++) {
      if (h >= DAY_KEYFRAMES[i].h && h <= DAY_KEYFRAMES[i + 1].h) {
        k0 = DAY_KEYFRAMES[i];
        k1 = DAY_KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.h - k0.h);
    const rawT = (h - k0.h) / span;
    const t = rawT * rawT * (3 - 2 * rawT);

    const lerpNum = (a, b) => a + (b - a) * t;

    this._c1.setHex(k0.bg);
    this._c2.setHex(k1.bg);
    this.scene.background.copy(this._c1).lerp(this._c2, t);

    this._c1.setHex(k0.fog);
    this._c2.setHex(k1.fog);
    this.scene.fog.color.copy(this._c1).lerp(this._c2, t);

    this._c1.setHex(k0.sunCol);
    this._c2.setHex(k1.sunCol);
    this.sunLight.color.copy(this._c1).lerp(this._c2, t);
    this.baseSunIntensity = lerpNum(k0.sunInt, k1.sunInt);
    this.sunLight.intensity = this.baseSunIntensity * this.currentCloudTransmission;

    this._c1.setHex(k0.hemiSky);
    this._c2.setHex(k1.hemiSky);
    this.hemiLight.color.copy(this._c1).lerp(this._c2, t);

    this._c1.setHex(k0.hemiGnd);
    this._c2.setHex(k1.hemiGnd);
    this.hemiLight.groundColor.copy(this._c1).lerp(this._c2, t);
    this.hemiLight.intensity = lerpNum(k0.hemiInt, k1.hemiInt);

    this._c1.setHex(k0.rimCol);
    this._c2.setHex(k1.rimCol);
    this.rimLight.color.copy(this._c1).lerp(this._c2, t);
    this.rimLight.intensity = lerpNum(k0.rimInt, k1.rimInt);

    // Update sky dome uniforms
    this._c1.setHex(k0.skyTop);
    this._c2.setHex(k1.skyTop);
    this.skyDome.mat.uniforms.uTopColor.value.copy(this._c1).lerp(this._c2, t);

    this._c1.setHex(k0.skyHorizon);
    this._c2.setHex(k1.skyHorizon);
    this.skyDome.mat.uniforms.uHorizonColor.value.copy(this._c1).lerp(this._c2, t);

    this.skyDome.mat.uniforms.uGroundColor.value.copy(this.scene.fog.color);
    this.skyDome.mat.uniforms.uSunColor.value.copy(this.sunLight.color);

    this._c1.setHex(k0.cloudTint);
    this._c2.setHex(k1.cloudTint);
    this.skyDome.mat.uniforms.uCloudColor.value.copy(this._c1).lerp(this._c2, t);

    const nightVal = lerpNum(k0.night, k1.night);
    this.isNightMode = nightVal > 0.55;
    this.skyDome.mat.uniforms.uNight.value = nightVal;

    let sx, sy, sz;
    if (h >= 5.5 && h <= 19.5) {
      const sunProgress = (h - 5.5) / 14.0;
      const az = (0.5 - sunProgress) * Math.PI * 0.88;
      const elev = 0.28 + Math.sin(sunProgress * Math.PI) * 0.94;
      const dist = 13.8;
      sx = Math.sin(az) * Math.cos(elev) * dist;
      sy = Math.sin(elev) * dist;
      sz = Math.cos(az) * Math.cos(elev) * dist * 0.55 + 2.2;
    } else {
      const nightProgress = h > 19.5 ? (h - 19.5) / 10.0 : (h + 4.5) / 10.0;
      const az = (nightProgress - 0.5) * Math.PI * 0.72;
      const elev = 0.42 + Math.sin(nightProgress * Math.PI) * 0.65;
      const dist = 13.8;
      sx = Math.sin(az) * Math.cos(elev) * dist;
      sy = Math.sin(elev) * dist;
      sz = Math.cos(az) * Math.cos(elev) * dist * 0.45 + 2.4;
    }

    this.sunLight.position.set(sx, sy, sz);
    this.canopyBasePos.set(sx * 0.54, sy * 0.54, sz * 0.54);
    this._sunDir.set(sx, sy, sz).normalize();
    this.skyDome.mat.uniforms.uSunDir.value.copy(this._sunDir);

    this.lanternTargetIntensity = lerpNum(k0.lantern, k1.lantern);
    this.fireflyTargetOpacity = lerpNum(k0.firefly, k1.firefly);
    this.moteTargetOpacity = lerpNum(k0.motes, k1.motes);

    if (this.dofPass) {
      this.dofPass.compMat.uniforms.uGradeTint.value.set(
        lerpNum(k0.grade[0], k1.grade[0]),
        lerpNum(k0.grade[1], k1.grade[1]),
        lerpNum(k0.grade[2], k1.grade[2])
      );
      this.dofPass.compMat.uniforms.uExposure.value = lerpNum(k0.exposure, k1.exposure);
    }
  };

  FirewoodScene.prototype.update = function (dt, focusDist) {
    this.time += dt;

    // Organic gusting courtyard breeze (calm -> gentle breeze -> passing gust -> calm)
    const gustWave =
      0.32 +
      0.24 * Math.sin(this.time * 0.23) +
      0.22 * Math.sin(this.time * 0.57 + 1.4) +
      0.14 * Math.max(0, Math.sin(this.time * 0.11 - 0.8));
    this.currentWindStrength = Math.max(0.10, Math.min(1.0, gustWave));

    this.windUniform.value = this.time;
    this.windStrengthUniform.value = this.currentWindStrength;

    // Slow passing cumulus cloud subtly softening & brightening sunlight like real sky
    const cloudShadowWave = 0.5 + 0.5 * Math.sin(this.time * 0.095 + Math.sin(this.time * 0.041) * 1.4);
    this.currentCloudTransmission = this.isNightMode ? 1.0 : 0.80 + 0.20 * cloudShadowWave;
    this.sunLight.intensity = this.baseSunIntensity * this.currentCloudTransmission;
    this.sunLight.shadow.radius = 1.45 + (1.0 - this.currentCloudTransmission) * 2.2;

    // Update sky dome drift
    this.skyDome.mat.uniforms.uTime.value = this.time;
    this.skyDome.mat.uniforms.uCloudCover.value = 0.28 + (1.0 - cloudShadowWave) * 0.34;
    this.skyDome.mesh.position.set(this.camera.position.x, 0, this.camera.position.z);

    // Wind-driven overhead canopy leaf shadow sway
    const swayAmt = 0.16 + this.currentWindStrength * 0.22;
    this.canopyGroup.position.x = this.canopyBasePos.x + Math.sin(this.time * 0.52) * swayAmt;
    this.canopyGroup.position.y = this.canopyBasePos.y;
    this.canopyGroup.position.z = this.canopyBasePos.z + Math.cos(this.time * 0.41) * swayAmt * 0.85;
    this.canopyGroup.rotation.y = Math.sin(this.time * 0.26) * (0.03 + this.currentWindStrength * 0.04);

    // Lantern flame flicker & gentle wind pendulum swing
    const flicker = 1.0 + Math.sin(this.time * 7.3) * 0.045 + Math.cos(this.time * 13.7) * 0.028;
    this.lantern.light.intensity = this.lanternTargetIntensity * flicker;
    this.lantern.glassMat.emissiveIntensity = this.lanternTargetIntensity > 0.05 ? 0.95 + this.lanternTargetIntensity * 0.50 : 0;
    const swing = Math.sin(this.time * 1.85) * (0.025 + this.currentWindStrength * 0.085);
    this.lantern.pivot.rotation.z = swing;
    this.lantern.pivot.rotation.x = Math.cos(this.time * 1.45) * (0.015 + this.currentWindStrength * 0.045);

    // Sunbeam dust & pollen motes
    this.airMotes.mat.opacity = this.moteTargetOpacity * 0.42 * (0.75 + 0.25 * this.currentCloudTransmission);
    if (this.airMotes.mat.opacity > 0.02) {
      const mPos = this.airMotes.points.geometry.attributes.position;
      for (let i = 0; i < this.airMotes.data.length; i++) {
        const m = this.airMotes.data[i];
        mPos.setXYZ(
          i,
          m.x + Math.sin(this.time * m.spd + m.phase) * 0.18 + Math.sin(this.time * 0.22) * this.currentWindStrength * 0.25,
          m.y + Math.cos(this.time * m.spd * 0.72 + m.phase) * 0.12,
          m.z + Math.sin(this.time * m.spd * 0.60 - m.phase) * 0.16
        );
      }
      mPos.needsUpdate = true;
    }

    // Night fireflies
    this.fireflies.mat.opacity = this.fireflyTargetOpacity * (0.68 + 0.32 * Math.sin(this.time * 2.4));
    if (this.fireflyTargetOpacity > 0.02) {
      const fPos = this.fireflies.points.geometry.attributes.position;
      for (let i = 0; i < this.fireflies.baseData.length; i++) {
        const b = this.fireflies.baseData[i];
        fPos.setXYZ(
          i,
          b.x + Math.sin(this.time * b.spd + b.phase) * 0.24,
          b.y + Math.cos(this.time * b.spd * 0.8 + b.phase) * 0.15,
          b.z + Math.sin(this.time * b.spd * 0.6 - b.phase) * 0.20
        );
      }
      fPos.needsUpdate = true;
    }

    this.fallingLeaves.update(dt, this.time, this.currentWindStrength);
    this.bird.update(dt, this.time, this.isNightMode);
    this.vfx.update(dt, this.currentWindStrength);

    if (this.dofPass) {
      this.dofPass.compMat.uniforms.uTime.value = this.time;
      if (focusDist) {
        this.dofPass.blurMat.uniforms.uFocusDist.value = focusDist;
        this.dofPass.compMat.uniforms.uFocusDist.value = focusDist;
      }
    }
  };

  FirewoodScene.prototype.render = function () {
    if (this.dofEnabled && this.dofPass) {
      this.renderer.toneMapping = THREE.NoToneMapping;
      this.renderer.outputEncoding = THREE.LinearEncoding;

      this.renderer.setRenderTarget(this.dofPass.rt);
      this.renderer.render(this.scene, this.camera);

      this.renderer.setRenderTarget(this.dofPass.halfRT);
      this.renderer.render(this.dofPass.blurScene, this.dofPass.postCam);

      this.renderer.setRenderTarget(null);
      this.renderer.render(this.dofPass.compScene, this.dofPass.postCam);
    } else {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }
  };

  window.FirewoodScene = {
    STUMP_TOP_Y,
    STUMP_RADIUS,
    getNextPileSlot,
    FirewoodScene
  };
})();
