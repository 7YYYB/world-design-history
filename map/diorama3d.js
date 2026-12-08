/* ==========================================================================
   TOPOGRAPHICA II — Viewport-Driven Batched Three.js Architectural Diorama
   Renders procedural PBR-textured OSM buildings, rooftop mechanical crowns,
   contact AO, unified landmarks, and real texel-snapped PCFSoftShadowMap
   lighting in a single FBO-safe MapLibre GL CustomLayer (Three.js r147).
   ========================================================================== */

window.TopoDiorama3D = (function () {
  "use strict";

  var CELL_DEG = 0.0075; // ~830m spatial chunk grid
  var MAX_VISIBLE_CELLS = 46;
  var MAX_CACHED_CELLS = 68;
  var MAX_BUILDS_PER_FRAME = 2;
  var MAX_BUILD_MS_PER_FRAME = 4.5;
  var MAX_TREES_PER_CELL = 880;
  var TREE_GRID_N = 128;
  var MAX_VEHICLES = 340;
  var ORIGIN_SNAP_DEG = 0.02;

  /* ------------------------------------------------------------------------
     Deterministic 32-bit Hashing & Cross-Tile Consistency Helpers
     ------------------------------------------------------------------------ */
  function hash32Int(n) {
    var x = n | 0;
    x = ((x >>> 16) ^ x) * 0x45d9f3b;
    x = ((x >>> 16) ^ x) * 0x45d9f3b;
    x = (x >>> 16) ^ x;
    return x >>> 0;
  }

  function hash32Key(val) {
    if (typeof val === "number" && isFinite(val)) return hash32Int(Math.floor(val));
    var s = String(val || "");
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function randFromHash(h, salt) {
    return (hash32Int(h ^ (salt * 2654435761)) & 0xffffff) / 16777216;
  }

  /* ------------------------------------------------------------------------
     Float64 4x4 Matrix Math (Zero-Jitter Camera & Clip-Space Decomposition)
     ------------------------------------------------------------------------ */
  function mat4Mul64(a, b) {
    var out = new Float64Array(16);
    for (var col = 0; col < 4; col++) {
      var b0 = b[col * 4];
      var b1 = b[col * 4 + 1];
      var b2 = b[col * 4 + 2];
      var b3 = b[col * 4 + 3];
      out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  /* ------------------------------------------------------------------------
     2D Polygon Sanitization, Hole Bridging & Ear-Clipping Triangulator
     Works in local XZ meter space; outer ring CCW (area > 0), holes CW.
     ------------------------------------------------------------------------ */
  function computeSignedAreaXZ(ring) {
    var area = 0;
    for (var i = 0, n = ring.length; i < n; i++) {
      var p = ring[i];
      var q = ring[(i + 1) % n];
      area += p[0] * q[1] - q[0] * p[1];
    }
    return area * 0.5;
  }

  function sanitizeRing(pts) {
    if (!pts || pts.length < 3) return [];
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      var x = pts[i][0];
      var z = pts[i][1];
      if (out.length) {
        var prev = out[out.length - 1];
        if (Math.hypot(x - prev[0], z - prev[1]) < 0.08) continue;
      }
      out.push([x, z]);
    }
    if (out.length >= 3) {
      var first = out[0];
      var last = out[out.length - 1];
      if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.08) {
        out.pop();
      }
    }
    return out.length >= 3 ? out : [];
  }

  function pointInTriangleXZ(px, pz, ax, az, bx, bz, cx, cz) {
    var d1 = (px - bx) * (az - bz) - (ax - bx) * (pz - bz);
    var d2 = (px - cx) * (bz - cz) - (bx - cx) * (pz - cz);
    var d3 = (px - ax) * (cz - az) - (cx - ax) * (pz - az);
    var hasNeg = d1 < -1e-6 || d2 < -1e-6 || d3 < -1e-6;
    var hasPos = d1 > 1e-6 || d2 > 1e-6 || d3 > 1e-6;
    return !(hasNeg && hasPos);
  }

  function segmentIntersectRatio(ax, az, bx, bz, cx, cz, dx, dz) {
    var rx = bx - ax;
    var rz = bz - az;
    var sx = dx - cx;
    var sz = dz - cz;
    var denom = rx * sz - rz * sx;
    if (Math.abs(denom) < 1e-9) return -1;
    var t = ((cx - ax) * sz - (cz - az) * sx) / denom;
    var u = ((cx - ax) * rz - (cz - az) * rx) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return t;
    return -1;
  }

  function mergeHoleIntoOuter(outer, hole) {
    var maxX = -Infinity;
    var holeIdx = 0;
    for (var i = 0; i < hole.length; i++) {
      if (hole[i][0] > maxX) {
        maxX = hole[i][0];
        holeIdx = i;
      }
    }
    var hx = hole[holeIdx][0];
    var hz = hole[holeIdx][1];

    // Ray cast +X from hole rightmost vertex to find closest outer edge intersection
    var bestX = Infinity;
    var bestEdgeStart = -1;
    var bestVertex = -1;
    for (var j = 0; j < outer.length; j++) {
      var a = outer[j];
      var b = outer[(j + 1) % outer.length];
      if ((a[1] <= hz && b[1] > hz) || (b[1] <= hz && a[1] > hz)) {
        var ix = a[0] + ((hz - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
        if (ix >= hx - 1e-5 && ix < bestX) {
          bestX = ix;
          bestEdgeStart = j;
          bestVertex = a[0] >= b[0] ? j : (j + 1) % outer.length;
        }
      }
    }

    if (bestVertex === -1) {
      // Fallback: nearest outer vertex to the right (or overall nearest)
      var minDist = Infinity;
      for (var k = 0; k < outer.length; k++) {
        var d = Math.hypot(outer[k][0] - hx, outer[k][1] - hz);
        if (d < minDist) {
          minDist = d;
          bestVertex = k;
        }
      }
    } else if (bestEdgeStart !== -1) {
      // Refine choice if a reflex vertex lies inside the triangle (holePt, rayHit, candidateVertex)
      var cand = outer[bestVertex];
      var minAngle = Infinity;
      var refined = bestVertex;
      for (var v = 0; v < outer.length; v++) {
        if (outer[v][0] < hx - 1e-5) continue;
        if (pointInTriangleXZ(outer[v][0], outer[v][1], hx, hz, bestX, hz, cand[0], cand[1])) {
          var dist = Math.hypot(outer[v][0] - hx, outer[v][1] - hz);
          var ang = Math.abs(Math.atan2(outer[v][1] - hz, outer[v][0] - hx));
          var score = ang * 100 + dist * 0.01;
          if (score < minAngle) {
            minAngle = score;
            refined = v;
          }
        }
      }
      bestVertex = refined;
    }

    // Splice hole ring into outer ring via zero-width bridge
    var merged = [];
    for (var m = 0; m <= bestVertex; m++) merged.push(outer[m]);
    for (var n = 0; n < hole.length; n++) {
      merged.push(hole[(holeIdx + n) % hole.length]);
    }
    merged.push(hole[holeIdx]);
    merged.push(outer[bestVertex]);
    for (var r = bestVertex + 1; r < outer.length; r++) merged.push(outer[r]);
    return merged;
  }

  function triangulatePolygonXZ(outerRing, holeRings) {
    var outer = outerRing.slice();
    if (computeSignedAreaXZ(outer) < 0) outer.reverse();

    if (holeRings && holeRings.length) {
      var holesSorted = [];
      for (var h = 0; h < holeRings.length; h++) {
        var hr = holeRings[h].slice();
        if (hr.length < 3) continue;
        if (computeSignedAreaXZ(hr) > 0) hr.reverse();
        var mx = -Infinity;
        for (var k = 0; k < hr.length; k++) if (hr[k][0] > mx) mx = hr[k][0];
        holesSorted.push({ ring: hr, maxX: mx });
      }
      holesSorted.sort(function (a, b) { return b.maxX - a.maxX; });
      for (var s = 0; s < holesSorted.length; s++) {
        outer = mergeHoleIntoOuter(outer, holesSorted[s].ring);
      }
    }

    var n = outer.length;
    if (n < 3) return [];
    if (n === 3) return [outer[0], outer[1], outer[2]];

    // Doubly-linked index ring for fast ear clipping
    var nextIdx = new Int32Array(n);
    var prevIdx = new Int32Array(n);
    var active = new Uint8Array(n);
    for (var i = 0; i < n; i++) {
      nextIdx[i] = (i + 1) % n;
      prevIdx[i] = (i - 1 + n) % n;
      active[i] = 1;
    }

    var tris = [];
    var remaining = n;
    var cur = 0;
    var guard = n * n + 32;

    while (remaining > 3 && guard-- > 0) {
      var p = prevIdx[cur];
      var q = nextIdx[cur];
      var ax = outer[p][0], az = outer[p][1];
      var bx = outer[cur][0], bz = outer[cur][1];
      var cx = outer[q][0], cz = outer[q][1];
      var cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);

      var isEar = false;
      if (cross > 1e-7) {
        isEar = true;
        var scan = nextIdx[q];
        while (scan !== p) {
          var sx = outer[scan][0], sz = outer[scan][1];
          // Skip coinciding bridge vertices
          var sameBridge =
            (Math.abs(sx - ax) < 1e-5 && Math.abs(sz - az) < 1e-5) ||
            (Math.abs(sx - bx) < 1e-5 && Math.abs(sz - bz) < 1e-5) ||
            (Math.abs(sx - cx) < 1e-5 && Math.abs(sz - cz) < 1e-5);
          if (!sameBridge && pointInTriangleXZ(sx, sz, ax, az, bx, bz, cx, cz)) {
            isEar = false;
            break;
          }
          scan = nextIdx[scan];
        }
      }

      if (isEar) {
        tris.push(outer[p], outer[cur], outer[q]);
        nextIdx[p] = q;
        prevIdx[q] = p;
        active[cur] = 0;
        remaining--;
        cur = q;
      } else {
        cur = q;
      }
    }

    if (remaining === 3) {
      var p3 = prevIdx[cur];
      var q3 = nextIdx[cur];
      tris.push(outer[p3], outer[cur], outer[q3]);
    } else if (tris.length === 0) {
      // Safe fan fallback only if degenerate self-intersecting polygon exhausts ear loop
      for (var f = 1; f < n - 1; f++) {
        tris.push(outer[0], outer[f], outer[f + 1]);
      }
    }
    return tris;
  }

  /* ------------------------------------------------------------------------
     Procedural PBR Texture Atlas (4 cols x 2 rows, 2048 x 1024)
     Cells:
       0: (0,0) Glass Curtain Wall (Blue-Silver)
       1: (1,0) Champagne Stone-Fin Office Tower
       2: (2,0) Modern Residential Slab (White-Grey)
       3: (3,0) Dense Urban Low/Mid Shophouse
       4: (0,1) Civic / Commercial Ribbon Facade
       5: (1,1) Concrete Flat Roof
       6: (2,1) Warm Terracotta / Brown Residential Roof
       7: (3,1) Dark Slate / Standing-Seam Metal Roof
     ------------------------------------------------------------------------ */
  var ATLAS_CELLS = [
    { u0: 0.00, v0: 0.50, uW: 0.25, vH: 0.50, modW: 11, modH: 13 }, // 0: Glass curtain
    { u0: 0.25, v0: 0.50, uW: 0.25, vH: 0.50, modW: 10, modH: 13 }, // 1: Champagne stone-fin
    { u0: 0.50, v0: 0.50, uW: 0.25, vH: 0.50, modW: 11, modH: 12 }, // 2: Modern residential
    { u0: 0.75, v0: 0.50, uW: 0.25, vH: 0.50, modW: 9, modH: 9 },   // 3: Urban low/mid
    { u0: 0.00, v0: 0.00, uW: 0.25, vH: 0.50, modW: 12, modH: 11 }, // 4: Civic ribbon
    { u0: 0.25, v0: 0.00, uW: 0.25, vH: 0.50, modW: 18, modH: 18 }, // 5: Concrete roof
    { u0: 0.50, v0: 0.00, uW: 0.25, vH: 0.50, modW: 11, modH: 11 }, // 6: Terracotta roof
    { u0: 0.75, v0: 0.00, uW: 0.25, vH: 0.50, modW: 15, modH: 15 }  // 7: Dark slate roof
  ];

  function createPbrAtlas(maxAnisotropy) {
    var W = 2048;
    var H = 1024;
    var CELL = 512;

    var cAlb = document.createElement("canvas");
    cAlb.width = W; cAlb.height = H;
    var aCtx = cAlb.getContext("2d");

    var cRM = document.createElement("canvas");
    cRM.width = W; cRM.height = H;
    var rmCtx = cRM.getContext("2d");

    var cEmi = document.createElement("canvas");
    cEmi.width = W; cEmi.height = H;
    var eCtx = cEmi.getContext("2d");

    eCtx.fillStyle = "#000000";
    eCtx.fillRect(0, 0, W, H);

    // Helper: write roughness (0..1) and metalness (0..1) into G & B channels
    function rmColor(rough, metal) {
      var g = Math.max(0, Math.min(255, Math.round(rough * 255)));
      var b = Math.max(0, Math.min(255, Math.round(metal * 255)));
      return "rgb(0," + g + "," + b + ")";
    }

    // Deterministic micro PRNG for crisp procedural facades
    var seed = 918273;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function paintWindowGlow(ox, oy, x, y, w, h, prob, isOffice, rowIdx, skipMech) {
      if (skipMech) return;
      if (rnd() > prob * 0.38) return;
      var pick = rnd();
      if (isOffice) {
        eCtx.fillStyle = pick < 0.38 ? "#ffbe5e" : pick < 0.72 ? "#ffe9c4" : "#a6d6ff";
      } else {
        eCtx.fillStyle = pick < 0.55 ? "#ffb958" : pick < 0.88 ? "#ffe2b0" : "#b4dcff";
      }
      eCtx.fillRect(ox + x, oy + y, w, h);
    }

    // ------------------------------------------------------------------
    // Cell 0 (0,0 top-left): Blue-Silver Glass Curtain Wall
    // ------------------------------------------------------------------
    (function () {
      var ox = 0, oy = 0;
      aCtx.fillStyle = "#55718b";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.16, 0.72);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      var cols = 8, rows = 6;
      var cw = CELL / cols, rh = CELL / rows;
      for (var r = 0; r < rows; r++) {
        // Horizontal spandrel slab
        aCtx.fillStyle = "#17212b";
        aCtx.fillRect(ox, oy + r * rh, CELL, 16);
        rmCtx.fillStyle = rmColor(0.55, 0.30);
        rmCtx.fillRect(ox, oy + r * rh, CELL, 16);

        var skipMech = (r === 2);
        var suiteGlow = null;
        for (var c = 0; c < cols; c++) {
          var gx = c * cw + 4;
          var gy = r * rh + 16;
          var gw = cw - 8;
          var gh = rh - 18;
          var tone = rnd();
          aCtx.fillStyle = tone < 0.33 ? "#304c66" : tone < 0.66 ? "#3c5c78" : "#243c54";
          aCtx.fillRect(ox + gx, oy + gy, gw, gh);
          // Crisp sky reflection band
          aCtx.fillStyle = "rgba(185, 220, 248, " + (0.14 + rnd() * 0.14).toFixed(2) + ")";
          aCtx.fillRect(ox + gx, oy + gy, gw, gh * 0.38);
          // Interior depth shadow
          aCtx.fillStyle = "rgba(10, 18, 28, 0.46)";
          aCtx.fillRect(ox + gx + 2, oy + gy + gh * 0.45, gw - 4, gh * 0.48);

          rmCtx.fillStyle = rmColor(0.16 + rnd() * 0.06, 0.56);
          rmCtx.fillRect(ox + gx, oy + gy, gw, gh);

          if (!skipMech) {
            if (suiteGlow && rnd() < 0.52) {
              eCtx.fillStyle = suiteGlow;
              eCtx.fillRect(ox + gx + 2, oy + gy + 2, gw - 4, gh - 4);
            } else {
              suiteGlow = null;
              if (rnd() < 0.34) {
                var p0 = rnd();
                suiteGlow = p0 < 0.38 ? "#ffbe5e" : p0 < 0.72 ? "#ffe9c4" : "#a6d6ff";
                eCtx.fillStyle = suiteGlow;
                eCtx.fillRect(ox + gx + 2, oy + gy + 2, gw - 4, gh - 4);
              }
            }
          }
        }
      }
      // Crisp aluminum mullions
      aCtx.fillStyle = "#8191a0";
      rmCtx.fillStyle = rmColor(0.42, 0.58);
      for (var mc = 0; mc <= cols; mc++) {
        var mx = Math.min(CELL - 4, mc * cw - 2);
        aCtx.fillRect(ox + mx, oy, 4, CELL);
        rmCtx.fillRect(ox + mx, oy, 4, CELL);
      }
    })();

    // ------------------------------------------------------------------
    // Cell 1 (1,0): Champagne Stone-Fin Office Tower (JAKSIM right towers)
    // ------------------------------------------------------------------
    (function () {
      var ox = CELL, oy = 0;
      aCtx.fillStyle = "#b8a98f";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.78, 0.08);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      var cols = 6, rows = 6;
      var cw = CELL / cols, rh = CELL / rows;
      for (var r = 0; r < rows; r++) {
        // Horizontal stone cornice band
        aCtx.fillStyle = "#a6977d";
        aCtx.fillRect(ox, oy + r * rh, CELL, 18);
        aCtx.fillStyle = "rgba(255,248,236,0.18)";
        aCtx.fillRect(ox, oy + r * rh + 2, CELL, 4);

        var skipMech = (r === 2);
        for (var c = 0; c < cols; c++) {
          var wx = c * cw + 14;
          var wy = r * rh + 20;
          var ww = cw - 28;
          var wh = rh - 24;
          // Recessed dark bronze-slate window
          aCtx.fillStyle = rnd() < 0.5 ? "#232c38" : "#2d3946";
          aCtx.fillRect(ox + wx, oy + wy, ww, wh);
          aCtx.fillStyle = "rgba(155, 185, 212, 0.18)";
          aCtx.fillRect(ox + wx + 2, oy + wy + 2, ww - 4, wh * 0.45);
          // Stone shadow inside recess top
          aCtx.fillStyle = "rgba(18, 16, 14, 0.38)";
          aCtx.fillRect(ox + wx, oy + wy, ww, 5);

          rmCtx.fillStyle = rmColor(0.18, 0.55);
          rmCtx.fillRect(ox + wx, oy + wy, ww, wh);

          paintWindowGlow(ox, oy, wx + 2, wy + 2, ww - 4, wh - 4, 0.92, false, r, skipMech);
        }
      }
      // Subtle vertical stone pilaster shadow lines
      for (var c2 = 0; c2 < cols; c2++) {
        aCtx.fillStyle = "rgba(70, 58, 42, 0.16)";
        aCtx.fillRect(ox + c2 * cw + 10, oy, 4, CELL);
      }
    })();

    // ------------------------------------------------------------------
    // Cell 2 (2,0): Modern White-Grey Residential High-Rise
    // ------------------------------------------------------------------
    (function () {
      var ox = CELL * 2, oy = 0;
      aCtx.fillStyle = "#c8c3b8";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.76, 0.05);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      var cols = 6, rows = 6;
      var cw = CELL / cols, rh = CELL / rows;
      for (var r = 0; r < rows; r++) {
        aCtx.fillStyle = "#dedbd2";
        aCtx.fillRect(ox, oy + r * rh, CELL, 14);
        aCtx.fillStyle = "rgba(0,0,0,0.14)";
        aCtx.fillRect(ox, oy + r * rh + 14, CELL, 4);

        for (var c = 0; c < cols; c++) {
          var bx = c * cw + 9;
          var by = r * rh + 18;
          var bw = cw - 18;
          var bh = rh - 22;
          // Window + balcony shadow
          aCtx.fillStyle = "#35404d";
          aCtx.fillRect(ox + bx, oy + by, bw, bh);
          aCtx.fillStyle = "rgba(180, 204, 224, 0.22)";
          aCtx.fillRect(ox + bx + 2, oy + by + 2, bw - 4, bh * 0.42);
          // Balcony glass rail at lower half
          aCtx.fillStyle = "#8599ab";
          aCtx.fillRect(ox + bx - 2, oy + by + bh * 0.62, bw + 4, bh * 0.38);
          aCtx.fillStyle = "#bebbb4";
          aCtx.fillRect(ox + bx - 2, oy + by + bh * 0.60, bw + 4, 4);

          rmCtx.fillStyle = rmColor(0.22, 0.42);
          rmCtx.fillRect(ox + bx, oy + by, bw, bh * 0.60);

          paintWindowGlow(ox, oy, bx + 2, by + 2, bw - 4, bh * 0.56, 0.88, false, r, false);
        }
      }
    })();

    // ------------------------------------------------------------------
    // Cell 3 (3,0): Dense Urban Low/Mid-Rise & Shophouse Facade
    // ------------------------------------------------------------------
    (function () {
      var ox = CELL * 3, oy = 0;
      aCtx.fillStyle = "#bdb4a6";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.84, 0.04);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      var cols = 8, rows = 6;
      var cw = CELL / cols, rh = CELL / rows;
      for (var r = 0; r < rows; r++) {
        // Slight plaster weathering variation per floor
        aCtx.fillStyle = r % 2 === 0 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.04)";
        aCtx.fillRect(ox, oy + r * rh, CELL, rh);

        for (var c = 0; c < cols; c++) {
          var wx = c * cw + 12;
          var wy = r * rh + 20;
          var ww = cw - 24;
          var wh = rh - 36;
          aCtx.fillStyle = rnd() < 0.4 ? "#2b323a" : "#394049";
          aCtx.fillRect(ox + wx, oy + wy, ww, wh);
          aCtx.fillStyle = "#ded7cc";
          aCtx.fillRect(ox + wx - 2, oy + wy + wh, ww + 4, 5);
          // Subtle AC box detail
          if (rnd() < 0.35) {
            aCtx.fillStyle = "#918c82";
            aCtx.fillRect(ox + wx + ww - 12, oy + wy + wh + 6, 12, 8);
          }

          rmCtx.fillStyle = rmColor(0.28, 0.35);
          rmCtx.fillRect(ox + wx, oy + wy, ww, wh);

          paintWindowGlow(ox, oy, wx + 2, wy + 2, ww - 4, wh - 4, 0.85, false, r, false);
        }
      }
    })();

    // ------------------------------------------------------------------
    // Cell 4 (0,1 bottom-left): Civic / Commercial Ribbon Facade
    // ------------------------------------------------------------------
    (function () {
      var ox = 0, oy = CELL;
      aCtx.fillStyle = "#a8aeb6";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.68, 0.14);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      var rows = 6;
      var rh = CELL / rows;
      for (var r = 0; r < rows; r++) {
        aCtx.fillStyle = "#9097a1";
        aCtx.fillRect(ox, oy + r * rh, CELL, 34);
        aCtx.fillStyle = "#263645";
        aCtx.fillRect(ox, oy + r * rh + 34, CELL, rh - 36);
        rmCtx.fillStyle = rmColor(0.18, 0.62);
        rmCtx.fillRect(ox, oy + r * rh + 34, CELL, rh - 36);

        var skipMech = (r === 4);
        for (var c = 0; c < 8; c++) {
          var gx = c * (CELL / 8) + 3;
          var gw = CELL / 8 - 6;
          aCtx.fillStyle = "rgba(195, 220, 240, " + (0.12 + rnd() * 0.16).toFixed(2) + ")";
          aCtx.fillRect(ox + gx, oy + r * rh + 36, gw, (rh - 40) * 0.5);
          aCtx.fillStyle = "#6f7a86";
          aCtx.fillRect(ox + c * (CELL / 8), oy + r * rh + 34, 4, rh - 36);
          paintWindowGlow(ox, oy, gx + 2, r * rh + 38, gw - 4, rh - 44, 0.90, true, r, skipMech);
        }
      }
    })();

    // ------------------------------------------------------------------
    // Cell 5 (1,1): Concrete Architectural Roof (Flat Roofs — Pure Matte)
    // ------------------------------------------------------------------
    (function () {
      var ox = CELL, oy = CELL;
      aCtx.fillStyle = "#6e737b";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.98, 0.0);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      // Concrete slabs + subtle rooftop aggregate speckle
      aCtx.strokeStyle = "rgba(35, 38, 42, 0.24)";
      aCtx.lineWidth = 2;
      for (var g = 0; g <= 4; g++) {
        var pos = (g * CELL) / 4;
        aCtx.beginPath(); aCtx.moveTo(ox + pos, oy); aCtx.lineTo(ox + pos, oy + CELL); aCtx.stroke();
        aCtx.beginPath(); aCtx.moveTo(ox, oy + pos); aCtx.lineTo(ox + CELL, oy + pos); aCtx.stroke();
      }
      for (var s = 0; s < 550; s++) {
        var sx = ox + rnd() * CELL;
        var sy = oy + rnd() * CELL;
        var sz = 2 + rnd() * 5;
        aCtx.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.04)" : "rgba(20,23,28,0.12)";
        aCtx.fillRect(sx, sy, sz, sz);
      }
      // Subtle rooftop HVAC vent pads
      for (var v = 0; v < 4; v++) {
        var vx = ox + 48 + (v % 2) * 240 + rnd() * 50;
        var vy = oy + 54 + Math.floor(v / 2) * 240 + rnd() * 50;
        aCtx.fillStyle = "#5a5e64";
        aCtx.fillRect(vx, vy, 58, 38);
        aCtx.fillStyle = "#464a50";
        aCtx.fillRect(vx + 6, vy + 6, 46, 26);
      }
    })();

    // ------------------------------------------------------------------
    // Cell 6 (2,1): Warm Terracotta / Brown Residential Roof (Matte)
    // ------------------------------------------------------------------
    (function () {
      var ox = CELL * 2, oy = CELL;
      aCtx.fillStyle = "#7a4531";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.98, 0.0);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      // Corrugated tile ribs + mottled warm clay variation
      var strips = 32;
      var sw = CELL / strips;
      for (var i = 0; i < strips; i++) {
        aCtx.fillStyle = i % 2 === 0 ? "rgba(255, 224, 198, 0.07)" : "rgba(28, 12, 6, 0.24)";
        aCtx.fillRect(ox + i * sw, oy, sw * 0.5, CELL);
      }
      for (var row = 0; row < 16; row++) {
        aCtx.fillStyle = "rgba(28, 12, 6, 0.18)";
        aCtx.fillRect(ox, oy + row * 32, CELL, 3);
      }
      for (var d = 0; d < 260; d++) {
        aCtx.fillStyle = rnd() < 0.5 ? "rgba(166, 98, 68, 0.18)" : "rgba(58, 34, 24, 0.22)";
        aCtx.fillRect(ox + rnd() * CELL, oy + rnd() * CELL, 8 + rnd() * 16, 6 + rnd() * 14);
      }
    })();

    // ------------------------------------------------------------------
    // Cell 7 (3,1): Dark Slate / Standing-Seam Roof (Matte)
    // ------------------------------------------------------------------
    (function () {
      var ox = CELL * 3, oy = CELL;
      aCtx.fillStyle = "#3b424c";
      aCtx.fillRect(ox, oy, CELL, CELL);
      rmCtx.fillStyle = rmColor(0.96, 0.0);
      rmCtx.fillRect(ox, oy, CELL, CELL);

      var seams = 16;
      var sw = CELL / seams;
      for (var i = 0; i < seams; i++) {
        aCtx.fillStyle = "rgba(255, 255, 255, 0.05)";
        aCtx.fillRect(ox + i * sw, oy, 3, CELL);
        aCtx.fillStyle = "rgba(10, 14, 18, 0.18)";
        aCtx.fillRect(ox + i * sw + 3, oy, 3, CELL);
      }
      for (var s = 0; s < 300; s++) {
        aCtx.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
        aCtx.fillRect(ox + rnd() * CELL, oy + rnd() * CELL, 4 + rnd() * 10, 4 + rnd() * 10);
      }
    })();

    var albedoTex = new THREE.CanvasTexture(cAlb);
    albedoTex.encoding = THREE.sRGBEncoding;
    albedoTex.wrapS = THREE.ClampToEdgeWrapping;
    albedoTex.wrapT = THREE.ClampToEdgeWrapping;
    albedoTex.anisotropy = Math.min(4, maxAnisotropy || 1);
    albedoTex.needsUpdate = true;

    var roughMetalTex = new THREE.CanvasTexture(cRM);
    roughMetalTex.encoding = THREE.LinearEncoding;
    roughMetalTex.wrapS = THREE.ClampToEdgeWrapping;
    roughMetalTex.wrapT = THREE.ClampToEdgeWrapping;
    roughMetalTex.anisotropy = Math.min(4, maxAnisotropy || 1);
    roughMetalTex.needsUpdate = true;

    var emissiveTex = new THREE.CanvasTexture(cEmi);
    emissiveTex.encoding = THREE.sRGBEncoding;
    emissiveTex.wrapS = THREE.ClampToEdgeWrapping;
    emissiveTex.wrapT = THREE.ClampToEdgeWrapping;
    emissiveTex.anisotropy = Math.min(4, maxAnisotropy || 1);
    emissiveTex.needsUpdate = true;

    return {
      albedoTex: albedoTex,
      roughMetalTex: roughMetalTex,
      emissiveTex: emissiveTex
    };
  }

  /* ------------------------------------------------------------------------
     Patched MeshStandardMaterial (World-Meter Triplanar Atlas + AO + Night)
     ------------------------------------------------------------------------ */
  function createBuildingMaterial(atlas) {
    var uniformsRef = {
      uNightFactor: { value: 0.0 }
    };

    var mat = new THREE.MeshStandardMaterial({
      map: atlas.albedoTex,
      roughnessMap: atlas.roughMetalTex,
      metalnessMap: atlas.roughMetalTex,
      emissiveMap: atlas.emissiveTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.0,
      envMapIntensity: 0.48,
      roughness: 1.0,
      metalness: 1.0
    });

    mat.customProgramCacheKey = function () {
      return "topo_diorama_building_pbr_v3";
    };

    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uNightFactor = uniformsRef.uNightFactor;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\n" +
            "attribute vec4 aAtlasRect;\n" +
            "attribute vec4 aProps;\n" +
            "varying vec4 vAtlasRect;\n" +
            "varying vec4 vProps;\n" +
            "varying vec2 vWorldUv;\n"
        )
        .replace(
          "#include <uv_vertex>",
          "#include <uv_vertex>\n" +
            "vWorldUv = uv;\n" +
            "vAtlasRect = aAtlasRect;\n" +
            "vProps = aProps;\n"
        );

      var sampleHelper =
        "#include <common>\n" +
        "uniform float uNightFactor;\n" +
        "varying vec4 vAtlasRect;\n" +
        "varying vec4 vProps;\n" +
        "varying vec2 vWorldUv;\n" +
        "vec4 dioramaSample(sampler2D tex, vec2 wuv, vec4 rect) {\n" +
        "  vec2 tiled = fract(wuv);\n" +
        "  vec2 inset = mix(vec2(0.006), vec2(0.994), tiled);\n" +
        "  vec2 auv = rect.xy + inset * rect.zw;\n" +
        "  #if __VERSION__ == 300\n" +
        "    return textureGrad(tex, auv, dFdx(wuv) * rect.zw, dFdy(wuv) * rect.zw);\n" +
        "  #else\n" +
        "    return texture2D(tex, auv);\n" +
        "  #endif\n" +
        "}\n";

      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", sampleHelper)
        .replace(
          "#include <map_fragment>",
          "#ifdef USE_MAP\n" +
            "  vec4 sampledDiffuseColor = dioramaSample( map, vWorldUv, vAtlasRect );\n" +
            "  diffuseColor *= sampledDiffuseColor;\n" +
            "  diffuseColor.rgb *= vProps.y * vProps.x;\n" +
            "  diffuseColor.rgb *= vec3(1.0 + vProps.w, 1.0 + vProps.w * 0.25, 1.0 - vProps.w);\n" +
            "#endif\n"
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = roughness;\n" +
            "#ifdef USE_ROUGHNESSMAP\n" +
            "  vec4 texelRoughness = dioramaSample( roughnessMap, vWorldUv, vAtlasRect );\n" +
            "  roughnessFactor *= texelRoughness.g;\n" +
            "#endif\n"
        )
        .replace(
          "#include <metalnessmap_fragment>",
          "float metalnessFactor = metalness;\n" +
            "#ifdef USE_METALNESSMAP\n" +
            "  vec4 texelMetalness = dioramaSample( metalnessMap, vWorldUv, vAtlasRect );\n" +
            "  metalnessFactor *= texelMetalness.b;\n" +
            "#endif\n"
        )
        .replace(
          "#include <emissivemap_fragment>",
          "#ifdef USE_EMISSIVEMAP\n" +
            "  vec4 emissiveColor = dioramaSample( emissiveMap, vWorldUv, vAtlasRect );\n" +
            "  float floorIdx = floor(vWorldUv.y * 6.0);\n" +
            "  float bayIdx = floor(vWorldUv.x * 2.5);\n" +
            "  float bSeed = fract(vProps.z * 13.73 + vProps.w * 19.1);\n" +
            "  float mechDark = step(0.5, mod(floorIdx + floor(bSeed * 7.0), 7.0));\n" +
            "  float floorRand = fract(sin(dot(vec2(floorIdx, bSeed * 43.0), vec2(12.9898, 78.233))) * 43758.5453);\n" +
            "  float bayRand = fract(sin(dot(vec2(floorIdx * 1.7 + bayIdx, bSeed * 91.0), vec2(39.346, 11.135))) * 43758.5453);\n" +
            "  float occupancy = mix(0.20, 0.45, clamp(vProps.z, 0.0, 1.0));\n" +
            "  float litMask = step(0.01, vProps.z) * mechDark * step(1.0 - occupancy, mix(bayRand, floorRand, 0.42));\n" +
            "  float floorIntensity = 0.65 + 0.55 * floorRand;\n" +
            "  totalEmissiveRadiance *= emissiveColor.rgb * (uNightFactor * litMask * floorIntensity * (0.45 + vProps.z * 0.72));\n" +
            "#endif\n"
        );
    };

    mat.userData.uniforms = uniformsRef;
    return mat;
  }

  /* ------------------------------------------------------------------------
     Procedural Sky PMREM Environment Map (Crisp Glass Reflections)
     ------------------------------------------------------------------------ */
  function createProceduralEnvMap(renderer, isNight) {
    var c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    var ctx = c.getContext("2d");
    var g = ctx.createLinearGradient(0, 0, 0, 128);
    if (isNight) {
      g.addColorStop(0.00, "#0d1a33");
      g.addColorStop(0.38, "#1b2c4d");
      g.addColorStop(0.50, "#2f3c58");
      g.addColorStop(0.52, "#242228");
      g.addColorStop(1.00, "#14161c");
    } else {
      g.addColorStop(0.00, "#5186c8");
      g.addColorStop(0.35, "#94bae2");
      g.addColorStop(0.49, "#cfdbe6");
      g.addColorStop(0.52, "#7c828a");
      g.addColorStop(1.00, "#464b52");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);

    if (isNight) {
      var rad = ctx.createRadialGradient(78, 42, 2, 78, 42, 30);
      rad.addColorStop(0, "rgba(180,210,255,0.45)");
      rad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = rad;
      ctx.fillRect(44, 10, 68, 68);
    }

    var eqTex = new THREE.CanvasTexture(c);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.encoding = THREE.sRGBEncoding;
    eqTex.needsUpdate = true;

    var pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    var rt = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmrem.dispose();
    return rt;
  }

  /* ------------------------------------------------------------------------
     M3 Architectural Canopy Cluster Geometry & Soft Cloud Shadow Texture
     ------------------------------------------------------------------------ */
  var TREE_PALETTE_HEX = [
    0x1b4721, // Deep forest green
    0x255e2c, // Saturated emerald
    0x337634, // Mid sunlit canopy
    0x4a8a39, // Warm olive canopy
    0x5d9a44, // Bright crown green
    0x14381b  // Shaded pine green
  ];

  function createTreeClusterGeometry() {
    var pos = [];
    var norm = [];
    var col = [];

    function appendGeom(srcGeo, ox, oy, oz, sx, sy, sz, shadeBot, shadeTop) {
      var g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo;
      var pAttr = g.attributes.position;
      var nAttr = g.attributes.normal;
      var count = pAttr.count;
      var minY = Infinity, maxY = -Infinity;
      for (var i = 0; i < count; i++) {
        var y = pAttr.getY(i) * sy + oy;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      var spanY = Math.max(0.01, maxY - minY);
      for (var j = 0; j < count; j++) {
        var px = pAttr.getX(j) * sx + ox;
        var py = pAttr.getY(j) * sy + oy;
        var pz = pAttr.getZ(j) * sz + oz;
        pos.push(px, py, pz);
        if (nAttr) {
          var nx = nAttr.getX(j) / Math.max(0.1, sx);
          var ny = nAttr.getY(j) / Math.max(0.1, sy);
          var nz = nAttr.getZ(j) / Math.max(0.1, sz);
          var nl = Math.hypot(nx, ny, nz) || 1;
          norm.push(nx / nl, ny / nl, nz / nl);
        } else {
          norm.push(0, 1, 0);
        }
        var t = (py - minY) / spanY;
        var r = shadeBot[0] + (shadeTop[0] - shadeBot[0]) * t;
        var gr = shadeBot[1] + (shadeTop[1] - shadeBot[1]) * t;
        var b = shadeBot[2] + (shadeTop[2] - shadeBot[2]) * t;
        col.push(r, gr, b);
      }
      if (g !== srcGeo) g.dispose();
      srcGeo.dispose();
    }

    // Short dark trunk + 4 overlapping lush sculpted canopy lobes (~90 tris total, deep saturated model greens)
    appendGeom(new THREE.CylinderGeometry(0.48, 0.68, 3.2, 5), 0, 1.6, 0, 1, 1, 1, [0.20, 0.14, 0.10], [0.30, 0.23, 0.16]);
    appendGeom(new THREE.IcosahedronGeometry(3.5, 0), 0.0, 5.1, 0.0, 1.08, 0.94, 1.05, [0.42, 0.48, 0.40], [0.88, 0.92, 0.80]);
    appendGeom(new THREE.IcosahedronGeometry(2.75, 0), 1.65, 4.1, 1.05, 1.02, 0.88, 0.96, [0.38, 0.44, 0.36], [0.82, 0.86, 0.74]);
    appendGeom(new THREE.IcosahedronGeometry(2.65, 0), -1.55, 4.3, -0.95, 0.98, 0.90, 1.02, [0.40, 0.46, 0.38], [0.84, 0.88, 0.76]);
    appendGeom(new THREE.IcosahedronGeometry(2.25, 0), -0.45, 5.8, 1.25, 0.94, 0.86, 0.94, [0.44, 0.50, 0.42], [0.90, 0.94, 0.82]);

    var merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    merged.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    merged.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    merged.computeBoundingSphere();
    return merged;
  }

  function createCloudPuffTexture() {
    var c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    var ctx = c.getContext("2d");
    var blobs = [
      { x: 128, y: 126, r: 96, a: 0.46, col: "248, 250, 254" },
      { x: 96, y: 138, r: 74, a: 0.40, col: "238, 243, 250" },
      { x: 162, y: 136, r: 76, a: 0.40, col: "242, 246, 252" },
      { x: 128, y: 102, r: 68, a: 0.48, col: "255, 255, 255" },
      { x: 128, y: 158, r: 78, a: 0.28, col: "198, 210, 226" }
    ];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var g = ctx.createRadialGradient(b.x, b.y, b.r * 0.08, b.x, b.y, b.r);
      g.addColorStop(0.0, "rgba(" + b.col + ", " + b.a + ")");
      g.addColorStop(0.45, "rgba(" + b.col + ", " + (b.a * 0.55).toFixed(3) + ")");
      g.addColorStop(0.78, "rgba(" + b.col + ", " + (b.a * 0.14).toFixed(3) + ")");
      g.addColorStop(1.0, "rgba(" + b.col + ", 0.0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function createCloudShadowTexture() {
    var c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    var ctx = c.getContext("2d");
    var g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0.0, "rgba(8, 14, 24, 0.44)");
    g.addColorStop(0.48, "rgba(8, 14, 24, 0.24)");
    g.addColorStop(0.82, "rgba(8, 14, 24, 0.06)");
    g.addColorStop(1.0, "rgba(8, 14, 24, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function stampPolygonScanlineXZ(grid, gridN, cellMinX, cellMinZ, spanM, rings, bit, dilateBit) {
    if (!rings || !rings[0] || rings[0].length < 3) return;
    var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    var outer = rings[0];
    for (var i = 0; i < outer.length; i++) {
      if (outer[i][0] < minX) minX = outer[i][0];
      if (outer[i][0] > maxX) maxX = outer[i][0];
      if (outer[i][1] < minZ) minZ = outer[i][1];
      if (outer[i][1] > maxZ) maxZ = outer[i][1];
    }
    var gz0 = Math.max(0, Math.floor(((minZ - cellMinZ) / spanM) * gridN));
    var gz1 = Math.min(gridN - 1, Math.ceil(((maxZ - cellMinZ) / spanM) * gridN));
    var gx0 = Math.max(0, Math.floor(((minX - cellMinX) / spanM) * gridN));
    var gx1 = Math.min(gridN - 1, Math.ceil(((maxX - cellMinX) / spanM) * gridN));
    if (gz1 < 0 || gz0 >= gridN || gx1 < 0 || gx0 >= gridN) return;

    var xs = [];
    for (var gz = gz0; gz <= gz1; gz++) {
      var wz = cellMinZ + ((gz + 0.5) / gridN) * spanM;
      xs.length = 0;
      for (var ri = 0; ri < rings.length; ri++) {
        var r = rings[ri];
        if (!r || r.length < 3) continue;
        for (var e = 0, n = r.length; e < n; e++) {
          var a = r[e], b = r[(e + 1) % n];
          if ((a[1] <= wz && b[1] > wz) || (b[1] <= wz && a[1] > wz)) {
            xs.push(a[0] + ((wz - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
          }
        }
      }
      if (xs.length < 2) continue;
      xs.sort(function (u, v) { return u - v; });
      for (var k = 0; k + 1 < xs.length; k += 2) {
        var c0 = Math.max(0, Math.floor(((xs[k] - cellMinX) / spanM) * gridN));
        var c1 = Math.min(gridN - 1, Math.floor(((xs[k + 1] - cellMinX) / spanM) * gridN));
        for (var gx = c0; gx <= c1; gx++) {
          grid[gz * gridN + gx] |= bit;
        }
      }
    }
    if (dilateBit) {
      var d0z = Math.max(0, gz0 - 1), d1z = Math.min(gridN - 1, gz1 + 1);
      var d0x = Math.max(0, gx0 - 1), d1x = Math.min(gridN - 1, gx1 + 1);
      for (var dz = d0z; dz <= d1z; dz++) {
        for (var dx = d0x; dx <= d1x; dx++) {
          grid[dz * gridN + dx] |= dilateBit;
        }
      }
    }
  }

  function stampPolylineGridXZ(grid, gridN, cellMinX, cellMinZ, spanM, pts, bit, radiusCells) {
    if (!pts || pts.length < 2) return;
    var rad = radiusCells || 1;
    var stepM = (spanM / gridN) * 0.75;
    for (var i = 0; i < pts.length - 1; i++) {
      var ax = pts[i][0], az = pts[i][1];
      var bx = pts[i + 1][0], bz = pts[i + 1][1];
      var len = Math.hypot(bx - ax, bz - az);
      if (len < 0.2) continue;
      var steps = Math.max(1, Math.min(180, Math.ceil(len / stepM)));
      for (var s = 0; s <= steps; s++) {
        var t = s / steps;
        var px = ax + (bx - ax) * t;
        var pz = az + (bz - az) * t;
        var gx = Math.floor(((px - cellMinX) / spanM) * gridN);
        var gz = Math.floor(((pz - cellMinZ) / spanM) * gridN);
        if (gx < -rad || gx >= gridN + rad || gz < -rad || gz >= gridN + rad) continue;
        for (var oz = -rad; oz <= rad; oz++) {
          var rz = gz + oz;
          if (rz < 0 || rz >= gridN) continue;
          for (var ox = -rad; ox <= rad; ox++) {
            var rx = gx + ox;
            if (rx < 0 || rx >= gridN) continue;
            grid[rz * gridN + rx] |= bit;
          }
        }
      }
    }
  }

  /* ------------------------------------------------------------------------
     Batched Geometry Builder for a Single Spatial Cell
     ------------------------------------------------------------------------ */
  function buildCellGeometry(cellPolygons, origin, landmarksNearby) {
    var positions = [];
    var normals = [];
    var uvs = [];
    var atlasRects = [];
    var propsArr = [];
    var buildingCount = 0;

    var cosLat = Math.cos((origin.lat * Math.PI) / 180);
    var metersPerDegLat = 111320;
    var metersPerDegLng = 111320 * Math.max(0.15, cosLat);

    function toLocalXZ(lng, lat) {
      return [
        (lng - origin.lng) * metersPerDegLng,
        -(lat - origin.lat) * metersPerDegLat // +Z is south, matching Mercator +Y
      ];
    }

    function pushVert(x, y, z, nx, ny, nz, u, v, rect, ao, bright, nightW, tint) {
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
      atlasRects.push(rect.u0, rect.v0, rect.uW, rect.vH);
      propsArr.push(ao, bright, nightW, tint);
    }

    function pushWallQuad(ax, az, bx, bz, y0, y1, u0, u1, v0, v1, rect, ao0, ao1, bright, nightW, tint) {
      var dx = bx - ax;
      var dz = bz - az;
      var len = Math.hypot(dx, dz);
      if (len < 0.05 || y1 <= y0 + 0.05) return;
      // Outward normal for CCW outer ring in XZ (+Y up): (dz, 0, -dx) normalized
      var nx = dz / len;
      var nz = -dx / len;

      pushVert(ax, y0, az, nx, 0, nz, u0, v0, rect, ao0, bright, nightW, tint);
      pushVert(bx, y1, bz, nx, 0, nz, u1, v1, rect, ao1, bright, nightW, tint);
      pushVert(bx, y0, bz, nx, 0, nz, u1, v0, rect, ao0, bright, nightW, tint);

      pushVert(ax, y0, az, nx, 0, nz, u0, v0, rect, ao0, bright, nightW, tint);
      pushVert(ax, y1, az, nx, 0, nz, u0, v1, rect, ao1, bright, nightW, tint);
      pushVert(bx, y1, bz, nx, 0, nz, u1, v1, rect, ao1, bright, nightW, tint);
    }

    function pushBox(cx, cz, halfW, halfD, y0, y1, wallRect, roofRect, bright, nightW, tint) {
      var x0 = cx - halfW, x1 = cx + halfW;
      var z0 = cz - halfD, z1 = cz + halfD;
      var wM = halfW * 2, dM = halfD * 2, hM = y1 - y0;
      var vTop = hM / wallRect.modH;
      // 4 walls matching outer polygon orientation (area > 0 in XZ -> outward normals)
      pushWallQuad(x0, z0, x1, z0, y0, y1, 0, wM / wallRect.modW, 0, vTop, wallRect, 0.72, 1.0, bright, nightW, tint);
      pushWallQuad(x1, z0, x1, z1, y0, y1, 0, dM / wallRect.modW, 0, vTop, wallRect, 0.72, 1.0, bright, nightW, tint);
      pushWallQuad(x1, z1, x0, z1, y0, y1, 0, wM / wallRect.modW, 0, vTop, wallRect, 0.72, 1.0, bright, nightW, tint);
      pushWallQuad(x0, z1, x0, z0, y0, y1, 0, dM / wallRect.modW, 0, vTop, wallRect, 0.72, 1.0, bright, nightW, tint);
      // Roof
      var uA = x0 / roofRect.modW, uB = x1 / roofRect.modW;
      var vA = z0 / roofRect.modH, vB = z1 / roofRect.modH;
      pushVert(x0, y1, z1, 0, 1, 0, uA, vB, roofRect, 1.0, bright, 0.0, tint);
      pushVert(x1, y1, z1, 0, 1, 0, uB, vB, roofRect, 1.0, bright, 0.0, tint);
      pushVert(x1, y1, z0, 0, 1, 0, uB, vA, roofRect, 1.0, bright, 0.0, tint);
      pushVert(x0, y1, z1, 0, 1, 0, uA, vB, roofRect, 1.0, bright, 0.0, tint);
      pushVert(x1, y1, z0, 0, 1, 0, uB, vA, roofRect, 1.0, bright, 0.0, tint);
      pushVert(x0, y1, z0, 0, 1, 0, uA, vA, roofRect, 1.0, bright, 0.0, tint);
    }

    for (var i = 0; i < cellPolygons.length; i++) {
      var item = cellPolygons[i];
      var outer = sanitizeRing(item.rings[0].map(function (pt) { return toLocalXZ(pt[0], pt[1]); }));
      if (outer.length < 3) continue;

      var signedA = computeSignedAreaXZ(outer);
      var areaM2 = Math.abs(signedA);
      if (areaM2 < 4) continue;
      if (signedA < 0) outer.reverse();

      // Compute local centroid & bounding box
      var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      var sumX = 0, sumZ = 0;
      for (var p = 0; p < outer.length; p++) {
        var px = outer[p][0], pz = outer[p][1];
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
        sumX += px;
        sumZ += pz;
      }
      var cx = sumX / outer.length;
      var cz = sumZ / outer.length;

      // Cross-tile consistent hash: OSM id when single polygon, else quantized geographic centroid
      var bHash = item.bHash;
      var knownH = item.knownH;
      var minH = item.minH;

      var H;
      if (knownH > 3) {
        H = knownH * 1.15;
      } else {
        var rH = randFromHash(bHash, 1);
        if (areaM2 < 140) {
          H = 6.5 + rH * 7.5; // 6.5m - 14m dense neighborhood
        } else if (areaM2 < 460) {
          H = 12.0 + rH * 16.0; // 12m - 28m mid-rise
        } else {
          H = 16.0 + rH * 24.0; // 16m - 40m large commercial/civic blocks
        }
      }
      if (H <= minH + 1.2) H = minH + 4.5;

      // Spatial exclusion against bespoke 3D landmarks (prevents Z-fighting/clipping)
      var skipForLandmark = false;
      for (var l = 0; l < landmarksNearby.length; l++) {
        var lm = landmarksNearby[l];
        var dLm = Math.hypot(cx - lm.lx, cz - lm.lz);
        if (dLm < lm.radius * 0.92 && (H >= 24 || lm.height >= 100)) {
          skipForLandmark = true;
          break;
        }
      }
      if (skipForLandmark) continue;

      // Archetype selection (deterministic from height + bHash)
      var rArche = randFromHash(bHash, 2);
      var rRoof = randFromHash(bHash, 3);
      var wallIdx, roofIdx;
      if (H >= 65) {
        wallIdx = rArche < 0.50 ? 0 : rArche < 0.85 ? 1 : 2;
        roofIdx = rRoof < 0.60 ? 5 : 7;
      } else if (H >= 26) {
        wallIdx = rArche < 0.34 ? 2 : rArche < 0.62 ? 1 : rArche < 0.84 ? 4 : 0;
        roofIdx = rRoof < 0.55 ? 5 : 7;
      } else {
        wallIdx = rArche < 0.60 ? 3 : rArche < 0.84 ? 2 : 4;
        roofIdx = rRoof < 0.62 ? 6 : rRoof < 0.85 ? 5 : 7;
      }

      var wallRect = ATLAS_CELLS[wallIdx];
      var roofRect = ATLAS_CELLS[roofIdx];
      var bright = 0.80 + randFromHash(bHash, 4) * 0.24;
      var rNight = randFromHash(bHash, 5);
      var nightW = (wallIdx === 0 || wallIdx === 1)
        ? (rNight < 0.25 ? 0.16 + rNight * 0.6 : rNight < 0.75 ? 0.42 + rNight * 0.36 : 0.82 + rNight * 0.24)
        : (rNight < 0.30 ? 0.10 : 0.24 + rNight * 0.46);
      var tint = (randFromHash(bHash, 6) - 0.5) * 0.14;

      // Holes sanitization (CW)
      var holes = [];
      for (var hr = 1; hr < item.rings.length; hr++) {
        var holeRing = sanitizeRing(item.rings[hr].map(function (pt) { return toLocalXZ(pt[0], pt[1]); }));
        if (holeRing.length < 3) continue;
        if (computeSignedAreaXZ(holeRing) > 0) holeRing.reverse();
        holes.push(holeRing);
      }

      // Build walls for outer ring + holes, with crisp ground contact AO band [minH .. minH + 8.5m]
      var aoSplitY = minH + Math.min(8.5, (H - minH) * 0.45);
      var allRings = [outer].concat(holes);
      for (var ri = 0; ri < allRings.length; ri++) {
        var ring = allRings[ri];
        var perim = 0;
        for (var e = 0; e < ring.length; e++) {
          var pA = ring[e];
          var pB = ring[(e + 1) % ring.length];
          var edgeLen = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
          if (edgeLen < 0.08) continue;
          var u0 = perim / wallRect.modW;
          var u1 = (perim + edgeLen) / wallRect.modW;
          perim += edgeLen;

          var aoBase = minH < 1.0 ? 0.36 : 0.74;
          if (H - minH > 10.5) {
            var vMid = (aoSplitY - minH) / wallRect.modH;
            var vTop = (H - minH) / wallRect.modH;
            pushWallQuad(pA[0], pA[1], pB[0], pB[1], minH, aoSplitY, u0, u1, 0, vMid, wallRect, aoBase, 0.98, bright, nightW, tint);
            pushWallQuad(pA[0], pA[1], pB[0], pB[1], aoSplitY, H, u0, u1, vMid, vTop, wallRect, 0.98, 1.0, bright, nightW, tint);
          } else {
            var vFull = (H - minH) / wallRect.modH;
            pushWallQuad(pA[0], pA[1], pB[0], pB[1], minH, H, u0, u1, 0, vFull, wallRect, aoBase, 0.98, bright, nightW, tint);
          }
        }
      }

      // Roof triangulation (Earcut with holes)
      var roofTris = triangulatePolygonXZ(outer, holes);
      for (var t = 0; t < roofTris.length; t += 3) {
        var ta = roofTris[t];
        var tb = roofTris[t + 1];
        var tc = roofTris[t + 2];
        // Ensure upward +Y normal: (tb - ta) x (tc - ta) has negative Y if CW in XZ; in XZ, CCW (ax*bz - az*bx > 0) gives +Y normal via (ta, tc, tb)
        var crossXZ = (tb[0] - ta[0]) * (tc[1] - ta[1]) - (tb[1] - ta[1]) * (tc[0] - ta[0]);
        var vA = ta, vB = crossXZ > 0 ? tc : tb, vC = crossXZ > 0 ? tb : tc;
        pushVert(vA[0], H, vA[1], 0, 1, 0, vA[0] / roofRect.modW, vA[1] / roofRect.modH, roofRect, 0.96, bright, 0.0, tint);
        pushVert(vB[0], H, vB[1], 0, 1, 0, vB[0] / roofRect.modW, vB[1] / roofRect.modH, roofRect, 0.96, bright, 0.0, tint);
        pushVert(vC[0], H, vC[1], 0, 1, 0, vC[0] / roofRect.modW, vC[1] / roofRect.modH, roofRect, 0.96, bright, 0.0, tint);
      }

      // Rooftop mechanical crown / penthouse setback on mid-tall buildings (>= 28m, non-hole large footprint)
      if (H >= 28 && areaM2 >= 260 && holes.length === 0) {
        var spanX = maxX - minX;
        var spanZ = maxZ - minZ;
        var ratio = Math.min(spanX, spanZ) / Math.max(1, Math.max(spanX, spanZ));
        if (ratio > 0.32) {
          var phW = Math.min(18, spanX * 0.24);
          var phD = Math.min(18, spanZ * 0.24);
          var phH = 3.2 + randFromHash(bHash, 7) * 4.5;
          if (phW >= 3.2 && phD >= 3.2) {
            pushBox(cx, cz, phW, phD, H, H + phH, ATLAS_CELLS[4], ATLAS_CELLS[7], bright * 0.94, 0.05, tint * 0.5);
          }
        }
      }

      buildingCount++;
    }

    if (!positions.length) return null;

    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute("aAtlasRect", new THREE.Float32BufferAttribute(atlasRects, 4));
    geo.setAttribute("aProps", new THREE.Float32BufferAttribute(propsArr, 4));
    geo.computeBoundingSphere();

    return { geometry: geo, buildingCount: buildingCount };
  }

  /* ------------------------------------------------------------------------
     M3 Per-Cell Instanced 3D Tree Scatter (Zero Building/Water/Road Clip)
     ------------------------------------------------------------------------ */
  var sharedOccGrid = new Uint8Array(TREE_GRID_N * TREE_GRID_N);

  function buildCellTreesMesh(cellBldgs, cellEnv, origin, treeGeo, treeMat, treeColors) {
    if (!treeGeo || !treeMat || !origin) return null;
    var spanLng = CELL_DEG;
    var spanLat = CELL_DEG;
    var cosLat = Math.cos((origin.lat * Math.PI) / 180);
    var mPerDegLat = 111320;
    var mPerDegLng = 111320 * Math.max(0.15, cosLat);
    var halfW = spanLng * mPerDegLng * 0.5;
    var halfD = spanLat * mPerDegLat * 0.5;
    var spanM = Math.max(halfW, halfD) * 2;
    var cellMinX = -spanM * 0.5;
    var cellMinZ = -spanM * 0.5;

    function toXZ(lng, lat) {
      return [(lng - origin.lng) * mPerDegLng, -(lat - origin.lat) * mPerDegLat];
    }

    sharedOccGrid.fill(0);

    // 1. Stamp water (bit 2)
    var waters = (cellEnv && cellEnv.waters) || [];
    for (var w = 0; w < waters.length; w++) {
      var wr = waters[w].map(function (ring) { return ring.map(function (pt) { return toXZ(pt[0], pt[1]); }); });
      stampPolygonScanlineXZ(sharedOccGrid, TREE_GRID_N, cellMinX, cellMinZ, spanM, wr, 2, 2);
    }

    // 2. Stamp buildings (bit 1) + yard dilation (bit 16)
    var lowYards = [];
    for (var b = 0; b < cellBldgs.length; b++) {
      var item = cellBldgs[b];
      var br = item.rings.map(function (ring) { return ring.map(function (pt) { return toXZ(pt[0], pt[1]); }); });
      stampPolygonScanlineXZ(sharedOccGrid, TREE_GRID_N, cellMinX, cellMinZ, spanM, br, 1, 16);
      if (item.knownH <= 16 && lowYards.length < 180 && br[0] && br[0].length >= 3) {
        lowYards.push({ pt: br[0][0], h: item.bHash });
      }
    }

    // 3. Stamp roads (bit 4) — keep minor streets tight (rad 0) so pocket greenery & interchange loops stay lush
    var roads = (cellEnv && cellEnv.roads) || [];
    var roadLinesXZ = [];
    for (var r = 0; r < roads.length; r++) {
      var rd = roads[r];
      var lineXZ = rd.coords.map(function (pt) { return toXZ(pt[0], pt[1]); });
      var radCells = (rd.cls === "motorway" || rd.cls === "trunk" || rd.cls === "primary") ? 1 : 0;
      stampPolylineGridXZ(sharedOccGrid, TREE_GRID_N, cellMinX, cellMinZ, spanM, lineXZ, 4, radCells);
      if (rd.cls === "motorway" || rd.cls === "trunk" || rd.cls === "primary" || rd.cls === "secondary") {
        roadLinesXZ.push({ pts: lineXZ, cls: rd.cls });
      }
    }

    // 4. Stamp dense parks/woods/grass (bit 8)
    var greens = (cellEnv && cellEnv.greens) || [];
    for (var g = 0; g < greens.length; g++) {
      var gr = greens[g].rings.map(function (ring) { return ring.map(function (pt) { return toXZ(pt[0], pt[1]); }); });
      stampPolygonScanlineXZ(sharedOccGrid, TREE_GRID_N, cellMinX, cellMinZ, spanM, gr, 8, 0);
    }

    function occAtXZ(x, z) {
      var gx = Math.floor(((x - cellMinX) / spanM) * TREE_GRID_N);
      var gz = Math.floor(((z - cellMinZ) / spanM) * TREE_GRID_N);
      if (gx < 0 || gx >= TREE_GRID_N || gz < 0 || gz >= TREE_GRID_N) return 255;
      return sharedOccGrid[gz * TREE_GRID_N + gx];
    }

    var instances = [];
    var cellStepM = spanM / TREE_GRID_N;
    var cellSeed = hash32Int((Math.round(origin.lng * 2000) * 73856093) ^ (Math.round(origin.lat * 2000) * 19349663));

    function tryPushTree(x, z, sMin, sMax, seedVal) {
      if (instances.length >= MAX_TREES_PER_CELL) return;
      if (x < -halfW + 3 || x > halfW - 3 || z < -halfD + 3 || z > halfD - 3) return;
      var occ = occAtXZ(x, z);
      if ((occ & (1 | 2 | 4 | 32)) !== 0) return; // Never clip bldg/water/road/existing tree
      var gx = Math.floor(((x - cellMinX) / spanM) * TREE_GRID_N);
      var gz = Math.floor(((z - cellMinZ) / spanM) * TREE_GRID_N);
      sharedOccGrid[gz * TREE_GRID_N + gx] |= 32; // Mark tree cell to prevent excessive clump stacking

      var sXZ = sMin + randFromHash(seedVal, 11) * (sMax - sMin);
      var sY = sXZ * (0.88 + randFromHash(seedVal, 12) * 0.42);
      var rotY = randFromHash(seedVal, 13) * Math.PI * 2;
      var colIdx = hash32Int(seedVal ^ 0x9e3779b9) % treeColors.length;
      instances.push({ x: x, z: z, sXZ: sXZ, sY: sY, rotY: rotY, colIdx: colIdx });
    }

    // Priority A: Lush dense park & wood canopy carpets (uniform across full polygon even in huge forests)
    var greenCandidates = [];
    for (var gz = 1; gz < TREE_GRID_N - 1; gz += 1) {
      for (var gx = 1; gx < TREE_GRID_N - 1; gx += 1) {
        var bit = sharedOccGrid[gz * TREE_GRID_N + gx];
        if ((bit & 8) === 0 || (bit & (1 | 2 | 4)) !== 0) continue;
        greenCandidates.push((gz << 8) | gx);
      }
    }
    var parkBudget = MAX_TREES_PER_CELL - 90;
    var candLen = greenCandidates.length;
    var parkStep = candLen > parkBudget ? candLen / parkBudget : 1;
    var scaleBoost = candLen > parkBudget ? Math.min(1.42, 1.0 + (candLen / parkBudget - 1) * 0.14) : 1.0;
    var takeCount = Math.min(candLen, parkBudget);
    for (var ci = 0; ci < takeCount; ci++) {
      var packed = greenCandidates[Math.floor(ci * parkStep)];
      var cgz = packed >>> 8;
      var cgx = packed & 255;
      var h = hash32Int(cellSeed ^ (cgx * 374761393 + cgz * 668265263));
      if (candLen <= parkBudget && randFromHash(h, 1) > 0.90) continue;
      var wx = cellMinX + ((cgx + 0.5 + (randFromHash(h, 2) - 0.5) * 0.72) / TREE_GRID_N) * spanM;
      var wz = cellMinZ + ((cgz + 0.5 + (randFromHash(h, 3) - 0.5) * 0.72) / TREE_GRID_N) * spanM;
      tryPushTree(wx, wz, 1.08 * scaleBoost, 1.82 * scaleBoost, h);
    }

    // Priority B: Boulevard & highway interchange green verges
    for (var rIdx = 0; rIdx < roadLinesXZ.length && instances.length < MAX_TREES_PER_CELL - 20; rIdx++) {
      var rl = roadLinesXZ[rIdx].pts;
      var offsetDist = (roadLinesXZ[rIdx].cls === "secondary") ? 8.5 : 11.5;
      var stepDist = 23;
      var accum = 0;
      for (var seg = 0; seg < rl.length - 1; seg++) {
        var ax = rl[seg][0], az = rl[seg][1];
        var bx = rl[seg + 1][0], bz = rl[seg + 1][1];
        var slen = Math.hypot(bx - ax, bz - az);
        if (slen < 1) continue;
        var nx = -(bz - az) / slen;
        var nz = (bx - ax) / slen;
        var dist = accum;
        while (dist < slen && instances.length < MAX_TREES_PER_CELL - 10) {
          var t = dist / slen;
          var rx = ax + (bx - ax) * t;
          var rz = az + (bz - az) * t;
          var vh = hash32Int(cellSeed ^ Math.round(rx * 10) ^ (Math.round(rz * 10) * 131));
          if (randFromHash(vh, 5) < 0.72) {
            var side = (vh & 1) ? 1 : -1;
            tryPushTree(rx + nx * offsetDist * side, rz + nz * offsetDist * side, 0.75, 1.22, vh);
            if (randFromHash(vh, 6) < 0.42) {
              tryPushTree(rx - nx * offsetDist * side, rz - nz * offsetDist * side, 0.72, 1.15, vh ^ 77);
            }
          }
          dist += stepDist;
        }
        accum = dist - slen;
      }
    }

    // Priority C: Low-rise neighborhood pocket trees in gaps/courtyards
    for (var ly = 0; ly < lowYards.length && instances.length < MAX_TREES_PER_CELL; ly++) {
      var yd = lowYards[ly];
      var ySeed = yd.h;
      if (randFromHash(ySeed, 9) > 0.42) continue;
      var ang = randFromHash(ySeed, 10) * Math.PI * 2;
      var radM = cellStepM * (1.2 + randFromHash(ySeed, 11) * 1.1);
      tryPushTree(yd.pt[0] + Math.cos(ang) * radM, yd.pt[1] + Math.sin(ang) * radM, 0.65, 1.05, ySeed);
    }

    if (!instances.length) return null;

    var imesh = new THREE.InstancedMesh(treeGeo, treeMat, instances.length);
    imesh.castShadow = true;
    imesh.receiveShadow = true;
    imesh.frustumCulled = false;

    var dummy = new THREE.Object3D();
    for (var k = 0; k < instances.length; k++) {
      var inst = instances[k];
      dummy.position.set(inst.x, 0, inst.z);
      dummy.rotation.set(0, inst.rotY, 0);
      dummy.scale.set(inst.sXZ, inst.sY, inst.sXZ);
      dummy.updateMatrix();
      imesh.setMatrixAt(k, dummy.matrix);
      imesh.setColorAt(k, treeColors[inst.colIdx]);
    }
    imesh.instanceMatrix.needsUpdate = true;
    if (imesh.instanceColor) imesh.instanceColor.needsUpdate = true;
    return imesh;
  }

  /* ------------------------------------------------------------------------
     CustomLayer Factory
     ------------------------------------------------------------------------ */
  function createCustomLayer(getState) {
    var mapRef = null;
    var renderer = null;
    var scene = null;
    var camera = null;
    var sunLight = null;
    var fillLight = null;
    var hemiLight = null;
    var dayEnvRT = null;
    var nightEnvRT = null;
    var shadowPlane = null;
    var buildingMat = null;
    var atlas = null;

    var treeGeo = null;
    var treeMat = null;
    var treeColors = null;

    var cloudPuffTex = null;
    var cloudMat = null;
    var cloudGeo = null;
    var cloudsMesh = null;
    var cloudShadowTex = null;
    var cloudShadowMat = null;
    var cloudShadowGeo = null;
    var cloudShadowsMesh = null;
    var cloudClusters = [];

    var trafficBodyGeo = null;
    var trafficBodyMat = null;
    var trafficBodyMesh = null;
    var trafficBodyAlphaAttr = null;
    var trafficLightGeo = null;
    var trafficLightMat = null;
    var trafficLightMesh = null;
    var trafficLightAlphaAttr = null;
    var trafficBodyDummy = null;
    var trafficLightDummy = null;
    var trafficColorPalette = null;
    var trafficRoads = [];
    var trafficAgents = [];
    var trafficPoolDirty = true;
    var trafficLastRebuildMs = 0;
    var trafficOriginEpoch = 0;
    var lastTrafficCenter = null;

    var sceneOrigin = null; // { lng, lat, mcX, mcY, meterScale }
    var worldGroup = null;
    var cellsGroup = null;
    var landmarksGroup = null;
    var atmosphereGroup = null;

    var cellCache = {}; // key -> { key, cx, cy, mesh, treeMesh, treeCount, buildingCount }
    var cellOrder = [];
    var landmarkEntries = {}; // id -> { spec, group }

    var pendingDataRefresh = true;
    var sourceDataVersion = 1;
    var cachedBucketState = { version: -1, buckets: null, envBuckets: null, keysMap: {} };
    var frameCounter = 0;
    var shadowDirty = true;
    var lastSnapShadowKey = "";
    var repaintQueued = false;

    function queueNextRepaint() {
      if (repaintQueued || !mapRef || document.hidden) return;
      repaintQueued = true;
      requestAnimationFrame(function () {
        repaintQueued = false;
        if (mapRef && !document.hidden) mapRef.triggerRepaint();
      });
    }

    // Separate Steady-State vs Pan-Loading Rolling Telemetry
    var frameTimes = [];
    var steadyFrameTimes = [];
    var loadingFrameTimes = [];
    var lastRenderTime = 0;
    var stats = {
      active: false,
      fps: 0,
      frameTimeP50Ms: 0,
      frameTimeP95Ms: 0,
      steadyFps: 0,
      steadyP50Ms: 0,
      steadyP95Ms: 0,
      steadySamples: 0,
      loadingP50Ms: 0,
      loadingP95Ms: 0,
      loadingSamples: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
      cachedCells: 0,
      visibleCells: 0,
      buildingCount: 0,
      treeCount: 0,
      cloudCount: 0,
      vehicleCount: 0,
      landmarkCount: 0,
      metersPerPx: 0
    };

    function getOriginMetersOffset(lng, lat) {
      if (!sceneOrigin) return { x: 0, z: 0 };
      var cosLat = Math.cos((sceneOrigin.lat * Math.PI) / 180);
      return {
        x: (lng - sceneOrigin.lng) * 111320 * Math.max(0.15, cosLat),
        z: -(lat - sceneOrigin.lat) * 111320
      };
    }

    function snapOrigin(center) {
      var lng = Math.round(center.lng / ORIGIN_SNAP_DEG) * ORIGIN_SNAP_DEG;
      var lat = Math.round(center.lat / ORIGIN_SNAP_DEG) * ORIGIN_SNAP_DEG;
      var mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
      return {
        lng: lng,
        lat: lat,
        mcX: mc.x,
        mcY: mc.y,
        meterScale: mc.meterInMercatorCoordinateUnits()
      };
    }

    function disposeCell(key) {
      var entry = cellCache[key];
      if (!entry) return;
      if (entry.mesh) {
        if (cellsGroup) cellsGroup.remove(entry.mesh);
        if (entry.mesh.geometry) entry.mesh.geometry.dispose();
      }
      if (entry.treeMesh) {
        if (cellsGroup) cellsGroup.remove(entry.treeMesh);
        if (typeof entry.treeMesh.dispose === "function") entry.treeMesh.dispose();
      }
      delete cellCache[key];
      var idx = cellOrder.indexOf(key);
      if (idx !== -1) cellOrder.splice(idx, 1);
    }

    function clearAllCells() {
      var keys = Object.keys(cellCache);
      for (var i = 0; i < keys.length; i++) {
        disposeCell(keys[i]);
      }
      cellOrder = [];
      sourceDataVersion++;
      cachedBucketState.buckets = null;
      cachedBucketState.envBuckets = null;
      pendingDataRefresh = true;
      trafficPoolDirty = true;
      shadowDirty = true;
    }

    function evictLruIfNeeded(activeKeysSet) {
      while (cellOrder.length > MAX_CACHED_CELLS) {
        var victim = null;
        for (var i = 0; i < cellOrder.length; i++) {
          var k = cellOrder[i];
          if (!activeKeysSet[k]) {
            victim = k;
            break;
          }
        }
        if (!victim) victim = cellOrder[0];
        disposeCell(victim);
      }
    }

    function touchCellOrder(key) {
      var idx = cellOrder.indexOf(key);
      if (idx !== -1) cellOrder.splice(idx, 1);
      cellOrder.push(key);
    }

    function getVisibleCellCoords() {
      if (!mapRef) return [];
      var center = mapRef.getCenter();
      var z = mapRef.getZoom();
      var b = null;
      try { b = mapRef.getBounds(); } catch (_) {}

      var maxSpanLng = Math.min(0.052, Math.max(0.022, 0.022 * Math.pow(2, 15.3 - z)));
      var maxSpanLat = maxSpanLng * 0.92;

      var minLng = b ? Math.max(center.lng - maxSpanLng, b.getWest() - CELL_DEG * 0.6) : center.lng - maxSpanLng;
      var maxLng = b ? Math.min(center.lng + maxSpanLng, b.getEast() + CELL_DEG * 0.6) : center.lng + maxSpanLng;
      var minLat = b ? Math.max(center.lat - maxSpanLat, b.getSouth() - CELL_DEG * 0.6) : center.lat - maxSpanLat;
      var maxLat = b ? Math.min(center.lat + maxSpanLat, b.getNorth() + CELL_DEG * 0.6) : center.lat + maxSpanLat;

      var minCx = Math.floor(minLng / CELL_DEG);
      var maxCx = Math.floor(maxLng / CELL_DEG);
      var minCy = Math.floor(minLat / CELL_DEG);
      var maxCy = Math.floor(maxLat / CELL_DEG);

      var canvas = mapRef.getCanvas();
      var W = (canvas && canvas.clientWidth) || window.innerWidth || 1440;
      var H = (canvas && canvas.clientHeight) || window.innerHeight || 900;
      var anchorX = W * 0.50;
      var anchorY = H * 0.62; // Prioritize foreground bottom-left/bottom-right & center first
      var centerCx = center.lng / CELL_DEG;
      var centerCy = center.lat / CELL_DEG;

      var coords = [];
      for (var cy = minCy; cy <= maxCy; cy++) {
        for (var cx = minCx; cx <= maxCx; cx++) {
          var cLng = (cx + 0.5) * CELL_DEG;
          var cLat = (cy + 0.5) * CELL_DEG;
          var pt = null;
          try { pt = mapRef.project([cLng, cLat]); } catch (_) {}
          var geoDistSq = (cx + 0.5 - centerCx) * (cx + 0.5 - centerCx) + (cy + 0.5 - centerCy) * (cy + 0.5 - centerCy);
          var score;
          if (pt && isFinite(pt.x) && isFinite(pt.y) && pt.x >= -190 && pt.x <= W + 190 && pt.y >= -150 && pt.y <= H + 240) {
            var dx = (pt.x - anchorX) / W;
            var dy = (pt.y - anchorY) / H;
            score = dx * dx * 0.85 + dy * dy * 1.15;
          } else {
            score = 10 + geoDistSq;
          }
          coords.push({
            key: cx + "_" + cy,
            cx: cx,
            cy: cy,
            score: score
          });
        }
      }
      coords.sort(function (a, b) { return a.score - b.score; });
      return coords.slice(0, MAX_VISIBLE_CELLS);
    }

    function getNearbyLandmarksForOrigin() {
      if (!window.TopoLandmarks3D || !Array.isArray(window.TopoLandmarks3D.LANDMARKS) || !sceneOrigin) return [];
      var out = [];
      var list = window.TopoLandmarks3D.LANDMARKS;
      for (var i = 0; i < list.length; i++) {
        var lm = list[i];
        if (Math.abs(lm.lat - sceneOrigin.lat) < 0.08 && Math.abs(lm.lng - sceneOrigin.lng) < 0.09) {
          var off = getOriginMetersOffset(lm.lng, lm.lat);
          out.push({
            spec: lm,
            lx: off.x,
            lz: off.z,
            radius: lm.radius,
            height: lm.height
          });
        }
      }
      return out;
    }

    function bucketSourceBuildingsIntoCells(missingKeysMap) {
      if (!mapRef || !mapRef.getSource("openmaptiles")) return {};
      var feats = [];
      try {
        feats = mapRef.querySourceFeatures("openmaptiles", { sourceLayer: "building" }) || [];
      } catch (_) {
        return {};
      }

      var buckets = {};
      var dedupPerCell = {};
      for (var k in missingKeysMap) {
        if (missingKeysMap[k]) {
          buckets[k] = [];
          dedupPerCell[k] = {};
        }
      }

      for (var i = 0; i < feats.length; i++) {
        var f = feats[i];
        var geom = f.geometry;
        if (!geom || !geom.coordinates) continue;

        var props = f.properties || {};
        var knownH = Number(props.render_height || props.height || 0);
        var minH = Number(props.render_min_height || props.min_height || 0);
        var hasFid = f.id !== undefined && f.id !== null;
        var polyList = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
        var isSinglePoly = polyList.length === 1;

        for (var p = 0; p < polyList.length; p++) {
          var rings = polyList[p];
          if (!rings || !rings[0] || rings[0].length < 3) continue;
          var outer = rings[0];
          var sumLng = 0, sumLat = 0;
          for (var v = 0; v < outer.length; v++) {
            sumLng += outer[v][0];
            sumLat += outer[v][1];
          }
          var centLng = sumLng / outer.length;
          var centLat = sumLat / outer.length;
          var cx = Math.floor(centLng / CELL_DEG);
          var cy = Math.floor(centLat / CELL_DEG);
          var key = cx + "_" + cy;
          if (!buckets[key]) continue;

          var fp = Math.round(centLng * 200000) + "_" + Math.round(centLat * 200000) + "_" + outer.length + "_" + Math.round(knownH);
          if (dedupPerCell[key][fp]) continue;
          dedupPerCell[key][fp] = true;

          var bHash = (isSinglePoly && hasFid)
            ? hash32Key(f.id)
            : hash32Int((Math.round(centLng * 3000) * 73856093) ^ (Math.round(centLat * 3000) * 19349663));

          buckets[key].push({
            rings: rings,
            knownH: knownH,
            minH: minH,
            bHash: bHash
          });
        }
      }
      return buckets;
    }

    function bucketSourceEnvironmentIntoCells(targetKeysMap) {
      var env = {};
      for (var k in targetKeysMap) {
        if (targetKeysMap[k]) {
          env[k] = { waters: [], greens: [], roads: [], dedup: {} };
        }
      }
      if (!mapRef || !mapRef.getSource("openmaptiles")) return env;

      function pushPolyToOverlapCells(rings, bucketProp, dedupTag) {
        var outer = rings && rings[0];
        if (!outer || outer.length < 3) return;
        var minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
        for (var i = 0; i < outer.length; i++) {
          var pt = outer[i];
          if (pt[0] < minLng) minLng = pt[0];
          if (pt[0] > maxLng) maxLng = pt[0];
          if (pt[1] < minLat) minLat = pt[1];
          if (pt[1] > maxLat) maxLat = pt[1];
        }
        var c0x = Math.floor(minLng / CELL_DEG), c1x = Math.floor(maxLng / CELL_DEG);
        var c0y = Math.floor(minLat / CELL_DEG), c1y = Math.floor(maxLat / CELL_DEG);
        for (var cy = c0y; cy <= c1y; cy++) {
          for (var cx = c0x; cx <= c1x; cx++) {
            var ck = cx + "_" + cy;
            var cell = env[ck];
            if (!cell || cell.dedup[dedupTag]) continue;
            cell.dedup[dedupTag] = true;
            if (bucketProp === "waters") {
              cell.waters.push(rings);
            } else {
              cell.greens.push({ rings: rings });
            }
          }
        }
      }

      // 1. Water polygons
      try {
        var waterFeats = mapRef.querySourceFeatures("openmaptiles", { sourceLayer: "water" }) || [];
        for (var w = 0; w < waterFeats.length; w++) {
          var wf = waterFeats[w];
          if (!wf.geometry || !wf.geometry.coordinates) continue;
          var wPolys = wf.geometry.type === "Polygon" ? [wf.geometry.coordinates] : wf.geometry.type === "MultiPolygon" ? wf.geometry.coordinates : [];
          for (var wp = 0; wp < wPolys.length; wp++) {
            var wr0 = wPolys[wp][0];
            if (!wr0 || wr0.length < 3) continue;
            pushPolyToOverlapCells(wPolys[wp], "waters", "w_" + wr0.length + "_" + Math.round(wr0[0][0] * 10000) + "_" + Math.round(wr0[0][1] * 10000));
          }
        }
      } catch (_) {}

      // 2. Green polygons: park + landcover(wood/grass/scrub/wetland) + landuse(park/forest/grass/cemetery/recreation_ground)
      var greenQueries = [
        { sourceLayer: "park", filterClasses: null },
        { sourceLayer: "landcover", filterClasses: { wood: true, grass: true, scrub: true, wetland: true, forest: true, meadow: true, heath: true } },
        { sourceLayer: "landuse", filterClasses: { park: true, grass: true, forest: true, cemetery: true, recreation_ground: true, pitch: true, playground: true, village_green: true, garden: true, meadow: true, orchard: true } }
      ];
      for (var gq = 0; gq < greenQueries.length; gq++) {
        var spec = greenQueries[gq];
        var gFeats = [];
        try {
          gFeats = mapRef.querySourceFeatures("openmaptiles", { sourceLayer: spec.sourceLayer }) || [];
        } catch (_) {}
        for (var gf = 0; gf < gFeats.length; gf++) {
          var f = gFeats[gf];
          if (!f.geometry || !f.geometry.coordinates) continue;
          var cls = f.properties && f.properties.class ? String(f.properties.class).toLowerCase() : "";
          if (spec.filterClasses && !spec.filterClasses[cls]) continue;
          var gPolys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [];
          for (var gp = 0; gp < gPolys.length; gp++) {
            var gr0 = gPolys[gp][0];
            if (!gr0 || gr0.length < 3) continue;
            pushPolyToOverlapCells(gPolys[gp], "greens", "g_" + spec.sourceLayer + "_" + gr0.length + "_" + Math.round(gr0[0][0] * 10000) + "_" + Math.round(gr0[0][1] * 10000));
          }
        }
      }

      // 3. Roads (for clearance + boulevard trees)
      try {
        var roadFeats = mapRef.querySourceFeatures("openmaptiles", { sourceLayer: "transportation" }) || [];
        for (var rf = 0; rf < roadFeats.length; rf++) {
          var tr = roadFeats[rf];
          if (!tr.geometry || !tr.geometry.coordinates) continue;
          var rCls = tr.properties && tr.properties.class ? String(tr.properties.class).toLowerCase() : "minor";
          if (rCls === "rail" || rCls === "transit" || rCls === "ferry") continue;
          var lines = tr.geometry.type === "LineString" ? [tr.geometry.coordinates] : tr.geometry.type === "MultiLineString" ? tr.geometry.coordinates : [];
          for (var li = 0; li < lines.length; li++) {
            var coords = lines[li];
            if (!coords || coords.length < 2) continue;
            var minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
            for (var pi = 0; pi < coords.length; pi++) {
              if (coords[pi][0] < minLng) minLng = coords[pi][0];
              if (coords[pi][0] > maxLng) maxLng = coords[pi][0];
              if (coords[pi][1] < minLat) minLat = coords[pi][1];
              if (coords[pi][1] > maxLat) maxLat = coords[pi][1];
            }
            var r0x = Math.floor(minLng / CELL_DEG), r1x = Math.floor(maxLng / CELL_DEG);
            var r0y = Math.floor(minLat / CELL_DEG), r1y = Math.floor(maxLat / CELL_DEG);
            var rTag = "r_" + rCls + "_" + coords.length + "_" + Math.round(coords[0][0] * 10000) + "_" + Math.round(coords[0][1] * 10000);
            for (var cy = r0y; cy <= r1y; cy++) {
              for (var cx = r0x; cx <= r1x; cx++) {
                var ck = cx + "_" + cy;
                var cell = env[ck];
                if (!cell || cell.dedup[rTag]) continue;
                cell.dedup[rTag] = true;
                cell.roads.push({ cls: rCls, coords: coords });
              }
            }
          }
        }
      } catch (_) {}

      return env;
    }

    function updateCellsForViewport(st) {
      if (!cellsGroup || !mapRef || !sceneOrigin) return 0;
      var showTrees = !st || st.showTrees !== false;
      var visible = getVisibleCellCoords();
      var activeMap = {};
      var queryKeys = {};
      var buildOrder = [];

      for (var i = 0; i < visible.length; i++) {
        var c = visible[i];
        activeMap[c.key] = true;
        if (cellCache[c.key]) {
          touchCellOrder(c.key);
          if (pendingDataRefresh) {
            queryKeys[c.key] = c;
          }
        } else {
          queryKeys[c.key] = c;
          buildOrder.push(c);
        }
      }

      // Toggle visibility cleanly for buildings + per-cell trees
      for (var ck in cellCache) {
        var entry = cellCache[ck];
        if (!entry) continue;
        var vis = Boolean(activeMap[ck]);
        if (entry.mesh) entry.mesh.visible = vis;
        if (entry.treeMesh) entry.treeMesh.visible = vis && showTrees;
      }

      var hasQueryKeys = false;
      for (var qk in queryKeys) { hasQueryKeys = true; break; }
      var built = 0;

      if (hasQueryKeys) {
        // Reuse bucketed source features across incremental frames to avoid redundant querySourceFeatures() spikes
        var needRebucket = cachedBucketState.version !== sourceDataVersion || !cachedBucketState.buckets;
        if (!needRebucket) {
          for (var bkCheck = 0; bkCheck < buildOrder.length; bkCheck++) {
            if (!cachedBucketState.keysMap[buildOrder[bkCheck].key]) {
              needRebucket = true;
              break;
            }
          }
        }
        var buckets;
        if (needRebucket) {
          buckets = bucketSourceBuildingsIntoCells(queryKeys);
          cachedBucketState.version = sourceDataVersion;
          cachedBucketState.buckets = buckets;
          cachedBucketState.envBuckets = null;
          cachedBucketState.keysMap = {};
          for (var qKey in queryKeys) {
            if (queryKeys[qKey]) cachedBucketState.keysMap[qKey] = true;
          }
        } else {
          buckets = cachedBucketState.buckets;
        }

        if (pendingDataRefresh) {
          for (var j = 0; j < visible.length; j++) {
            var vc = visible[j];
            var existing = cellCache[vc.key];
            if (existing && buckets[vc.key] && buckets[vc.key].length > Math.max(existing.rawPolyCount + 12, Math.floor(existing.rawPolyCount * 1.15))) {
              if (buildOrder.indexOf(vc) === -1) buildOrder.push(vc);
            }
          }
        }

        var envBuckets = cachedBucketState.envBuckets;
        if (buildOrder.length && !envBuckets) {
          var targetEnvKeys = {};
          for (var bk = 0; bk < visible.length; bk++) {
            targetEnvKeys[visible[bk].key] = true;
          }
          envBuckets = bucketSourceEnvironmentIntoCells(targetEnvKeys);
          cachedBucketState.envBuckets = envBuckets;
        }
        if (!envBuckets) envBuckets = {};

        // If late-streaming green polygons arrived for an already-cached cell, queue atomic rebuild
        if (pendingDataRefresh && envBuckets) {
          for (var j2 = 0; j2 < visible.length; j2++) {
            var vc2 = visible[j2];
            var ex2 = cellCache[vc2.key];
            var gCount = envBuckets[vc2.key] ? envBuckets[vc2.key].greens.length : 0;
            if (ex2 && gCount > (ex2.rawGreenCount || 0) && buildOrder.indexOf(vc2) === -1) {
              buildOrder.push(vc2);
            }
          }
        }

        var lmNearby = getNearbyLandmarksForOrigin();
        var tStart = performance.now();
        var stoppedEarly = false;
        var builtDense = false;

        for (var m = 0; m < buildOrder.length; m++) {
          if (built >= MAX_BUILDS_PER_FRAME || builtDense || (built > 0 && performance.now() - tStart > MAX_BUILD_MS_PER_FRAME)) {
            stoppedEarly = true;
            break;
          }
          var target = buildOrder[m];
          var polys = buckets[target.key] || [];
          var envData = envBuckets[target.key] || null;
          if (polys.length > 900) builtDense = true;
          // Never permanently cache empty cell while vector tiles may still be streaming
          if (!polys.length && (!envData || (!envData.greens.length && !envData.roads.length))) continue;

          var cellCenterLng = (target.cx + 0.5) * CELL_DEG;
          var cellCenterLat = (target.cy + 0.5) * CELL_DEG;
          var cellOrigin = { lng: cellCenterLng, lat: cellCenterLat };
          var cellOffset = getOriginMetersOffset(cellCenterLng, cellCenterLat);

          var cellLandmarks = lmNearby.map(function (lm) {
            return {
              lx: lm.lx - cellOffset.x,
              lz: lm.lz - cellOffset.z,
              radius: lm.radius,
              height: lm.height
            };
          });

          var res = polys.length ? buildCellGeometry(polys, cellOrigin, cellLandmarks) : null;
          var tMesh = buildCellTreesMesh(polys, envData, cellOrigin, treeGeo, treeMat, treeColors);

          // Atomically swap out old geometry only once replacement meshes are built
          if (cellCache[target.key]) {
            disposeCell(target.key);
          }

          var mesh = null;
          var bCount = 0;
          if (res && res.geometry) {
            mesh = new THREE.Mesh(res.geometry, buildingMat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.position.set(cellOffset.x, 0, cellOffset.z);
            mesh.frustumCulled = false;
            cellsGroup.add(mesh);
            bCount = res.buildingCount;
          }

          var tCount = 0;
          if (tMesh) {
            tMesh.position.set(cellOffset.x, 0, cellOffset.z);
            tMesh.visible = showTrees;
            cellsGroup.add(tMesh);
            tCount = tMesh.count || 0;
          }

          cellCache[target.key] = {
            key: target.key,
            cx: target.cx,
            cy: target.cy,
            originLng: cellCenterLng,
            originLat: cellCenterLat,
            rawPolyCount: polys.length,
            rawGreenCount: envData ? envData.greens.length : 0,
            mesh: mesh,
            buildingCount: bCount,
            treeMesh: tMesh,
            treeCount: tCount
          };
          touchCellOrder(target.key);
          built++;
          shadowDirty = true;
        }

        if (stoppedEarly) {
          pendingDataRefresh = true;
          queueNextRepaint();
        } else {
          pendingDataRefresh = false;
          cachedBucketState.buckets = null;
          cachedBucketState.envBuckets = null;
        }
        evictLruIfNeeded(activeMap);
      } else {
        pendingDataRefresh = false;
        cachedBucketState.buckets = null;
        cachedBucketState.envBuckets = null;
      }

      var totalBldgs = 0;
      var totalTrees = 0;
      var visCount = 0;
      for (var k in cellCache) {
        var ce = cellCache[k];
        if (ce && ((ce.mesh && ce.mesh.visible) || (ce.treeMesh && ce.treeMesh.visible))) {
          visCount++;
          totalBldgs += ce.buildingCount || 0;
          if (ce.treeMesh && ce.treeMesh.visible) {
            totalTrees += ce.treeCount || 0;
          }
        }
      }
      stats.cachedCells = cellOrder.length;
      stats.visibleCells = visCount;
      stats.buildingCount = totalBldgs;
      stats.treeCount = totalTrees;
      return built;
    }

    /* ------------------------------------------------------------------------
       M3 Soft Feathered Volumetric Billboard Clouds + Sun-Projected Shadows
       ------------------------------------------------------------------------ */
    function initCloudsSystem() {
      var puffSpecList = [];
      // 5 wide soft atmospheric cumulus clusters staggered across viewport
      var baseOffsets = [
        { ox: -420, oz: -280, y: 285, scale: 1.18 },
        { ox: 360, oz: -190, y: 315, scale: 1.02 },
        { ox: -160, oz: 340, y: 300, scale: 1.10 },
        { ox: 490, oz: 280, y: 330, scale: 0.94 },
        { ox: -620, oz: 140, y: 270, scale: 0.98 }
      ];
      // Horizontal stacked soft radial puffs per cloud cluster (~260m wide, never turns edge-on)
      var puffTemplate = [
        [0, 0, 0, 230, 175, 0.0],
        [-78, 10, 24, 170, 130, 0.35],
        [82, 12, -20, 175, 136, -0.28],
        [-22, 22, -22, 155, 125, 0.18],
        [34, 24, 28, 150, 120, -0.22]
      ];
      for (var c = 0; c < baseOffsets.length; c++) {
        var bo = baseOffsets[c];
        var puffs = [];
        for (var p = 0; p < puffTemplate.length; p++) {
          var pt = puffTemplate[p];
          puffs.push({
            dx: pt[0] * bo.scale,
            dy: pt[1] * bo.scale,
            dz: pt[2] * bo.scale,
            sx: pt[3] * bo.scale,
            sz: pt[4] * bo.scale,
            yaw: pt[5]
          });
          puffSpecList.push({ clusterIdx: c });
        }
        cloudClusters.push({
          relX: bo.ox,
          relZ: bo.oz,
          y: bo.y,
          scale: bo.scale,
          puffs: puffs
        });
      }

      cloudPuffTex = createCloudPuffTexture();
      cloudGeo = new THREE.PlaneGeometry(1, 1);
      cloudGeo.rotateX(-Math.PI / 2);
      cloudMat = new THREE.MeshBasicMaterial({
        map: cloudPuffTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.54,
        depthWrite: false
      });
      cloudsMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, puffSpecList.length);
      cloudsMesh.castShadow = false;
      cloudsMesh.receiveShadow = false;
      cloudsMesh.frustumCulled = false;
      cloudsMesh.renderOrder = 4;

      cloudShadowTex = createCloudShadowTexture();
      cloudShadowGeo = new THREE.PlaneGeometry(1, 1);
      cloudShadowGeo.rotateX(-Math.PI / 2);
      cloudShadowMat = new THREE.MeshBasicMaterial({
        map: cloudShadowTex,
        transparent: true,
        opacity: 0.68,
        depthWrite: false
      });
      cloudShadowsMesh = new THREE.InstancedMesh(cloudShadowGeo, cloudShadowMat, cloudClusters.length);
      cloudShadowsMesh.frustumCulled = false;

      atmosphereGroup.add(cloudShadowsMesh, cloudsMesh);
    }

    function updateClouds(st, dtSec, cOff, sunDir, nightFactor) {
      if (!cloudsMesh || !cloudShadowsMesh || !camera) return;
      var enabled = !st || st.showClouds !== false;
      var wMode = (st && st.effectiveWeatherMode) || "clear";
      var activeClusters = !enabled ? 0 : (wMode === "clear" ? 2 : 5);
      stats.cloudCount = activeClusters;

      if (!activeClusters) {
        cloudsMesh.visible = false;
        cloudShadowsMesh.visible = false;
        return;
      }
      cloudsMesh.visible = true;
      cloudShadowsMesh.visible = nightFactor < 0.75;

      var windDir = st && st.liveWeather && typeof st.liveWeather.windDir === "number" ? st.liveWeather.windDir : 45;
      var windSpd = st && st.liveWeather && typeof st.liveWeather.windSpeed === "number" ? st.liveWeather.windSpeed : 9;
      var wRad = ((windDir + 180) * Math.PI) / 180;
      var speedMps = Math.max(8, Math.min(26, 8 + windSpd * 0.7));
      var vx = Math.sin(wRad) * speedMps;
      var vz = -Math.cos(wRad) * speedMps;

      // Adapt cloud tint & opacity to solar phase and weather
      var isStorm = wMode === "storm" || wMode === "rain";
      if (nightFactor > 0.5) {
        cloudMat.color.setHex(0x28364e);
        cloudMat.opacity = 0.20;
      } else if (isStorm) {
        cloudMat.color.setHex(0x7e8a9c);
        cloudMat.opacity = 0.62;
      } else if (nightFactor > 0.05) {
        cloudMat.color.setHex(0xf8cfa2);
        cloudMat.opacity = 0.52;
      } else {
        cloudMat.color.setHex(0xfafcff);
        cloudMat.opacity = 0.64;
      }
      cloudShadowMat.opacity = (1 - nightFactor) * (isStorm ? 0.48 : 0.64);

      var dummy = new THREE.Object3D();
      var puffIdx = 0;
      var sunSlopeX = sunDir.x / Math.max(0.28, sunDir.y);
      var sunSlopeZ = sunDir.z / Math.max(0.28, sunDir.y);
      var wrapHalf = 1250;

      for (var c = 0; c < activeClusters; c++) {
        var cl = cloudClusters[c];
        cl.relX += vx * dtSec;
        cl.relZ += vz * dtSec;
        if (cl.relX > wrapHalf) cl.relX -= wrapHalf * 2;
        if (cl.relX < -wrapHalf) cl.relX += wrapHalf * 2;
        if (cl.relZ > wrapHalf) cl.relZ -= wrapHalf * 2;
        if (cl.relZ < -wrapHalf) cl.relZ += wrapHalf * 2;

        var wx = cOff.x + cl.relX;
        var wz = cOff.z + cl.relZ;
        var wy = cl.y;

        for (var p = 0; p < cl.puffs.length; p++) {
          var pf = cl.puffs[p];
          dummy.position.set(wx + pf.dx, wy + pf.dy, wz + pf.dz);
          dummy.rotation.set(0, pf.yaw, 0);
          dummy.scale.set(pf.sx, 1, pf.sz);
          dummy.updateMatrix();
          cloudsMesh.setMatrixAt(puffIdx++, dummy.matrix);
        }

        // Broad soft ground shadow projected along sun ray
        var sx = wx - sunSlopeX * wy;
        var sz = wz - sunSlopeZ * wy;
        dummy.position.set(sx, 0.32 + c * 0.01, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(270 * cl.scale, 1, 210 * cl.scale);
        dummy.updateMatrix();
        cloudShadowsMesh.setMatrixAt(c, dummy.matrix);
      }

      cloudsMesh.count = puffIdx;
      cloudsMesh.instanceMatrix.needsUpdate = true;
      cloudShadowsMesh.count = activeClusters;
      cloudShadowsMesh.instanceMatrix.needsUpdate = true;
    }

    /* ------------------------------------------------------------------------
       M3 Instanced Micro Traffic Flow Along Arterials (Fade In/Out + Stitched)
       ------------------------------------------------------------------------ */
    var CAR_COLORS_HEX = [0xf4f6f9, 0xd4dbe4, 0x434c59, 0xd84c42, 0xe8b44c, 0x3b6796, 0x677586];

    function smoothstep01(t) {
      var x = Math.max(0, Math.min(1, t));
      return x * x * (3 - 2 * x);
    }

    function createMiniCarGeometry() {
      var pos = [];
      var norm = [];
      var col = [];

      function appendBox(w, h, d, ox, oy, oz, rgb) {
        var box = new THREE.BoxGeometry(w, h, d);
        var g = box.index ? box.toNonIndexed() : box;
        var pAttr = g.attributes.position;
        var nAttr = g.attributes.normal;
        for (var i = 0; i < pAttr.count; i++) {
          pos.push(pAttr.getX(i) + ox, pAttr.getY(i) + oy, pAttr.getZ(i) + oz);
          norm.push(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i));
          col.push(rgb[0], rgb[1], rgb[2]);
        }
        if (g !== box) g.dispose();
        box.dispose();
      }

      // Grounded dark chassis skirt + painted body (+Z forward) + dark tinted upper cabin
      appendBox(1.94, 0.24, 4.10, 0, 0.14, 0, [0.14, 0.16, 0.20]);
      appendBox(2.06, 0.68, 4.35, 0, 0.56, 0, [1.0, 1.0, 1.0]);
      appendBox(1.70, 0.52, 2.25, 0, 1.12, -0.22, [0.18, 0.23, 0.30]);

      var merged = new THREE.BufferGeometry();
      merged.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      merged.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
      merged.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      merged.computeBoundingSphere();
      return merged;
    }

    function patchInstancedAlphaMaterial(mat, cacheKey) {
      mat.customProgramCacheKey = function () { return cacheKey; };
      mat.onBeforeCompile = function (shader) {
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aAlpha;\nvarying float vInstAlpha;\n")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvInstAlpha = aAlpha;\n");
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying float vInstAlpha;\n")
          .replace("#include <color_fragment>", "#include <color_fragment>\nif (vInstAlpha < 0.015) discard;\ndiffuseColor.a *= vInstAlpha;\n");
      };
    }

    function initTrafficSystem() {
      trafficBodyGeo = createMiniCarGeometry();
      trafficBodyAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_VEHICLES), 1);
      trafficBodyAlphaAttr.setUsage(THREE.DynamicDrawUsage);
      trafficBodyGeo.setAttribute("aAlpha", trafficBodyAlphaAttr);

      trafficBodyMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.34,
        metalness: 0.34,
        envMapIntensity: 0.45,
        transparent: true,
        depthWrite: true
      });
      patchInstancedAlphaMaterial(trafficBodyMat, "topo_diorama_traffic_body_v2");

      trafficBodyMesh = new THREE.InstancedMesh(trafficBodyGeo, trafficBodyMat, MAX_VEHICLES);
      trafficBodyMesh.castShadow = false;
      trafficBodyMesh.receiveShadow = false;
      trafficBodyMesh.frustumCulled = false;
      trafficBodyMesh.renderOrder = 2;

      trafficLightGeo = new THREE.PlaneGeometry(1.70, 0.80);
      trafficLightGeo.rotateX(-Math.PI / 2);
      trafficLightAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_VEHICLES * 2), 1);
      trafficLightAlphaAttr.setUsage(THREE.DynamicDrawUsage);
      trafficLightGeo.setAttribute("aAlpha", trafficLightAlphaAttr);

      trafficLightMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.86,
        depthWrite: false
      });
      patchInstancedAlphaMaterial(trafficLightMat, "topo_diorama_traffic_light_v2");

      trafficLightMesh = new THREE.InstancedMesh(trafficLightGeo, trafficLightMat, MAX_VEHICLES * 2);
      trafficLightMesh.frustumCulled = false;
      trafficLightMesh.renderOrder = 3;

      trafficBodyDummy = new THREE.Object3D();
      trafficLightDummy = new THREE.Object3D();
      trafficColorPalette = CAR_COLORS_HEX.map(function (hex) { return new THREE.Color(hex); });

      var headCol = new THREE.Color(0xfff0c8);
      var tailCol = new THREE.Color(0xff2b3c);
      trafficBodyDummy.scale.set(0, 0, 0);
      trafficBodyDummy.updateMatrix();
      trafficLightDummy.scale.set(0, 0, 0);
      trafficLightDummy.updateMatrix();

      for (var i = 0; i < MAX_VEHICLES; i++) {
        trafficBodyMesh.setMatrixAt(i, trafficBodyDummy.matrix);
        trafficBodyMesh.setColorAt(i, trafficColorPalette[i % trafficColorPalette.length]);
        trafficBodyAlphaAttr.setX(i, 0);
        trafficLightMesh.setMatrixAt(i * 2, trafficLightDummy.matrix);
        trafficLightMesh.setMatrixAt(i * 2 + 1, trafficLightDummy.matrix);
        trafficLightMesh.setColorAt(i * 2, headCol);
        trafficLightMesh.setColorAt(i * 2 + 1, tailCol);
        trafficLightAlphaAttr.setX(i * 2, 0);
        trafficLightAlphaAttr.setX(i * 2 + 1, 0);
      }
      trafficBodyAlphaAttr.needsUpdate = true;
      trafficLightAlphaAttr.needsUpdate = true;
      if (trafficBodyMesh.instanceColor) trafficBodyMesh.instanceColor.needsUpdate = true;
      if (trafficLightMesh.instanceColor) trafficLightMesh.instanceColor.needsUpdate = true;
      atmosphereGroup.add(trafficBodyMesh, trafficLightMesh);
    }

    function computeSegmentTangent(a, b) {
      var dx = b.x - a.x;
      var dz = b.z - a.z;
      var len = Math.hypot(dx, dz) || 1;
      return [dx / len, dz / len];
    }

    function stitchTrafficSegments(rawList) {
      var byCls = {};
      for (var i = 0; i < rawList.length; i++) {
        var seg = rawList[i];
        if (!byCls[seg.cls]) byCls[seg.cls] = [];
        byCls[seg.cls].push(seg);
      }

      var stitchedOut = [];
      var maxJoinDistSq = 6.5 * 6.5;

      for (var cls in byCls) {
        var pool = byCls[cls];
        var used = new Uint8Array(pool.length);

        for (var s = 0; s < pool.length; s++) {
          if (used[s]) continue;
          used[s] = 1;
          var chain = pool[s].pts.slice();
          var chainLen = pool[s].len;

          // Extend tail forward & head backward along aligned connected segments
          var extended = true;
          while (extended && chainLen < 2400) {
            extended = false;
            var tailPt = chain[chain.length - 1];
            var tailPrev = chain[chain.length - 2];
            var tailDir = computeSegmentTangent(tailPrev, tailPt);

            var bestIdx = -1;
            var bestRev = false;
            var bestScore = -1;

            for (var j = 0; j < pool.length; j++) {
              if (used[j]) continue;
              var cand = pool[j].pts;
              var cStart = cand[0];
              var cEnd = cand[cand.length - 1];
              var dStartSq = (cStart.x - tailPt.x) * (cStart.x - tailPt.x) + (cStart.z - tailPt.z) * (cStart.z - tailPt.z);
              var dEndSq = (cEnd.x - tailPt.x) * (cEnd.x - tailPt.x) + (cEnd.z - tailPt.z) * (cEnd.z - tailPt.z);

              if (dStartSq <= maxJoinDistSq) {
                var cDir = computeSegmentTangent(cand[0], cand[1]);
                var dot = tailDir[0] * cDir[0] + tailDir[1] * cDir[1];
                if (dot > 0.62 && dot > bestScore) {
                  bestScore = dot; bestIdx = j; bestRev = false;
                }
              }
              if (dEndSq <= maxJoinDistSq) {
                var cDirR = computeSegmentTangent(cand[cand.length - 1], cand[cand.length - 2]);
                var dotR = tailDir[0] * cDirR[0] + tailDir[1] * cDirR[1];
                if (dotR > 0.62 && dotR > bestScore) {
                  bestScore = dotR; bestIdx = j; bestRev = true;
                }
              }
            }

            if (bestIdx !== -1) {
              used[bestIdx] = 1;
              var addPts = pool[bestIdx].pts;
              if (bestRev) addPts = addPts.slice().reverse();
              for (var k = 1; k < addPts.length; k++) chain.push(addPts[k]);
              chainLen += pool[bestIdx].len;
              extended = true;
              continue;
            }

            // Try extending head backward
            var headPt = chain[0];
            var headNext = chain[1];
            var headDir = computeSegmentTangent(headNext, headPt);
            for (var j2 = 0; j2 < pool.length; j2++) {
              if (used[j2]) continue;
              var cand2 = pool[j2].pts;
              var hEnd = cand2[cand2.length - 1];
              var hStart = cand2[0];
              var dEndSq2 = (hEnd.x - headPt.x) * (hEnd.x - headPt.x) + (hEnd.z - headPt.z) * (hEnd.z - headPt.z);
              var dStartSq2 = (hStart.x - headPt.x) * (hStart.x - headPt.x) + (hStart.z - headPt.z) * (hStart.z - headPt.z);

              if (dEndSq2 <= maxJoinDistSq) {
                var hDir = computeSegmentTangent(cand2[cand2.length - 1], cand2[cand2.length - 2]);
                var dotH = headDir[0] * hDir[0] + headDir[1] * hDir[1];
                if (dotH > 0.62 && dotH > bestScore) {
                  bestScore = dotH; bestIdx = j2; bestRev = false;
                }
              }
              if (dStartSq2 <= maxJoinDistSq) {
                var hDirR = computeSegmentTangent(cand2[0], cand2[1]);
                var dotHR = headDir[0] * hDirR[0] + headDir[1] * hDirR[1];
                if (dotHR > 0.62 && dotHR > bestScore) {
                  bestScore = dotHR; bestIdx = j2; bestRev = true;
                }
              }
            }

            if (bestIdx !== -1) {
              used[bestIdx] = 1;
              var prePts = pool[bestIdx].pts;
              if (bestRev) prePts = prePts.slice().reverse();
              chain = prePts.slice(0, prePts.length - 1).concat(chain);
              chainLen += pool[bestIdx].len;
              extended = true;
            }
          }

          // Compute cumulative meter distance table
          var pts = [];
          var cum = 0;
          for (var p = 0; p < chain.length; p++) {
            if (p > 0) cum += Math.hypot(chain[p].x - chain[p - 1].x, chain[p].z - chain[p - 1].z);
            pts.push({ x: chain[p].x, z: chain[p].z, cum: cum });
          }
          if (cum >= 55) {
            var mid = pts[Math.floor(pts.length * 0.5)];
            stitchedOut.push({
              pts: pts,
              totalLen: cum,
              cls: cls,
              midX: mid.x,
              midZ: mid.z,
              originEpoch: trafficOriginEpoch
            });
          }
        }
      }
      return stitchedOut;
    }

    function assignAgentToFreshRoad(ag, idx, staggerInitial) {
      if (!trafficRoads.length) return false;
      // Length-weighted random road selection so vehicles distribute organically without waves
      var totalW = 0;
      for (var r = 0; r < trafficRoads.length; r++) totalW += trafficRoads[r].totalLen;
      var pick = Math.random() * totalW;
      var rd = trafficRoads[0];
      for (var r2 = 0; r2 < trafficRoads.length; r2++) {
        pick -= trafficRoads[r2].totalLen;
        if (pick <= 0) { rd = trafficRoads[r2]; break; }
      }

      var dir = Math.random() < 0.5 ? 1 : -1;
      var baseSpd = rd.cls === "motorway" ? 23 : (rd.cls === "trunk" || rd.cls === "primary") ? 15.0 : 10.5;
      var laneW = rd.cls === "motorway" ? 2.8 : (rd.cls === "trunk" || rd.cls === "primary") ? 2.1 : 1.5;

      var startDist = dir > 0 ? 0 : rd.totalLen;
      var endDist = dir > 0 ? rd.totalLen : 0;
      var curDist = startDist;
      if (staggerInitial) {
        curDist = Math.random() * rd.totalLen;
      } else if (rd.totalLen > 420 && Math.random() < 0.25) {
        // Occasionally merge into the arterial mid-corridor as if emerging from a side street
        var inset = (0.08 + Math.random() * 0.24) * rd.totalLen;
        curDist = dir > 0 ? inset : (rd.totalLen - inset);
        startDist = curDist;
      }

      ag.road = rd;
      ag.dir = dir;
      ag.dist = curDist;
      ag.spawnDist = startDist;
      ag.endDist = endDist;
      ag.speed = baseSpd * (0.76 + Math.random() * 0.48);
      ag.laneOffset = laneW;
      ag.state = "driving";
      ag.waitLeft = 0;
      ag.retiring = false;
      ag.retireAlpha = 1.0;

      if (trafficBodyMesh && trafficColorPalette && trafficColorPalette.length) {
        var col = trafficColorPalette[Math.floor(Math.random() * trafficColorPalette.length)];
        trafficBodyMesh.setColorAt(idx, col);
        if (trafficBodyMesh.instanceColor) trafficBodyMesh.instanceColor.needsUpdate = true;
      }
      return true;
    }

    function rebuildTrafficPool() {
      if (!mapRef || !mapRef.getSource("openmaptiles") || !sceneOrigin) return;
      var nowMs = performance.now();
      if (trafficRoads.length >= 18 && trafficLastRebuildMs > 0 && nowMs - trafficLastRebuildMs < 2500) {
        trafficPoolDirty = false;
        return;
      }
      trafficLastRebuildMs = nowMs;

      var center = mapRef.getCenter();
      lastTrafficCenter = { lng: center.lng, lat: center.lat };
      trafficPoolDirty = false;

      var feats = [];
      try {
        feats = mapRef.querySourceFeatures("openmaptiles", { sourceLayer: "transportation" }) || [];
      } catch (_) { return; }

      var seen = {};
      var cosLat = Math.cos((sceneOrigin.lat * Math.PI) / 180);
      var mLat = 111320;
      var mLng = 111320 * Math.max(0.15, cosLat);
      var cOff = getOriginMetersOffset(center.lng, center.lat);
      var rawSegs = [];

      for (var i = 0; i < feats.length; i++) {
        var f = feats[i];
        if (!f.geometry || !f.geometry.coordinates) continue;
        var cls = f.properties && f.properties.class ? String(f.properties.class).toLowerCase() : "";
        if (cls !== "motorway" && cls !== "trunk" && cls !== "primary" && cls !== "secondary") continue;

        var lines = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.type === "MultiLineString" ? f.geometry.coordinates : [];
        for (var l = 0; l < lines.length; l++) {
          var raw = lines[l];
          if (!raw || raw.length < 2) continue;
          var fp = cls + "_" + raw.length + "_" + Math.round(raw[0][0] * 10000) + "_" + Math.round(raw[0][1] * 10000) + "_" + Math.round(raw[raw.length - 1][0] * 10000);
          if (seen[fp]) continue;
          seen[fp] = true;

          var pts = [];
          var cum = 0;
          var near = false;
          for (var p = 0; p < raw.length; p++) {
            var x = (raw[p][0] - sceneOrigin.lng) * mLng;
            var z = -(raw[p][1] - sceneOrigin.lat) * mLat;
            if (Math.hypot(x - cOff.x, z - cOff.z) < 1500) near = true;
            if (p > 0) {
              cum += Math.hypot(x - pts[p - 1].x, z - pts[p - 1].z);
            }
            pts.push({ x: x, z: z });
          }
          if (!near || cum < 12) continue;
          rawSegs.push({ pts: pts, len: cum, cls: cls });
        }
      }

      var stitched = stitchTrafficSegments(rawSegs);
      if (!stitched.length) return;
      if (stitched.length < 15 && trafficRoads.length >= 25) return;
      stitched.sort(function (a, b) {
        var da = Math.hypot(a.midX - cOff.x, a.midZ - cOff.z);
        var db = Math.hypot(b.midX - cOff.x, b.midZ - cOff.z);
        return (da - db) - (a.totalLen - b.totalLen) * 0.25;
      });
      if (stitched.length > 180) stitched.length = 180;
      trafficRoads = stitched;

      // Gently retire far out-of-view vehicles instead of resetting active local traffic
      for (var ai = 0; ai < trafficAgents.length; ai++) {
        var exAg = trafficAgents[ai];
        if (!exAg.road || Math.hypot(exAg.road.midX - cOff.x, exAg.road.midZ - cOff.z) > 1650) {
          exAg.retiring = true;
        }
      }

      // Scale target vehicles proportionally with local road meters (smoothly capped at MAX_VEHICLES)
      var totalMeters = 0;
      for (var r = 0; r < trafficRoads.length; r++) totalMeters += trafficRoads[r].totalLen;
      var desired = Math.min(MAX_VEHICLES, Math.max(90, Math.round(totalMeters / 95)));
      var isInitialEmpty = trafficAgents.length === 0;
      while (trafficAgents.length < desired) {
        var newIdx = trafficAgents.length;
        var ag = {
          road: null,
          dist: 0,
          spawnDist: 0,
          endDist: 0,
          dir: 1,
          speed: 14,
          laneOffset: 2.1,
          state: "waiting",
          waitLeft: isInitialEmpty ? Math.random() * 0.8 : Math.random() * 2.2,
          retiring: false,
          retireAlpha: 1.0
        };
        if (isInitialEmpty && Math.random() < 0.72) {
          assignAgentToFreshRoad(ag, newIdx, true);
        }
        trafficAgents.push(ag);
      }
      if (trafficAgents.length > desired) {
        for (var trim = desired; trim < trafficAgents.length; trim++) {
          trafficAgents[trim].retiring = true;
        }
      }
    }

    function updateTraffic(st, dtSec, nightFactor) {
      if (!trafficBodyMesh || !trafficLightMesh || !trafficBodyAlphaAttr || !trafficLightAlphaAttr) return;
      var enabled = !st || st.showTraffic !== false;
      if (!enabled) {
        trafficBodyMesh.visible = false;
        trafficLightMesh.visible = false;
        stats.vehicleCount = 0;
        return;
      }

      var c = mapRef.getCenter();
      if (trafficPoolDirty || !lastTrafficCenter || haversineQuickMeters(c.lng, c.lat, lastTrafficCenter.lng, lastTrafficCenter.lat) > 550) {
        rebuildTrafficPool();
      }

      var count = Math.min(MAX_VEHICLES, trafficAgents.length);
      if (!count) {
        trafficBodyMesh.visible = false;
        trafficLightMesh.visible = false;
        stats.vehicleCount = 0;
        return;
      }
      trafficBodyMesh.visible = true;
      var showLights = nightFactor > 0.14;
      trafficLightMesh.visible = showLights;
      if (showLights) {
        trafficLightMat.opacity = Math.min(0.92, (nightFactor - 0.14) * 1.12);
      }

      var activeVisible = 0;

      for (var i = 0; i < count; i++) {
        var ag = trafficAgents[i];
        if (ag.state === "waiting") {
          ag.waitLeft -= dtSec;
          if (ag.waitLeft <= 0 && trafficRoads.length) {
            assignAgentToFreshRoad(ag, i, false);
          } else {
            trafficBodyAlphaAttr.setX(i, 0);
            trafficLightAlphaAttr.setX(i * 2, 0);
            trafficLightAlphaAttr.setX(i * 2 + 1, 0);
            trafficBodyDummy.scale.set(0, 0, 0);
            trafficBodyDummy.updateMatrix();
            trafficBodyMesh.setMatrixAt(i, trafficBodyDummy.matrix);
            if (showLights) {
              trafficLightDummy.scale.set(0, 0, 0);
              trafficLightDummy.updateMatrix();
              trafficLightMesh.setMatrixAt(i * 2, trafficLightDummy.matrix);
              trafficLightMesh.setMatrixAt(i * 2 + 1, trafficLightDummy.matrix);
            }
            continue;
          }
        }

        var rd = ag.road;
        if (!rd || !rd.pts || rd.pts.length < 2) {
          ag.state = "waiting";
          ag.waitLeft = 0.2 + Math.random() * 1.2;
          trafficBodyAlphaAttr.setX(i, 0);
          continue;
        }

        ag.dist += ag.dir * ag.speed * dtSec;
        if (ag.retiring) {
          ag.retireAlpha = Math.max(0, ag.retireAlpha - dtSec / 0.65);
        }

        var finished = (ag.dir > 0 && ag.dist >= ag.endDist) || (ag.dir < 0 && ag.dist <= ag.endDist) || ag.retireAlpha <= 0.015;
        if (finished) {
          ag.state = "waiting";
          ag.waitLeft = 0.45 + Math.random() * 2.6;
          trafficBodyAlphaAttr.setX(i, 0);
          trafficLightAlphaAttr.setX(i * 2, 0);
          trafficLightAlphaAttr.setX(i * 2 + 1, 0);
          trafficBodyDummy.scale.set(0, 0, 0);
          trafficBodyDummy.updateMatrix();
          trafficBodyMesh.setMatrixAt(i, trafficBodyDummy.matrix);
          if (showLights) {
            trafficLightDummy.scale.set(0, 0, 0);
            trafficLightDummy.updateMatrix();
            trafficLightMesh.setMatrixAt(i * 2, trafficLightDummy.matrix);
            trafficLightMesh.setMatrixAt(i * 2 + 1, trafficLightDummy.matrix);
          }
          continue;
        }

        var travelled = Math.abs(ag.dist - ag.spawnDist);
        var remaining = Math.abs(ag.endDist - ag.dist);
        var spanTotal = Math.max(12, Math.abs(ag.endDist - ag.spawnDist));
        var fadeSpan = Math.min(28, Math.max(12, spanTotal * 0.22));
        var alpha = smoothstep01(travelled / fadeSpan) * smoothstep01(remaining / fadeSpan) * ag.retireAlpha;

        // Locate segment on polyline
        var pts = rd.pts;
        var clampedDist = Math.max(0, Math.min(rd.totalLen, ag.dist));
        var segIdx = 0;
        for (var s = 0; s < pts.length - 1; s++) {
          if (clampedDist <= pts[s + 1].cum) {
            segIdx = s;
            break;
          }
        }
        var p0 = pts[segIdx], p1 = pts[segIdx + 1];
        var segLen = Math.max(0.01, p1.cum - p0.cum);
        var frac = (clampedDist - p0.cum) / segLen;
        var dx = (p1.x - p0.x) * ag.dir;
        var dz = (p1.z - p0.z) * ag.dir;
        var hLen = Math.hypot(dx, dz) || 1;
        var fx = dx / hLen, fz = dz / hLen;
        var rx = -fz, rz = fx;
        var px = p0.x + (p1.x - p0.x) * frac + rx * Math.abs(ag.laneOffset);
        var pz = p0.z + (p1.z - p0.z) * frac + rz * Math.abs(ag.laneOffset);
        var yaw = Math.atan2(fx, fz);

        trafficBodyDummy.position.set(px, 0.08, pz);
        trafficBodyDummy.rotation.set(0, yaw, 0);
        trafficBodyDummy.scale.set(1, 1, 1);
        trafficBodyDummy.updateMatrix();
        trafficBodyMesh.setMatrixAt(i, trafficBodyDummy.matrix);
        trafficBodyAlphaAttr.setX(i, alpha);
        activeVisible++;

        if (showLights) {
          trafficLightDummy.rotation.set(0, yaw, 0);
          trafficLightDummy.scale.set(1, 1, 1);
          trafficLightDummy.position.set(px + fx * 2.45, 0.48, pz + fz * 2.45);
          trafficLightDummy.updateMatrix();
          trafficLightMesh.setMatrixAt(i * 2, trafficLightDummy.matrix);

          trafficLightDummy.position.set(px - fx * 2.40, 0.48, pz - fz * 2.40);
          trafficLightDummy.updateMatrix();
          trafficLightMesh.setMatrixAt(i * 2 + 1, trafficLightDummy.matrix);

          trafficLightAlphaAttr.setX(i * 2, alpha);
          trafficLightAlphaAttr.setX(i * 2 + 1, alpha);
        }
      }

      stats.vehicleCount = activeVisible;
      trafficBodyMesh.count = count;
      trafficBodyMesh.instanceMatrix.needsUpdate = true;
      trafficBodyAlphaAttr.needsUpdate = true;
      if (showLights) {
        trafficLightMesh.count = count * 2;
        trafficLightMesh.instanceMatrix.needsUpdate = true;
        trafficLightAlphaAttr.needsUpdate = true;
      }
    }

    function haversineQuickMeters(lng1, lat1, lng2, lat2) {
      var cosL = Math.cos(((lat1 + lat2) * 0.5 * Math.PI) / 180);
      return Math.hypot((lng2 - lng1) * 111320 * cosL, (lat2 - lat1) * 111320);
    }

    function syncLandmarksInScene(nightFactor, nowSec) {
      if (!landmarksGroup || !mapRef || !sceneOrigin || !window.TopoLandmarks3D) return;
      var center = mapRef.getCenter();
      var list = window.TopoLandmarks3D.LANDMARKS || [];
      var visibleIds = {};
      var count = 0;

      for (var i = 0; i < list.length; i++) {
        var lm = list[i];
        if (Math.abs(lm.lat - center.lat) < 0.08 && Math.abs(lm.lng - center.lng) < 0.09) {
          visibleIds[lm.id] = true;
          var entry = landmarkEntries[lm.id];
          if (!entry && typeof window.TopoLandmarks3D.createRealismLandmarkGroup === "function") {
            var grp = window.TopoLandmarks3D.createRealismLandmarkGroup(lm);
            landmarksGroup.add(grp);
            entry = { spec: lm, group: grp };
            landmarkEntries[lm.id] = entry;
            shadowDirty = true;
          }
          if (entry && entry.group) {
            var off = getOriginMetersOffset(lm.lng, lm.lat);
            entry.group.position.set(off.x, 0, off.z);
            entry.group.visible = true;
            if (typeof window.TopoLandmarks3D.updateRealismLandmarkLighting === "function") {
              window.TopoLandmarks3D.updateRealismLandmarkLighting(entry.group, nightFactor, nowSec);
            }
            count++;
          }
        }
      }

      for (var id in landmarkEntries) {
        if (!visibleIds[id] && landmarkEntries[id] && landmarkEntries[id].group) {
          landmarkEntries[id].group.visible = false;
        }
      }
      stats.landmarkCount = count;
    }

    function updateLightingFromSolar(st, metersPerPx) {
      if (!sunLight || !hemiLight || !buildingMat || !shadowPlane || !renderer) return { nightFactor: 0, sunDir: { x: 0.5, y: 0.7, z: 0.5 }, cOff: { x: 0, z: 0 } };

      var solar = st && st.solarInfo ? st.solarInfo : null;
      var elevDeg = solar && typeof solar.elevDeg === "number" ? solar.elevDeg : 24;
      var azDeg = solar && typeof solar.sunAzimuthDeg === "number" ? solar.sunAzimuthDeg : 135;

      var nightFactor = elevDeg >= 8 ? 0 : elevDeg <= -5 ? 1 : (8 - elevDeg) / 13;
      if (buildingMat.userData.uniforms) {
        buildingMat.userData.uniforms.uNightFactor.value = nightFactor;
      }
      if (treeMat) {
        treeMat.color.setRGB(
          1.0 - nightFactor * 0.66,
          1.0 - nightFactor * 0.58,
          1.0 - nightFactor * 0.50
        );
      }
      buildingMat.emissiveIntensity = 1.0 + nightFactor * 0.25;

      var wMode = (st && st.effectiveWeatherMode) || "clear";
      var sunMul = wMode === "clear" ? 1.0 : (wMode === "cloudy" || wMode === "fog") ? 0.80 : (wMode === "rain" || wMode === "snow") ? 0.64 : 0.48;
      var hemiMul = wMode === "clear" ? 1.0 : (wMode === "cloudy" || wMode === "fog") ? 1.12 : (wMode === "rain" || wMode === "snow") ? 1.05 : 0.88;
      var shadowMul = wMode === "clear" ? 1.0 : (wMode === "cloudy" || wMode === "fog") ? 0.76 : (wMode === "rain" || wMode === "snow") ? 0.58 : 0.48;

      var isNight = elevDeg < -2;
      var shadowElevDeg = isNight ? 36 : Math.max(10.5, elevDeg);
      var shadowAzDeg = isNight ? 225 : azDeg;
      var elevRad = (shadowElevDeg * Math.PI) / 180;
      var azRad = (shadowAzDeg * Math.PI) / 180;

      var dirX = Math.cos(elevRad) * Math.sin(azRad);
      var dirY = Math.sin(elevRad);
      var dirZ = -Math.cos(elevRad) * Math.cos(azRad);

      if (scene) {
        scene.environment = nightFactor > 0.55 ? (nightEnvRT ? nightEnvRT.texture : null) : (dayEnvRT ? dayEnvRT.texture : null);
      }

      if (isNight) {
        sunLight.color.setHex(0x6d93cc);
        sunLight.intensity = 0.34;
        if (fillLight) { fillLight.color.setHex(0x2a3e63); fillLight.intensity = 0.14; }
        hemiLight.color.setHex(0x1f2d47);
        hemiLight.groundColor.setHex(0x090c14);
        hemiLight.intensity = 0.25;
        buildingMat.envMapIntensity = 0.22;
        shadowPlane.material.color.setHex(0x060a14);
        shadowPlane.material.opacity = 0.40;
        renderer.toneMappingExposure = 1.08;
      } else if (elevDeg < 22) {
        var tWarm = Math.max(0, Math.min(1, (22 - elevDeg) / 22));
        sunLight.color.setRGB(1.0, 0.91 - tWarm * 0.13, 0.78 - tWarm * 0.22);
        sunLight.intensity = 1.75 * sunMul;
        if (fillLight) { fillLight.color.setHex(0x6c96cc); fillLight.intensity = 0.22; }
        hemiLight.color.setHex(0x8fb4e0);
        hemiLight.groundColor.setHex(0x252830);
        hemiLight.intensity = 0.48 * hemiMul;
        buildingMat.envMapIntensity = 0.34;
        shadowPlane.material.color.setHex(0x070d1c);
        shadowPlane.material.opacity = 0.54 * shadowMul;
        renderer.toneMappingExposure = wMode === "storm" ? 0.86 : 0.97;
      } else {
        sunLight.color.setHex(0xfff1da);
        sunLight.intensity = 1.65 * sunMul;
        if (fillLight) { fillLight.color.setHex(0x7aa4d6); fillLight.intensity = 0.22; }
        hemiLight.color.setHex(0x9cbfe8);
        hemiLight.groundColor.setHex(0x2b2f38);
        hemiLight.intensity = 0.50 * hemiMul;
        buildingMat.envMapIntensity = 0.34;
        shadowPlane.material.color.setHex(0x080f1e);
        shadowPlane.material.opacity = 0.48 * shadowMul;
        renderer.toneMappingExposure = wMode === "storm" ? 0.86 : 0.94;
      }
      sunLight.castShadow = true;

      var center = mapRef.getCenter();
      var cOff = getOriginMetersOffset(center.lng, center.lat);
      var fovMul = st && st.cameraMode === "ortho" ? 520 : 420;
      var frustumHalf = Math.max(620, Math.min(1550, (metersPerPx || 2.0) * fovMul));
      var mapSize = sunLight.shadow.mapSize.width || 2048;
      var texelStep = (frustumHalf * 2) / mapSize;
      var snappedX = Math.round(cOff.x / texelStep) * texelStep;
      var snappedZ = Math.round(cOff.z / texelStep) * texelStep;

      var snapKey = snappedX.toFixed(1) + "_" + snappedZ.toFixed(1) + "_" + shadowElevDeg.toFixed(1) + "_" + shadowAzDeg.toFixed(1) + "_" + Math.round(frustumHalf);
      if (snapKey !== lastSnapShadowKey) {
        lastSnapShadowKey = snapKey;
        sunLight.target.position.set(snappedX, 0, snappedZ);
        sunLight.target.updateMatrixWorld();
        sunLight.position.set(
          snappedX + dirX * frustumHalf * 2.2,
          dirY * frustumHalf * 2.2,
          snappedZ + dirZ * frustumHalf * 2.2
        );
        sunLight.updateMatrixWorld();
        if (fillLight) {
          fillLight.position.set(
            snappedX - dirX * 500,
            420,
            snappedZ - dirZ * 500
          );
          fillLight.target.position.set(snappedX, 0, snappedZ);
          fillLight.target.updateMatrixWorld();
          fillLight.updateMatrixWorld();
        }
        sunLight.shadow.camera.left = -frustumHalf;
        sunLight.shadow.camera.right = frustumHalf;
        sunLight.shadow.camera.top = frustumHalf;
        sunLight.shadow.camera.bottom = -frustumHalf;
        sunLight.shadow.camera.near = 20;
        sunLight.shadow.camera.far = frustumHalf * 5.0;
        sunLight.shadow.camera.updateProjectionMatrix();
        shadowDirty = true;
      }

      shadowPlane.position.set(cOff.x, 0.14, cOff.z);
      return { nightFactor: nightFactor, sunDir: { x: dirX, y: dirY, z: dirZ }, cOff: cOff };
    }

    function updateCameraFromMapLibre(glMatrix) {
      if (!mapRef || !sceneOrigin || !camera) return;

      var s = sceneOrigin.meterScale;
      var modelMatrix64 = new Float64Array([
        s, 0, 0, 0,
        0, 0, s, 0,
        0, s, 0, 0,
        sceneOrigin.mcX, sceneOrigin.mcY, 0, 1
      ]);
      var clipMatrix64 = mat4Mul64(glMatrix, modelMatrix64);

      var camPosLocal = null;
      try {
        if (typeof mapRef.getFreeCameraOptions === "function") {
          var freeCam = mapRef.getFreeCameraOptions();
          if (freeCam && freeCam.position) {
            camPosLocal = new THREE.Vector3(
              (freeCam.position.x - sceneOrigin.mcX) / s,
              freeCam.position.z / s,
              (freeCam.position.y - sceneOrigin.mcY) / s
            );
          }
        }
      } catch (_) {}

      var center = mapRef.getCenter();
      var tgtOff = getOriginMetersOffset(center.lng, center.lat);
      var targetVec = new THREE.Vector3(tgtOff.x, 0, tgtOff.z);

      if (!camPosLocal || !isFinite(camPosLocal.x) || !isFinite(camPosLocal.y) || camPosLocal.y < 10) {
        var pitchRad = (mapRef.getPitch() * Math.PI) / 180;
        var bearingRad = (mapRef.getBearing() * Math.PI) / 180;
        var camDist = 650;
        camPosLocal = new THREE.Vector3(
          tgtOff.x - Math.sin(bearingRad) * Math.sin(pitchRad) * camDist,
          Math.cos(pitchRad) * camDist,
          tgtOff.z + Math.cos(bearingRad) * Math.sin(pitchRad) * camDist
        );
      }

      var pitchDeg = mapRef.getPitch();
      if (pitchDeg < 1.2) {
        var bRad = (mapRef.getBearing() * Math.PI) / 180;
        camera.up.set(Math.sin(bRad), 0, -Math.cos(bRad));
      } else {
        camera.up.set(0, 1, 0);
      }

      camera.position.copy(camPosLocal);
      camera.lookAt(targetVec);
      camera.updateMatrix();
      camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

      var proj64 = mat4Mul64(clipMatrix64, camera.matrixWorld.elements);
      camera.projectionMatrix.fromArray(proj64);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }

    function shiftOriginIfNeeded() {
      if (!mapRef) return;
      var center = mapRef.getCenter();
      if (!sceneOrigin) {
        sceneOrigin = snapOrigin(center);
        return;
      }
      var off = getOriginMetersOffset(center.lng, center.lat);
      if (Math.hypot(off.x, off.z) > 1600) {
        var oldOrigin = sceneOrigin;
        sceneOrigin = snapOrigin(center);
        var cosLatS = Math.cos((sceneOrigin.lat * Math.PI) / 180);
        var shiftX = (oldOrigin.lng - sceneOrigin.lng) * 111320 * Math.max(0.15, cosLatS);
        var shiftZ = -(oldOrigin.lat - sceneOrigin.lat) * 111320;
        trafficOriginEpoch++;

        function shiftRoadInPlace(rd) {
          if (!rd || rd.originEpoch === trafficOriginEpoch) return;
          rd.originEpoch = trafficOriginEpoch;
          for (var p = 0; p < rd.pts.length; p++) {
            rd.pts[p].x += shiftX;
            rd.pts[p].z += shiftZ;
          }
          rd.midX += shiftX;
          rd.midZ += shiftZ;
        }
        for (var r = 0; r < trafficRoads.length; r++) shiftRoadInPlace(trafficRoads[r]);
        for (var a = 0; a < trafficAgents.length; a++) {
          if (trafficAgents[a].road) shiftRoadInPlace(trafficAgents[a].road);
        }

        for (var k in cellCache) {
          var c = cellCache[k];
          if (c) {
            var cOff = getOriginMetersOffset(c.originLng, c.originLat);
            if (c.mesh) c.mesh.position.set(cOff.x, 0, cOff.z);
            if (c.treeMesh) c.treeMesh.position.set(cOff.x, 0, cOff.z);
          }
        }
        trafficPoolDirty = true;
        shadowDirty = true;
      }
    }

    return {
      id: "diorama-3d-city",
      type: "custom",
      renderingMode: "3d",

      onAdd: function (map, gl) {
        mapRef = map;
        if (typeof THREE === "undefined") return;

        var prevFb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
        var prevVp = gl.getParameter(gl.VIEWPORT);

        renderer = new THREE.WebGLRenderer({
          canvas: map.getCanvas(),
          context: gl,
          antialias: true
        });
        renderer.autoClear = false;
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.94;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.shadowMap.autoUpdate = false;

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera();
        camera.matrixAutoUpdate = false;
        camera.updateProjectionMatrix = function () {};

        hemiLight = new THREE.HemisphereLight(0x8fb4e0, 0x252830, 0.35);
        sunLight = new THREE.DirectionalLight(0xfff1da, 2.35);
        sunLight.castShadow = true;
        var shadowRes = window.innerWidth <= 640 ? 1024 : 2048;
        sunLight.shadow.mapSize.set(shadowRes, shadowRes);
        sunLight.shadow.bias = -0.00035;
        sunLight.shadow.normalBias = 0.45;
        fillLight = new THREE.DirectionalLight(0x6c96cc, 0.20);
        fillLight.castShadow = false;
        scene.add(hemiLight, sunLight, sunLight.target, fillLight, fillLight.target);

        try {
          dayEnvRT = createProceduralEnvMap(renderer, false);
          nightEnvRT = createProceduralEnvMap(renderer, true);
          scene.environment = dayEnvRT.texture;
        } catch (_) {}

        var maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy
          ? renderer.capabilities.getMaxAnisotropy()
          : 4;
        atlas = createPbrAtlas(maxAniso);
        buildingMat = createBuildingMaterial(atlas);

        treeGeo = createTreeClusterGeometry();
        treeMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.88,
          metalness: 0.02,
          envMapIntensity: 0.24
        });
        treeColors = TREE_PALETTE_HEX.map(function (hex) { return new THREE.Color(hex); });

        var shadowGeo = new THREE.PlaneGeometry(4800, 4800);
        shadowGeo.rotateX(-Math.PI / 2);
        var shadowMat = new THREE.ShadowMaterial({
          color: 0x070d1c,
          opacity: 0.62,
          transparent: true,
          depthWrite: false
        });
        shadowMat.polygonOffset = true;
        shadowMat.polygonOffsetFactor = -1;
        shadowMat.polygonOffsetUnits = -1;
        shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
        shadowPlane.receiveShadow = true;
        shadowPlane.frustumCulled = false;
        scene.add(shadowPlane);

        worldGroup = new THREE.Group();
        cellsGroup = new THREE.Group();
        landmarksGroup = new THREE.Group();
        atmosphereGroup = new THREE.Group();
        worldGroup.add(cellsGroup, landmarksGroup, atmosphereGroup);
        scene.add(worldGroup);

        initCloudsSystem();
        initTrafficSystem();

        sceneOrigin = snapOrigin(map.getCenter());

        renderer.resetState();
        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFb);
        if (prevVp && prevVp.length === 4) {
          gl.viewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3]);
        }
      },

      onRemove: function () {
        clearAllCells();
        if (dayEnvRT) { dayEnvRT.dispose(); dayEnvRT = null; }
        if (nightEnvRT) { nightEnvRT.dispose(); nightEnvRT = null; }
        if (atlas) {
          atlas.albedoTex.dispose();
          atlas.roughMetalTex.dispose();
          atlas.emissiveTex.dispose();
        }
        if (buildingMat) buildingMat.dispose();
        if (treeGeo) { treeGeo.dispose(); treeGeo = null; }
        if (treeMat) { treeMat.dispose(); treeMat = null; }
        if (cloudPuffTex) { cloudPuffTex.dispose(); cloudPuffTex = null; }
        if (cloudGeo) { cloudGeo.dispose(); cloudGeo = null; }
        if (cloudMat) { cloudMat.dispose(); cloudMat = null; }
        if (cloudShadowTex) { cloudShadowTex.dispose(); cloudShadowTex = null; }
        if (cloudShadowGeo) { cloudShadowGeo.dispose(); cloudShadowGeo = null; }
        if (cloudShadowMat) { cloudShadowMat.dispose(); cloudShadowMat = null; }
        if (trafficBodyGeo) { trafficBodyGeo.dispose(); trafficBodyGeo = null; }
        if (trafficBodyMat) { trafficBodyMat.dispose(); trafficBodyMat = null; }
        if (trafficLightGeo) { trafficLightGeo.dispose(); trafficLightGeo = null; }
        if (trafficLightMat) { trafficLightMat.dispose(); trafficLightMat = null; }
        if (shadowPlane) {
          shadowPlane.geometry.dispose();
          shadowPlane.material.dispose();
        }
      },

      render: function (gl, matrix) {
        if (!renderer || !camera || !scene || !mapRef || typeof THREE === "undefined") return;
        var st = getState();
        var active = Boolean(st && st.dioramaActive);
        stats.active = active;
        if (!active) return;

        var nowMs = performance.now();
        var rawDt = lastRenderTime > 0 ? nowMs - lastRenderTime : 16.6;
        var dtSec = Math.min(0.06, Math.max(0.004, rawDt * 0.001));
        lastRenderTime = nowMs;

        var c = mapRef.getCenter();
        var mpp = (156543.03392 * Math.cos((c.lat * Math.PI) / 180)) / Math.pow(2, mapRef.getZoom());
        stats.metersPerPx = mpp;

        shiftOriginIfNeeded();
        var builtCount = 0;
        if (pendingDataRefresh || frameCounter % 6 === 0) {
          builtCount = updateCellsForViewport(st);
        }
        frameCounter++;

        if (rawDt > 1 && rawDt < 250) {
          frameTimes.push(rawDt);
          if (frameTimes.length > 120) frameTimes.shift();
          if (builtCount > 0) {
            loadingFrameTimes.push(rawDt);
            if (loadingFrameTimes.length > 90) loadingFrameTimes.shift();
          } else {
            steadyFrameTimes.push(rawDt);
            if (steadyFrameTimes.length > 120) steadyFrameTimes.shift();
          }
        }

        var lightState = updateLightingFromSolar(st, mpp);
        var nightFactor = lightState.nightFactor;
        updateCameraFromMapLibre(matrix);
        updateClouds(st, dtSec, lightState.cOff, lightState.sunDir, nightFactor);
        updateTraffic(st, dtSec, nightFactor);
        syncLandmarksInScene(nightFactor, nowMs * 0.001);

        // Full WebGL state snapshot before Three.js shadow/main passes
        var prevFb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
        var prevVp = gl.getParameter(gl.VIEWPORT);
        var prevScissor = gl.getParameter(gl.SCISSOR_BOX);
        var prevScissorTest = gl.isEnabled(gl.SCISSOR_TEST);
        var prevActiveTex = gl.getParameter(gl.ACTIVE_TEXTURE);
        var vaoExt = typeof gl.getParameter === "function" && gl.VERTEX_ARRAY_BINDING !== undefined ? gl : null;
        var prevVao = vaoExt ? gl.getParameter(gl.VERTEX_ARRAY_BINDING) : null;
        var prevBlend = gl.isEnabled(gl.BLEND);
        var prevBlendSrcRgb = gl.getParameter(gl.BLEND_SRC_RGB);
        var prevBlendDstRgb = gl.getParameter(gl.BLEND_DST_RGB);
        var prevBlendSrcAlpha = gl.getParameter(gl.BLEND_SRC_ALPHA);
        var prevBlendDstAlpha = gl.getParameter(gl.BLEND_DST_ALPHA);
        var prevBlendEqRgb = gl.getParameter(gl.BLEND_EQUATION_RGB);
        var prevBlendEqAlpha = gl.getParameter(gl.BLEND_EQUATION_ALPHA);
        var prevDepthTest = gl.isEnabled(gl.DEPTH_TEST);
        var prevDepthMask = gl.getParameter(gl.DEPTH_WRITEMASK);
        var prevDepthFunc = gl.getParameter(gl.DEPTH_FUNC);
        var prevCullFace = gl.isEnabled(gl.CULL_FACE);
        var prevCullMode = gl.getParameter(gl.CULL_FACE_MODE);
        var prevStencil = gl.isEnabled(gl.STENCIL_TEST);
        var prevPolyOffset = gl.isEnabled(gl.POLYGON_OFFSET_FILL);
        var prevColorMask = gl.getParameter(gl.COLOR_WRITEMASK);

        renderer.resetState();

        var origBindFb = renderer.state.bindFramebuffer;
        if (prevFb !== null) {
          renderer.state.bindFramebuffer = function (target, framebuffer) {
            return origBindFb.call(this, target, framebuffer === null ? prevFb : framebuffer);
          };
        }

        try {
          if (shadowDirty) {
            renderer.shadowMap.needsUpdate = true;
            shadowDirty = false;
          }

          gl.bindFramebuffer(gl.FRAMEBUFFER, prevFb);
          if (prevVp && prevVp.length === 4) {
            renderer.setViewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3]);
            gl.viewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3]);
          }
          renderer.render(scene, camera);
        } finally {
          renderer.state.bindFramebuffer = origBindFb;
        }

        if (renderer.info) {
          stats.drawCalls = renderer.info.render.calls;
          stats.triangles = renderer.info.render.triangles;
          stats.geometries = renderer.info.memory.geometries;
          stats.textures = renderer.info.memory.textures;
        }

        // Restore complete MapLibre WebGL state cleanly
        renderer.resetState();
        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFb);
        if (prevVp && prevVp.length === 4) {
          gl.viewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3]);
        }
        if (prevScissor && prevScissor.length === 4) {
          gl.scissor(prevScissor[0], prevScissor[1], prevScissor[2], prevScissor[3]);
        }
        if (prevScissorTest) gl.enable(gl.SCISSOR_TEST);
        else gl.disable(gl.SCISSOR_TEST);
        if (prevBlend) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
        gl.blendFuncSeparate(prevBlendSrcRgb, prevBlendDstRgb, prevBlendSrcAlpha, prevBlendDstAlpha);
        gl.blendEquationSeparate(prevBlendEqRgb, prevBlendEqAlpha);
        if (prevDepthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
        gl.depthMask(prevDepthMask);
        gl.depthFunc(prevDepthFunc);
        if (prevCullFace) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
        gl.cullFace(prevCullMode);
        if (prevStencil) gl.enable(gl.STENCIL_TEST); else gl.disable(gl.STENCIL_TEST);
        if (prevPolyOffset) gl.enable(gl.POLYGON_OFFSET_FILL); else gl.disable(gl.POLYGON_OFFSET_FILL);
        if (prevColorMask && prevColorMask.length === 4) {
          gl.colorMask(prevColorMask[0], prevColorMask[1], prevColorMask[2], prevColorMask[3]);
        }
        if (vaoExt && prevVao !== undefined) {
          try { gl.bindVertexArray(prevVao); } catch (_) {}
        }
        gl.activeTexture(prevActiveTex);

        var needsMotionLoop =
          (st && st.showTraffic !== false && (stats.vehicleCount > 0 || trafficAgents.length > 0)) ||
          (st && st.showClouds !== false && stats.cloudCount > 0) ||
          (st && st.timelapsePlaying) ||
          (nightFactor > 0.25 && stats.landmarkCount > 0);
        if (needsMotionLoop) {
          queueNextRepaint();
        }
      },

      markDataDirty: function () {
        sourceDataVersion++;
        cachedBucketState.buckets = null;
        cachedBucketState.envBuckets = null;
        pendingDataRefresh = true;
        if (trafficRoads.length < 18) trafficPoolDirty = true;
        shadowDirty = true;
      },

      markLightDirty: function () {
        shadowDirty = true;
      },

      clearCells: clearAllCells,

      resetFrameMetrics: function () {
        frameTimes.length = 0;
        steadyFrameTimes.length = 0;
        loadingFrameTimes.length = 0;
        lastRenderTime = 0;
      },

      getStats: function () {
        function quantiles(arr) {
          if (!arr.length) return { p50: 0, p95: 0 };
          var s = arr.slice().sort(function (a, b) { return a - b; });
          return {
            p50: s[Math.floor(s.length * 0.5)],
            p95: s[Math.floor(s.length * 0.95)]
          };
        }
        var allQ = quantiles(frameTimes);
        var stdQ = quantiles(steadyFrameTimes);
        var ldQ = quantiles(loadingFrameTimes);
        var fps = allQ.p50 > 0 ? Math.round(1000 / allQ.p50) : 0;
        var steadyFps = stdQ.p50 > 0 ? Math.round(1000 / stdQ.p50) : fps;
        return Object.assign({}, stats, {
          fps: fps,
          frameTimeP50Ms: Number(allQ.p50.toFixed(2)),
          frameTimeP95Ms: Number(allQ.p95.toFixed(2)),
          steadyFps: steadyFps,
          steadyP50Ms: Number(stdQ.p50.toFixed(2)),
          steadyP95Ms: Number(stdQ.p95.toFixed(2)),
          steadySamples: steadyFrameTimes.length,
          loadingP50Ms: Number(ldQ.p50.toFixed(2)),
          loadingP95Ms: Number(ldQ.p95.toFixed(2)),
          loadingSamples: loadingFrameTimes.length
        });
      }
    };
  }

  return {
    createCustomLayer: createCustomLayer
  };
})();
