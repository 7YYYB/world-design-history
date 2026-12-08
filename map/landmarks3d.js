/* ==========================================================================
   TOPOGRAPHICA II — Parametric 3D Architectural Landmark Sculptures & Night
   Lighting Engine (MapLibre GL CustomLayer + Three.js)
   Renders museum-grade parametric architectural sculptures with glowing
   facade ribs, crown beacons, and ambient uplight across China & global
   landmarks at 60fps with frustum/distance culling.
   ========================================================================== */

window.TopoLandmarks3D = (function () {
  "use strict";

  // Curated Global & Regional Parametric Landmark Catalog (35+ iconic monuments)
  var LANDMARKS = [
    // --- 河南 Henan (Exact WGS-84 OSM Building Centroids) ---
    { id: "zz-corn", name: "千玺广场 (大玉米)", type: "corn_tower", lng: 113.721123, lat: 34.771927, height: 280, radius: 31, colorDark: 0xdcb464, glowDark: 0xffd272, colorLight: 0xe9dec8, glowLight: 0xc29234, rot: 0 },
    { id: "zz-art", name: "河南艺术中心", type: "ovoid_cluster", lng: 113.717973, lat: 34.771547, height: 56, radius: 54, colorDark: 0xd4ad6a, glowDark: 0xffc864, colorLight: 0xeae0cc, glowLight: 0xb88936, rot: 0.35 },
    { id: "zz-museum", name: "河南博物院", type: "truncated_pyramid", lng: 113.665993, lat: 34.789288, height: 46, radius: 44, colorDark: 0xc8a468, glowDark: 0xf2c672, colorLight: 0xe6dcc8, glowLight: 0x9f7630, rot: 0 },
    { id: "zz-erqi", name: "二七纪念塔", type: "twin_pagoda", lng: 113.660400, lat: 34.753335, height: 68, radius: 18, colorDark: 0xdc9c78, glowDark: 0xffbe7d, colorLight: 0xebe0d4, glowLight: 0xb25c3e, rot: 0.2 },
    { id: "zz-futa", name: "中原福塔", type: "lattice_tower", lng: 113.727300, lat: 34.723100, height: 388, radius: 36, colorDark: 0xc9a882, glowDark: 0xffc478, colorLight: 0xe8e2d8, glowLight: 0x9c6e38, rot: 0 },
    { id: "kf-tieta", name: "开封北宋铁塔", type: "classical_pagoda", lng: 114.358600, lat: 34.817800, height: 56, radius: 14, colorDark: 0xb88e6c, glowDark: 0xf2b978, colorLight: 0xe4d7c8, glowLight: 0x8e5c34, rot: 0 },

    // --- 广东 Guangdong ---
    { id: "gz-canton", name: "广州塔 (小蛮腰)", type: "waist_lattice", lng: 113.319148, lat: 23.109015, height: 600, radius: 36, colorDark: 0x88c8e8, glowDark: 0x80e0ff, colorLight: 0xdce8f2, glowLight: 0x3b86b8, rot: 0.4 },
    { id: "gz-opera", name: "广州大剧院", type: "sail_shells", lng: 113.315000, lat: 23.118800, height: 44, radius: 46, colorDark: 0x9eb8cc, glowDark: 0x9cd8ff, colorLight: 0xe2e8ee, glowLight: 0x4c789c, rot: 0.5 },
    { id: "sz-pingan", name: "平安金融中心", type: "twisted_supertall", lng: 114.050700, lat: 22.536100, height: 599, radius: 34, colorDark: 0x8db8dc, glowDark: 0x8ad0ff, colorLight: 0xdfe7f0, glowLight: 0x3f78aa, rot: 0 },

    // --- 上海 Shanghai ---
    { id: "sh-tower", name: "上海中心大厦", type: "twisted_supertall", lng: 121.501254, lat: 31.235650, height: 632, radius: 38, colorDark: 0x88c4ce, glowDark: 0x8be8f6, colorLight: 0xdee9ec, glowLight: 0x2f7d8a, rot: 0.3 },
    { id: "sh-pearl", name: "东方明珠塔", type: "pearl_spheres", lng: 121.495260, lat: 31.241946, height: 468, radius: 36, colorDark: 0xdc94b4, glowDark: 0xff88bc, colorLight: 0xf0dee6, glowLight: 0xb64b7c, rot: 0 },
    { id: "sh-jinmao", name: "金茂大厦", type: "tier_pagoda", lng: 121.501420, lat: 31.237250, height: 421, radius: 32, colorDark: 0xcfb98c, glowDark: 0xffe09c, colorLight: 0xeae4d6, glowLight: 0x9c7b3c, rot: 0.1 },

    // --- 香港 Hong Kong ---
    { id: "hk-boc", name: "中银大厦", type: "prism_bamboo", lng: 114.16150, lat: 22.27930, height: 367, radius: 28, colorDark: 0x90bcd8, glowDark: 0x9ce2ff, colorLight: 0xdce6ee, glowLight: 0x3b769e, rot: 0.25 },
    { id: "hk-ifc", name: "国际金融中心二期", type: "tier_pagoda", lng: 114.15920, lat: 22.28550, height: 415, radius: 32, colorDark: 0xa2bfd4, glowDark: 0xc2e6ff, colorLight: 0xe2e8ee, glowLight: 0x487696, rot: 0 },

    // --- 北京 Beijing ---
    { id: "bj-ncpa", name: "国家大剧院", type: "luminous_dome", lng: 116.383548, lat: 39.903349, height: 46, radius: 68, colorDark: 0x9bbcd4, glowDark: 0xb4e2ff, colorLight: 0xe2e8f0, glowLight: 0x4b7fa4, rot: 0 },
    { id: "bj-tiantan", name: "天坛祈年殿", type: "classical_pagoda", lng: 116.406623, lat: 39.882247, height: 38, radius: 28, colorDark: 0x7aa4d4, glowDark: 0xffd27a, colorLight: 0xdce4f0, glowLight: 0x3f6ea6, rot: 0 },
    { id: "bj-cctv", name: "中央广播电视总台", type: "monument_arch", lng: 116.457700, lat: 39.913000, height: 234, radius: 52, colorDark: 0x9cb4c8, glowDark: 0xffcf88, colorLight: 0xe2e6ec, glowLight: 0x5c7288, rot: 0.4 },

    // --- 重庆 / 西安 / 杭州 / 苏州 / 台北 ---
    { id: "cq-raffles", name: "重庆来福士", type: "sail_skybridge", lng: 106.583125, lat: 29.567555, height: 354, radius: 64, colorDark: 0xd8a878, glowDark: 0xffca80, colorLight: 0xede2d4, glowLight: 0xa86c32, rot: -0.45 },
    { id: "xa-dayanta", name: "西安大雁塔", type: "classical_pagoda", lng: 108.959426, lat: 34.219797, height: 64, radius: 20, colorDark: 0xd4a672, glowDark: 0xffca78, colorLight: 0xebe0ce, glowLight: 0x9e6c34, rot: 0 },
    { id: "hz-leifeng", name: "杭州雷峰塔", type: "classical_pagoda", lng: 120.144200, lat: 30.233600, height: 71, radius: 22, colorDark: 0xd2a874, glowDark: 0xffcc7c, colorLight: 0xebe2d2, glowLight: 0x9c6e34, rot: 0 },
    { id: "sz-gate", name: "苏州东方之门", type: "monument_arch", lng: 120.670400, lat: 31.320800, height: 302, radius: 54, colorDark: 0x8eb8d0, glowDark: 0x9ed8ff, colorLight: 0xe0e8ee, glowLight: 0x457496, rot: 0.15 },
    { id: "tw-101", name: "台北 101", type: "tier_pagoda", lng: 121.56450, lat: 25.03390, height: 508, radius: 34, colorDark: 0x82bfa8, glowDark: 0x8cf0cc, colorLight: 0xdcece6, glowLight: 0x2e8264, rot: 0 },

    // --- 国际地标 Global ---
    { id: "fr-eiffel", name: "埃菲尔铁塔", type: "lattice_tower", lng: 2.29450, lat: 48.85840, height: 330, radius: 46, colorDark: 0xd8b47c, glowDark: 0xffd98a, colorLight: 0xece2d2, glowLight: 0xa47a38, rot: 0.78 },
    { id: "fr-louvre", name: "卢浮宫玻璃金字塔", type: "pyramid_glass", lng: 2.33580, lat: 48.86060, height: 22, radius: 24, colorDark: 0xc2d8ec, glowDark: 0xffe4a8, colorLight: 0xe4eef6, glowLight: 0x5c82a4, rot: 0.45 },
    { id: "fr-arc", name: "巴黎凯旋门", type: "monument_arch", lng: 2.29500, lat: 48.87380, height: 50, radius: 28, colorDark: 0xdccaa8, glowDark: 0xffe0a4, colorLight: 0xf0e8da, glowLight: 0x9c804e, rot: 0.44 },
    { id: "jp-skytree", name: "东京晴空塔", type: "waist_lattice", lng: 139.81070, lat: 35.71010, height: 634, radius: 34, colorDark: 0x98bce8, glowDark: 0xa4d8ff, colorLight: 0xe2eaf6, glowLight: 0x4270a8, rot: 0 },
    { id: "jp-tower", name: "东京塔", type: "lattice_tower", lng: 139.74540, lat: 35.65860, height: 333, radius: 38, colorDark: 0xe08a6c, glowDark: 0xffa678, colorLight: 0xf2dfd6, glowLight: 0xbe5234, rot: 0 },
    { id: "au-opera", name: "悉尼歌剧院", type: "sail_shells", lng: 151.21530, lat: -33.85680, height: 65, radius: 56, colorDark: 0xdce4ee, glowDark: 0xffe8c2, colorLight: 0xf6f4ee, glowLight: 0x6c829c, rot: -0.3 },
    { id: "us-transamerica", name: "泛美金字塔", type: "pyramid_spire", lng: -122.40270, lat: 37.79520, height: 260, radius: 28, colorDark: 0xd4dce6, glowDark: 0xffe0a8, colorLight: 0xeeeae2, glowLight: 0x627488, rot: 0 },
    { id: "uk-shard", name: "伦敦碎片大厦", type: "pyramid_spire", lng: -0.08650, lat: 51.50450, height: 310, radius: 32, colorDark: 0xa8c8e2, glowDark: 0xbce6ff, colorLight: 0xe4ecf2, glowLight: 0x4a7698, rot: 0.3 },
    { id: "es-sagrada", name: "圣家堂", type: "cathedral_spires", lng: 2.17440, lat: 41.40360, height: 172, radius: 46, colorDark: 0xdcb488, glowDark: 0xffd292, colorLight: 0xefe4d4, glowLight: 0xa87640, rot: 0.78 },
    { id: "sg-supertree", name: "滨海湾超级树", type: "supertree_grove", lng: 103.86360, lat: 1.28160, height: 50, radius: 42, colorDark: 0x90d4b2, glowDark: 0x8ef2d4, colorLight: 0xdfeee6, glowLight: 0x2c8c68, rot: 0 },
    { id: "eg-giza", name: "吉萨胡夫金字塔", type: "pyramid_monument", lng: 31.13420, lat: 29.97920, height: 146, radius: 115, colorDark: 0xdab87c, glowDark: 0xffd888, colorLight: 0xf0e4cc, glowLight: 0xa67c34, rot: 0 },
    { id: "br-cathedral", name: "巴西利亚大教堂", type: "crown_cathedral", lng: -47.87550, lat: -15.79830, height: 42, radius: 35, colorDark: 0xd8e2ec, glowDark: 0xa4d8ff, colorLight: 0xf2f4f8, glowLight: 0x4c7ea8, rot: 0 },
    { id: "ch-gross", name: "苏黎世大教堂双塔", type: "twin_pagoda", lng: 8.54410, lat: 47.37010, height: 62, radius: 22, colorDark: 0xc8cfd8, glowDark: 0xffe2a8, colorLight: 0xebe8e0, glowLight: 0x6b7684, rot: 0.6 },
    { id: "ae-burj", name: "迪拜哈利法塔", type: "tier_pagoda", lng: 55.27440, lat: 25.19720, height: 828, radius: 48, colorDark: 0xa4cce6, glowDark: 0xbceaff, colorLight: 0xe4eef6, glowLight: 0x427aa4, rot: 0 }
  ];

  function createGlowTexture(colorHex) {
    var canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    var ctx = canvas.getContext("2d");
    var c = new THREE.Color(colorHex);
    var r = Math.round(c.r * 255);
    var g = Math.round(c.g * 255);
    var b = Math.round(c.b * 255);
    var grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.24, "rgba(" + r + "," + g + "," + b + ",0.65)");
    grad.addColorStop(0.62, "rgba(" + r + "," + g + "," + b + ",0.16)");
    grad.addColorStop(1, "rgba(" + r + "," + g + "," + b + ",0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function makeMats(spec, isDark) {
    var baseCol = isDark ? spec.colorDark : spec.colorLight;
    var glowCol = isDark ? spec.glowDark : spec.glowLight;
    return {
      body: new THREE.MeshStandardMaterial({
        color: baseCol,
        roughness: isDark ? 0.36 : 0.52,
        metalness: isDark ? 0.55 : 0.18,
        emissive: new THREE.Color(glowCol),
        emissiveIntensity: isDark ? 0.14 : 0.03
      }),
      trim: new THREE.MeshStandardMaterial({
        color: isDark ? glowCol : baseCol,
        roughness: 0.22,
        metalness: 0.72,
        emissive: new THREE.Color(glowCol),
        emissiveIntensity: isDark ? 0.85 : 0.16
      }),
      ringGlow: new THREE.MeshBasicMaterial({
        color: glowCol,
        transparent: true,
        opacity: isDark ? 0.92 : 0.42
      }),
      glass: new THREE.MeshStandardMaterial({
        color: isDark ? 0x1c2c3c : 0xdce6f0,
        roughness: 0.15,
        metalness: 0.8,
        transparent: true,
        opacity: isDark ? 0.74 : 0.65,
        emissive: new THREE.Color(glowCol),
        emissiveIntensity: isDark ? 0.24 : 0.05
      }),
      haloMat: new THREE.MeshBasicMaterial({
        map: createGlowTexture(glowCol),
        transparent: true,
        opacity: isDark ? 0.58 : 0.2,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide
      }),
      beaconMat: new THREE.SpriteMaterial({
        map: createGlowTexture(glowCol),
        transparent: true,
        opacity: isDark ? 0.92 : 0.35,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending
      })
    };
  }

  function addGroundHaloAndBeacon(group, mats, radius, tipHeight) {
    // Soft circular architectural ground wash
    var haloGeo = new THREE.PlaneGeometry(radius * 4.6, radius * 4.6);
    var halo = new THREE.Mesh(haloGeo, mats.haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.6;
    group.add(halo);

    // Subtle glowing crown beacon sprite (animated pulse)
    var beacon = new THREE.Sprite(mats.beaconMat);
    beacon.position.set(0, tipHeight + Math.max(4, tipHeight * 0.025), 0);
    var bScale = Math.max(14, Math.min(48, tipHeight * 0.12));
    beacon.scale.set(bScale, bScale, 1);
    beacon.userData.isBeacon = true;
    beacon.userData.baseScale = bScale;
    group.add(beacon);
  }

  /* ------------------------------------------------------------------------
     12 Parametric Architectural Sculpture Builders (1:1 Meter Space, +Y Up)
     ------------------------------------------------------------------------ */
  function buildSculpture(spec, isDark) {
    var group = new THREE.Group();
    var mats = makeMats(spec, isDark);
    var H = spec.height * 1.15; // Match MapLibre 2.5D 1.15x skyline scale cleanly
    var R = spec.radius;
    var animatedRings = [];

    if (spec.type === "corn_tower") {
      // Iconic Songyue Pagoda-inspired paraboloid ribbed tower ("Big Corn" 千玺广场!)
      var pts = [];
      var segs = 32;
      for (var i = 0; i <= segs; i++) {
        var t = i / segs;
        var y = t * H * 0.90;
        // Authentic gently swelling lower body & parabolic inward taper toward crown
        var profile = 0.98 + 0.09 * Math.sin(t * Math.PI * 0.88) - 0.42 * Math.pow(t, 2.25);
        pts.push(new THREE.Vector2(Math.max(R * 0.22, R * profile), y));
      }
      pts.push(new THREE.Vector2(R * 0.14, H * 0.955));
      pts.push(new THREE.Vector2(0.5, H));
      var lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mats.body);
      group.add(lathe);

      // 20 unmistakable illuminated horizontal golden corn-louver rings all the way up
      var ringCount = 20;
      for (var r = 1; r <= ringCount; r++) {
        var rt = r / (ringCount + 1);
        var ry = rt * H * 0.89;
        var rProf = 0.98 + 0.09 * Math.sin(rt * Math.PI * 0.88) - 0.42 * Math.pow(rt, 2.25);
        var rad = R * rProf + 1.4;
        var ringMat = mats.ringGlow.clone();
        var torus = new THREE.Mesh(new THREE.TorusGeometry(rad, Math.max(0.85, R * 0.036), 6, 32), ringMat);
        torus.rotation.x = Math.PI / 2;
        torus.position.y = ry;
        torus.userData.phase = rt * Math.PI * 2;
        group.add(torus);
        animatedRings.push(torus);
      }

      // 16 vertical champagne architectural ribs curving with the paraboloid ("corn kernel grid")
      for (var f = 0; f < 16; f++) {
        var ang = (f / 16) * Math.PI * 2;
        var ribPts = [];
        for (var rs = 0; rs <= 14; rs++) {
          var rst = rs / 14;
          var rProf2 = 0.98 + 0.09 * Math.sin(rst * Math.PI * 0.88) - 0.42 * Math.pow(rst, 2.25);
          var rr2 = R * rProf2 + 0.7;
          ribPts.push(new THREE.Vector3(Math.cos(ang) * rr2, rst * H * 0.89, Math.sin(ang) * rr2));
        }
        var ribTube = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 14, 0.55, 4, false),
          mats.trim
        );
        group.add(ribTube);
      }

      // Luminous golden Songyue-pagoda tapered crown cupola & pinnacle spire
      var crown = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.16, R * 0.62, H * 0.095, 16), mats.trim);
      crown.position.y = H * 0.935;
      group.add(crown);
      var crownGlowRing = new THREE.Mesh(new THREE.TorusGeometry(R * 0.58, 1.35, 8, 28), mats.ringGlow.clone());
      crownGlowRing.rotation.x = Math.PI / 2;
      crownGlowRing.position.y = H * 0.90;
      crownGlowRing.userData.phase = 0;
      group.add(crownGlowRing);
      animatedRings.push(crownGlowRing);

      var spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.8, H * 0.08, 8), mats.ringGlow);
      spire.position.y = H * 1.00;
      group.add(spire);

      // Sculptural circular lakeside podium plinth
      var plinth = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.35, R * 1.44, 14, 24), mats.glass);
      plinth.position.y = 7;
      group.add(plinth);
      addGroundHaloAndBeacon(group, mats, R * 1.5, H * 1.04);
    } else if (spec.type === "waist_lattice") {
      // Iconic slim-waist twisted hyperboloid diagrid tower (Canton Tower / Tokyo Skytree)
      var coreH = H * 0.76;
      var waistPts = [];
      for (var wi = 0; wi <= 24; wi++) {
        var wt = wi / 24;
        var wRad = R * (0.42 + 0.58 * Math.pow((wt - 0.62) * 1.55, 2));
        waistPts.push(new THREE.Vector2(Math.max(R * 0.36, wRad), wt * coreH));
      }
      var coreMesh = new THREE.Mesh(new THREE.LatheGeometry(waistPts, 24), mats.glass);
      group.add(coreMesh);

      // 20 criss-crossing glowing diagrid helical ribs
      for (var d = 0; d < 20; d++) {
        var dir = d % 2 === 0 ? 1 : -1;
        var startAng = (Math.floor(d / 2) / 10) * Math.PI * 2;
        var curvePts = [];
        for (var s = 0; s <= 18; s++) {
          var st = s / 18;
          var sRad = R * (0.44 + 0.58 * Math.pow((st - 0.62) * 1.55, 2));
          var theta = startAng + dir * st * 1.18;
          curvePts.push(new THREE.Vector3(Math.cos(theta) * sRad, st * coreH, Math.sin(theta) * sRad));
        }
        var curve = new THREE.CatmullRomCurve3(curvePts);
        var tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, Math.max(0.6, R * 0.024), 4, false), mats.trim);
        group.add(tube);
      }

      // Glowing horizontal sky-deck rings + slender spire antenna
      [0.22, 0.46, 0.66, 0.75].forEach(function (frac, idx) {
        var rr = R * (0.45 + 0.56 * Math.pow((frac - 0.62) * 1.55, 2)) + 1.5;
        var ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 1.25, 6, 28), mats.ringGlow.clone());
        ring.rotation.x = Math.PI / 2;
        ring.position.y = frac * coreH;
        ring.userData.phase = idx * 1.3;
        group.add(ring);
        animatedRings.push(ring);
      });
      var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.6, R * 0.14, H * 0.26, 10), mats.trim);
      mast.position.y = coreH + H * 0.12;
      group.add(mast);
      addGroundHaloAndBeacon(group, mats, R * 1.5, H);
    } else if (spec.type === "pearl_spheres") {
      // Oriental Pearl Tower: tripod legs + 3 shafts + luminous spheres + mast
      var legH = H * 0.24;
      for (var lp = 0; lp < 3; lp++) {
        var la = (lp / 3) * Math.PI * 2;
        var leg = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.5, legH * 1.25, 10), mats.body);
        leg.position.set(Math.cos(la) * R * 0.55, legH * 0.52, Math.sin(la) * R * 0.55);
        leg.rotation.z = Math.cos(la) * 0.42;
        leg.rotation.x = -Math.sin(la) * 0.42;
        group.add(leg);

        var col = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, H * 0.62, 10), mats.body);
        col.position.set(Math.cos(la) * R * 0.26, H * 0.34, Math.sin(la) * R * 0.26);
        group.add(col);
      }
      var s1 = new THREE.Mesh(new THREE.SphereGeometry(R * 0.72, 20, 16), mats.trim);
      s1.position.y = H * 0.24;
      group.add(s1);
      var s2 = new THREE.Mesh(new THREE.SphereGeometry(R * 0.56, 20, 16), mats.trim);
      s2.position.y = H * 0.58;
      group.add(s2);
      var s3 = new THREE.Mesh(new THREE.SphereGeometry(R * 0.26, 16, 12), mats.ringGlow.clone());
      s3.position.y = H * 0.76;
      s3.userData.phase = 0.8;
      group.add(s3);
      animatedRings.push(s3);

      var needle = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.4, H * 0.24, 8), mats.trim);
      needle.position.y = H * 0.88;
      group.add(needle);
      addGroundHaloAndBeacon(group, mats, R * 1.6, H);
    } else if (spec.type === "twisted_supertall") {
      // Twisting tapered aerodynamic glass tower (Shanghai Tower / Ping An)
      var tiers = 10;
      var tierH = (H * 0.94) / tiers;
      for (var ti = 0; ti < tiers; ti++) {
        var frac = ti / tiers;
        var rBot = R * (1 - frac * 0.54);
        var rTop = R * (1 - (frac + 1 / tiers) * 0.54);
        var seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, tierH + 0.6, 3), mats.body);
        seg.position.y = (ti + 0.5) * tierH;
        seg.rotation.y = frac * 1.95;
        group.add(seg);

        var edgeRing = new THREE.Mesh(new THREE.TorusGeometry((rBot + rTop) * 0.48, 0.9, 5, 18), mats.ringGlow.clone());
        edgeRing.rotation.x = Math.PI / 2;
        edgeRing.position.y = (ti + 1) * tierH;
        edgeRing.userData.phase = frac * Math.PI * 2;
        group.add(edgeRing);
        animatedRings.push(edgeRing);
      }
      var peak = new THREE.Mesh(new THREE.CylinderGeometry(0.8, R * 0.36, H * 0.08, 6), mats.trim);
      peak.position.y = H * 0.97;
      group.add(peak);
      addGroundHaloAndBeacon(group, mats, R * 1.6, H);
    } else if (spec.type === "tier_pagoda") {
      // Stepped pagoda supertall (Jin Mao / Taipei 101 / Burj Khalifa / IFC2)
      var steps = 8;
      var curY = 0;
      for (var st = 0; st < steps; st++) {
        var sf = st / steps;
        var sh = (H * 0.86) * (0.17 - sf * 0.011);
        var sw = R * 1.75 * (1 - sf * 0.62);
        var blk = new THREE.Mesh(new THREE.CylinderGeometry(sw * 0.56, sw * 0.50, sh, 4), mats.body);
        blk.position.y = curY + sh * 0.5;
        blk.rotation.y = Math.PI / 4;
        group.add(blk);

        var band = new THREE.Mesh(new THREE.CylinderGeometry(sw * 0.59, sw * 0.59, Math.max(1.6, H * 0.008), 4), mats.ringGlow.clone());
        band.position.y = curY + sh;
        band.rotation.y = Math.PI / 4;
        band.userData.phase = sf * Math.PI * 2;
        group.add(band);
        animatedRings.push(band);
        curY += sh;
      }
      var crownSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.5, R * 0.22, H - curY, 8), mats.trim);
      crownSpire.position.y = curY + (H - curY) * 0.5;
      group.add(crownSpire);
      addGroundHaloAndBeacon(group, mats, R * 1.5, H);
    } else if (spec.type === "prism_bamboo") {
      // I.M. Pei Bank of China Tower: 4 stepped diagonal-cut triangular prisms
      var quads = [
        { ox: -0.42, oz: -0.42, h: H * 0.42 },
        { ox: 0.42, oz: -0.42, h: H * 0.62 },
        { ox: -0.42, oz: 0.42, h: H * 0.78 },
        { ox: 0.42, oz: 0.42, h: H * 0.94 }
      ];
      quads.forEach(function (q, idx) {
        var w = R * 0.88;
        var shaft = new THREE.Mesh(new THREE.BoxGeometry(w, q.h, w), mats.body);
        shaft.position.set(q.ox * R * 0.88, q.h * 0.5, q.oz * R * 0.88);
        group.add(shaft);

        var edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.5, q.h + 0.5, w + 0.5));
        var line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: isDark ? spec.glowDark : spec.glowLight }));
        line.position.copy(shaft.position);
        group.add(line);

        var cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.7, w * 0.85, 4), mats.trim);
        cap.position.set(shaft.position.x, q.h + w * 0.4, shaft.position.z);
        cap.rotation.y = Math.PI / 4;
        group.add(cap);
      });
      var m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.9, H * 0.14, 6), mats.ringGlow);
      m1.position.set(R * 0.2, H * 0.97, R * 0.2);
      group.add(m1);
      addGroundHaloAndBeacon(group, mats, R * 1.6, H * 1.04);
    } else if (spec.type === "lattice_tower") {
      // Sweeping 4-leg curved Eiffel / Zhongyuan Tower / Tokyo Tower
      for (var legIdx = 0; legIdx < 4; legIdx++) {
        var cornerAng = (legIdx / 4) * Math.PI * 2 + Math.PI / 4;
        var lPts = [];
        for (var ls = 0; ls <= 16; ls++) {
          var lt = ls / 16;
          var lr = R * Math.pow(1 - lt * 0.89, 1.9);
          lPts.push(new THREE.Vector3(Math.cos(cornerAng) * lr, lt * H * 0.92, Math.sin(cornerAng) * lr));
        }
        var lTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lPts), 16, Math.max(1.4, R * 0.065), 6, false), mats.body);
        group.add(lTube);
      }
      // Illuminated viewing decks
      [0.18, 0.36, 0.84].forEach(function (df, idx) {
        var dr = R * Math.pow(1 - df * 0.89, 1.9) * 1.15;
        var deck = new THREE.Mesh(new THREE.BoxGeometry(dr * 1.6, Math.max(3, H * 0.022), dr * 1.6), mats.trim);
        deck.position.y = df * H * 0.92;
        group.add(deck);

        var glowBand = new THREE.Mesh(new THREE.TorusGeometry(dr * 1.05, 0.9, 5, 24), mats.ringGlow.clone());
        glowBand.rotation.x = Math.PI / 2;
        glowBand.position.y = df * H * 0.92;
        glowBand.userData.phase = idx * 1.5;
        group.add(glowBand);
        animatedRings.push(glowBand);
      });
      var tip = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.2, H * 0.12, 8), mats.trim);
      tip.position.y = H * 0.94;
      group.add(tip);
      addGroundHaloAndBeacon(group, mats, R * 1.5, H);
    } else if (spec.type === "ovoid_cluster") {
      // Henan Art Center: 5 iconic golden elliptical cultural ovoids rising proudly above podium
      var eggs = [
        { x: -R * 0.52, z: -R * 0.14, sx: 16, sy: 34, sz: 20 },
        { x: -R * 0.10, z: R * 0.24, sx: 20, sy: 42, sz: 24 },
        { x: R * 0.36, z: 0.0, sx: 23, sy: 48, sz: 27 },
        { x: 0.05 * R, z: -R * 0.40, sx: 17, sy: 36, sz: 19 },
        { x: R * 0.52, z: R * 0.40, sx: 14, sy: 30, sz: 17 }
      ];
      eggs.forEach(function (e, idx) {
        var sp = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), mats.body);
        sp.scale.set(e.sx, e.sy * 0.72, e.sz);
        sp.position.set(e.x, e.sy * 0.52 + 8, e.z);
        group.add(sp);
        var equator = new THREE.Mesh(new THREE.TorusGeometry(Math.max(e.sx, e.sz) * 0.96, 0.85, 5, 24), mats.ringGlow.clone());
        equator.rotation.x = Math.PI / 2;
        equator.position.set(e.x, e.sy * 0.54 + 8, e.z);
        equator.userData.phase = idx * 0.9;
        group.add(equator);
        animatedRings.push(equator);
      });
      addGroundHaloAndBeacon(group, mats, R * 1.5, H + 8);
    } else if (spec.type === "truncated_pyramid" || spec.type === "pyramid_glass" || spec.type === "pyramid_spire" || spec.type === "pyramid_monument") {
      // Pyramidal monuments (Henan Museum / Louvre / Transamerica / Shard / Giza)
      var topR = spec.type === "truncated_pyramid" ? R * 0.42 : 0.6;
      var pyr = new THREE.Mesh(new THREE.CylinderGeometry(topR, R, H, 4), spec.type === "pyramid_glass" ? mats.glass : mats.body);
      pyr.position.y = H * 0.5;
      pyr.rotation.y = Math.PI / 4;
      group.add(pyr);
      var wire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(topR + 0.4, R + 0.6, H + 0.4, 4)), new THREE.LineBasicMaterial({ color: isDark ? spec.glowDark : spec.glowLight }));
      wire.position.y = H * 0.5;
      wire.rotation.y = Math.PI / 4;
      group.add(wire);
      if (spec.type === "truncated_pyramid") {
        var skylight = new THREE.Mesh(new THREE.ConeGeometry(topR * 0.86, H * 0.28, 4), mats.trim);
        skylight.position.y = H + H * 0.14;
        skylight.rotation.y = Math.PI / 4;
        group.add(skylight);
      }
      addGroundHaloAndBeacon(group, mats, R * 1.4, H * 1.05);
    } else if (spec.type === "twin_pagoda") {
      // Twin linked towers (Zhengzhou Erqi Memorial Tower / Zurich Grossmunster)
      [-R * 0.48, R * 0.48].forEach(function (ox) {
        var shaft = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.42, R * 0.48, H * 0.82, 8), mats.body);
        shaft.position.set(ox, H * 0.41, 0);
        group.add(shaft);
        for (var e = 1; e <= 4; e++) {
          var eave = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.46, R * 0.64, H * 0.045, 8), mats.trim);
          eave.position.set(ox, H * (0.18 * e), 0);
          group.add(eave);
        }
        var roof = new THREE.Mesh(new THREE.ConeGeometry(R * 0.54, H * 0.22, 8), mats.trim);
        roof.position.set(ox, H * 0.91, 0);
        group.add(roof);
      });
      var bridge = new THREE.Mesh(new THREE.BoxGeometry(R * 0.95, H * 0.56, R * 0.45), mats.glass);
      bridge.position.y = H * 0.34;
      group.add(bridge);
      addGroundHaloAndBeacon(group, mats, R * 1.7, H * 1.04);
    } else if (spec.type === "classical_pagoda") {
      // Multi-eave classical Chinese timber/brick pagoda (Temple of Heaven / Giant Wild Goose / Leifeng / Iron Pagoda)
      var floors = 5;
      var fy = 0;
      for (var pf = 0; pf < floors; pf++) {
        var pFrac = pf / floors;
        var fh = (H * 0.84) / floors;
        var pr = R * (1 - pFrac * 0.42);
        var wall = new THREE.Mesh(new THREE.CylinderGeometry(pr * 0.78, pr * 0.84, fh * 0.72, 8), mats.body);
        wall.position.y = fy + fh * 0.36;
        group.add(wall);
        var eaveCone = new THREE.Mesh(new THREE.CylinderGeometry(pr * 0.68, pr * 1.15, fh * 0.34, 8), mats.trim);
        eaveCone.position.y = fy + fh * 0.82;
        group.add(eaveCone);
        var eaveGlow = new THREE.Mesh(new THREE.TorusGeometry(pr * 1.05, 0.55, 5, 16), mats.ringGlow.clone());
        eaveGlow.rotation.x = Math.PI / 2;
        eaveGlow.position.y = fy + fh * 0.72;
        eaveGlow.userData.phase = pf * 0.9;
        group.add(eaveGlow);
        animatedRings.push(eaveGlow);
        fy += fh;
      }
      var finial = new THREE.Mesh(new THREE.ConeGeometry(R * 0.48, H * 0.22, 8), mats.trim);
      finial.position.y = fy + H * 0.1;
      group.add(finial);
      addGroundHaloAndBeacon(group, mats, R * 1.6, H);
    } else if (spec.type === "luminous_dome") {
      // National Centre for the Performing Arts (giant glowing ellipsoid over water)
      var dome = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), mats.body);
      dome.scale.set(R * 1.15, H, R * 0.84);
      group.add(dome);
      var archBand = new THREE.Mesh(new THREE.TorusGeometry(R * 0.96, 1.4, 8, 32, Math.PI), mats.ringGlow.clone());
      archBand.scale.set(1, H / (R * 0.96), 1);
      archBand.userData.phase = 0;
      group.add(archBand);
      animatedRings.push(archBand);
      addGroundHaloAndBeacon(group, mats, R * 1.5, H * 1.05);
    } else if (spec.type === "sail_shells") {
      // Sculpted architectural shells (Sydney Opera House / Guangzhou Opera House)
      for (var sh = -1; sh <= 1; sh++) {
        var scaleH = H * (1 - Math.abs(sh) * 0.22);
        var shell = new THREE.Mesh(new THREE.ConeGeometry(R * 0.46, scaleH, 12, 1, false, 0, Math.PI * 1.35), mats.body);
        shell.position.set(sh * R * 0.56, scaleH * 0.48, (sh === 0 ? 0 : R * 0.14));
        shell.rotation.z = sh * -0.18;
        shell.rotation.y = sh * 0.4;
        group.add(shell);
        var rib = new THREE.Mesh(new THREE.TorusGeometry(R * 0.44, 0.85, 5, 18, Math.PI), mats.ringGlow.clone());
        rib.position.set(shell.position.x, scaleH * 0.22, shell.position.z);
        rib.userData.phase = (sh + 1) * 1.2;
        group.add(rib);
        animatedRings.push(rib);
      }
      addGroundHaloAndBeacon(group, mats, R * 1.6, H);
    } else if (spec.type === "sail_skybridge") {
      // Chongqing Raffles City: 4 curved sails + illuminated horizontal Crystal skybridge
      [-1.5, -0.5, 0.5, 1.5].forEach(function (idx) {
        var th = H * (0.76 + (1.5 - Math.abs(idx)) * 0.12);
        var sail = new THREE.Mesh(new THREE.BoxGeometry(R * 0.22, th, R * 0.34), mats.body);
        sail.position.set(idx * R * 0.48, th * 0.5, 0);
        sail.rotation.z = -0.06;
        group.add(sail);
      });
      var crystal = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.15, R * 0.15, R * 1.95, 12), mats.trim);
      crystal.rotation.z = Math.PI / 2;
      crystal.position.y = H * 0.72;
      group.add(crystal);
      var crystalGlow = new THREE.Mesh(new THREE.BoxGeometry(R * 1.98, 4, R * 0.34), mats.ringGlow.clone());
      crystalGlow.position.y = H * 0.72;
      crystalGlow.userData.phase = 0.4;
      group.add(crystalGlow);
      animatedRings.push(crystalGlow);
      addGroundHaloAndBeacon(group, mats, R * 1.6, H);
    } else if (spec.type === "monument_arch") {
      // Monumental portal arch / cantilevered loop (Arc de Triomphe / CCTV / Gate of the Orient)
      var legW = R * 0.42;
      var l1 = new THREE.Mesh(new THREE.BoxGeometry(legW, H * 0.92, R * 0.56), mats.body);
      l1.position.set(-R * 0.54, H * 0.46, 0);
      var l2 = new THREE.Mesh(new THREE.BoxGeometry(legW, H * 0.92, R * 0.56), mats.body);
      l2.position.set(R * 0.54, H * 0.46, 0);
      var lintel = new THREE.Mesh(new THREE.BoxGeometry(R * 1.56, H * 0.26, R * 0.62), mats.trim);
      lintel.position.set(0, H * 0.87, 0);
      group.add(l1, l2, lintel);
      var archGlow = new THREE.Mesh(new THREE.BoxGeometry(R * 1.6, Math.max(2.5, H * 0.025), R * 0.66), mats.ringGlow.clone());
      archGlow.position.y = H * 0.75;
      archGlow.userData.phase = 0.7;
      group.add(archGlow);
      animatedRings.push(archGlow);
      addGroundHaloAndBeacon(group, mats, R * 1.6, H);
    } else if (spec.type === "supertree_grove") {
      // Singapore Gardens by the Bay luminous Supertrees
      [
        { x: 0, z: 0, h: H, r: R * 0.42 },
        { x: -R * 0.75, z: R * 0.35, h: H * 0.76, r: R * 0.32 },
        { x: R * 0.72, z: -R * 0.28, h: H * 0.82, r: R * 0.34 }
      ].forEach(function (tr, idx) {
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(tr.r * 0.24, tr.r * 0.38, tr.h * 0.84, 10), mats.body);
        trunk.position.set(tr.x, tr.h * 0.42, tr.z);
        var canopy = new THREE.Mesh(new THREE.CylinderGeometry(tr.r, tr.r * 0.24, tr.h * 0.22, 14), mats.trim);
        canopy.position.set(tr.x, tr.h * 0.88, tr.z);
        var haloRing = new THREE.Mesh(new THREE.TorusGeometry(tr.r * 0.98, 0.9, 6, 20), mats.ringGlow.clone());
        haloRing.rotation.x = Math.PI / 2;
        haloRing.position.set(tr.x, tr.h * 0.96, tr.z);
        haloRing.userData.phase = idx * 1.1;
        group.add(trunk, canopy, haloRing);
        animatedRings.push(haloRing);
      });
      addGroundHaloAndBeacon(group, mats, R * 1.6, H);
    } else if (spec.type === "crown_cathedral") {
      // Brasilia Cathedral: 16 sweeping hyperbolic ribs opening skyward
      for (var c = 0; c < 12; c++) {
        var ca = (c / 12) * Math.PI * 2;
        var cPts = [
          new THREE.Vector3(Math.cos(ca) * R, 0, Math.sin(ca) * R),
          new THREE.Vector3(Math.cos(ca) * R * 0.32, H * 0.55, Math.sin(ca) * R * 0.32),
          new THREE.Vector3(Math.cos(ca) * R * 0.62, H, Math.sin(ca) * R * 0.62)
        ];
        var rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cPts), 14, 1.4, 5, false), mats.trim);
        group.add(rib);
      }
      var glassCore = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.38, R * 0.82, H * 0.72, 16), mats.glass);
      glassCore.position.y = H * 0.36;
      group.add(glassCore);
      addGroundHaloAndBeacon(group, mats, R * 1.5, H);
    } else {
      // Generic refined cathedral spires (Sagrada Familia etc.)
      for (var sp = 0; sp < 4; sp++) {
        var sa = (sp / 4) * Math.PI * 2 + Math.PI / 4;
        var cone = new THREE.Mesh(new THREE.ConeGeometry(R * 0.24, H * 0.78, 8), mats.body);
        cone.position.set(Math.cos(sa) * R * 0.45, H * 0.39, Math.sin(sa) * R * 0.45);
        group.add(cone);
      }
      var centerSpire = new THREE.Mesh(new THREE.ConeGeometry(R * 0.32, H, 8), mats.trim);
      centerSpire.position.y = H * 0.5;
      group.add(centerSpire);
      addGroundHaloAndBeacon(group, mats, R * 1.5, H);
    }

    if (spec.rot) group.rotation.y = spec.rot;
    group.userData.animatedRings = animatedRings;
    group.userData.mats = mats;
    return group;
  }

  var realismTexPair = null;
  function getRealismLandmarkTextures() {
    if (realismTexPair) return realismTexPair;
    var cAlb = document.createElement("canvas");
    cAlb.width = 256; cAlb.height = 256;
    var ctx = cAlb.getContext("2d");

    var cEmi = document.createElement("canvas");
    cEmi.width = 256; cEmi.height = 256;
    var ectx = cEmi.getContext("2d");
    ectx.fillStyle = "#000000";
    ectx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = "#2c4256";
    ctx.fillRect(0, 0, 256, 256);
    var seed = 31337;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    var cols = 8, rows = 8;
    var cw = 256 / cols, rh = 256 / rows;
    for (var r = 0; r < rows; r++) {
      ctx.fillStyle = "#141d27";
      ctx.fillRect(0, r * rh, 256, 6);
      var isMechFloor = (r === 3 || r === 7);
      for (var c = 0; c < cols; c++) {
        var gx = c * cw + 2;
        var gy = r * rh + 6;
        var gw = cw - 4;
        var gh = rh - 8;
        var t = rnd();
        ctx.fillStyle = t < 0.34 ? "#2a445d" : t < 0.68 ? "#375674" : "#223a52";
        ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = "rgba(180, 215, 245, 0.16)";
        ctx.fillRect(gx, gy, gw, gh * 0.38);
        ctx.fillStyle = "rgba(8, 14, 22, 0.50)";
        ctx.fillRect(gx + 1, gy + gh * 0.44, gw - 2, gh * 0.50);
        if (!isMechFloor && rnd() < 0.30) {
          var lPick = rnd();
          ectx.fillStyle = lPick < 0.38 ? "#ffbe5e" : lPick < 0.72 ? "#ffe9c4" : "#a8d8ff";
          ectx.fillRect(gx + 1, gy + 1, gw - 2, gh - 2);
        }
      }
    }
    ctx.fillStyle = "#6c7f92";
    for (var mc = 0; mc <= cols; mc++) {
      ctx.fillRect(Math.min(254, mc * cw), 0, 2, 256);
    }

    var mapTex = new THREE.CanvasTexture(cAlb);
    mapTex.encoding = THREE.sRGBEncoding;
    mapTex.wrapS = THREE.RepeatWrapping;
    mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(3, 10);
    mapTex.needsUpdate = true;

    var emiTex = new THREE.CanvasTexture(cEmi);
    emiTex.encoding = THREE.sRGBEncoding;
    emiTex.wrapS = THREE.RepeatWrapping;
    emiTex.wrapT = THREE.RepeatWrapping;
    emiTex.repeat.set(3, 10);
    emiTex.needsUpdate = true;

    realismTexPair = { map: mapTex, emissiveMap: emiTex };
    return realismTexPair;
  }

  function createRealismLandmarkGroup(spec) {
    var group = buildSculpture(spec, true);
    var mats = group.userData.mats || {};
    var tex = getRealismLandmarkTextures();
    if (mats.body) {
      mats.body.map = tex.map;
      mats.body.emissiveMap = tex.emissiveMap;
      mats.body.color.setHex(0x88a0b6);
      mats.body.emissive.setHex(0xffffff);
      mats.body.roughness = 0.26;
      mats.body.metalness = 0.56;
      mats.body.emissiveIntensity = 0.0;
      mats.body.needsUpdate = true;
    }
    if (mats.trim) {
      mats.trim.color.setHex(0x4b5c6e);
      mats.trim.roughness = 0.34;
      mats.trim.metalness = 0.78;
      mats.trim.emissiveIntensity = 0.0;
    }
    if (mats.glass) {
      mats.glass.map = tex.map;
      mats.glass.color.setHex(0x28435e);
      mats.glass.roughness = 0.16;
      mats.glass.metalness = 0.70;
      mats.glass.opacity = 0.92;
      mats.glass.emissiveIntensity = 0.0;
      mats.glass.needsUpdate = true;
    }
    group.traverse(function (obj) {
      if (obj.isMesh) {
        var isHalo = mats.haloMat && obj.material === mats.haloMat;
        var isGlow = obj.material && obj.material.isMeshBasicMaterial;
        obj.castShadow = !isHalo && !isGlow;
        obj.receiveShadow = !isHalo && !isGlow;
        if (isHalo) {
          obj.userData.isRealismHalo = true;
          obj.visible = false;
        }
      }
      if (obj.isSprite) {
        obj.userData.isBeacon = true;
        obj.visible = false;
      }
    });
    return group;
  }

  function updateRealismLandmarkLighting(group, nightFactor, nowSec) {
    if (!group) return;
    var nf = Math.max(0, Math.min(1, nightFactor || 0));
    var n = nf <= 0.08 ? 0 : (nf - 0.08) / 0.92;
    var mats = group.userData.mats || {};
    if (mats.body) mats.body.emissiveIntensity = n * 0.44;
    if (mats.trim) mats.trim.emissiveIntensity = n * 0.62;
    if (mats.glass) mats.glass.emissiveIntensity = n * 0.28;
    if (mats.haloMat) {
      mats.haloMat.opacity = nf > 0.25 ? (nf - 0.25) * 0.50 : 0;
    }
    if (mats.beaconMat) {
      mats.beaconMat.opacity = nf > 0.15 ? (nf - 0.15) * 0.85 : 0;
    }

    var rings = group.userData.animatedRings || [];
    for (var r = 0; r < rings.length; r++) {
      var ring = rings[r];
      ring.visible = nf > 0.22;
      if (ring.visible && ring.material && typeof ring.material.opacity === "number") {
        var wave = 0.5 + 0.5 * Math.sin(nowSec * 1.45 - (ring.userData.phase || 0));
        ring.material.opacity = (0.18 + nf * 0.44) + wave * (0.12 + nf * 0.28);
      }
    }
    group.children.forEach(function (ch) {
      if (ch.userData && ch.userData.isRealismHalo) {
        ch.visible = nf > 0.25;
      }
      if (ch.userData && ch.userData.isBeacon) {
        ch.visible = nf > 0.20;
        if (ch.visible) {
          var pulse = 0.86 + 0.26 * Math.sin(nowSec * 2.2);
          var bs = (ch.userData.baseScale || 24) * pulse;
          ch.scale.set(bs, bs, 1);
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     MapLibre GL CustomLayer Factory (Shared Single Renderer, Meter-Precision)
     ------------------------------------------------------------------------ */
  function createCustomLayer(getState) {
    var renderer = null;
    var camera = null;
    var mapRef = null;
    var sceneCache = {}; // key: id + "_" + theme -> { scene, group, mc, scale }
    var lastFrameAt = 0;

    function getOrCreateEntry(spec, isDark) {
      var key = spec.id + "_" + (isDark ? "dark" : "light");
      if (sceneCache[key]) return sceneCache[key];

      var scene = new THREE.Scene();
      var amb = new THREE.AmbientLight(isDark ? 0x6a7892 : 0xffffff, isDark ? 1.15 : 0.92);
      var keyLight = new THREE.DirectionalLight(isDark ? 0xffe2b4 : 0xfff8ec, isDark ? 1.65 : 1.05);
      keyLight.position.set(160, 320, 180);
      var rimLight = new THREE.DirectionalLight(isDark ? 0x7cb8e8 : 0xd8e6f6, isDark ? 0.95 : 0.48);
      rimLight.position.set(-180, 140, -160);
      scene.add(amb, keyLight, rimLight);

      var group = buildSculpture(spec, isDark);
      scene.add(group);

      var mc = maplibregl.MercatorCoordinate.fromLngLat([spec.lng, spec.lat], 0);
      var scale = mc.meterInMercatorCoordinateUnits();
      var rotX = new THREE.Matrix4().makeRotationX(Math.PI / 2);
      var modelMatrix = new THREE.Matrix4()
        .makeTranslation(mc.x, mc.y, mc.z)
        .scale(new THREE.Vector3(scale, -scale, scale))
        .multiply(rotX);

      var entry = { scene: scene, group: group, modelMatrix: modelMatrix, spec: spec };
      sceneCache[key] = entry;
      return entry;
    }

    function haversineKm(lng1, lat1, lng2, lat2) {
      var r = Math.PI / 180;
      var dLat = (lat2 - lat1) * r;
      var dLng = (lng2 - lng1) * r;
      var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return 12742 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    return {
      id: "parametric-landmarks-3d",
      type: "custom",
      renderingMode: "3d",

      onAdd: function (map, gl) {
        mapRef = map;
        if (typeof THREE === "undefined") return;
        var prevFb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
        var prevVp = gl.getParameter(gl.VIEWPORT);
        camera = new THREE.Camera();
        renderer = new THREE.WebGLRenderer({
          canvas: map.getCanvas(),
          context: gl,
          antialias: true
        });
        renderer.autoClear = false;
        renderer.resetState();
        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFb);
        if (prevVp && prevVp.length === 4) {
          gl.viewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3]);
        }
      },

      render: function (gl, matrix) {
        if (!renderer || !camera || !mapRef || typeof THREE === "undefined") return;
        var st = getState();
        if (!st || !st.is3D || st.dioramaActive) return;
        var z = mapRef.getZoom();
        if (z < 11.8) return;

        var center = mapRef.getCenter();
        var visible = [];
        for (var i = 0; i < LANDMARKS.length; i++) {
          var lm = LANDMARKS[i];
          if (Math.abs(lm.lat - center.lat) < 0.22 && Math.abs(lm.lng - center.lng) < 0.28) {
            if (haversineKm(center.lng, center.lat, lm.lng, lm.lat) <= 16) {
              visible.push(lm);
            }
          }
        }
        if (!visible.length) return;

        var isDark = st.theme === "dark";
        var now = performance.now() * 0.001;
        var mProj = new THREE.Matrix4().fromArray(matrix);

        renderer.resetState();

        for (var v = 0; v < visible.length; v++) {
          var entry = getOrCreateEntry(visible[v], isDark);

          // Gentle architectural breathing facade illumination & beacon shimmer
          var rings = entry.group.userData.animatedRings || [];
          for (var r = 0; r < rings.length; r++) {
            var ring = rings[r];
            if (ring.material && typeof ring.material.opacity === "number") {
              var wave = 0.5 + 0.5 * Math.sin(now * 1.45 - (ring.userData.phase || 0));
              ring.material.opacity = isDark ? (0.52 + wave * 0.46) : (0.28 + wave * 0.18);
            }
          }
          entry.group.children.forEach(function (ch) {
            if (ch.userData && ch.userData.isBeacon) {
              var pulse = 0.86 + 0.28 * Math.sin(now * 2.2);
              var bs = (ch.userData.baseScale || 24) * pulse;
              ch.scale.set(bs, bs, 1);
            }
          });

          camera.projectionMatrix = mProj.clone().multiply(entry.modelMatrix);
          renderer.render(entry.scene, camera);
        }

        // Gentle ~24fps animation tick only when a 3D landmark is on screen
        if (now - lastFrameAt > 0.04) {
          lastFrameAt = now;
          mapRef.triggerRepaint();
        }
      }
    };
  }

  function buildGlowGeoJson() {
    return {
      type: "FeatureCollection",
      features: LANDMARKS.map(function (lm) {
        return {
          type: "Feature",
          properties: {
            id: lm.id,
            name: lm.name,
            height: lm.height
          },
          geometry: {
            type: "Point",
            coordinates: [lm.lng, lm.lat]
          }
        };
      })
    };
  }

  function suppressGenericOsmAtLandmarks(map) {
    if (!map || !map.getLayer("building-3d")) return;
    if (map.getZoom() < 12.2) return;
    var center = map.getCenter();
    var w = map.getCanvas().clientWidth || window.innerWidth;
    var h = map.getCanvas().clientHeight || window.innerHeight;

    for (var i = 0; i < LANDMARKS.length; i++) {
      var lm = LANDMARKS[i];
      // Only suppress isolated supertall tower cylinders (>= 100m); low/mid buildings share merged tile MultiPolygons in CARTO
      if (lm.height < 100) continue;
      if (Math.abs(lm.lat - center.lat) > 0.12 || Math.abs(lm.lng - center.lng) > 0.14) continue;
      var pt = map.project([lm.lng, lm.lat]);
      if (pt.x < -80 || pt.x > w + 80 || pt.y < -80 || pt.y > h + 80) continue;

      var pad = Math.max(8, Math.min(22, Math.round(lm.radius * 0.35)));
      var box = [
        [pt.x - pad, pt.y - pad],
        [pt.x + pad, pt.y + pad]
      ];
      var feats = [];
      try {
        feats = map.queryRenderedFeatures(box, { layers: ["building-3d", "building-footprint"] }) || [];
      } catch (_) {}

      for (var j = 0; j < feats.length; j++) {
        var f = feats[j];
        if (!f || typeof f.id !== "number" || f.id <= 10) continue;
        var props = f.properties || {};
        var fh = Number(props.render_height || props.height || 0);
        // Require genuinely tall isolated tower polygon (>= 65m) so surrounding low/mid city buildings never flatten
        if (fh < 65) continue;
        try {
          map.setFeatureState(
            { source: "openmaptiles", sourceLayer: "building", id: f.id },
            { hideLandmarkOsm: true }
          );
        } catch (_) {}
      }
    }
  }

  return {
    LANDMARKS: LANDMARKS,
    buildSculpture: buildSculpture,
    createRealismLandmarkGroup: createRealismLandmarkGroup,
    updateRealismLandmarkLighting: updateRealismLandmarkLighting,
    createCustomLayer: createCustomLayer,
    buildGlowGeoJson: buildGlowGeoJson,
    suppressGenericOsmAtLandmarks: suppressGenericOsmAtLandmarks
  };
})();
