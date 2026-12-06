(function () {
  'use strict';

  /**
   * 2D Convex Polygon Log Representation, Exact Planar Slicing, Orientation Analysis &
   * High-Detail 3D Extruded Mesh Builder (with 3D bark furrow relief & baked contact AO).
   */

  function signedArea(poly) {
    let area = 0;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      area += a.x * b.z - b.x * a.z;
    }
    return area * 0.5;
  }

  function ensureCCW(poly) {
    if (poly.length < 3) return poly;
    if (signedArea(poly) < 0) {
      const rev = poly.slice().reverse();
      const n = rev.length;
      const next = [];
      for (let i = 0; i < n; i++) {
        const src = rev[i];
        const prev = rev[(i - 1 + n) % n];
        next.push({
          x: src.x,
          z: src.z,
          origX: src.origX,
          origZ: src.origZ,
          isBark: prev.isBark,
          uBark: src.uBark
        });
      }
      return next;
    }
    return poly;
  }

  function convexHullVertices(pts) {
    const sorted = pts.slice().sort(function (a, b) {
      return a.x !== b.x ? a.x - b.x : a.z - b.z;
    });
    if (sorted.length <= 3) return ensureCCW(sorted);

    function cross(o, a, b) {
      return (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
    }

    const lower = [];
    for (let i = 0; i < sorted.length; i++) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], sorted[i]) <= 1e-6) {
        lower.pop();
      }
      lower.push(sorted[i]);
    }
    const upper = [];
    for (let i = sorted.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], sorted[i]) <= 1e-6) {
        upper.pop();
      }
      upper.push(sorted[i]);
    }
    lower.pop();
    upper.pop();
    return lower.concat(upper);
  }

  function createOrganicLogPolygon(radius, seed) {
    const N = 44;
    const p1 = (seed * 1.37) % (Math.PI * 2);
    const p2 = (seed * 2.91 + 1.2) % (Math.PI * 2);
    const p3 = (seed * 4.17 + 2.4) % (Math.PI * 2);

    const pts = [];
    for (let i = 0; i < N; i++) {
      const theta = (i / N) * Math.PI * 2;
      const rMod =
        1 +
        0.044 * Math.sin(2 * theta + p1) +
        0.026 * Math.cos(3 * theta + p2) +
        0.013 * Math.sin(5 * theta + p3);
      const r = radius * rMod;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      pts.push({
        x: x,
        z: z,
        origX: x,
        origZ: z,
        isBark: true,
        uBark: i / N
      });
    }

    const hull = convexHullVertices(pts);
    for (let i = 0; i < hull.length; i++) {
      hull[i].isBark = true;
      hull[i].uBark = i / hull.length;
    }
    return hull;
  }

  function finalizeShapePolygon(rawPts, rotAngle) {
    const ca = Math.cos(rotAngle || 0);
    const sa = Math.sin(rotAngle || 0);
    const pts = [];
    let perim = 0;
    for (let i = 0; i < rawPts.length; i++) {
      const rx = rawPts[i].x * ca - rawPts[i].z * sa;
      const rz = rawPts[i].x * sa + rawPts[i].z * ca;
      pts.push({ x: rx, z: rz, origX: rawPts[i].x, origZ: rawPts[i].z, isBark: true, uBark: 0 });
    }
    const ordered = ensureCCW(pts);
    for (let i = 0; i < ordered.length; i++) {
      const a = ordered[i];
      const b = ordered[(i + 1) % ordered.length];
      perim += Math.hypot(b.x - a.x, b.z - a.z);
    }
    let acc = 0;
    for (let i = 0; i < ordered.length; i++) {
      ordered[i].isBark = true;
      ordered[i].uBark = perim > 1e-6 ? acc / perim : i / ordered.length;
      const a = ordered[i];
      const b = ordered[(i + 1) % ordered.length];
      acc += Math.hypot(b.x - a.x, b.z - a.z);
    }
    return ordered;
  }

  function buildRoundedRectPoints(halfW, halfD, cornerR, cornerSegs) {
    const r = Math.min(cornerR, halfW * 0.45, halfD * 0.45);
    const segs = cornerSegs || 4;
    const corners = [
      { cx: halfW - r, cz: halfD - r, a0: 0, a1: Math.PI * 0.5 },
      { cx: -halfW + r, cz: halfD - r, a0: Math.PI * 0.5, a1: Math.PI },
      { cx: -halfW + r, cz: -halfD + r, a0: Math.PI, a1: Math.PI * 1.5 },
      { cx: halfW - r, cz: -halfD + r, a0: Math.PI * 1.5, a1: Math.PI * 2.0 }
    ];
    const pts = [];
    for (let c = 0; c < 4; c++) {
      const k = corners[c];
      for (let s = 0; s <= segs; s++) {
        const ang = k.a0 + (k.a1 - k.a0) * (s / segs);
        pts.push({ x: k.cx + Math.cos(ang) * r, z: k.cz + Math.sin(ang) * r });
      }
    }
    return pts;
  }

  /**
   * Generates diverse realistic 3D cross-sections (not just cylinders!) that remain 100%
   * compatible with exact real-time planar slicing.
   */
  function createShapePolygon(shapeType, radius, seed) {
    const s = seed || 101;
    const slightYaw = (((s * 1.618) % 1) - 0.5) * 0.45;

    if (!shapeType || shapeType === 'round') {
      return createOrganicLogPolygon(radius, s);
    }

    if (shapeType === 'square_beam') {
      const h = radius * 0.96;
      return finalizeShapePolygon(buildRoundedRectPoints(h, h, radius * 0.08, 2), slightYaw);
    }

    if (shapeType === 'cube_block') {
      // Crisp 4-corner game block (MC Grass/TNT/Ore/Crafting, Mario ?, Rubik's, Companion Cube)
      const h = radius * 0.98;
      return finalizeShapePolygon(
        [
          { x: h, z: h },
          { x: -h, z: h },
          { x: -h, z: -h },
          { x: h, z: -h }
        ],
        slightYaw * 0.75
      );
    }

    if (shapeType === 'tofu_cube') {
      const h = radius * 1.02;
      return finalizeShapePolygon(buildRoundedRectPoints(h, h, radius * 0.14, 3), slightYaw * 0.5);
    }

    if (shapeType === 'brick_rect') {
      return finalizeShapePolygon(buildRoundedRectPoints(radius * 1.38, radius * 0.78, radius * 0.08, 2), slightYaw);
    }

    if (shapeType === 'gold_ingot') {
      return finalizeShapePolygon(buildRoundedRectPoints(radius * 1.42, radius * 0.74, radius * 0.16, 2), slightYaw * 0.6);
    }

    if (shapeType === 'phone_rect') {
      // Iconic Nokia 3310 rounded vertical candybar silhouette
      return finalizeShapePolygon(buildRoundedRectPoints(radius * 0.78, radius * 1.32, radius * 0.24, 5), 0);
    }

    if (shapeType === 'triangle_wedge') {
      // Classic triangular Swiss cheese wedge (gentle curved outer rind + straight cut flanks)
      const pts = [{ x: -radius * 0.95, z: -radius * 0.85 }];
      const arcSegs = 12;
      for (let i = 0; i <= arcSegs; i++) {
        const ang = -0.35 + (i / arcSegs) * 1.15;
        pts.push({
          x: -radius * 0.95 + Math.cos(ang) * radius * 2.15,
          z: -radius * 0.85 + Math.sin(ang) * radius * 2.15
        });
      }
      // Re-center around centroid so it sits balanced on the chopping stump
      let sx = 0;
      let sz = 0;
      for (let i = 0; i < pts.length; i++) {
        sx += pts[i].x;
        sz += pts[i].z;
      }
      sx /= pts.length;
      sz /= pts.length;
      for (let i = 0; i < pts.length; i++) {
        pts[i].x -= sx;
        pts[i].z -= sz;
      }
      return finalizeShapePolygon(pts, slightYaw);
    }

    if (shapeType === 'hex_prism') {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2;
        const a1 = ((i + 1) / 6) * Math.PI * 2;
        const x0 = Math.cos(a0) * radius * 1.06;
        const z0 = Math.sin(a0) * radius * 1.06;
        const x1 = Math.cos(a1) * radius * 1.06;
        const z1 = Math.sin(a1) * radius * 1.06;
        pts.push({ x: x0, z: z0 });
        pts.push({ x: (x0 + x1) * 0.5, z: (z0 + z1) * 0.5 });
      }
      return finalizeShapePolygon(pts, slightYaw);
    }

    if (shapeType === 'jagged_basalt') {
      // Sharp angular 7-sided volcanic obsidian prism
      const sides = 7;
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2 + Math.sin(s + i * 2.1) * 0.12;
        const r = radius * (0.94 + Math.cos(s * 1.7 + i * 3.3) * 0.16);
        pts.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r });
      }
      return finalizeShapePolygon(convexHullVertices(pts), slightYaw);
    }

    if (shapeType === 'ribbed_melon') {
      // Plump 12-ribbed summer watermelon silhouette
      const N = 48;
      const pts = [];
      for (let i = 0; i < N; i++) {
        const th = (i / N) * Math.PI * 2;
        const r = radius * (1.06 + Math.abs(Math.cos(th * 6)) * 0.045);
        pts.push({ x: Math.cos(th) * r, z: Math.sin(th) * r });
      }
      return finalizeShapePolygon(pts, slightYaw);
    }

    return createOrganicLogPolygon(radius, s);
  }

  function projectSpanAlongAxis(poly, ax, az) {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i].x * ax + poly[i].z * az;
      if (p < min) min = p;
      if (p > max) max = p;
    }
    return {
      min: min === Infinity ? 0 : min,
      max: max === -Infinity ? 0 : max,
      span: min === Infinity ? 0 : max - min
    };
  }

  function analyzePieceOrientation(poly) {
    let longAngle = 0;
    let longSpan = 0;
    let shortSpan = Infinity;

    for (let k = 0; k < 18; k++) {
      const ang = (k / 18) * Math.PI;
      const proj = projectSpanAlongAxis(poly, Math.cos(ang), Math.sin(ang));
      if (proj.span > longSpan) {
        longSpan = proj.span;
        longAngle = ang;
      }
      if (proj.span < shortSpan) {
        shortSpan = proj.span;
      }
    }

    return {
      longAngle: longAngle,
      longSpan: longSpan,
      shortSpan: shortSpan === Infinity ? 0 : shortSpan
    };
  }

  function polygonMetrics(poly) {
    const n = poly.length;
    if (n < 3) {
      return { area: 0, centroid: { x: 0, z: 0 }, perimeter: 0, boundingRadius: 0, minWidth: 0 };
    }

    let area2 = 0;
    let cx = 0;
    let cz = 0;
    let perimeter = 0;

    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const cr = a.x * b.z - b.x * a.z;
      area2 += cr;
      cx += (a.x + b.x) * cr;
      cz += (a.z + b.z) * cr;
      perimeter += Math.hypot(b.x - a.x, b.z - a.z);
    }

    const area = Math.abs(area2) * 0.5;
    if (area > 1e-8) {
      cx /= 3 * area2;
      cz /= 3 * area2;
    } else {
      cx = poly[0].x;
      cz = poly[0].z;
    }

    let boundingRadius = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(poly[i].x - cx, poly[i].z - cz);
      if (d > boundingRadius) boundingRadius = d;
    }

    let minWidth = Infinity;
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI;
      const w = projectSpanAlongAxis(poly, Math.cos(ang), Math.sin(ang)).span;
      if (w < minWidth) minWidth = w;
    }

    return {
      area: area,
      centroid: { x: cx, z: cz },
      perimeter: perimeter,
      boundingRadius: boundingRadius,
      minWidth: minWidth === Infinity ? 0 : minWidth
    };
  }

  function dedupVertices(poly) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const cur = poly[i];
      const prev = out[out.length - 1];
      if (!prev || Math.hypot(cur.x - prev.x, cur.z - prev.z) > 1e-4) {
        out.push(cur);
      }
    }
    if (out.length >= 2) {
      const first = out[0];
      const last = out[out.length - 1];
      if (Math.hypot(first.x - last.x, first.z - last.z) <= 1e-4) {
        out.pop();
      }
    }
    return out;
  }

  function clipHalfPlane(poly, linePoint, normal, keepPositive) {
    const n = poly.length;
    const out = [];
    const sign = keepPositive ? 1 : -1;

    function signedDist(v) {
      return ((v.x - linePoint.x) * normal.x + (v.z - linePoint.z) * normal.z) * sign;
    }

    function lerpVertex(a, b, t, isBarkSeg) {
      let ubA = a.uBark;
      let ubB = b.uBark;
      if (Math.abs(ubB - ubA) > 0.5) {
        if (ubA > ubB) ubB += 1;
        else ubA += 1;
      }
      const uVal = (ubA + (ubB - ubA) * t) % 1;
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        origX: a.origX + (b.origX - a.origX) * t,
        origZ: a.origZ + (b.origZ - a.origZ) * t,
        isBark: isBarkSeg,
        uBark: uVal
      };
    }

    const eps = 1e-6;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const da = signedDist(a);
      const db = signedDist(b);
      const inA = da >= -eps;
      const inB = db >= -eps;

      if (inA && inB) {
        out.push({
          x: b.x,
          z: b.z,
          origX: b.origX,
          origZ: b.origZ,
          isBark: b.isBark,
          uBark: b.uBark
        });
      } else if (inA && !inB) {
        const denom = da - db;
        const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, da / denom)) : 0.5;
        const inter = lerpVertex(a, b, t, false);
        inter.isBark = false;
        out.push(inter);
      } else if (!inA && inB) {
        const denom = da - db;
        const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, da / denom)) : 0.5;
        const inter = lerpVertex(a, b, t, a.isBark);
        inter.isBark = a.isBark;
        out.push(inter);
        out.push({
          x: b.x,
          z: b.z,
          origX: b.origX,
          origZ: b.origZ,
          isBark: b.isBark,
          uBark: b.uBark
        });
      }
    }

    const cleaned = dedupVertices(out);
    for (let i = 0; i < cleaned.length; i++) {
      const a = cleaned[i];
      const b = cleaned[(i + 1) % cleaned.length];
      const da = Math.abs((a.x - linePoint.x) * normal.x + (a.z - linePoint.z) * normal.z);
      const db = Math.abs((b.x - linePoint.x) * normal.x + (b.z - linePoint.z) * normal.z);
      if (da < 5e-4 && db < 5e-4) {
        a.isBark = false;
      }
    }
    return ensureCCW(cleaned);
  }

  function trySplit(poly, linePoint, lineNormal, totalArea) {
    const leftPoly = clipHalfPlane(poly, linePoint, lineNormal, true);
    const rightPoly = clipHalfPlane(poly, linePoint, lineNormal, false);
    if (leftPoly.length < 3 || rightPoly.length < 3) return null;

    const leftMetrics = polygonMetrics(leftPoly);
    const rightMetrics = polygonMetrics(rightPoly);
    if (leftMetrics.area < totalArea * 0.035 || rightMetrics.area < totalArea * 0.035) {
      return null;
    }

    let cutP1 = null;
    let cutP2 = null;
    for (let i = 0; i < leftPoly.length; i++) {
      const a = leftPoly[i];
      const b = leftPoly[(i + 1) % leftPoly.length];
      if (!a.isBark) {
        const da = Math.abs((a.x - linePoint.x) * lineNormal.x + (a.z - linePoint.z) * lineNormal.z);
        const db = Math.abs((b.x - linePoint.x) * lineNormal.x + (b.z - linePoint.z) * lineNormal.z);
        if (da < 1e-3 && db < 1e-3) {
          cutP1 = { x: a.x, z: a.z };
          cutP2 = { x: b.x, z: b.z };
          break;
        }
      }
    }

    const balanceRatio = Math.min(leftMetrics.area, rightMetrics.area) / (leftMetrics.area + rightMetrics.area);

    return {
      leftPoly,
      rightPoly,
      leftMetrics,
      rightMetrics,
      cutP1: cutP1 || leftMetrics.centroid,
      cutP2: cutP2 || rightMetrics.centroid,
      balanceRatio
    };
  }

  function slicePolygonByLine(poly, linePoint, lineNormal) {
    const metrics = polygonMetrics(poly);
    if (metrics.area <= 1e-6) return null;

    const len = Math.hypot(lineNormal.x, lineNormal.z) || 1;
    const norm = { x: lineNormal.x / len, z: lineNormal.z / len };

    let res = trySplit(poly, linePoint, norm, metrics.area);
    if (res) return res;

    const c = metrics.centroid;
    const dx = c.x - linePoint.x;
    const dz = c.z - linePoint.z;
    const steps = [0.16, 0.34, 0.55];
    for (let i = 0; i < steps.length; i++) {
      const shifted = {
        x: linePoint.x + dx * steps[i],
        z: linePoint.z + dz * steps[i]
      };
      res = trySplit(poly, shifted, norm, metrics.area);
      if (res) return res;
    }

    return null;
  }

  function doesLineIntersectPolygon(poly, linePoint, lineNormal) {
    let hasPos = false;
    let hasNeg = false;
    for (let i = 0; i < poly.length; i++) {
      const v = poly[i];
      const d = (v.x - linePoint.x) * lineNormal.x + (v.z - linePoint.z) * lineNormal.z;
      if (d > 0.015) hasPos = true;
      else if (d < -0.015) hasNeg = true;
      if (hasPos && hasNeg) return true;
    }
    return false;
  }

  function barkFurrowOffset(origX, origZ, vt) {
    const ang = Math.atan2(origZ, origX);
    const primary = Math.sin(ang * 22 + vt * 2.1) * 0.0052;
    const secondary = Math.cos(ang * 39 - vt * 4.5) * 0.0026;
    const edgeFade = Math.sin(vt * Math.PI); // Smoothly retains watertight cap rim with subtle bark tooth
    return (primary + secondary) * (0.28 + 0.72 * edgeFade);
  }

  function buildLogPieceGeometry(poly, height, baseRadius, pieceSeed, geomOpts) {
    const opts = geomOpts || {};
    const smoothOuter = !!opts.smoothOuter;
    const flatInner = !!opts.flatInner;
    const sideRepeat = opts.sideRepeat || 2.0;
    const metrics = polygonMetrics(poly);
    const cx = metrics.centroid.x;
    const cz = metrics.centroid.z;
    const halfH = height * 0.5;
    const uvScale = baseRadius * (opts.tightTopUV ? 2.02 : 2.32);

    const positions = [];
    const uvs = [];
    const colors = [];

    const barkIndices = [];
    const capIndices = [];
    const innerIndices = [];

    function pushVert(x, y, z, u, v, ao) {
      const idx = positions.length / 3;
      positions.push(x, y, z);
      uvs.push(u, v);
      const c = ao === undefined ? 1.0 : ao;
      colors.push(c, c, c);
      return idx;
    }

    // 1. Top Cap (+Y) & Bottom Cap (-Y) -> Group 1
    const topCenterU = 0.5 + cx / uvScale;
    const topCenterV = 0.5 + cz / uvScale;
    const topCenterIdx = pushVert(0, halfH, 0, topCenterU, topCenterV, 1.0);
    const botCenterIdx = pushVert(0, -halfH, 0, topCenterU, topCenterV, 0.78);

    const n = poly.length;
    const topInnerIdx = [];
    const topRingIdx = [];
    const botRingIdx = [];
    for (let i = 0; i < n; i++) {
      const v = poly[i];
      const origRad = Math.hypot(v.origX, v.origZ) || 1;
      const rimDisp = v.isBark && !smoothOuter ? barkFurrowOffset(v.origX, v.origZ, 1.0) : 0;
      const bx = v.x + (v.origX / origRad) * rimDisp;
      const bz = v.z + (v.origZ / origRad) * rimDisp;
      const lx = bx - cx;
      const lz = bz - cz;
      const u = 0.5 + v.origX / uvScale;
      const tv = 0.5 + v.origZ / uvScale;

      // Subtle inner chamfer ring on bark/outer edges
      const inset = v.isBark ? (smoothOuter ? 0.975 : 0.945) : 0.985;
      const ilx = lx * inset;
      const ilz = lz * inset;
      const iu = 0.5 + (cx + ilx) / uvScale;
      const itv = 0.5 + (cz + ilz) / uvScale;
      topInnerIdx.push(pushVert(ilx, halfH, ilz, iu, itv, 1.0));

      const lipDrop = v.isBark ? (smoothOuter ? 0.0025 : 0.004) : 0.001;
      const lipAo = v.isBark ? (smoothOuter ? 0.92 : 0.85) : 0.96;
      topRingIdx.push(pushVert(lx, halfH - lipDrop, lz, u, tv, lipAo));
      botRingIdx.push(pushVert(lx, -halfH, lz, u, tv, 0.70));
    }

    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      // Inner sapwood fan
      capIndices.push(topCenterIdx, topInnerIdx[next], topInnerIdx[i]);
      // Chamfered bark/rim bevel collar
      capIndices.push(topInnerIdx[i], topInnerIdx[next], topRingIdx[next]);
      capIndices.push(topInnerIdx[i], topRingIdx[next], topRingIdx[i]);
      // Bottom cap
      capIndices.push(botCenterIdx, botRingIdx[i], botRingIdx[next]);
    }

    // 2. Side Walls: Bark (Group 0) vs Fresh Inner Cut Face (Group 2)
    const vSteps = 8;
    const seedVal = pieceSeed || 1;

    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
      if (edgeLen < 1e-5) continue;

      const ex = b.x - a.x;
      const ez = b.z - a.z;
      // Outward 2D normal for CW-XZ edge (a -> b): (dz, -dx)
      const nx = ez / edgeLen;
      const nz = -ex / edgeLen;

      if (a.isBark) {
        let ub0 = a.uBark;
        let ub1 = b.uBark;
        if (ub1 < ub0 - 0.5) ub1 += 1;

        const grid = [];
        for (let r = 0; r <= vSteps; r++) {
          const vt = r / vSteps;
          const topDrop = smoothOuter ? 0.0025 : 0.004;
          const y = (r === vSteps ? halfH - topDrop : -halfH + vt * height);
          const flare = smoothOuter
            ? 1.0
            : r === 0
              ? 1.032
              : r === vSteps
                ? 1.0
                : 1.0 + Math.pow(1 - vt, 2) * 0.028;
          // Grounded contact AO near stump contact
          const ao = vt < 0.32 ? 0.68 + (vt / 0.32) * 0.32 : r === vSteps ? (smoothOuter ? 0.92 : 0.86) : 1.0;

          const rowIndices = [];
          for (let c = 0; c <= 1; c++) {
            const p = c === 0 ? a : b;
            const origRad = Math.hypot(p.origX, p.origZ) || 1;
            const furrow = smoothOuter ? 0 : barkFurrowOffset(p.origX, p.origZ, vt);
            const lx = (p.x - cx) * flare + (p.origX / origRad) * furrow;
            const lz = (p.z - cz) * flare + (p.origZ / origRad) * furrow;
            const u = (c === 0 ? ub0 : ub1) * sideRepeat;
            rowIndices.push(pushVert(lx, y, lz, u, vt, ao));
          }
          grid.push(rowIndices);
        }

        for (let r = 0; r < vSteps; r++) {
          const bl = grid[r][0];
          const br = grid[r][1];
          const tl = grid[r + 1][0];
          const tr = grid[r + 1][1];
          barkIndices.push(bl, tr, br);
          barkIndices.push(bl, tl, tr);
        }
      } else {
        const hSteps = Math.max(4, Math.min(9, Math.ceil(edgeLen / 0.048)));
        const uWidth = edgeLen / (baseRadius * 1.9);
        const uOffset = ((a.origX * 0.7 + a.origZ * 0.5) + 1) * 0.25;
        const grid = [];

        for (let r = 0; r <= vSteps; r++) {
          const vt = r / vSteps;
          const y = (r === vSteps ? halfH - 0.001 : -halfH + vt * height);
          const rimEnv = Math.sin(vt * Math.PI);
          const vAo = vt < 0.36 ? 0.64 + (vt / 0.36) * 0.36 : r === vSteps ? 0.94 : 1.0;
          const rowIndices = [];

          for (let c = 0; c <= hSteps; c++) {
            const ht = c / hSteps;
            const endEnv = Math.sin(ht * Math.PI);
            const wx = a.x + ex * ht;
            const wz = a.z + ez * ht;
            // Longitudinal torn-wood fiber ridges along vertical grain (more natural than a flat saw plane)
            const ridgeA = Math.sin(ht * 13.5 + seedVal * 2.1 + vt * 1.15);
            const ridgeB = Math.cos(ht * 29.0 - seedVal * 1.3 - vt * 1.8);
            const ridgeC = Math.sin(ht * 51.0 + seedVal * 4.7 + vt * 0.65);
            const waveScale = flatInner ? 0.16 : 1.0;
            const fiberWave = (ridgeA * 0.0048 + ridgeB * 0.0024 + ridgeC * 0.0011) * waveScale;
            const disp = fiberWave * (0.18 + 0.82 * rimEnv) * endEnv;
            const lx = wx - cx + nx * disp;
            const lz = wz - cz + nz * disp;
            const u = uOffset + ht * uWidth;
            // Subtle micro-shading along torn wood fibers (smoother on soft/metal cuts)
            const fiberShade = flatInner ? 0.98 + 0.02 * ridgeA : 0.94 + 0.08 * (ridgeA * 0.6 + ridgeB * 0.4);
            rowIndices.push(pushVert(lx, y, lz, u, vt, Math.min(1.04, vAo * fiberShade)));
          }
          grid.push(rowIndices);
        }

        for (let r = 0; r < vSteps; r++) {
          for (let c = 0; c < hSteps; c++) {
            const bl = grid[r][c];
            const br = grid[r][c + 1];
            const tl = grid[r + 1][c];
            const tr = grid[r + 1][c + 1];
            innerIndices.push(bl, tr, br);
            innerIndices.push(bl, tl, tr);
          }
        }
      }
    }

    const allIndices = [];
    const barkStart = 0;
    for (let i = 0; i < barkIndices.length; i++) allIndices.push(barkIndices[i]);
    const capStart = allIndices.length;
    for (let i = 0; i < capIndices.length; i++) allIndices.push(capIndices[i]);
    const innerStart = allIndices.length;
    for (let i = 0; i < innerIndices.length; i++) allIndices.push(innerIndices[i]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(allIndices);

    geom.addGroup(barkStart, barkIndices.length, 0);
    geom.addGroup(capStart, capIndices.length, 1);
    geom.addGroup(innerStart, innerIndices.length, 2);

    geom.computeVertexNormals();
    geom.computeBoundingSphere();

    return {
      geometry: geom,
      metrics: metrics
    };
  }

  window.WoodSlice = {
    createOrganicLogPolygon,
    createShapePolygon,
    projectSpanAlongAxis,
    analyzePieceOrientation,
    polygonMetrics,
    slicePolygonByLine,
    doesLineIntersectPolygon,
    buildLogPieceGeometry
  };
})();
