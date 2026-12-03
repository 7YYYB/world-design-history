/* Catomino 2.5D Cozy Sunlit Canvas Renderer
 * Hand-crafted warm floorboards, diagonal sunbeams, chevron rugs, organic seamless polyomino cats,
 * expressive faces, accessories, clutter props, robot vacuum, snapping beach crab & juicy particles.
 */
(function (root, factory) {
  const api = factory(root.CatominoEngine);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatominoRenderer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Engine) {
  'use strict';

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /**
   * Compute bounding box of grid cells (including potential expansion area so board stays centered nicely).
   */
  function getGridMetrics(level, canvasW, canvasH) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const allPoints = [...level.gridCells];
    if (level.hazardVisual?.type === 'crab') {
      allPoints.push([level.hazardVisual.gx, level.hazardVisual.gy]);
    }
    if (level.solvedExpansions && level.expansions) {
      for (const exp of level.expansions) {
        const p = level.solvedExpansions[exp.id];
        if (p) {
          for (const [dx, dy] of Engine.rotateCells(exp.cells, p.rot || 0)) {
            allPoints.push([p.gx + dx, p.gy + dy]);
          }
        }
      }
    }
    for (const [x, y] of allPoints) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const cols = maxX - minX + 1;
    const rows = maxY - minY + 1;

    // Reserve cozy margin around the central rug so room props & waiting cats/mats have breathing room
    const isNarrow = canvasW < 760;
    const usableW = isNarrow ? canvasW * 0.78 : canvasW * 0.56;
    const usableH = isNarrow ? canvasH * 0.46 : canvasH * 0.62;
    const cell = Math.max(46, Math.min(86, Math.floor(Math.min(usableW / Math.max(cols, 3), usableH / Math.max(rows, 3)))));

    const gridW = cols * cell;
    const gridH = rows * cell;
    const originX = Math.round((canvasW - gridW) / 2 - minX * cell);
    const originY = Math.round((isNarrow ? canvasH * 0.40 : canvasH * 0.48) - gridH / 2 - minY * cell);

    return { cell, originX, originY, minX, maxX, minY, maxY, cols, rows, gridW, gridH, isNarrow };
  }

  /* ============================
   * 1. BIOME BACKGROUNDS & PROPS
   * ============================ */
  function drawBiomeBackground(ctx, w, h, biome, time) {
    if (biome === 'living_sun' || biome === 'moonlit') {
      const dark = biome === 'moonlit';
      const plankColors = dark
        ? ['#2d3657', '#272f4d', '#333d61', '#2b3453']
        : ['#d99b52', '#cf8d43', '#e0a45c', '#c8843a'];
      const plankW = Math.max(42, Math.round(w / 18));

      for (let x = 0, idx = 0; x < w + plankW; x += plankW, idx++) {
        ctx.fillStyle = plankColors[idx % plankColors.length];
        ctx.fillRect(x, 0, plankW + 1, h);

        // Subtle plank joint horizontal seams staggered
        ctx.strokeStyle = dark ? 'rgba(14,18,34,0.34)' : 'rgba(135,76,28,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();

        const seamY = ((idx * 173 + 90) % Math.max(220, h));
        ctx.beginPath();
        ctx.moveTo(x, seamY);
        ctx.lineTo(x + plankW, seamY);
        ctx.stroke();

        // Subtle woodgrain waves
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.025)' : 'rgba(255,232,188,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + plankW * 0.35, 0);
        ctx.bezierCurveTo(x + plankW * 0.55, h * 0.33, x + plankW * 0.18, h * 0.66, x + plankW * 0.4, h);
        ctx.stroke();
      }

      // Warm room ambient vignette
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      vig.addColorStop(0, dark ? 'rgba(142,168,255,0.06)' : 'rgba(255,244,205,0.12)');
      vig.addColorStop(1, dark ? 'rgba(10,12,26,0.52)' : 'rgba(98,50,18,0.32)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      drawLivingRoomProps(ctx, w, h, dark, time);
    } else if (biome === 'bathroom') {
      // Warm cream spa tiles
      const tile = 54;
      for (let y = 0; y < h + tile; y += tile) {
        for (let x = 0; x < w + tile; x += tile) {
          const alt = ((Math.floor(x / tile) + Math.floor(y / tile)) % 2) === 0;
          ctx.fillStyle = alt ? '#eee7d9' : '#e5dccb';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = 'rgba(166,154,134,0.32)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(x + 0.5, y + 0.5, tile, tile);
        }
      }
      drawBathroomProps(ctx, w, h, time);
    } else if (biome === 'beach') {
      // Golden sunlit beach sand
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#f3d8a3');
      grad.addColorStop(0.55, '#ecc886');
      grad.addColorStop(1, '#e0b772');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Gentle sand grain dots (deterministic)
      ctx.fillStyle = 'rgba(168,118,52,0.16)';
      for (let i = 0; i < 90; i++) {
        const sx = ((i * 197 + 41) % 997) / 997 * w;
        const sy = ((i * 313 + 83) % 991) / 991 * h;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      drawBeachProps(ctx, w, h, time);
    }
  }

  function drawLivingRoomProps(ctx, w, h, dark, time) {
    ctx.save();
    // 1. Top-left cozy terracotta woven runner strip + tiny succulents (homage to screenshot!)
    const runnerW = Math.min(185, w * 0.22);
    ctx.fillStyle = dark ? '#59425a' : '#b85134';
    ctx.shadowColor = 'rgba(35,16,8,0.22)';
    ctx.shadowBlur = 10;
    roundRectPath(ctx, w * 0.14, -14, runnerW, 44, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = dark ? '#8a6c8e' : '#e89566';
    ctx.lineWidth = 2;
    for (let x = w * 0.14 + 14; x < w * 0.14 + runnerW - 10; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 8, 22);
      ctx.stroke();
    }

    // Two overhead mini succulent pots on runner
    drawPottedPlant(ctx, w * 0.18, 18, 16, dark ? '#3f7364' : '#4a8f45', 8);
    drawPottedPlant(ctx, w * 0.245, 16, 12, dark ? '#4d8272' : '#65ab4c', 6);

    // 2. Top-left white/cream armchair corner peeking in
    ctx.save();
    ctx.translate(-14, 16);
    ctx.rotate(-0.18);
    ctx.fillStyle = dark ? '#566080' : '#f0e7dc';
    ctx.shadowColor = 'rgba(30,15,8,0.25)';
    ctx.shadowBlur = 14;
    roundRectPath(ctx, 0, 0, 96, 62, 20);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = dark ? '#414969' : '#d6c8b8';
    roundRectPath(ctx, 10, 10, 74, 42, 14);
    ctx.fill();
    ctx.restore();

    // 3. Bottom-left cozy green cushion + acoustic guitar (signature prop from screenshot!)
    if (w > 540) {
      ctx.save();
      ctx.translate(22, h - 98);
      // Sage cushion
      ctx.fillStyle = dark ? '#34594c' : '#588c3e';
      ctx.shadowColor = 'rgba(30,14,6,0.28)';
      ctx.shadowBlur = 14;
      roundRectPath(ctx, -18, 8, 92, 74, 24);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Acoustic guitar tilted warmly
      ctx.translate(52, 46);
      ctx.rotate(-0.16);
      // Guitar body (figure-8)
      ctx.fillStyle = dark ? '#8c603e' : '#d68d49';
      ctx.strokeStyle = dark ? '#593a24' : '#8a5022';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-18, 6, 30, 26, 0, 0, Math.PI * 2);
      ctx.ellipse(16, 4, 22, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Soundhole
      ctx.fillStyle = '#3b2415';
      ctx.beginPath();
      ctx.arc(6, 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2d49b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Bridge
      ctx.fillStyle = '#52301a';
      roundRectPath(ctx, -26, -3, 7, 16, 2);
      ctx.fill();
      // Neck & strings
      ctx.fillStyle = '#694024';
      ctx.fillRect(34, -3, 56, 12);
      ctx.strokeStyle = 'rgba(255,244,220,0.65)';
      ctx.lineWidth = 0.8;
      for (let s = -2; s <= 6; s += 2.6) {
        ctx.beginPath();
        ctx.moveTo(-20, s);
        ctx.lineTo(88, s);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Bottom-right lush green houseplant leaves (gently swaying!)
    const sway = Math.sin(time * 1.1) * 0.04;
    ctx.save();
    ctx.translate(w - 18, h - 18);
    ctx.rotate(sway);
    const leafAngles = [-2.55, -2.15, -1.8, -1.45, -2.85];
    leafAngles.forEach((ang, i) => {
      ctx.save();
      ctx.rotate(ang);
      const len = 56 + (i % 2) * 20;
      ctx.fillStyle = dark ? (i % 2 ? '#2c6b52' : '#398063') : (i % 2 ? '#3f9c46' : '#58b853');
      ctx.shadowColor = 'rgba(25,18,8,0.22)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -18, len, 0);
      ctx.quadraticCurveTo(len * 0.45, 18, 0, 0);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(len * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();

    // 5. Moonlit fairy lights along top if dark
    if (dark) {
      ctx.strokeStyle = 'rgba(255,235,175,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(w * 0.5, 34, w, 14);
      ctx.stroke();
      for (let i = 1; i <= 11; i++) {
        const t = i / 12;
        const bx = t * w;
        const by = 14 + Math.sin(t * Math.PI) * 14;
        const glow = 0.55 + 0.45 * Math.sin(time * 2.4 + i * 1.3);
        ctx.fillStyle = `rgba(255, 232, 152, ${glow})`;
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 226, 130, ${glow * 0.25})`;
        ctx.beginPath();
        ctx.arc(bx, by, 13, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPottedPlant(ctx, x, y, r, color, leaves) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#c46c43';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < leaves; i++) {
      const a = (i / leaves) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(r * 0.55, 0, r * 0.58, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#8ad16f';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBathroomProps(ctx, w, h, time) {
    ctx.save();
    // Soft white bathtub rim peeking from top-left
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(85,78,66,0.16)';
    ctx.shadowBlur = 12;
    roundRectPath(ctx, -20, -24, Math.min(240, w * 0.28), 72, 34);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cceef5';
    roundRectPath(ctx, -4, -10, Math.min(206, w * 0.23), 42, 22);
    ctx.fill();

    // Floating bath bubbles
    for (let i = 0; i < 4; i++) {
      const bx = 36 + i * 38 + Math.sin(time + i) * 4;
      const by = 18 + (i % 2) * 14;
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.arc(bx, by, 7 + (i % 3) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lush fern plant bottom-right
    drawPottedPlant(ctx, w - 48, h - 48, 34, '#4fa866', 10);
    // Cute ceramic soap tray bottom-left
    ctx.fillStyle = '#f8d2dc';
    roundRectPath(ctx, 26, h - 66, 54, 34, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffffcc';
    roundRectPath(ctx, 36, h - 58, 32, 18, 9);
    ctx.fill();
    ctx.restore();
  }

  function drawBeachProps(ctx, w, h, time) {
    ctx.save();
    // Animated turquoise ocean wave lapping gently along the left edge
    const waveShift = Math.sin(time * 1.45) * 16;
    const edgeW = Math.min(115, w * 0.14) + waveShift;

    // Wet sand rim
    ctx.fillStyle = 'rgba(180,136,76,0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y <= h + 40; y += 36) {
      const wx = edgeW + 22 + Math.sin(y * 0.015 + time * 1.2) * 14;
      ctx.lineTo(wx, y);
    }
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Seafoam white lace
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y <= h + 40; y += 30) {
      const wx = edgeW + 7 + Math.sin(y * 0.018 + time * 1.5) * 12;
      ctx.lineTo(wx, y);
    }
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Turquoise water body
    const seaGrad = ctx.createLinearGradient(0, 0, edgeW + 20, 0);
    seaGrad.addColorStop(0, '#2eaac0');
    seaGrad.addColorStop(0.65, '#59cddb');
    seaGrad.addColorStop(1, '#8be4ec');
    ctx.fillStyle = seaGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y <= h + 40; y += 30) {
      const wx = edgeW - 2 + Math.sin(y * 0.018 + time * 1.5) * 12;
      ctx.lineTo(wx, y);
    }
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Cute starfish bottom-right
    drawStarfish(ctx, w - 68, h - 62, 22, '#f07b62');
    drawStarfish(ctx, w - 110, 56, 15, '#f29f58');
    ctx.restore();
  }

  function drawStarfish(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(130,82,30,0.22)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ============================
   * 2. RUG / BOARD / CELLS / HAZARDS
   * ============================ */
  function drawBoard(ctx, level, state, evalRes, metrics, time, dragPreview) {
    const { cell, originX, originY } = metrics;

    // 2A. Draw the plush base rug backing wrapping level.gridCells
    let rMinX = Infinity, rMaxX = -Infinity, rMinY = Infinity, rMaxY = -Infinity;
    for (const [x, y] of level.gridCells) {
      if (x < rMinX) rMinX = x;
      if (x > rMaxX) rMaxX = x;
      if (y < rMinY) rMinY = y;
      if (y > rMaxY) rMaxY = y;
    }

    const pad = Math.round(cell * 0.34);
    const rx = originX + rMinX * cell - pad;
    const ry = originY + rMinY * cell - pad;
    const rw = (rMaxX - rMinX + 1) * cell + pad * 2;
    const rh = (rMaxY - rMinY + 1) * cell + pad * 2;
    const rugRadius = level.biome === 'bathroom' ? 38 : 24;

    ctx.save();
    ctx.shadowColor = level.biome === 'moonlit' ? 'rgba(8,10,24,0.45)' : 'rgba(98,46,20,0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 9;
    roundRectPath(ctx, rx, ry, rw, rh, rugRadius);

    // Base fill by biome
    if (level.biome === 'living_sun') ctx.fillStyle = '#f2a1ba';
    else if (level.biome === 'moonlit') ctx.fillStyle = '#9789ce';
    else if (level.biome === 'bathroom') ctx.fillStyle = '#f4cb66';
    else ctx.fillStyle = '#f3836d';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Pattern clipped inside the rug
    ctx.save();
    roundRectPath(ctx, rx, ry, rw, rh, rugRadius);
    ctx.clip();

    if (level.biome === 'living_sun' || level.biome === 'moonlit') {
      // Iconic pink/lavender chevron rug pattern!
      ctx.strokeStyle = level.biome === 'living_sun' ? 'rgba(255, 224, 234, 0.56)' : 'rgba(218, 210, 250, 0.35)';
      ctx.lineWidth = Math.max(12, cell * 0.24);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const step = Math.max(36, cell * 0.72);
      for (let sx = rx - rh; sx < rx + rw + rh; sx += step) {
        ctx.beginPath();
        for (let sy = ry - step, k = 0; sy < ry + rh + step * 2; sy += step * 0.5, k++) {
          const px = sx + (k % 2 === 0 ? 0 : step * 0.45);
          if (k === 0) ctx.moveTo(px, sy);
          else ctx.lineTo(px, sy);
        }
        ctx.stroke();
      }
    } else if (level.biome === 'bathroom') {
      // Cozy concentric woven rug stitch ovals
      ctx.strokeStyle = 'rgba(255, 245, 206, 0.45)';
      ctx.lineWidth = 4;
      for (let inset = 12; inset < Math.min(rw, rh) / 2; inset += 16) {
        roundRectPath(ctx, rx + inset, ry + inset, rw - inset * 2, rh - inset * 2, Math.max(8, rugRadius - inset * 0.5));
        ctx.stroke();
      }
    } else if (level.biome === 'beach') {
      // Crisp coral & cream beach towel stripes
      ctx.fillStyle = '#fff5e9';
      const stripeW = Math.max(18, cell * 0.36);
      for (let sx = rx + stripeW * 0.5; sx < rx + rw; sx += stripeW * 2) {
        ctx.fillRect(sx, ry, stripeW, rh);
      }
    }

    // Soft inner bevel highlight along rug edge
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 5;
    roundRectPath(ctx, rx + 2.5, ry + 2.5, rw - 5, rh - 5, rugRadius - 2);
    ctx.stroke();
    ctx.restore();

    // Soft outer border
    ctx.strokeStyle = level.biome === 'living_sun' ? '#dc7c9b'
      : level.biome === 'moonlit' ? '#7365ae'
      : level.biome === 'bathroom' ? '#d4a63f' : '#d66651';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, rx, ry, rw, rh, rugRadius);
    ctx.stroke();

    // Beach towel / bathroom fringe tassels
    if (level.biome === 'beach') {
      ctx.strokeStyle = '#fff5e9';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let fx = rx + 14; fx < rx + rw - 10; fx += 12) {
        ctx.beginPath();
        ctx.moveTo(fx, ry - 1);
        ctx.lineTo(fx, ry - 10);
        ctx.moveTo(fx, ry + rh + 1);
        ctx.lineTo(fx, ry + rh + 10);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 2B. Draw Placed Expansion Mats (snapped beside the main rug!)
    for (const exp of level.expansions || []) {
      const pm = state.placedMats[exp.id];
      if (!pm || !pm.placed) continue;
      if (dragPreview && dragPreview.type === 'mat' && dragPreview.id === exp.id) continue;
      const cells = Engine.rotateCells(exp.cells, pm.rot || 0);
      drawExpansionMatShape(ctx, exp, cells, originX + pm.gx * cell, originY + pm.gy * cell, cell, false, null);
    }

    // 2C. Draw Occupied cell map for green highlights
    const occupiedValidCells = new Set();
    for (const cat of level.cats) {
      const p = state.placedCats[cat.id];
      if (!p || !p.placed) continue;
      const res = evalRes.catResults[cat.id];
      const shape = Engine.rotateCells(cat.cells, p.rot || 0);
      for (const [dx, dy] of shape) {
        occupiedValidCells.add(Engine.keyOf(p.gx + dx, p.gy + dy) + '|' + (res?.happy ? 'ok' : 'warn'));
      }
    }

    // 2D. Draw Active Grid Cells (Base + Snapped Mats)
    for (const tile of evalRes.board.values()) {
      const x = originX + tile.x * cell;
      const y = originY + tile.y * cell;
      const inset = 3;
      const k = Engine.keyOf(tile.x, tile.y);
      const isOk = occupiedValidCells.has(k + '|ok');
      const isWarn = occupiedValidCells.has(k + '|warn');

      ctx.save();
      roundRectPath(ctx, x + inset, y + inset, cell - inset * 2, cell - inset * 2, 10);

      // Cell fill
      if (tile.wet) {
        ctx.fillStyle = 'rgba(84, 185, 240, 0.42)';
      } else if (tile.hazard) {
        ctx.fillStyle = 'rgba(255, 86, 98, 0.25)';
      } else if (tile.sun) {
        ctx.fillStyle = level.biome === 'moonlit'
          ? 'rgba(176, 220, 255, 0.30)'
          : 'rgba(255, 236, 138, 0.38)';
      } else if (isOk) {
        ctx.fillStyle = 'rgba(116, 235, 138, 0.24)';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      }
      ctx.fill();

      // Cell border (Catomino iconic white -> vibrant green when cat fits!)
      if (tile.hazard) {
        ctx.strokeStyle = 'rgba(255, 92, 104, 0.85)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2.2;
      } else if (tile.wet) {
        ctx.strokeStyle = 'rgba(65, 175, 235, 0.9)';
        ctx.lineWidth = 2.2;
      } else if (isOk) {
        ctx.strokeStyle = '#62e37f';
        ctx.lineWidth = 3;
      } else if (isWarn) {
        ctx.strokeStyle = '#ffb84d';
        ctx.lineWidth = 2.6;
      } else if (tile.sun) {
        ctx.strokeStyle = level.biome === 'moonlit' ? 'rgba(204, 232, 255, 0.92)' : 'rgba(255, 244, 184, 0.96)';
        ctx.lineWidth = 2.4;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle icons inside special cells
      if (tile.sun && !isOk && !isWarn) {
        const pulse = 0.72 + 0.28 * Math.sin(time * 2.6 + tile.x + tile.y);
        ctx.globalAlpha = pulse;
        drawSunOrMoonWatermark(ctx, x + cell * 0.5, y + cell * 0.5, cell * 0.2, level.biome === 'moonlit');
        ctx.globalAlpha = 1;
      }
      if (tile.wet) {
        drawWetPuddle(ctx, x + cell * 0.5, y + cell * 0.5, cell * 0.34, time);
      }
      if (tile.hazard && level.hazardVisual?.type === 'crab') {
        // Subtle claw caution shimmer
        const p = 0.45 + 0.35 * Math.sin(time * 4.5);
        ctx.fillStyle = `rgba(255, 82, 92, ${p * 0.28})`;
        ctx.beginPath();
        ctx.arc(x + cell * 0.5, y + cell * 0.5, cell * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `bold ${Math.round(cell * 0.3)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(218, 45, 58, 0.85)';
        ctx.fillText('!', x + cell * 0.5, y + cell * 0.52);
      }

      ctx.restore();
    }

    // 2E. Draw Hint Highlight if active!
    if (state.hintTarget) {
      const h = state.hintTarget;
      const pulse = 0.55 + 0.45 * Math.sin(time * 5.2);
      ctx.save();
      for (const [cx, cy] of h.cells) {
        const x = originX + cx * cell;
        const y = originY + cy * cell;
        roundRectPath(ctx, x + 4, y + 4, cell - 8, cell - 8, 12);
        ctx.fillStyle = `rgba(255, 220, 88, ${0.22 + pulse * 0.22})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 178, 36, ${0.7 + pulse * 0.3})`;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2F. Draw Magnetic Snap Preview while dragging a cat or expansion mat!
    if (dragPreview && dragPreview.cells) {
      ctx.save();
      for (const [cx, cy] of dragPreview.cells) {
        const x = originX + cx * cell;
        const y = originY + cy * cell;
        roundRectPath(ctx, x + 4, y + 4, cell - 8, cell - 8, 11);
        ctx.fillStyle = dragPreview.valid ? 'rgba(98, 227, 127, 0.34)' : 'rgba(255, 76, 96, 0.32)';
        ctx.fill();
        ctx.strokeStyle = dragPreview.valid ? '#4ad96d' : '#ff4757';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2G. Draw Animated Hazards (Robot Vacuum or Beach Crab)
    if (level.hazardVisual?.type === 'roomba') {
      drawRobotVacuum(ctx, level.hazardVisual.path, originX, originY, cell, time);
    } else if (level.hazardVisual?.type === 'crab') {
      drawSnappingCrab(ctx, level.hazardVisual, originX, originY, cell, time);
    }
  }

  function drawSunOrMoonWatermark(ctx, cx, cy, r, isMoon) {
    ctx.save();
    ctx.translate(cx, cy);
    if (isMoon) {
      ctx.fillStyle = 'rgba(218, 238, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0.3, Math.PI * 1.75);
      ctx.arc(r * 0.42, -r * 0.14, r * 0.72, Math.PI * 1.55, 0.55, true);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 206, 66, 0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 206, 66, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawWetPuddle(ctx, cx, cy, r, time) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(72, 184, 245, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, r * 0.08, r * 0.92, r * 0.62, -0.2, 0, Math.PI * 2);
    ctx.ellipse(r * 0.45, -r * 0.25, r * 0.45, r * 0.34, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlight & ripple
    const rip = (time * 0.9) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${(1 - rip) * 0.75})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, r * 0.08, r * (0.2 + rip * 0.55), r * (0.14 + rip * 0.36), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawRobotVacuum(ctx, path, originX, originY, cell, time) {
    if (!path || path.length < 2) return;
    const pStart = path[0];
    const pEnd = path[path.length - 1];
    const osc = (Math.sin(time * 1.45) + 1) * 0.5;
    const gx = pStart[0] + (pEnd[0] - pStart[0]) * osc;
    const gy = pStart[1] + (pEnd[1] - pStart[1]) * osc;
    const cx = originX + (gx + 0.5) * cell;
    const cy = originY + (gy + 0.5) * cell;
    const r = cell * 0.36;

    ctx.save();
    // Subtle track arrows
    ctx.strokeStyle = 'rgba(255, 118, 128, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(originX + (pStart[0] + 0.5) * cell, originY + (pStart[1] + 0.5) * cell);
    ctx.lineTo(originX + (pEnd[0] + 0.5) * cell, originY + (pEnd[1] + 0.5) * cell);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.translate(cx, cy);
    // Spinning little sweeper whiskers
    ctx.save();
    ctx.rotate(time * 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28);
      ctx.stroke();
    }
    ctx.restore();

    // Roomba body
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#333947';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Glossy inner lid
    ctx.fillStyle = '#474f63';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Glowing LED status ring
    const blink = 0.6 + 0.4 * Math.sin(time * 6);
    ctx.strokeStyle = `rgba(255, 102, 114, ${blink})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#73f0ff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSnappingCrab(ctx, hv, originX, originY, cell, time) {
    const cx = originX + (hv.gx + 0.5) * cell;
    const cy = originY + (hv.gy + 0.5) * cell;
    const snap = Math.sin(time * 4.5);
    const wiggleX = Math.sin(time * 2.2) * 3;
    const r = cell * 0.33;

    ctx.save();
    ctx.translate(cx + wiggleX, cy);
    // Legs
    ctx.strokeStyle = '#c43228';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * r * 0.32, side * r * 0.45);
        ctx.lineTo(i * r * 0.5, side * r * 0.98 + Math.sin(time * 6 + i) * 2);
        ctx.stroke();
      }
    }
    // Snapping claws reaching right toward the danger cell!
    for (let side of [-1, 1]) {
      ctx.save();
      ctx.translate(r * 0.75, side * r * 0.52);
      ctx.rotate(side * (-0.25 + snap * 0.18));
      ctx.fillStyle = '#e8453c';
      ctx.beginPath();
      ctx.arc(r * 0.35, 0, r * 0.34, 0.35, Math.PI * 1.68);
      ctx.lineTo(r * 0.25, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Shell
    ctx.shadowColor = 'rgba(110,55,20,0.3)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#e8453c';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.85, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Glossy shell highlight
    ctx.fillStyle = 'rgba(255,190,175,0.4)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, -r * 0.22, r * 0.3, r * 0.16, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Cute stalk eyes
    for (let side of [-1, 1]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.48, side * r * 0.26, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f1616';
      ctx.beginPath();
      ctx.arc(r * 0.54, side * r * 0.26, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawExpansionMatShape(ctx, exp, shapeCells, px, py, cell, lifted, outlineColor) {
    const bounds = Engine.getShapeBounds(shapeCells);
    const pad = 4;
    const w = bounds.w * cell;
    const h = bounds.h * cell;

    ctx.save();
    ctx.translate(px, py);
    if (lifted) {
      ctx.shadowColor = 'rgba(60,30,14,0.32)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 12;
    } else {
      ctx.shadowColor = 'rgba(70,35,18,0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
    }

    roundRectPath(ctx, -pad, -pad, w + pad * 2, h + pad * 2, 18);
    ctx.fillStyle = exp.color || '#f9d89c';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Cozy quilt stitching
    ctx.strokeStyle = outlineColor || exp.border || '#d69d4c';
    ctx.lineWidth = outlineColor ? 4 : 2.5;
    roundRectPath(ctx, -pad, -pad, w + pad * 2, h + pad * 2, 18);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, 3, 3, w - 6, h - 6, 13);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small plush paw emblem in center when unplaced
    if (lifted || outlineColor) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ============================
   * 3. TOYS & CLUTTER PROPS
   * ============================ */
  function drawToysAndClutter(ctx, level, state, metrics, time, hoveredClutterId) {
    const { cell, originX, originY } = metrics;

    // Fixed Toys on board (e.g. Blue Fish Cushion / Fish Bucket)
    for (const toy of level.toys || []) {
      const cx = originX + (toy.gx + 0.5) * cell;
      const cy = originY + (toy.gy + 0.5) * cell;
      const bob = Math.sin(time * 2.2) * 1.5;

      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.shadowColor = 'rgba(55,28,12,0.25)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      drawBlueFishProp(ctx, 0, 0, cell * 0.36);
      ctx.restore();
    }

    // Movable Clutter sitting on the rug (or flying off once cleared)
    for (const cl of level.clutter || []) {
      const st = state.clutter[cl.id];
      if (st && st.cleared && st.alpha <= 0.02) continue;

      const cx = st && st.x != null ? st.x : originX + (cl.gx + 0.5) * cell;
      const cy = st && st.y != null ? st.y : originY + (cl.gy + 0.5) * cell;
      const hovered = hoveredClutterId === cl.id;
      const scale = (st?.scale ?? 1) * (hovered ? 1.12 : 1);
      const wiggle = hovered ? Math.sin(time * 14) * 0.09 : Math.sin(time * 2.1 + cl.gx) * 0.03;

      ctx.save();
      ctx.globalAlpha = st?.alpha ?? 1;
      ctx.translate(cx, cy);
      ctx.rotate(wiggle);
      ctx.scale(scale, scale);

      // Subtle dashed ring indicating "drag/click to clear!"
      if (!st?.cleared) {
        ctx.strokeStyle = hovered ? '#ffffff' : 'rgba(255,255,255,0.65)';
        ctx.lineWidth = hovered ? 3 : 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, cell * 0.37, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.shadowColor = 'rgba(50,25,10,0.28)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;

      if (cl.kind === 'slipper') drawSlipperIcon(ctx, cell * 0.34, '#e8685c');
      else if (cl.kind === 'yarn') drawYarnIcon(ctx, cell * 0.32);
      else if (cl.kind === 'mouse') drawToyMouseIcon(ctx, cell * 0.34);
      else if (cl.kind === 'duck') drawRubberDuckIcon(ctx, cell * 0.34);
      else if (cl.kind === 'shell') drawShellIcon(ctx, cell * 0.32);

      ctx.restore();
    }
  }

  function drawBlueFishProp(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.18);
    // Tail fin
    ctx.fillStyle = '#3896db';
    ctx.beginPath();
    ctx.moveTo(r * 0.58, 0);
    ctx.lineTo(r * 1.15, -r * 0.45);
    ctx.lineTo(r * 1.05, 0);
    ctx.lineTo(r * 1.15, r * 0.45);
    ctx.closePath();
    ctx.fill();
    // Plump plush fish body
    ctx.fillStyle = '#53b2f5';
    ctx.beginPath();
    ctx.ellipse(-r * 0.08, 0, r * 0.82, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    // Highlight stripe
    ctx.fillStyle = '#a5dbff';
    ctx.beginPath();
    ctx.ellipse(-r * 0.14, -r * 0.15, r * 0.48, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cute button eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.46, -r * 0.06, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#233142';
    ctx.beginPath();
    ctx.arc(-r * 0.48, -r * 0.06, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSlipperIcon(ctx, r, color) {
    ctx.save();
    ctx.rotate(-0.35);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3e8';
    ctx.beginPath();
    ctx.ellipse(r * 0.25, 0, r * 0.46, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-r * 0.18, 0, r * 0.48, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.14, r * 0.1, 0, Math.PI * 2);
    ctx.arc(-r * 0.06, r * 0.12, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawYarnIcon(ctx, r) {
    ctx.save();
    ctx.fillStyle = '#f27999';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffbdd0';
    ctx.lineWidth = 2.2;
    for (let a = -0.5; a <= 0.6; a += 0.55) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, a, a + 2.2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#d9577a';
    ctx.beginPath();
    ctx.moveTo(r * 0.72, r * 0.35);
    ctx.quadraticCurveTo(r * 1.15, r * 0.75, r * 0.95, r * 1.1);
    ctx.stroke();
    ctx.restore();
  }

  function drawToyMouseIcon(ctx, r) {
    ctx.save();
    ctx.rotate(0.2);
    ctx.strokeStyle = '#f0a3b3';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.7, 0);
    ctx.quadraticCurveTo(r * 1.15, -r * 0.35, r * 1.1, r * 0.32);
    ctx.stroke();
    ctx.fillStyle = '#a8b0bd';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.78, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2b8c6';
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.36, r * 0.22, 0, Math.PI * 2);
    ctx.arc(-r * 0.2, r * 0.36, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2f36';
    ctx.beginPath();
    ctx.arc(-r * 0.52, -r * 0.14, 2.3, 0, Math.PI * 2);
    ctx.arc(-r * 0.52, r * 0.14, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRubberDuckIcon(ctx, r) {
    ctx.save();
    ctx.fillStyle = '#ffd63d';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.78, r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.26, -r * 0.3, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f28029';
    ctx.beginPath();
    ctx.ellipse(-r * 0.72, -r * 0.26, r * 0.24, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#25211e';
    ctx.beginPath();
    ctx.arc(-r * 0.38, -r * 0.36, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShellIcon(ctx, r) {
    ctx.save();
    ctx.fillStyle = '#ffd5df';
    ctx.beginPath();
    ctx.arc(0, r * 0.15, r * 0.82, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineTo(0, r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e89bb0';
    ctx.lineWidth = 1.8;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.65);
      ctx.lineTo(i * r * 0.28, -r * 0.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ============================
   * 4. SEAMLESS 2.5D SQUISHY CAT RENDERING
   * ============================ */

  /**
   * Draw continuous organic polyomino hull (cells + thick bridges between orthogonal neighbors)
   * using a chosen stroke/fill radius so arbitrary polyominoes look like one plush continuous cat!
   */
  function drawOrganicHull(ctx, shapeCells, cell, radius, fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = radius * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const cellSet = new Set(shapeCells.map(([x, y]) => Engine.keyOf(x, y)));

    // First draw smooth rounded capsules connecting every adjacent pair
    ctx.beginPath();
    for (const [x, y] of shapeCells) {
      const cx = (x + 0.5) * cell;
      const cy = (y + 0.5) * cell;
      for (const [ox, oy] of [[1, 0], [0, 1]]) {
        if (cellSet.has(Engine.keyOf(x + ox, y + oy))) {
          ctx.moveTo(cx, cy);
          ctx.lineTo((x + ox + 0.5) * cell, (y + oy + 0.5) * cell);
        }
      }
    }
    ctx.stroke();

    // Fill every cell cushion (crucial for 1x1 cats and rounded outer elbows)
    for (const [x, y] of shapeCells) {
      const cx = (x + 0.5) * cell;
      const cy = (y + 0.5) * cell;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // For 2x2 solid quads, fill the interior diamond so there's zero pinch hole in the middle!
    for (const [x, y] of shapeCells) {
      if (
        cellSet.has(Engine.keyOf(x + 1, y)) &&
        cellSet.has(Engine.keyOf(x, y + 1)) &&
        cellSet.has(Engine.keyOf(x + 1, y + 1))
      ) {
        ctx.fillRect((x + 0.5) * cell, (y + 0.5) * cell, cell, cell);
      }
    }
  }

  /**
   * Draw a complete living squishy cat with physics squash/stretch, mood face, accessories & thought bubble!
   * renderOpts: { x, y, cell, rot, visualRotDelta, scaleX, scaleY, tilt, lift, mood, hovered, outline, time, blink, ruleStatuses, isNoisy }
   */
  function drawCat(ctx, cat, renderOpts) {
    const {
      x, y, cell, rot,
      visualRotDelta = 0,
      scaleX = 1, scaleY = 1, tilt = 0, lift = 0,
      mood = 'waiting',
      outline = null,
      time = 0,
      blink = false,
      ruleStatuses = [],
      showBubble = false
    } = renderOpts;

    const shape = Engine.rotateCells(cat.cells, rot);
    const bounds = Engine.getShapeBounds(shape);
    const w = bounds.w * cell;
    const h = bounds.h * cell;
    const p = cat.palette;

    const headCoord = Engine.rotateCellCoord(cat.cells, cat.headCell, rot);
    const tailCoord = Engine.rotateCellCoord(cat.cells, cat.tailCell, rot);

    // Subtle organic breathing & grumpy shiver
    const breathPhase = time * 2.6 + (cat.id.charCodeAt(cat.id.length - 1) || 0);
    const breathX = mood === 'happy' ? 1 + Math.sin(breathPhase) * 0.025 : 1 + Math.sin(breathPhase) * 0.014;
    const breathY = mood === 'happy' ? 1 - Math.sin(breathPhase) * 0.022 : 1 - Math.sin(breathPhase) * 0.012;
    const shiverX = mood === 'grumpy' ? Math.sin(time * 28) * 1.2 : 0;

    const bodyR = cell * 0.42;

    ctx.save();
    // Anchor around visual center of cat for buttery squash/stretch/rotate
    ctx.translate(x + w / 2 + shiverX, y + h / 2 - lift * 10);
    ctx.rotate(tilt + visualRotDelta);
    const liftScale = 1 + lift * 0.06;
    ctx.scale(scaleX * breathX * liftScale, scaleY * breathY * liftScale);
    ctx.translate(-w / 2, -h / 2);

    // 1. Soft 2.5D drop shadow underneath
    ctx.save();
    ctx.translate(0, 6 + lift * 14);
    ctx.globalAlpha = 0.25 - lift * 0.05;
    drawOrganicHull(ctx, shape, cell, bodyR * 0.98, '#3b1c0c');
    ctx.restore();

    // 2. Animated curled plush tail protruding from tailCell
    drawCatTail(ctx, shape, tailCoord, cell, p, time, mood, outline);

    // 3. Selection / Invalid seamless outer outline (drawn BEFORE fur body -> zero interior seams!)
    if (outline) {
      drawOrganicHull(ctx, shape, cell, bodyR + 4.8, outline);
    }

    // 4. Volumetric 2.5D Fur Layers: Rim shadow -> Main plush base -> Top sunlit sheen
    drawOrganicHull(ctx, shape, cell, bodyR + 1.2, p.shadow);
    ctx.save();
    ctx.translate(0, -1.6);
    drawOrganicHull(ctx, shape, cell, bodyR - 1.2, p.base);
    ctx.restore();

    // Soft upper sunlit cushion highlight
    ctx.save();
    ctx.translate(-cell * 0.04, -cell * 0.08);
    ctx.globalAlpha = 0.28;
    drawOrganicHull(ctx, shape, cell, bodyR * 0.72, p.highlight);
    ctx.restore();

    // 5. Breed-specific fur patterns (clipped cleanly inside the body geometry!)
    drawCatMarkings(ctx, shape, headCoord, tailCoord, cell, p);

    // 6. Cute tucked bean paws (dangling slightly when lifted!)
    drawCatPaws(ctx, shape, headCoord, cell, p, lift, time);

    // 7. Signature collar & held plush accessories (blue fish, red tie, blue slipper!)
    drawCatAccessories(ctx, shape, headCoord, cell, p, time);

    // 8. Expressive Cat Ears & Face at headCell
    const hx = (headCoord[0] + 0.5) * cell;
    const hy = (headCoord[1] + 0.5) * cell;
    drawCatHeadAndFace(ctx, hx, hy, cell, p, mood, blink, time, cat.traits?.includes('noisy'));

    ctx.restore();

    // 9. Diegetic Floating Mood Feedback (Zzz when happy, musical notes for noisy, thought bubble when grumpy/hovered!)
    const headWorldX = x + (headCoord[0] + 0.5) * cell;
    const headWorldY = y + (headCoord[1] + 0.5) * cell - lift * 10;

    if (mood === 'happy') {
      drawSleepZzz(ctx, headWorldX + cell * 0.26, headWorldY - cell * 0.34, time + cat.id.length);
    }
    if (cat.traits?.includes('noisy') && mood !== 'waiting') {
      drawMusicNotes(ctx, headWorldX - cell * 0.28, headWorldY - cell * 0.34, time);
    }
    if (showBubble && ruleStatuses && ruleStatuses.length > 0) {
      drawRuleThoughtBubble(ctx, x + w / 2, y - 10 - lift * 10, ruleStatuses, mood);
    }
  }

  function drawCatTail(ctx, shape, tailCoord, cell, p, time, mood, outline) {
    const tx = (tailCoord[0] + 0.5) * cell;
    const ty = (tailCoord[1] + 0.5) * cell;
    // Find an outward open direction from tailCell
    const set = new Set(shape.map(([x, y]) => Engine.keyOf(x, y)));
    let dir = [1, 0];
    for (const cand of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      if (!set.has(Engine.keyOf(tailCoord[0] + cand[0], tailCoord[1] + cand[1]))) {
        dir = cand;
        break;
      }
    }
    const wag = Math.sin(time * (mood === 'grumpy' ? 9 : 2.6) + tx * 0.05) * 0.28;
    const baseAngle = Math.atan2(dir[1], dir[0]);

    ctx.save();
    ctx.translate(tx + dir[0] * cell * 0.28, ty + dir[1] * cell * 0.28);
    ctx.rotate(baseAngle + wag);

    const drawTailCurve = (w, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(cell * 0.22, -cell * 0.14, cell * 0.34, cell * 0.16, cell * 0.24, cell * 0.28);
      ctx.stroke();
    };

    if (outline) drawTailCurve(cell * 0.2 + 7, outline);
    drawTailCurve(cell * 0.19, p.shadow);
    drawTailCurve(cell * 0.15, p.mask || p.base);
    ctx.restore();
  }

  function drawCatMarkings(ctx, shape, headCoord, tailCoord, cell, p) {
    ctx.save();
    if (p.pattern === 'calico') {
      // Warm orange & dark charcoal soft organic patches on each body cell
      shape.forEach(([x, y], idx) => {
        const cx = (x + 0.5) * cell;
        const cy = (y + 0.5) * cell;
        if (idx === 0) {
          ctx.fillStyle = p.patch2;
          ctx.beginPath();
          ctx.ellipse(cx - cell * 0.16, cy - cell * 0.18, cell * 0.2, cell * 0.14, -0.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (idx % 2 === 1) {
          ctx.fillStyle = p.patch1;
          ctx.beginPath();
          ctx.ellipse(cx + cell * 0.12, cy - cell * 0.04, cell * 0.24, cell * 0.18, 0.35, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.patch2;
          ctx.beginPath();
          ctx.ellipse(cx - cell * 0.06, cy + cell * 0.08, cell * 0.22, cell * 0.16, -0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else if (p.pattern === 'tabby') {
      ctx.strokeStyle = p.stripe || p.shadow;
      ctx.lineWidth = Math.max(2.5, cell * 0.055);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.58;
      for (const [x, y] of shape) {
        if (x === headCoord[0] && y === headCoord[1]) continue;
        const cx = (x + 0.5) * cell;
        const cy = (y + 0.5) * cell;
        for (let off of [-0.14, 0.08]) {
          ctx.beginPath();
          ctx.arc(cx, cy + off * cell, cell * 0.22, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (p.pattern === 'tuxedo') {
      // Cozy white chest bib & belly
      const hx = (headCoord[0] + 0.5) * cell;
      const hy = (headCoord[1] + 0.5) * cell;
      ctx.fillStyle = p.belly;
      ctx.beginPath();
      ctx.ellipse(hx, hy + cell * 0.2, cell * 0.22, cell * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      if (shape.length >= 4) {
        // Big soft tummy patch for 2x2 chunky cat
        const avgX = shape.reduce((s, c) => s + c[0] + 0.5, 0) / shape.length * cell;
        const avgY = shape.reduce((s, c) => s + c[1] + 0.5, 0) / shape.length * cell;
        ctx.beginPath();
        ctx.ellipse(avgX, avgY + cell * 0.12, cell * 0.42, cell * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.pattern === 'siamese') {
      // Soft cocoa/blue mask on face and tail cell
      const tx = (tailCoord[0] + 0.5) * cell;
      const ty = (tailCoord[1] + 0.5) * cell;
      ctx.fillStyle = p.mask;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(tx, ty, cell * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawCatPaws(ctx, shape, headCoord, cell, p, lift, time) {
    const hx = (headCoord[0] + 0.5) * cell;
    const hy = (headCoord[1] + 0.5) * cell;
    const dangle = lift * Math.sin(time * 12) * 3;
    const pawCol = p.pattern === 'tuxedo' ? '#ffffff' : p.pattern === 'siamese' ? p.mask : p.highlight;

    ctx.save();
    ctx.fillStyle = pawCol;
    ctx.strokeStyle = p.shadow;
    ctx.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        hx + side * cell * 0.21,
        hy + cell * 0.26 + lift * 4 + side * dangle * 0.3,
        cell * 0.11,
        cell * 0.085,
        side * 0.2,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCatAccessories(ctx, shape, headCoord, cell, p, time) {
    const hx = (headCoord[0] + 0.5) * cell;
    const hy = (headCoord[1] + 0.5) * cell;

    if (p.collar) {
      ctx.save();
      ctx.strokeStyle = p.collar;
      ctx.lineWidth = Math.max(4, cell * 0.08);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(hx, hy + cell * 0.14, cell * 0.24, 0.25, Math.PI - 0.25);
      ctx.stroke();
      // Little gold bell on collar
      ctx.fillStyle = '#ffd64f';
      ctx.beginPath();
      ctx.arc(hx, hy + cell * 0.37, cell * 0.065, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p.prop === 'blue_fish' && shape.length >= 2) {
      // Hugging the iconic blue plush fish right beside the tummy without covering the face/collar!
      const second = shape.find(([x, y]) => x !== headCoord[0] || y !== headCoord[1]) || headCoord;
      const fx = (headCoord[0] * 0.25 + second[0] * 0.75 + 0.5) * cell;
      const fy = (headCoord[1] * 0.25 + second[1] * 0.75 + 0.5) * cell;
      drawBlueFishProp(ctx, fx, fy, cell * 0.25);
    } else if (p.prop === 'red_tie') {
      ctx.save();
      ctx.translate(hx, hy + cell * 0.34);
      ctx.fillStyle = '#e03e4b';
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(cell * 0.1, cell * 0.14);
      ctx.lineTo(0, cell * 0.34);
      ctx.lineTo(-cell * 0.1, cell * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b82935';
      ctx.beginPath();
      ctx.arc(0, 0, cell * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.prop === 'blue_slipper' && shape.length >= 2) {
      const second = shape.find(([x, y]) => x !== headCoord[0] || y !== headCoord[1]) || headCoord;
      const sx = ((headCoord[0] + second[0]) * 0.5 + 0.5) * cell;
      const sy = ((headCoord[1] + second[1]) * 0.5 + 0.5) * cell;
      ctx.save();
      ctx.translate(sx, sy);
      drawSlipperIcon(ctx, cell * 0.22, '#4ba8e8');
      ctx.restore();
    }
  }

  function drawCatHeadAndFace(ctx, hx, hy, cell, p, mood, blink, time, isNoisy) {
    ctx.save();
    ctx.translate(hx, hy - cell * 0.03);

    const earDrop = mood === 'grumpy' ? 0.24 : mood === 'lifted' ? -0.1 : 0;
    const earBaseCol = p.pattern === 'siamese' ? p.mask : p.base;

    // Two perky triangular plush ears
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * cell * 0.21, -cell * 0.22);
      ctx.rotate(side * (0.28 + earDrop));
      ctx.fillStyle = earBaseCol;
      ctx.strokeStyle = p.shadow;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-cell * 0.12, cell * 0.09);
      ctx.quadraticCurveTo(0, -cell * 0.24, cell * 0.12, cell * 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner pink/warm ear
      ctx.fillStyle = p.earInner;
      ctx.beginPath();
      ctx.moveTo(-cell * 0.065, cell * 0.06);
      ctx.quadraticCurveTo(0, -cell * 0.13, cell * 0.065, cell * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Siamese face mask oval
    if (p.pattern === 'siamese') {
      ctx.fillStyle = p.mask;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(0, cell * 0.02, cell * 0.22, cell * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Tabby forehead tiny M stripes
    if (p.pattern === 'tabby') {
      ctx.strokeStyle = p.stripe || p.shadow;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const ox of [-0.07, 0, 0.07]) {
        ctx.beginPath();
        ctx.moveTo(ox * cell, -cell * 0.24);
        ctx.lineTo(ox * cell * 0.8, -cell * 0.14);
        ctx.stroke();
      }
    }

    // Rosy cheeks when happy or waiting
    if (mood === 'happy' || mood === 'lifted') {
      ctx.fillStyle = 'rgba(255, 134, 154, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-cell * 0.21, cell * 0.08, cell * 0.075, cell * 0.045, 0, 0, Math.PI * 2);
      ctx.ellipse(cell * 0.21, cell * 0.08, cell * 0.075, cell * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyes!
    const eyeY = -cell * 0.02;
    const eyeSpan = cell * 0.145;
    const darkFur = p.base === '#28252c' || p.base === '#2e2e36' || p.base === '#544d4b';

    if (mood === 'happy') {
      // Blissful sleeping closed arcs (^ ^ or ◡ ◡)
      ctx.strokeStyle = darkFur ? '#ffd978' : '#2f2420';
      ctx.lineWidth = Math.max(2.2, cell * 0.042);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * eyeSpan, eyeY + cell * 0.02, cell * 0.068, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      }
    } else if (mood === 'lifted') {
      // Wide-eyed startled O_O cute lifted expression!
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(side * eyeSpan, eyeY, cell * 0.088, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b1719';
        ctx.beginPath();
        ctx.arc(side * eyeSpan, eyeY, cell * 0.056, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(side * eyeSpan - cell * 0.02, eyeY - cell * 0.024, cell * 0.022, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (blink) {
      ctx.strokeStyle = darkFur ? '#ffdc75' : '#2c221e';
      ctx.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * eyeSpan - cell * 0.055, eyeY);
        ctx.lineTo(side * eyeSpan + cell * 0.055, eyeY);
        ctx.stroke();
      }
    } else {
      // Open glossy eyes (bright gold/green/blue iris + dark pupil + sparkle)
      for (const side of [-1, 1]) {
        ctx.fillStyle = p.eye;
        ctx.beginPath();
        ctx.arc(side * eyeSpan, eyeY, cell * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#191416';
        ctx.beginPath();
        ctx.ellipse(side * eyeSpan, eyeY, cell * 0.038, cell * 0.055, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(side * eyeSpan - cell * 0.022, eyeY - cell * 0.024, cell * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }

      // Furrowed grumpy V eyebrows (on grumpy mood or naturally grumpy charcoal cat!)
      if (mood === 'grumpy' || p.pattern === 'grumpy_brow') {
        ctx.strokeStyle = darkFur ? '#d9c6b4' : '#3a241e';
        ctx.lineWidth = Math.max(2.4, cell * 0.044);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-eyeSpan - cell * 0.07, eyeY - cell * 0.095);
        ctx.lineTo(-eyeSpan + cell * 0.06, eyeY - cell * 0.035);
        ctx.moveTo(eyeSpan + cell * 0.07, eyeY - cell * 0.095);
        ctx.lineTo(eyeSpan - cell * 0.06, eyeY - cell * 0.035);
        ctx.stroke();
      }
    }

    // Little pink nose
    ctx.fillStyle = p.nose;
    ctx.beginPath();
    ctx.moveTo(-cell * 0.04, cell * 0.055);
    ctx.lineTo(cell * 0.04, cell * 0.055);
    ctx.lineTo(0, cell * 0.095);
    ctx.closePath();
    ctx.fill();

    // Expressive Mouth
    const mouthCol = darkFur ? '#d4c3b8' : '#4a352f';
    ctx.strokeStyle = mouthCol;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    if (mood === 'lifted' || (isNoisy && Math.sin(time * 5.2) > 0.2)) {
      // Cute open meowing 'o' mouth!
      ctx.fillStyle = '#eb7d8d';
      ctx.beginPath();
      ctx.ellipse(0, cell * 0.135, cell * 0.045, cell * 0.052, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'grumpy') {
      // Grumpy upside-down frown
      ctx.beginPath();
      ctx.arc(0, cell * 0.16, cell * 0.055, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      // Classic ':3' cat ω mouth
      ctx.beginPath();
      ctx.arc(-cell * 0.045, cell * 0.11, cell * 0.045, 0.15, Math.PI - 0.15);
      ctx.arc(cell * 0.045, cell * 0.11, cell * 0.045, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    // Delicate whiskers
    ctx.strokeStyle = darkFur ? 'rgba(255,255,255,0.34)' : 'rgba(72,50,38,0.32)';
    ctx.lineWidth = 1.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * cell * 0.18, cell * 0.06);
      ctx.lineTo(side * cell * 0.34, cell * 0.03);
      ctx.moveTo(side * cell * 0.18, cell * 0.105);
      ctx.lineTo(side * cell * 0.33, cell * 0.125);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawSleepZzz(ctx, x, y, t) {
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const phase = ((t * 0.45 + i * 0.5) % 1);
      const alpha = Math.sin(phase * Math.PI) * 0.85;
      const ox = x + phase * 12;
      const oy = y - phase * 22;
      const size = 10 + phase * 5;
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(size)}px "Trebuchet MS", sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#5f4654';
      ctx.lineWidth = 2.5;
      ctx.strokeText('z', ox, oy);
      ctx.fillText('z', ox, oy);
    }
    ctx.restore();
  }

  function drawMusicNotes(ctx, x, y, t) {
    ctx.save();
    const phase = (t * 0.7) % 1;
    const alpha = Math.sin(phase * Math.PI) * 0.9;
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#ff6b7a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    const ch = Math.floor(t) % 2 === 0 ? '♪' : '♫';
    ctx.strokeText(ch, x - phase * 8, y - phase * 18);
    ctx.fillText(ch, x - phase * 8, y - phase * 18);
    ctx.restore();
  }

  function drawRuleThoughtBubble(ctx, cx, topY, ruleStatuses, mood) {
    const icons = ruleStatuses.map(r => ({
      icon: r.icon || '✨',
      ok: r.ok
    }));
    if (icons.length === 0) return;

    const pillW = Math.max(38, icons.length * 26 + 14);
    const pillH = 26;
    const bx = cx - pillW / 2;
    const by = topY - pillH;

    ctx.save();
    ctx.shadowColor = 'rgba(42,20,10,0.22)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    roundRectPath(ctx, bx, by, pillW, pillH, 13);
    ctx.fillStyle = mood === 'grumpy' ? '#fff4f5' : '#ffffff';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.strokeStyle = mood === 'grumpy' ? '#ff5a6b' : '#58c973';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Little pointer triangle
    ctx.beginPath();
    ctx.moveTo(cx - 5, by + pillH - 1);
    ctx.lineTo(cx, by + pillH + 5);
    ctx.lineTo(cx + 5, by + pillH - 1);
    ctx.fillStyle = mood === 'grumpy' ? '#fff4f5' : '#ffffff';
    ctx.fill();

    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    icons.forEach((item, i) => {
      const ix = bx + 18 + i * 26;
      const iy = by + pillH / 2 + 1;
      ctx.fillText(item.icon, ix, iy);
      // Tiny check or cross indicator dot
      ctx.fillStyle = item.ok ? '#38c765' : '#ff4757';
      ctx.beginPath();
      ctx.arc(ix + 9, by + 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 7px sans-serif';
      ctx.fillText(item.ok ? '✓' : '!', ix + 9, by + 6.5);
      ctx.font = '14px sans-serif';
    });
    ctx.restore();
  }

  /* ============================
   * 5. LINKS, SUNBEAMS & PARTICLES
   * ============================ */
  function drawRelationshipLinks(ctx, links, catCenters, time) {
    if (!links || links.length === 0) return;
    ctx.save();
    for (const link of links) {
      const a = catCenters[link.from];
      const b = catCenters[link.to];
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 22;

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -time * 18;
      if (link.type === 'conflict') ctx.strokeStyle = 'rgba(255, 71, 87, 0.85)';
      else if (link.type === 'buddy_ok') ctx.strokeStyle = 'rgba(247, 114, 162, 0.8)';
      else ctx.strokeStyle = 'rgba(247, 146, 178, 0.55)';
      ctx.stroke();
      ctx.setLineDash([]);

      // Midpoint cute badge
      const badgeX = (a.x + b.x) / 2;
      const badgeY = (a.y + b.y) / 2 - 11;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(link.type === 'conflict' ? '💢' : link.type === 'buddy_ok' ? '💕' : '💔', badgeX, badgeY + 1);
    }
    ctx.restore();
  }

  function drawSunbeamOverlay(ctx, w, h, biome, time) {
    if (biome === 'bathroom') return;
    ctx.save();
    const isMoon = biome === 'moonlit';
    const grad = ctx.createLinearGradient(0, 0, w * 0.72, h * 0.82);
    if (isMoon) {
      grad.addColorStop(0, 'rgba(176, 214, 255, 0.16)');
      grad.addColorStop(0.6, 'rgba(155, 198, 255, 0.08)');
      grad.addColorStop(1, 'rgba(155, 198, 255, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 246, 196, 0.25)');
      grad.addColorStop(0.55, 'rgba(255, 232, 152, 0.14)');
      grad.addColorStop(1, 'rgba(255, 224, 128, 0)');
    }

    // Cast diagonal sunlit window pane rectangles (exact cozy afternoon vibe from screenshot!)
    ctx.fillStyle = grad;
    const skew = w * 0.28;
    const panes = [
      [w * 0.04, 0, w * 0.21, h * 0.92],
      [w * 0.28, 0, w * 0.24, h * 0.96],
      [w * 0.56, 0, w * 0.18, h * 0.85]
    ];
    for (const [px, py, pw, ph] of panes) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + pw, py);
      ctx.lineTo(px + pw + skew, ph);
      ctx.lineTo(px + skew, ph);
      ctx.closePath();
      ctx.fill();
    }

    // Floating cozy dust motes inside the sunbeams
    ctx.fillStyle = isMoon ? 'rgba(218, 238, 255, 0.45)' : 'rgba(255, 250, 218, 0.55)';
    for (let i = 0; i < 16; i++) {
      const mx = ((i * 113 + time * 9) % (w * 0.85)) + w * 0.05;
      const my = ((i * 79 + Math.sin(time * 0.8 + i) * 24) % (h * 0.82)) + h * 0.06;
      const mr = 1.4 + (i % 3) * 0.8;
      ctx.globalAlpha = 0.25 + 0.35 * Math.sin(time * 1.8 + i * 2.1);
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.translate(pt.x, pt.y);
      if (pt.emoji) {
        ctx.font = `${Math.round(pt.size)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pt.emoji, 0, 0);
      } else {
        ctx.fillStyle = pt.color || '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return {
    getGridMetrics,
    drawBiomeBackground,
    drawBoard,
    drawExpansionMatShape,
    drawToysAndClutter,
    drawCat,
    drawRelationshipLinks,
    drawSunbeamOverlay,
    drawParticles
  };
});
