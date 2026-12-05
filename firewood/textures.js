(function () {
  'use strict';

  /**
   * Photo-to-PBR Texture Pipeline + 14-Item Timber & Meme/Hard-Object Material Catalog.
   * Loads 7 seamless 1024px photographic PNGs, extracts Sobel tangent-space RGB normalMaps
   * and calibrated roughnessMaps, and supports species-tinted photo derivation + custom
   * procedural meme materials (watermelon, swiss cheese, glacial crystal, obsidian, nokia 3310, 24k gold).
   */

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

  function hash2(ix, iy, seed) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function valueNoise2D(x, y, seed, periodX, periodY) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smoothstep(x - x0);
    const fy = smoothstep(y - y0);

    const wrapX = (i) => (periodX ? ((i % periodX) + periodX) % periodX : i);
    const wrapY = (i) => (periodY ? ((i % periodY) + periodY) % periodY : i);

    const ix0 = wrapX(x0);
    const ix1 = wrapX(x0 + 1);
    const iy0 = wrapY(y0);
    const iy1 = wrapY(y0 + 1);

    const n00 = hash2(ix0, iy0, seed);
    const n10 = hash2(ix1, iy0, seed);
    const n01 = hash2(ix0, iy1, seed);
    const n11 = hash2(ix1, iy1, seed);

    return lerp(lerp(n00, n10, fx), lerp(n01, n11, fx), fy);
  }

  function fbmTileable(u, v, freqX, freqY, octaves, seed) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let fx = freqX;
    let fy = freqY;
    for (let o = 0; o < octaves; o++) {
      sum += amp * valueNoise2D(u * fx, v * fy, seed + o * 97, fx, fy);
      norm += amp;
      amp *= 0.5;
      fx *= 2;
      fy *= 2;
    }
    return sum / norm;
  }

  function ridgedFbmTileable(u, v, freqX, freqY, octaves, seed) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let fx = freqX;
    let fy = freqY;
    for (let o = 0; o < octaves; o++) {
      const n = valueNoise2D(u * fx, v * fy, seed + o * 113, fx, fy);
      const r = 1.0 - Math.abs(2.0 * n - 1.0);
      sum += amp * r * r;
      norm += amp;
      amp *= 0.5;
      fx *= 2;
      fy *= 2;
    }
    return sum / norm;
  }

  function fbm2D(x, y, octaves, seed) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let freq = 1;
    for (let o = 0; o < octaves; o++) {
      sum += amp * valueNoise2D(x * freq, y * freq, seed + o * 131, 0, 0);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }

  function makeCanvas(size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    return { canvas, ctx, img: ctx.createImageData(size, size) };
  }

  function toTexture(canvas, options) {
    const opts = options || {};
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = opts.wrapS || THREE.RepeatWrapping;
    tex.wrapT = opts.wrapT || THREE.RepeatWrapping;
    if (opts.repeatX || opts.repeatY) {
      tex.repeat.set(opts.repeatX || 1, opts.repeatY || 1);
    }
    if (opts.srgb) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.anisotropy = opts.anisotropy || 8;
    tex.needsUpdate = true;
    return tex;
  }

  function heightToNormalTexture(heightBuf, size, strength, opts) {
    const nCanvas = makeCanvas(size);
    const out = nCanvas.img.data;
    const wrap = !(opts && opts.wrap === false);

    function sample(x, y) {
      let sx = x;
      let sy = y;
      if (wrap) {
        sx = ((sx % size) + size) % size;
        sy = ((sy % size) + size) % size;
      } else {
        sx = clamp(sx, 0, size - 1);
        sy = clamp(sy, 0, size - 1);
      }
      return heightBuf[sy * size + sx];
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

        let nx = -dX * strength;
        let ny = -dY * strength;
        let nz = 1.0;
        const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        const idx = (y * size + x) * 4;
        out[idx] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
        out[idx + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255);
        out[idx + 2] = clamp(Math.round((nz * 0.5 + 0.5) * 255), 0, 255);
        out[idx + 3] = 255;
      }
    }

    nCanvas.ctx.putImageData(nCanvas.img, 0, 0);
    return toTexture(nCanvas.canvas, Object.assign({ srgb: false }, opts || {}));
  }

  function roughArrayToTexture(roughBuf, size, opts) {
    const rCanvas = makeCanvas(size);
    const out = rCanvas.img.data;
    for (let i = 0; i < size * size; i++) {
      const v = clamp(Math.round(roughBuf[i] * 255), 0, 255);
      const idx = i * 4;
      out[idx] = v;
      out[idx + 1] = v;
      out[idx + 2] = v;
      out[idx + 3] = 255;
    }
    rCanvas.ctx.putImageData(rCanvas.img, 0, 0);
    return toTexture(rCanvas.canvas, Object.assign({ srgb: false }, opts || {}));
  }

  /**
   * Extracts crisp PBR albedo, Sobel tangent-space normalMap, and roughnessMap
   * from a photographic HTMLImageElement, with optional grading for wood species tinting.
   */
  function buildPBRFromImage(img, size, opts) {
    const o = opts || {};
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const nSize = o.normalSize || Math.min(512, size);

    // Optional tint / grading on diffuse pixels
    if (o.tintRgb || o.brightness || o.saturation !== undefined) {
      const tint = o.tintRgb || [255, 255, 255];
      const bright = o.brightness !== undefined ? o.brightness : 1.0;
      const sat = o.saturation !== undefined ? o.saturation : 1.0;
      const tr = tint[0] / 255;
      const tg = tint[1] / 255;
      const tb = tint[2] / 255;

      for (let i = 0; i < data.length; i += 4) {
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = lerp(lum, r, sat) * tr * bright;
        g = lerp(lum, g, sat) * tg * bright;
        b = lerp(lum, b, sat) * tb * bright;
        data[i] = clamp(r, 0, 255);
        data[i + 1] = clamp(g, 0, 255);
        data[i + 2] = clamp(b, 0, 255);
      }
      ctx.putImageData(imgData, 0, 0);
    }

    // Downsample onto nSize canvas for fast, clean normal & roughness extraction
    const nc = document.createElement('canvas');
    nc.width = nSize;
    nc.height = nSize;
    const nctx = nc.getContext('2d');
    nctx.drawImage(c, 0, 0, nSize, nSize);
    const nData = nctx.getImageData(0, 0, nSize, nSize).data;

    const heightBuf = new Float32Array(nSize * nSize);
    const roughBuf = new Float32Array(nSize * nSize);
    const minR = o.minRough !== undefined ? o.minRough : 0.62;
    const maxR = o.maxRough !== undefined ? o.maxRough : 0.96;
    const invertRough = o.invertRough !== false;

    for (let i = 0; i < nSize * nSize; i++) {
      const idx = i * 4;
      const lum = (0.299 * nData[idx] + 0.587 * nData[idx + 1] + 0.114 * nData[idx + 2]) / 255;
      heightBuf[i] = lum;
      roughBuf[i] = lerp(minR, maxR, invertRough ? 1 - lum : lum);
    }

    const wrapOpts = {
      wrapS: o.wrapS || THREE.RepeatWrapping,
      wrapT: o.wrapT || THREE.RepeatWrapping,
      wrap: o.wrap !== false,
      repeatX: o.repeatX,
      repeatY: o.repeatY
    };

    return {
      diff: toTexture(c, Object.assign({ srgb: true }, wrapOpts)),
      normal: heightToNormalTexture(heightBuf, nSize, o.normalStrength || 2.2, wrapOpts),
      rough: roughArrayToTexture(roughBuf, nSize, wrapOpts)
    };
  }

  /**
   * 17-Item Timber & Bold Non-Cylindrical Object Catalog (~70% real woods, ~30% wild shapes & materials).
   */
  const SPECIES_CONFIG = {
    oak: {
      name: '橡木原木',
      shape: 'round',
      shapeLabel: '圆木',
      height: 0.44,
      radius: 0.21,
      mult: 1.0,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood',
      chipTint: [224, 194, 148],
      emissiveHex: 0x000000
    },
    birch: {
      name: '东北白桦',
      shape: 'round',
      shapeLabel: '圆木',
      height: 0.44,
      radius: 0.20,
      mult: 1.3,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood_light',
      chipTint: [242, 226, 194],
      emissiveHex: 0x000000
    },
    pine: {
      name: '苍翠老松',
      shape: 'round',
      shapeLabel: '圆木',
      height: 0.45,
      radius: 0.21,
      mult: 1.5,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood_resin',
      chipTint: [236, 198, 134],
      emissiveHex: 0x000000
    },
    timber_beam: {
      name: '百年老房梁方木',
      shape: 'square_beam',
      shapeLabel: '方木',
      smoothOuter: true,
      height: 0.42,
      radius: 0.21,
      mult: 1.9,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood_heavy',
      chipTint: [164, 122, 82],
      emissiveHex: 0x000000
    },
    cedar: {
      name: '芳香红雪松',
      shape: 'round',
      shapeLabel: '圆木',
      height: 0.44,
      radius: 0.21,
      mult: 1.8,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood',
      chipTint: [212, 138, 92],
      emissiveHex: 0x000000
    },
    walnut: {
      name: '黑胡桃木',
      shape: 'round',
      shapeLabel: '圆木',
      height: 0.44,
      radius: 0.21,
      mult: 2.2,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood_heavy',
      chipTint: [148, 102, 72],
      emissiveHex: 0x000000
    },
    sakura: {
      name: '绯红樱木',
      shape: 'round',
      shapeLabel: '圆木',
      height: 0.43,
      radius: 0.20,
      mult: 2.5,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood_light',
      chipTint: [244, 186, 198],
      emissiveHex: 0x080203
    },
    bamboo: {
      name: '六棱翡翠青竹',
      shape: 'hex_prism',
      shapeLabel: '六棱柱',
      smoothOuter: true,
      height: 0.48,
      radius: 0.20,
      mult: 2.3,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'bamboo',
      chipTint: [226, 232, 174],
      emissiveHex: 0x000000
    },
    golden: {
      name: '帝王金丝楠',
      shape: 'round',
      shapeLabel: '圆木',
      height: 0.45,
      radius: 0.22,
      mult: 3.6,
      category: 'wood',
      hardness: 1,
      requiredTier: 1,
      soundType: 'wood_heavy',
      chipTint: [246, 206, 106],
      emissiveHex: 0x1c1102
    },
    tofu: {
      name: '白嫩农家老豆腐',
      shape: 'tofu_cube',
      shapeLabel: '嫩方体',
      smoothOuter: true,
      flatInner: true,
      height: 0.30,
      radius: 0.22,
      mult: 2.0,
      category: 'special',
      hardness: 1,
      requiredTier: 1,
      soundType: 'tofu',
      chipTint: [248, 244, 232],
      emissiveHex: 0x060504
    },
    watermelon: {
      name: '保熟冰镇大西瓜',
      shape: 'ribbed_melon',
      shapeLabel: '瓜果',
      smoothOuter: true,
      flatInner: true,
      height: 0.38,
      radius: 0.22,
      mult: 2.6,
      category: 'special',
      hardness: 1,
      requiredTier: 1,
      soundType: 'juicy',
      chipTint: [228, 58, 64],
      emissiveHex: 0x100202
    },
    cheese: {
      name: '三角瑞士大奶酪',
      shape: 'triangle_wedge',
      shapeLabel: '三角楔',
      smoothOuter: true,
      flatInner: true,
      height: 0.30,
      radius: 0.23,
      mult: 2.8,
      category: 'special',
      hardness: 1,
      requiredTier: 1,
      soundType: 'cheese',
      chipTint: [248, 212, 92],
      emissiveHex: 0x0e0a00
    },
    red_brick: {
      name: '工地烧结红砖',
      shape: 'brick_rect',
      shapeLabel: '红砖',
      smoothOuter: true,
      height: 0.28,
      radius: 0.22,
      mult: 3.2,
      category: 'special',
      hardness: 2,
      requiredTier: 2,
      soundType: 'brick',
      chipTint: [190, 82, 58],
      emissiveHex: 0x0a0302
    },
    crystal: {
      name: '六棱冰川晶柱',
      shape: 'hex_prism',
      shapeLabel: '六棱晶',
      smoothOuter: true,
      flatInner: true,
      height: 0.46,
      radius: 0.20,
      mult: 4.2,
      category: 'special',
      hardness: 1,
      requiredTier: 1,
      soundType: 'ice',
      chipTint: [174, 238, 255],
      emissiveHex: 0x103648
    },
    obsidian: {
      name: '玄武黑曜石棱柱',
      shape: 'jagged_basalt',
      shapeLabel: '玄武柱',
      smoothOuter: true,
      height: 0.44,
      radius: 0.21,
      mult: 5.5,
      category: 'special',
      hardness: 2,
      requiredTier: 3,
      soundType: 'obsidian',
      chipTint: [110, 64, 152],
      emissiveHex: 0x160824
    },
    nokia: {
      name: '诺基亚 3310 砖机',
      shape: 'phone_rect',
      shapeLabel: '砖头机',
      smoothOuter: true,
      flatInner: true,
      height: 0.23,
      radius: 0.22,
      mult: 6.8,
      category: 'special',
      hardness: 2,
      requiredTier: 4,
      soundType: 'metal_retro',
      chipTint: [92, 148, 128],
      emissiveHex: 0x04120c
    },
    goldbar: {
      name: '24K 黄金储备金砖',
      shape: 'gold_ingot',
      shapeLabel: '金砖',
      smoothOuter: true,
      flatInner: true,
      height: 0.25,
      radius: 0.22,
      mult: 8.5,
      category: 'special',
      hardness: 2,
      requiredTier: 2,
      soundType: 'gold_bell',
      chipTint: [255, 216, 82],
      emissiveHex: 0x1a1200
    }
  };

  function generateProceduralBark(opts, seed, size) {
    const diff = makeCanvas(size);
    const dData = diff.img.data;
    const heightBuf = new Float32Array(size * size);
    const roughBuf = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;

        if (opts.isBirch) {
          const paper = fbmTileable(u, v, 10, 18, 4, seed);
          const finePaper = fbmTileable(u, v, 40, 80, 3, seed + 13);
          const dashNoise = fbmTileable(u, v, 8, 64, 3, seed + 17);
          const dash = clamp((dashNoise - 0.60) * 5.2, 0, 1);
          const peel = clamp((fbmTileable(u, v, 12, 10, 3, seed + 51) - 0.65) * 4.2, 0, 1);

          let r = lerp(220, 246, paper * 0.75 + finePaper * 0.25);
          let g = lerp(214, 242, paper * 0.75 + finePaper * 0.25);
          let b = lerp(202, 234, paper * 0.75 + finePaper * 0.25);
          r = lerp(r, 184, peel * 0.65);
          g = lerp(g, 152, peel * 0.65);
          b = lerp(b, 104, peel * 0.65);
          r = lerp(r, 40, dash);
          g = lerp(g, 35, dash);
          b = lerp(b, 31, dash);

          dData[idx] = clamp(r, 0, 255);
          dData[idx + 1] = clamp(g, 0, 255);
          dData[idx + 2] = clamp(b, 0, 255);
          dData[idx + 3] = 255;
          heightBuf[pIdx] = clamp(0.75 + finePaper * 0.2 - dash * 0.62 - peel * 0.12, 0, 1);
          roughBuf[pIdx] = clamp(0.76 + dash * 0.2, 0.55, 0.98);
          continue;
        }

        const warp = (fbmTileable(u, v, 6, 4, 3, seed + 3) - 0.5) * 0.085;
        const uw = ((u + warp) % 1 + 1) % 1;
        const ridge = ridgedFbmTileable(uw, v, 28, 4, 4, seed + 11);
        const fine = fbmTileable(u, v, 120, 36, 2, seed + 73);
        const crevice = Math.pow(clamp((0.50 - ridge) * 2.8, 0, 1), 1.3);
        const top = clamp((ridge - 0.36) * 1.85, 0, 1);

        let r = lerp(opts.base[0], opts.hi[0], top * 0.72 + fine * 0.28);
        let g = lerp(opts.base[1], opts.hi[1], top * 0.72 + fine * 0.28);
        let b = lerp(opts.base[2], opts.hi[2], top * 0.72 + fine * 0.28);
        r = lerp(r, opts.crevice[0], crevice);
        g = lerp(g, opts.crevice[1], crevice);
        b = lerp(b, opts.crevice[2], crevice);

        dData[idx] = clamp(r, 0, 255);
        dData[idx + 1] = clamp(g, 0, 255);
        dData[idx + 2] = clamp(b, 0, 255);
        dData[idx + 3] = 255;
        heightBuf[pIdx] = clamp(ridge - crevice * 0.58, 0, 1);
        roughBuf[pIdx] = clamp(0.84 + crevice * 0.14, 0.68, 0.99);
      }
    }

    diff.ctx.putImageData(diff.img, 0, 0);
    return {
      diff: toTexture(diff.canvas, { srgb: true }),
      normal: heightToNormalTexture(heightBuf, size, 3.4, { wrap: true }),
      rough: roughArrayToTexture(roughBuf, size, { wrap: true })
    };
  }

  function generateBambooSet(size) {
    const bark = makeCanvas(size);
    const bData = bark.img.data;
    const bHeight = new Float32Array(size * size);
    const bRough = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      // Two horizontal bamboo ring nodes
      const n1 = Math.exp(-Math.pow((v - 0.32) / 0.024, 2));
      const n2 = Math.exp(-Math.pow((v - 0.76) / 0.024, 2));
      const nodeRing = Math.max(n1, n2);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;
        const streak = fbmTileable(u, v, 80, 4, 3, 2101);
        let r = lerp(52, 86, streak) - nodeRing * 28;
        let g = lerp(118, 158, streak) - nodeRing * 32;
        let b = lerp(40, 62, streak) - nodeRing * 18;
        bData[idx] = clamp(r, 0, 255);
        bData[idx + 1] = clamp(g, 0, 255);
        bData[idx + 2] = clamp(b, 0, 255);
        bData[idx + 3] = 255;
        bHeight[pIdx] = clamp(0.6 + streak * 0.16 + nodeRing * 0.35, 0, 1);
        bRough[pIdx] = clamp(0.36 + nodeRing * 0.38, 0.30, 0.85);
      }
    }
    bark.ctx.putImageData(bark.img, 0, 0);

    // Pale bamboo end-grain & inner fibers
    const inner = makeCanvas(size);
    const iData = inner.img.data;
    const iHeight = new Float32Array(size * size);
    const iRough = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;
        const fib = ridgedFbmTileable(u, v, 96, 6, 3, 2207);
        iData[idx] = clamp(lerp(202, 236, fib), 0, 255);
        iData[idx + 1] = clamp(lerp(204, 232, fib), 0, 255);
        iData[idx + 2] = clamp(lerp(152, 184, fib), 0, 255);
        iData[idx + 3] = 255;
        iHeight[pIdx] = fib;
        iRough[pIdx] = 0.65;
      }
    }
    inner.ctx.putImageData(inner.img, 0, 0);

    const top = makeCanvas(size);
    const tCtx = top.ctx;
    tCtx.fillStyle = '#dfe0a8';
    tCtx.fillRect(0, 0, size, size);
    tCtx.strokeStyle = '#3c7e2e';
    tCtx.lineWidth = size * 0.08;
    tCtx.beginPath();
    tCtx.arc(size * 0.5, size * 0.5, size * 0.45, 0, Math.PI * 2);
    tCtx.stroke();
    tCtx.fillStyle = '#c8c488';
    tCtx.beginPath();
    tCtx.arc(size * 0.5, size * 0.5, size * 0.14, 0, Math.PI * 2);
    tCtx.fill();

    return [
      new THREE.MeshStandardMaterial({
        map: toTexture(bark.canvas, { srgb: true }),
        normalMap: heightToNormalTexture(bHeight, size, 2.2, { wrap: true }),
        roughnessMap: roughArrayToTexture(bRough, size, { wrap: true }),
        roughness: 1.0,
        vertexColors: true,
        envMapIntensity: 0.75
      }),
      new THREE.MeshStandardMaterial({
        map: toTexture(top.canvas, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
        roughness: 0.72,
        vertexColors: true
      }),
      new THREE.MeshStandardMaterial({
        map: toTexture(inner.canvas, { srgb: true }),
        normalMap: heightToNormalTexture(iHeight, size, 1.8, { wrap: true }),
        roughnessMap: roughArrayToTexture(iRough, size, { wrap: true }),
        roughness: 1.0,
        vertexColors: true
      })
    ];
  }

  function generateWatermelonSet(size) {
    // Classic dark-green wavy striped watermelon rind
    const bark = makeCanvas(size);
    const bData = bark.img.data;
    const bHeight = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;
        const wave = Math.sin(u * Math.PI * 16 + Math.sin(v * Math.PI * 10) * 1.1 + (fbmTileable(u, v, 8, 8, 2, 3101) - 0.5) * 1.6);
        const stripe = smoothstep(clamp((wave + 0.25) * 1.8, 0, 1));
        const sheen = fbmTileable(u, v, 24, 24, 2, 3119);
        bData[idx] = clamp(lerp(24, 72, stripe) + sheen * 14, 0, 255);
        bData[idx + 1] = clamp(lerp(72, 146, stripe) + sheen * 18, 0, 255);
        bData[idx + 2] = clamp(lerp(26, 48, stripe) + sheen * 10, 0, 255);
        bData[idx + 3] = 255;
        bHeight[pIdx] = 0.6 + sheen * 0.2 + stripe * 0.15;
      }
    }
    bark.ctx.putImageData(bark.img, 0, 0);

    // Juicy crimson watermelon interior & top flesh with white rind + black seeds
    const flesh = makeCanvas(size);
    const ctx = flesh.ctx;
    ctx.fillStyle = '#e0363e';
    ctx.fillRect(0, 0, size, size);
    const fImg = ctx.getImageData(0, 0, size, size);
    const fData = fImg.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const idx = (y * size + x) * 4;
        const gran = fbmTileable(u, v, 36, 36, 3, 3209);
        fData[idx] = clamp(210 + gran * 42, 0, 255);
        fData[idx + 1] = clamp(42 + gran * 28, 0, 255);
        fData[idx + 2] = clamp(48 + gran * 24, 0, 255);
      }
    }
    ctx.putImageData(fImg, 0, 0);

    // Draw dark teardrop seeds
    const rng = mulberry32(3301);
    ctx.fillStyle = '#1f1614';
    for (let s = 0; s < 32; s++) {
      const sx = (0.12 + rng() * 0.76) * size;
      const sy = (0.12 + rng() * 0.76) * size;
      const ang = rng() * Math.PI * 2;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.012, size * 0.022, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const top = makeCanvas(size);
    const tCtx = top.ctx;
    tCtx.drawImage(flesh.canvas, 0, 0);
    tCtx.strokeStyle = '#d9ecd0';
    tCtx.lineWidth = size * 0.065;
    tCtx.beginPath();
    tCtx.arc(size * 0.5, size * 0.5, size * 0.45, 0, Math.PI * 2);
    tCtx.stroke();
    tCtx.strokeStyle = '#255c24';
    tCtx.lineWidth = size * 0.03;
    tCtx.beginPath();
    tCtx.arc(size * 0.5, size * 0.5, size * 0.485, 0, Math.PI * 2);
    tCtx.stroke();

    return [
      new THREE.MeshStandardMaterial({
        map: toTexture(bark.canvas, { srgb: true }),
        normalMap: heightToNormalTexture(bHeight, size, 1.2, { wrap: true }),
        roughness: 0.28,
        metalness: 0.04,
        vertexColors: true,
        envMapIntensity: 0.9
      }),
      new THREE.MeshStandardMaterial({
        map: toTexture(top.canvas, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
        roughness: 0.22,
        vertexColors: true,
        envMapIntensity: 0.9
      }),
      new THREE.MeshStandardMaterial({
        map: toTexture(flesh.canvas, { srgb: true }),
        roughness: 0.18,
        metalness: 0.02,
        vertexColors: true,
        envMapIntensity: 1.0
      })
    ];
  }

  function generateSwissCheeseSet(size) {
    const rind = makeCanvas(size);
    const rCtx = rind.ctx;
    rCtx.fillStyle = '#c88924';
    rCtx.fillRect(0, 0, size, size);

    const cheese = makeCanvas(size);
    const cCtx = cheese.ctx;
    cCtx.fillStyle = '#efd068';
    cCtx.fillRect(0, 0, size, size);

    const hBuf = new Float32Array(size * size);
    for (let i = 0; i < hBuf.length; i++) hBuf[i] = 0.85;

    const rng = mulberry32(4109);
    const holes = [];
    for (let i = 0; i < 36; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rad = (0.022 + rng() * 0.052) * size;
      holes.push({ cx, cy, rad });
      const grad = cCtx.createRadialGradient(cx - rad * 0.2, cy - rad * 0.2, rad * 0.1, cx, cy, rad);
      grad.addColorStop(0, '#b9831e');
      grad.addColorStop(0.75, '#d59f30');
      grad.addColorStop(1, 'rgba(239, 208, 104, 0)');
      cCtx.fillStyle = grad;
      cCtx.beginPath();
      cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      cCtx.fill();
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let h = 0.85;
        for (let k = 0; k < holes.length; k++) {
          const hl = holes[k];
          const d = Math.hypot(x - hl.cx, y - hl.cy);
          if (d < hl.rad) {
            const depth = Math.cos((d / hl.rad) * Math.PI * 0.5);
            h = Math.min(h, 0.85 - depth * 0.65);
          }
        }
        hBuf[y * size + x] = h;
      }
    }

    const innerTex = toTexture(cheese.canvas, { srgb: true });
    const innerNorm = heightToNormalTexture(hBuf, size, 2.8, { wrap: true });
    return [
      new THREE.MeshStandardMaterial({ map: toTexture(rind.canvas, { srgb: true }), roughness: 0.62, vertexColors: true }),
      new THREE.MeshStandardMaterial({ map: innerTex, normalMap: innerNorm, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.46, vertexColors: true }),
      new THREE.MeshStandardMaterial({ map: innerTex, normalMap: innerNorm, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.44, vertexColors: true })
    ];
  }

  function generateCrystalSet(size) {
    const diff = makeCanvas(size);
    const dData = diff.img.data;
    const hBuf = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;
        const facet = ridgedFbmTileable(u, v, 10, 10, 3, 5101);
        dData[idx] = clamp(lerp(130, 224, facet), 0, 255);
        dData[idx + 1] = clamp(lerp(208, 248, facet), 0, 255);
        dData[idx + 2] = clamp(lerp(236, 255, facet), 0, 255);
        dData[idx + 3] = 255;
        hBuf[pIdx] = facet;
      }
    }
    diff.ctx.putImageData(diff.img, 0, 0);
    const tex = toTexture(diff.canvas, { srgb: true });
    const nrm = heightToNormalTexture(hBuf, size, 3.0, { wrap: true });
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      normalMap: nrm,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughness: 0.14,
      metalness: 0.18,
      emissive: new THREE.Color(0x164a62),
      emissiveIntensity: 0.35,
      vertexColors: true,
      envMapIntensity: 1.5
    });
    return [mat, mat, mat];
  }

  function generateNokiaSet(size) {
    // Classic Nokia 3310 faceplate mapped right on the top cap of the rectangular phone brick!
    const face = makeCanvas(size);
    const fCtx = face.ctx;
    fCtx.fillStyle = '#25344d';
    fCtx.fillRect(0, 0, size, size);
    // Subtle metallic silver faceplate bezel
    fCtx.strokeStyle = '#9aa6b5';
    fCtx.lineWidth = size * 0.032;
    fCtx.strokeRect(size * 0.16, size * 0.08, size * 0.68, size * 0.84);
    // Monochrome green LCD screen
    fCtx.fillStyle = '#8da378';
    fCtx.fillRect(size * 0.24, size * 0.15, size * 0.52, size * 0.26);
    fCtx.strokeStyle = '#182130';
    fCtx.lineWidth = size * 0.018;
    fCtx.strokeRect(size * 0.24, size * 0.15, size * 0.52, size * 0.26);
    // Tiny retro Snake pixel bar on LCD
    fCtx.fillStyle = '#22301a';
    fCtx.fillRect(size * 0.34, size * 0.25, size * 0.24, size * 0.032);
    fCtx.fillRect(size * 0.55, size * 0.25, size * 0.032, size * 0.09);
    fCtx.fillRect(size * 0.63, size * 0.21, size * 0.032, size * 0.032);
    // Classic 3x4 keypad grid
    fCtx.fillStyle = '#bcc4cf';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        fCtx.beginPath();
        fCtx.roundRect(size * (0.24 + c * 0.185), size * (0.49 + r * 0.105), size * 0.145, size * 0.068, 7);
        fCtx.fill();
      }
    }

    // Green silicon PCB interior revealed when sliced open!
    const pcb = makeCanvas(size);
    const pCtx = pcb.ctx;
    pCtx.fillStyle = '#175432';
    pCtx.fillRect(0, 0, size, size);
    pCtx.strokeStyle = '#d4b252';
    pCtx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const y = ((i + 1) / 25) * size;
      pCtx.beginPath();
      pCtx.moveTo(0, y);
      pCtx.lineTo(size * 0.4, y);
      pCtx.lineTo(size * 0.6, y + (i % 2 === 0 ? 18 : -18));
      pCtx.lineTo(size, y + (i % 2 === 0 ? 18 : -18));
      pCtx.stroke();
    }

    return [
      new THREE.MeshStandardMaterial({
        color: 0x26354d,
        roughness: 0.44,
        metalness: 0.28,
        vertexColors: true,
        envMapIntensity: 0.85
      }),
      new THREE.MeshStandardMaterial({
        map: toTexture(face.canvas, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
        roughness: 0.38,
        metalness: 0.25,
        vertexColors: true,
        envMapIntensity: 0.95
      }),
      new THREE.MeshStandardMaterial({
        map: toTexture(pcb.canvas, { srgb: true }),
        roughness: 0.35,
        metalness: 0.65,
        vertexColors: true,
        envMapIntensity: 1.15
      })
    ];
  }

  function generateTofuSet(size) {
    // Creamy pale farm tofu with subtle pressed cloth-grid dimples on outside & silky moist curd inside
    const outer = makeCanvas(size);
    const oData = outer.img.data;
    const hBuf = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;
        const cloth = Math.sin(u * Math.PI * 56) * Math.sin(v * Math.PI * 56) * 0.08;
        const pore = fbmTileable(u, v, 26, 26, 3, 6103);
        const shade = 0.92 + pore * 0.08 + cloth * 0.35;
        oData[idx] = clamp(248 * shade, 0, 255);
        oData[idx + 1] = clamp(242 * shade, 0, 255);
        oData[idx + 2] = clamp(226 * shade, 0, 255);
        oData[idx + 3] = 255;
        hBuf[pIdx] = clamp(0.65 + cloth * 1.4 + (pore - 0.5) * 0.3, 0, 1);
      }
    }
    outer.ctx.putImageData(outer.img, 0, 0);
    const outerTex = toTexture(outer.canvas, { srgb: true });
    const outerNorm = heightToNormalTexture(hBuf, size, 1.5, { wrap: true });

    const outerMat = new THREE.MeshStandardMaterial({
      map: outerTex,
      normalMap: outerNorm,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.34,
      metalness: 0.0,
      vertexColors: true,
      envMapIntensity: 0.55
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xfaf5e8,
      roughness: 0.22,
      metalness: 0.0,
      vertexColors: true,
      envMapIntensity: 0.62
    });
    return [outerMat, outerMat, innerMat];
  }

  function generateRedBrickSet(size) {
    // Authentic kiln-fired red terracotta building brick with porous ceramic normal relief
    const clay = makeCanvas(size);
    const cData = clay.img.data;
    const hBuf = new Float32Array(size * size);
    const rBuf = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;
        const grit = fbmTileable(u, v, 32, 32, 4, 7307);
        const pit = ridgedFbmTileable(u, v, 64, 64, 2, 7331);
        const darkSpot = pit < 0.24 ? 0.72 : 1.0;
        cData[idx] = clamp(lerp(136, 196, grit) * darkSpot, 0, 255);
        cData[idx + 1] = clamp(lerp(52, 86, grit) * darkSpot, 0, 255);
        cData[idx + 2] = clamp(lerp(36, 58, grit) * darkSpot, 0, 255);
        cData[idx + 3] = 255;
        hBuf[pIdx] = clamp(grit * 0.65 + pit * 0.35, 0, 1);
        rBuf[pIdx] = clamp(0.84 + (1 - pit) * 0.14, 0.76, 0.99);
      }
    }
    clay.ctx.putImageData(clay.img, 0, 0);

    // Top face with iconic recessed rectangular brick stamp ("frog")
    const topC = makeCanvas(size);
    topC.ctx.drawImage(clay.canvas, 0, 0);
    topC.ctx.fillStyle = 'rgba(72, 26, 18, 0.42)';
    topC.ctx.fillRect(size * 0.24, size * 0.30, size * 0.52, size * 0.40);
    topC.ctx.strokeStyle = 'rgba(220, 128, 96, 0.32)';
    topC.ctx.lineWidth = 4;
    topC.ctx.strokeRect(size * 0.24, size * 0.30, size * 0.52, size * 0.40);

    const clayTex = toTexture(clay.canvas, { srgb: true });
    const topTex = toTexture(topC.canvas, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const clayNorm = heightToNormalTexture(hBuf, size, 3.2, { wrap: true });
    const clayRough = roughArrayToTexture(rBuf, size, { wrap: true });

    const sideMat = new THREE.MeshStandardMaterial({
      map: clayTex,
      normalMap: clayNorm,
      normalScale: new THREE.Vector2(1.8, 1.8),
      roughnessMap: clayRough,
      roughness: 1.0,
      vertexColors: true,
      envMapIntensity: 0.32
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: topTex,
      normalMap: clayNorm,
      normalScale: new THREE.Vector2(1.6, 1.6),
      roughnessMap: clayRough,
      roughness: 1.0,
      vertexColors: true,
      envMapIntensity: 0.32
    });
    return [sideMat, topMat, sideMat];
  }

  function generateGoldBarSet(metalNormal) {
    // Embossed 999.9 FINE GOLD stamp on top face of the heavy bullion bar!
    const size = 512;
    const c = makeCanvas(size);
    const ctx = c.ctx;
    ctx.fillStyle = '#f5c242';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(155, 102, 12, 0.55)';
    ctx.lineWidth = 10;
    ctx.strokeRect(size * 0.14, size * 0.22, size * 0.72, size * 0.56);
    ctx.fillStyle = 'rgba(130, 82, 8, 0.65)';
    ctx.font = 'bold 54px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('999.9', size * 0.5, size * 0.44);
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('FINE GOLD', size * 0.5, size * 0.60);

    const sideMat = new THREE.MeshStandardMaterial({
      color: 0xf6c343,
      normalMap: metalNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.18,
      metalness: 0.94,
      vertexColors: true,
      envMapIntensity: 1.55
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: toTexture(c.canvas, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
      normalMap: metalNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.17,
      metalness: 0.94,
      vertexColors: true,
      envMapIntensity: 1.6
    });
    return [sideMat, topMat, sideMat];
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      const img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        resolve(null);
      };
      img.src = src;
    });
  }

  let cachedAssets = null;

  async function createAllAsync(onProgress) {
    if (cachedAssets) return cachedAssets;

    const files = [
      { key: 'oak_bark', src: './assets/textures/oak_bark.png' },
      { key: 'oak_top', src: './assets/textures/oak_top.png' },
      { key: 'wood_inner', src: './assets/textures/wood_inner.png' },
      { key: 'stump_bark', src: './assets/textures/stump_bark.png' },
      { key: 'grass_ground', src: './assets/textures/grass_ground.png' },
      { key: 'brick_wall', src: './assets/textures/brick_wall.png' },
      { key: 'obsidian_rock', src: './assets/textures/obsidian_rock.png' }
    ];

    let loadedCount = 0;
    const photos = {};

    await Promise.all(
      files.map(async function (f) {
        photos[f.key] = await loadImage(f.src);
        loadedCount++;
        if (onProgress) onProgress(loadedCount / (files.length + 2), '加载高清材质 (' + loadedCount + '/' + files.length + ')');
      })
    );

    const oakBark = photos.oak_bark
      ? buildPBRFromImage(photos.oak_bark, 1024, { normalStrength: 3.4, minRough: 0.72, maxRough: 0.98 })
      : generateProceduralBark({ base: [110, 104, 96], hi: [168, 162, 150], crevice: [32, 27, 23] }, 101, 512);

    const oakTop = photos.oak_top
      ? buildPBRFromImage(photos.oak_top, 1024, {
          normalStrength: 1.9,
          minRough: 0.66,
          maxRough: 0.94,
          wrapS: THREE.ClampToEdgeWrapping,
          wrapT: THREE.ClampToEdgeWrapping,
          wrap: false
        })
      : null;

    const oakInner = photos.wood_inner
      ? buildPBRFromImage(photos.wood_inner, 1024, { normalStrength: 2.2, minRough: 0.56, maxRough: 0.86 })
      : null;

    const oakMaterials = [
      new THREE.MeshStandardMaterial({
        map: oakBark.diff,
        normalMap: oakBark.normal,
        normalScale: new THREE.Vector2(1.9, 1.9),
        roughnessMap: oakBark.rough,
        roughness: 1.0,
        metalness: 0.02,
        vertexColors: true,
        envMapIntensity: 0.5
      }),
      new THREE.MeshStandardMaterial({
        map: oakTop ? oakTop.diff : oakBark.diff,
        normalMap: oakTop ? oakTop.normal : oakBark.normal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: oakTop ? oakTop.rough : oakBark.rough,
        roughness: 1.0,
        metalness: 0.02,
        vertexColors: true,
        envMapIntensity: 0.55
      }),
      new THREE.MeshStandardMaterial({
        map: oakInner ? oakInner.diff : oakBark.diff,
        normalMap: oakInner ? oakInner.normal : oakBark.normal,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughnessMap: oakInner ? oakInner.rough : oakBark.rough,
        roughness: 1.0,
        metalness: 0.02,
        vertexColors: true,
        envMapIntensity: 0.6
      })
    ];

    // Match physical stump cylinder aspect (~3.42m circumference vs 0.56m height -> ~5.8:1)
    // so vertical oak bark ridges & moss fissures render crisp and 1:1 instead of stretched horizontally!
    const stumpBarkPBR = photos.stump_bark
      ? buildPBRFromImage(photos.stump_bark, 1024, {
          normalStrength: 2.8,
          minRough: 0.78,
          maxRough: 0.99,
          tintRgb: [226, 216, 200],
          saturation: 0.88,
          brightness: 1.08,
          repeatX: 4.6,
          repeatY: 0.80
        })
      : generateProceduralBark({ base: [92, 66, 46], hi: [136, 104, 76], crevice: [26, 18, 13] }, 701, 512);

    // Separate vertical bark PBR tuned for tall narrow wooden posts, stakes & split-rail fence
    const postBarkPBR = photos.stump_bark
      ? buildPBRFromImage(photos.stump_bark, 512, {
          normalStrength: 2.6,
          minRough: 0.82,
          maxRough: 0.99,
          tintRgb: [204, 194, 178],
          saturation: 0.76,
          brightness: 0.96,
          repeatX: 1.0,
          repeatY: 1.6
        })
      : stumpBarkPBR;

    const postBarkMaterial = new THREE.MeshStandardMaterial({
      map: postBarkPBR.diff,
      normalMap: postBarkPBR.normal,
      normalScale: new THREE.Vector2(1.7, 1.7),
      roughnessMap: postBarkPBR.rough,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.34
    });

    const stumpTopPBR = photos.oak_top
      ? buildPBRFromImage(photos.oak_top, 1024, {
          normalStrength: 2.3,
          minRough: 0.74,
          maxRough: 0.98,
          tintRgb: [212, 200, 184],
          saturation: 0.66,
          brightness: 0.88,
          wrapS: THREE.ClampToEdgeWrapping,
          wrapT: THREE.ClampToEdgeWrapping,
          wrap: false
        })
      : oakTop;

    const stumpMaterials = [
      new THREE.MeshStandardMaterial({
        map: stumpBarkPBR.diff,
        normalMap: stumpBarkPBR.normal,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughnessMap: stumpBarkPBR.rough,
        roughness: 1.0,
        metalness: 0.02,
        envMapIntensity: 0.40
      }),
      new THREE.MeshStandardMaterial({
        map: stumpTopPBR.diff,
        normalMap: stumpTopPBR.normal,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughnessMap: stumpTopPBR.rough,
        roughness: 1.0,
        metalness: 0.02,
        envMapIntensity: 0.46
      })
    ];

    if (onProgress) onProgress(0.88, '提取草坪、砖墙与黑曜石法线贴图');

    // Fine 15x15 scale + natural desaturated earthy forest-olive grading (fixes stretched neon grass)
    const grass = photos.grass_ground
      ? buildPBRFromImage(photos.grass_ground, 1024, {
          normalStrength: 1.5,
          minRough: 0.84,
          maxRough: 0.99,
          tintRgb: [208, 212, 180],
          saturation: 0.68,
          brightness: 0.70,
          repeatX: 15.0,
          repeatY: 15.0
        })
      : { diff: oakBark.diff, normal: oakBark.normal, rough: oakBark.rough };

    const brick = photos.brick_wall
      ? buildPBRFromImage(photos.brick_wall, 512, {
          normalStrength: 2.8,
          minRough: 0.76,
          maxRough: 0.98,
          repeatX: 2.6,
          repeatY: 1.15
        })
      : { diff: oakBark.diff, normal: oakBark.normal, rough: oakBark.rough };

    // Forged steel hammered normal map
    const mHeight = new Float32Array(256 * 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        mHeight[y * 256 + x] =
          fbmTileable(x / 256, y / 256, 8, 64, 3, 5501) * 0.65 +
          ridgedFbmTileable(x / 256, y / 256, 14, 14, 2, 5531) * 0.35;
      }
    }
    const metalNormal = heightToNormalTexture(mHeight, 256, 1.4, { wrap: true });

    const speciesMats = {
      oak: { key: 'oak', config: SPECIES_CONFIG.oak, materials: oakMaterials }
    };

    function makeTintedWoodSet(key, barkOpts, topTint, innerTint) {
      const barkPBR = barkOpts.usePhotoBark && photos.oak_bark
        ? buildPBRFromImage(photos.oak_bark, 768, {
            normalStrength: 3.0,
            tintRgb: barkOpts.tintRgb,
            saturation: barkOpts.sat !== undefined ? barkOpts.sat : 1.0,
            brightness: barkOpts.bright !== undefined ? barkOpts.bright : 1.0
          })
        : generateProceduralBark(barkOpts, 200 + key.length * 91, 512);

      const topPBR = photos.oak_top
        ? buildPBRFromImage(photos.oak_top, 768, {
            normalStrength: 1.8,
            tintRgb: topTint,
            saturation: 0.95,
            wrapS: THREE.ClampToEdgeWrapping,
            wrapT: THREE.ClampToEdgeWrapping,
            wrap: false
          })
        : oakTop;

      const innerPBR = photos.wood_inner
        ? buildPBRFromImage(photos.wood_inner, 768, {
            normalStrength: 2.0,
            tintRgb: innerTint,
            minRough: 0.56,
            maxRough: 0.86
          })
        : oakInner;

      const spec = SPECIES_CONFIG[key];
      return [
        new THREE.MeshStandardMaterial({
          map: barkPBR.diff,
          normalMap: barkPBR.normal,
          normalScale: new THREE.Vector2(1.8, 1.8),
          roughnessMap: barkPBR.rough,
          roughness: 1.0,
          vertexColors: true,
          envMapIntensity: 0.5
        }),
        new THREE.MeshStandardMaterial({
          map: topPBR.diff,
          normalMap: topPBR.normal,
          normalScale: new THREE.Vector2(1.2, 1.2),
          roughnessMap: topPBR.rough,
          roughness: 1.0,
          vertexColors: true,
          envMapIntensity: 0.55
        }),
        new THREE.MeshStandardMaterial({
          map: innerPBR.diff,
          normalMap: innerPBR.normal,
          normalScale: new THREE.Vector2(1.4, 1.4),
          roughnessMap: innerPBR.rough,
          roughness: 1.0,
          vertexColors: true,
          emissive: new THREE.Color(spec.emissiveHex),
          emissiveIntensity: 0.25,
          envMapIntensity: 0.6
        })
      ];
    }

    function getSpeciesMaterials(key) {
      if (speciesMats[key]) return speciesMats[key];
      const spec = SPECIES_CONFIG[key];
      let mats;

      if (key === 'birch') {
        mats = makeTintedWoodSet('birch', { isBirch: true }, [248, 242, 232], [250, 244, 234]);
      } else if (key === 'pine') {
        mats = makeTintedWoodSet('pine', { usePhotoBark: true, tintRgb: [198, 146, 108], bright: 0.92 }, [255, 224, 174], [255, 228, 182]);
      } else if (key === 'timber_beam') {
        // Aged architectural square timber beam: weathered planed grain on outside & warm aged heartwood inside
        const beamOuter = photos.wood_inner
          ? buildPBRFromImage(photos.wood_inner, 768, { normalStrength: 2.8, tintRgb: [134, 106, 82], saturation: 0.72, brightness: 0.76, minRough: 0.78, maxRough: 0.98 })
          : oakInner;
        const beamTop = photos.oak_top
          ? buildPBRFromImage(photos.oak_top, 768, { normalStrength: 2.2, tintRgb: [162, 132, 98], saturation: 0.75, brightness: 0.85, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, wrap: false })
          : oakTop;
        const beamInner = photos.wood_inner
          ? buildPBRFromImage(photos.wood_inner, 768, { normalStrength: 2.0, tintRgb: [204, 158, 108], minRough: 0.58, maxRough: 0.88 })
          : oakInner;
        mats = [
          new THREE.MeshStandardMaterial({ map: beamOuter.diff, normalMap: beamOuter.normal, normalScale: new THREE.Vector2(1.7, 1.7), roughnessMap: beamOuter.rough, roughness: 1.0, vertexColors: true, envMapIntensity: 0.42 }),
          new THREE.MeshStandardMaterial({ map: beamTop.diff, normalMap: beamTop.normal, normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: beamTop.rough, roughness: 1.0, vertexColors: true, envMapIntensity: 0.46 }),
          new THREE.MeshStandardMaterial({ map: beamInner.diff, normalMap: beamInner.normal, normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: beamInner.rough, roughness: 1.0, vertexColors: true, envMapIntensity: 0.52 })
        ];
      } else if (key === 'cedar') {
        mats = makeTintedWoodSet('cedar', { base: [134, 72, 46], hi: [178, 108, 68], crevice: [48, 22, 14] }, [238, 152, 122], [234, 148, 114]);
      } else if (key === 'walnut') {
        mats = makeTintedWoodSet('walnut', { usePhotoBark: true, tintRgb: [122, 94, 78], bright: 0.78 }, [148, 106, 78], [138, 96, 68]);
      } else if (key === 'sakura') {
        mats = makeTintedWoodSet('sakura', { base: [104, 68, 72], hi: [148, 102, 108], crevice: [36, 20, 24] }, [255, 202, 210], [255, 206, 214]);
      } else if (key === 'golden') {
        mats = makeTintedWoodSet('golden', { usePhotoBark: true, tintRgb: [228, 188, 106], bright: 1.02 }, [255, 218, 112], [255, 216, 108]);
      } else if (key === 'bamboo') {
        mats = generateBambooSet(512);
      } else if (key === 'tofu') {
        mats = generateTofuSet(512);
      } else if (key === 'red_brick') {
        mats = generateRedBrickSet(512);
      } else if (key === 'watermelon') {
        mats = generateWatermelonSet(512);
      } else if (key === 'cheese') {
        mats = generateSwissCheeseSet(512);
      } else if (key === 'crystal') {
        mats = generateCrystalSet(512);
      } else if (key === 'obsidian') {
        const obsPBR = photos.obsidian_rock
          ? buildPBRFromImage(photos.obsidian_rock, 768, { normalStrength: 3.2, minRough: 0.16, maxRough: 0.42 })
          : generateProceduralBark({ base: [26, 20, 36], hi: [74, 48, 104], crevice: [8, 6, 12] }, 666, 512);
        const obsMat = new THREE.MeshStandardMaterial({
          map: obsPBR.diff,
          normalMap: obsPBR.normal,
          normalScale: new THREE.Vector2(1.9, 1.9),
          roughnessMap: obsPBR.rough,
          roughness: 1.0,
          metalness: 0.22,
          emissive: new THREE.Color(0x160824),
          emissiveIntensity: 0.35,
          vertexColors: true,
          envMapIntensity: 1.35
        });
        mats = [obsMat, obsMat, obsMat];
      } else if (key === 'nokia') {
        mats = generateNokiaSet(512);
      } else if (key === 'goldbar') {
        mats = generateGoldBarSet(metalNormal);
      } else {
        mats = oakMaterials;
      }

      speciesMats[key] = { key, config: spec, materials: mats };
      return speciesMats[key];
    }

    if (onProgress) onProgress(1.0, '阳光庭院准备就绪');

    cachedAssets = {
      SPECIES_CONFIG,
      speciesMats,
      getSpeciesMaterials,
      stumpMaterials,
      postBarkMaterial,
      grass,
      brick,
      metalNormal
    };
    return cachedAssets;
  }

  window.FirewoodTextures = {
    SPECIES_CONFIG,
    createAllAsync
  };
})();
