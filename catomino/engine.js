/* Catomino Pure Rule Engine & Backtracking Solver (UMD: works in Browser & Node.js) */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatominoEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  function keyOf(x, y) {
    return `${x},${y}`;
  }

  /**
   * Rotate a list of [x, y] relative cells clockwise `rot` times (0..3),
   * normalized so minX = 0 and minY = 0.
   */
  function normalizeCells(cells) {
    let minX = Infinity;
    let minY = Infinity;
    for (const [x, y] of cells) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
    }
    const out = cells.map(([x, y]) => [x - minX, y - minY]);
    out.sort((a, b) => (a[1] - b[1]) || (a[0] - b[0]));
    return out;
  }

  function rotateCells(cells, rot) {
    const r = ((rot % 4) + 4) % 4;
    let cur = cells.map(([x, y]) => [x, y]);
    for (let i = 0; i < r; i++) {
      cur = cur.map(([x, y]) => [-y, x]);
    }
    return normalizeCells(cur);
  }

  function getShapeBounds(cells) {
    let maxX = 0;
    let maxY = 0;
    for (const [x, y] of cells) {
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    return { w: maxX + 1, h: maxY + 1 };
  }

  /**
   * Transform a point (e.g. head cell, tail anchor) along with a shape's rotation.
   */
  function rotateCellCoord(cells, target, rot) {
    const r = ((rot % 4) + 4) % 4;
    let curCells = cells.map(([x, y]) => [x, y]);
    let [tx, ty] = target;
    for (let i = 0; i < r; i++) {
      curCells = curCells.map(([x, y]) => [-y, x]);
      [tx, ty] = [-ty, tx];
    }
    let minX = Infinity;
    let minY = Infinity;
    for (const [x, y] of curCells) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
    }
    return [tx - minX, ty - minY];
  }

  /**
   * Build active cell map from base grid + placed expansion mats.
   * Each cell entry: { x, y, surface: 'rug'|'towel'|'mat'|'tile', sun: bool, wet: bool, hazard: bool, expansionId: null|string }
   */
  function buildBoardCells(level, placedMats) {
    const map = new Map();
    const sunSet = new Set((level.sunCells || []).map(([x, y]) => keyOf(x, y)));
    const wetSet = new Set((level.wetCells || []).map(([x, y]) => keyOf(x, y)));
    const hazardSet = new Set((level.hazardCells || []).map(([x, y]) => keyOf(x, y)));

    for (const [x, y] of level.gridCells) {
      const k = keyOf(x, y);
      map.set(k, {
        x,
        y,
        surface: level.baseSurface || 'rug',
        sun: sunSet.has(k),
        wet: wetSet.has(k),
        hazard: hazardSet.has(k),
        expansionId: null
      });
    }

    if (placedMats && level.expansions) {
      for (const exp of level.expansions) {
        const placement = placedMats[exp.id];
        if (!placement || !placement.placed) continue;
        const cells = rotateCells(exp.cells, placement.rot || 0);
        for (const [dx, dy] of cells) {
          const cx = placement.gx + dx;
          const cy = placement.gy + dy;
          const k = keyOf(cx, cy);
          if (!map.has(k)) {
            map.set(k, {
              x: cx,
              y: cy,
              surface: exp.surface || 'mat',
              sun: sunSet.has(k),
              wet: wetSet.has(k),
              hazard: hazardSet.has(k),
              expansionId: exp.id
            });
          }
        }
      }
    }

    return map;
  }

  /**
   * Check whether an expansion mat can be snapped at (gx, gy, rot):
   * - Must stay within level.boardBounds (or reasonable margin)
   * - Must not overlap any existing base grid cell or other placed expansion mat
   * - Must be orthogonally adjacent to the base grid (or another placed mat)
   * - Must not overlap any un-cleared clutter or fixed prop cell
   */
  function canPlaceExpansion(level, placedMats, clutterState, expId, gx, gy, rot) {
    const exp = (level.expansions || []).find(e => e.id === expId);
    if (!exp) return { ok: false, reason: 'unknown' };

    const otherMats = { ...(placedMats || {}) };
    delete otherMats[expId];
    const board = buildBoardCells(level, otherMats);
    const cells = rotateCells(exp.cells, rot || 0);
    const bounds = level.expansionBounds || { minX: -1, maxX: 6, minY: -1, maxY: 6 };
    const blockedSet = new Set((level.blockedCells || []).map(([x, y]) => keyOf(x, y)));

    let touchesBoard = false;
    for (const [dx, dy] of cells) {
      const cx = gx + dx;
      const cy = gy + dy;
      if (cx < bounds.minX || cx > bounds.maxX || cy < bounds.minY || cy > bounds.maxY) {
        return { ok: false, reason: 'out_of_bounds' };
      }
      const k = keyOf(cx, cy);
      if (board.has(k) || blockedSet.has(k)) {
        return { ok: false, reason: 'overlap' };
      }
      // Check fixed toy props
      for (const toy of level.toys || []) {
        if (toy.gx === cx && toy.gy === cy) return { ok: false, reason: 'overlap_toy' };
      }
      // Check active clutter
      for (const cl of level.clutter || []) {
        const st = clutterState && clutterState[cl.id];
        if (!st || !st.cleared) {
          if (cl.gx === cx && cl.gy === cy) return { ok: false, reason: 'overlap_clutter' };
        }
      }
      for (const [ox, oy] of DIRS) {
        if (board.has(keyOf(cx + ox, cy + oy))) touchesBoard = true;
      }
    }
    if (!touchesBoard) return { ok: false, reason: 'not_adjacent' };
    return { ok: true, cells: cells.map(([dx, dy]) => [gx + dx, gy + dy]) };
  }

  /**
   * Check whether a cat can be legally placed at (gx, gy, rot) given current state.
   */
  function canPlaceCat(level, state, catId, gx, gy, rot) {
    const cat = level.cats.find(c => c.id === catId);
    if (!cat) return { ok: false, reason: 'unknown' };

    const board = buildBoardCells(level, state.placedMats);
    const shape = rotateCells(cat.cells, rot || 0);

    // Build occupied cells by OTHER placed cats
    const occupied = new Map();
    for (const other of level.cats) {
      if (other.id === catId) continue;
      const p = state.placedCats[other.id];
      if (!p || !p.placed) continue;
      const oShape = rotateCells(other.cells, p.rot || 0);
      for (const [dx, dy] of oShape) {
        occupied.set(keyOf(p.gx + dx, p.gy + dy), other.id);
      }
    }

    // Active (uncleared) clutter blocks placement
    const clutterBlocked = new Set();
    for (const cl of level.clutter || []) {
      const st = state.clutter && state.clutter[cl.id];
      if (!st || !st.cleared) {
        clutterBlocked.add(keyOf(cl.gx, cl.gy));
      }
    }

    // Toys on grid occupy their cell unless explicitly walkable (toys sit on cells as props)
    const toyBlocked = new Set();
    for (const toy of level.toys || []) {
      if (toy.onBoard) toyBlocked.add(keyOf(toy.gx, toy.gy));
    }

    const absCells = [];
    for (const [dx, dy] of shape) {
      const cx = gx + dx;
      const cy = gy + dy;
      const k = keyOf(cx, cy);
      if (!board.has(k)) return { ok: false, reason: 'off_board' };
      if (clutterBlocked.has(k)) return { ok: false, reason: 'clutter' };
      if (toyBlocked.has(k)) return { ok: false, reason: 'toy' };
      if (occupied.has(k)) return { ok: false, reason: 'overlap', conflictCat: occupied.get(k) };
      absCells.push([cx, cy]);
    }

    return { ok: true, cells: absCells };
  }

  /**
   * Evaluate the full board state:
   * - Which cats are placed
   * - Each placed cat's rule checks (satisfied vs unsatisfied + detail list)
   * - Whether the level is cleared (all cats placed & no cat on wet/hazard panic cell)
   * - Whether the level is PERFECT (cleared AND 100% of all cats' picky rules satisfied)
   */
  function evaluateState(level, state) {
    const board = buildBoardCells(level, state.placedMats);
    const catById = new Map(level.cats.map(c => [c.id, c]));

    // Map cell -> catId and catId -> absCells
    const cellToCat = new Map();
    const catCellsMap = new Map();
    let placedCount = 0;

    for (const cat of level.cats) {
      const p = state.placedCats[cat.id];
      if (!p || !p.placed) continue;
      placedCount++;
      const shape = rotateCells(cat.cells, p.rot || 0);
      const abs = shape.map(([dx, dy]) => [p.gx + dx, p.gy + dy]);
      catCellsMap.set(cat.id, abs);
      for (const [cx, cy] of abs) {
        cellToCat.set(keyOf(cx, cy), cat.id);
      }
    }

    // Compute orthogonal neighbor cat IDs for each placed cat
    const neighborCats = new Map();
    for (const [catId, abs] of catCellsMap.entries()) {
      const nSet = new Set();
      for (const [cx, cy] of abs) {
        for (const [ox, oy] of DIRS) {
          const nid = cellToCat.get(keyOf(cx + ox, cy + oy));
          if (nid && nid !== catId) nSet.add(nid);
        }
      }
      neighborCats.set(catId, nSet);
    }

    const catResults = {};
    let happyCount = 0;
    let totalRuleCount = 0;
    let satisfiedRuleCount = 0;
    const links = []; // For visual lines: { from, to, type: 'conflict'|'buddy_ok'|'buddy_miss' }
    const seenPairs = new Set();

    for (const cat of level.cats) {
      const abs = catCellsMap.get(cat.id);
      const rules = cat.rules || [];
      totalRuleCount += rules.length;

      if (!abs) {
        catResults[cat.id] = {
          placed: false,
          happy: false,
          rules: rules.map(r => ({ rule: r, ok: false, pending: true })),
          mood: 'waiting'
        };
        continue;
      }

      const nSet = neighborCats.get(cat.id) || new Set();
      const ruleStatuses = [];
      let allOk = true;

      // Implicit environmental check: wet cells make any cat upset unless water-loving
      let steppedWet = false;
      let inHazard = false;
      for (const [cx, cy] of abs) {
        const cell = board.get(keyOf(cx, cy));
        if (cell && cell.wet) steppedWet = true;
        if (cell && cell.hazard) inHazard = true;
      }
      if (steppedWet && !cat.traits?.includes('likes_water')) {
        allOk = false;
        ruleStatuses.push({
          rule: { type: 'no_wet' },
          ok: false,
          icon: '💧',
          cn: '讨厌踩水！',
          en: 'Hates wet paws!'
        });
      }
      if (inHazard) {
        allOk = false;
        ruleStatuses.push({
          rule: { type: 'no_hazard' },
          ok: false,
          icon: '⚠️',
          cn: '这里有危险干扰！',
          en: 'Danger zone!'
        });
      }

      for (const rule of rules) {
        let ok = true;
        let icon = '✨';
        let cn = '';
        let en = '';

        if (rule.type === 'sun') {
          const needAll = !!rule.allCells;
          const sunHits = abs.filter(([cx, cy]) => board.get(keyOf(cx, cy))?.sun).length;
          ok = needAll ? sunHits === abs.length : sunHits >= 1;
          icon = '☀️';
          cn = needAll ? '全身都要晒太阳' : '想蹭到一点阳光';
          en = needAll ? 'Wants full sunbeam' : 'Wants a sunny spot';
        } else if (rule.type === 'shade') {
          const sunHits = abs.filter(([cx, cy]) => board.get(keyOf(cx, cy))?.sun).length;
          ok = sunHits === 0;
          icon = '🌙';
          cn = '想睡在阴凉处';
          en = 'Prefers shady spots';
        } else if (rule.type === 'avoid_trait') {
          const badNeighbors = [...nSet].filter(nid => (catById.get(nid)?.traits || []).includes(rule.trait));
          ok = badNeighbors.length === 0;
          icon = rule.trait === 'noisy' ? '🔇' : '💢';
          cn = rule.cn || '远离吵闹的邻居';
          en = rule.en || 'Away from noisy cats';
          for (const nid of badNeighbors) {
            const pk = [cat.id, nid].sort().join('|') + '|conflict';
            if (!seenPairs.has(pk)) {
              seenPairs.add(pk);
              links.push({ from: cat.id, to: nid, type: 'conflict' });
            }
          }
        } else if (rule.type === 'buddy') {
          const targetId = rule.targetId;
          const targetPlaced = catCellsMap.has(targetId);
          ok = nSet.has(targetId);
          icon = '💕';
          const targetCat = catById.get(targetId);
          cn = rule.cn || `想挨着${targetCat ? targetCat.name : '好朋友'}`;
          en = rule.en || `Next to ${targetCat ? targetCat.nameEn : 'buddy'}`;
          if (targetPlaced) {
            const pk = [cat.id, targetId].sort().join('|') + '|buddy';
            if (!seenPairs.has(pk)) {
              seenPairs.add(pk);
              links.push({ from: cat.id, to: targetId, type: ok ? 'buddy_ok' : 'buddy_miss' });
            }
          }
        } else if (rule.type === 'surface') {
          const want = Array.isArray(rule.surfaces) ? rule.surfaces : [rule.surface];
          ok = abs.every(([cx, cy]) => want.includes(board.get(keyOf(cx, cy))?.surface));
          icon = '🧶';
          cn = rule.cn || '只睡在柔软垫子上';
          en = rule.en || 'Soft rug only';
        } else if (rule.type === 'near_toy') {
          const matchingToys = (level.toys || []).filter(t => !rule.toyType || t.type === rule.toyType);
          ok = false;
          for (const toy of matchingToys) {
            for (const [cx, cy] of abs) {
              const dist = Math.abs(cx - toy.gx) + Math.abs(cy - toy.gy);
              if (dist === 1) ok = true;
            }
          }
          icon = rule.icon || '🐟';
          cn = rule.cn || '想挨着小鱼玩具';
          en = rule.en || 'Next to favorite toy';
        } else if (rule.type === 'loner') {
          // Wants at most maxNeighbors adjacent cats
          const maxN = rule.maxNeighbors ?? 1;
          ok = nSet.size <= maxN;
          icon = '🫧';
          cn = rule.cn || `最多贴着 ${maxN} 只猫`;
          en = rule.en || `At most ${maxN} neighbor`;
        } else if (rule.type === 'edge') {
          // Wants to touch the outer edge of the active board
          ok = abs.some(([cx, cy]) => DIRS.some(([ox, oy]) => !board.has(keyOf(cx + ox, cy + oy))));
          icon = '🛋️';
          cn = rule.cn || '喜欢贴边睡';
          en = rule.en || 'Likes the edge';
        }

        if (ok) satisfiedRuleCount++;
        else allOk = false;

        ruleStatuses.push({ rule, ok, icon, cn, en });
      }

      if (allOk) happyCount++;
      catResults[cat.id] = {
        placed: true,
        happy: allOk,
        rules: ruleStatuses,
        mood: allOk ? 'happy' : 'grumpy'
      };
    }

    const allPlaced = placedCount === level.cats.length;
    const anyPanic = Object.values(catResults).some(
      r => r.placed && r.rules.some(rs => !rs.ok && (rs.rule.type === 'no_wet' || rs.rule.type === 'no_hazard'))
    );
    const cleared = allPlaced && !anyPanic;
    const perfect = cleared && happyCount === level.cats.length;

    return {
      board,
      placedCount,
      totalCats: level.cats.length,
      happyCount,
      totalRuleCount,
      satisfiedRuleCount,
      catResults,
      links,
      cleared,
      perfect
    };
  }

  /**
   * Generate unique canonical rotations of a polyomino shape (avoids redundant search for 1x1, 2x2, 1x3).
   */
  function getUniqueRotations(cells) {
    const seen = new Set();
    const rots = [];
    for (let r = 0; r < 4; r++) {
      const shape = rotateCells(cells, r);
      const sig = shape.map(([x, y]) => `${x}:${y}`).join(',');
      if (!seen.has(sig)) {
        seen.add(sig);
        rots.push({ rot: r, shape });
      }
    }
    return rots;
  }

  /**
   * Backtracking solver to verify a level has a 100% Perfect solution.
   * Supports optional fixed expansion placements (level.solvedExpansions) or searches valid mat snaps.
   */
  function solveLevel(level, options = {}) {
    const maxSolutions = options.maxSolutions || 1;
    const maxNodes = options.maxNodes || 300000;
    let nodes = 0;

    // Clear all clutter for solving
    const clutterCleared = {};
    for (const cl of level.clutter || []) clutterCleared[cl.id] = { cleared: true };

    // Build candidate expansion mat configurations
    const matConfigs = [];
    if (!level.expansions || level.expansions.length === 0) {
      matConfigs.push({});
    } else if (options.useHintExpansions && level.solvedExpansions) {
      matConfigs.push(level.solvedExpansions);
    } else {
      // Enumerate valid placements for expansion mats (recursively)
      const exps = level.expansions;
      const bounds = level.expansionBounds || { minX: -1, maxX: 6, minY: -1, maxY: 6 };
      function searchMats(idx, curMats) {
        if (matConfigs.length >= (options.maxMatConfigs || 80)) return;
        if (idx === exps.length) {
          matConfigs.push({ ...curMats });
          return;
        }
        const exp = exps[idx];
        const rots = getUniqueRotations(exp.cells);
        for (const { rot } of rots) {
          for (let y = bounds.minY; y <= bounds.maxY; y++) {
            for (let x = bounds.minX; x <= bounds.maxX; x++) {
              const check = canPlaceExpansion(level, curMats, clutterCleared, exp.id, x, y, rot);
              if (check.ok) {
                curMats[exp.id] = { placed: true, gx: x, gy: y, rot };
                searchMats(idx + 1, curMats);
                delete curMats[exp.id];
              }
            }
          }
        }
      }
      // Always try author's solvedExpansions first if provided so solver finds solutions blazingly fast
      if (level.solvedExpansions) {
        // Verify solvedExpansions is legal!
        let validHint = true;
        const acc = {};
        for (const exp of exps) {
          const p = level.solvedExpansions[exp.id];
          if (!p || !canPlaceExpansion(level, acc, clutterCleared, exp.id, p.gx, p.gy, p.rot).ok) {
            validHint = false;
            break;
          }
          acc[exp.id] = p;
        }
        if (validHint) matConfigs.push(level.solvedExpansions);
      }
      if (!options.onlyHintExpansions) searchMats(0, {});
    }

    const solutions = [];

    // Sort cats largest / most constrained first for fast pruning
    const orderedCats = [...level.cats].sort((a, b) => {
      const scoreA = a.cells.length * 4 + (a.rules || []).length * 3;
      const scoreB = b.cells.length * 4 + (b.rules || []).length * 3;
      return scoreB - scoreA;
    });

    for (const placedMats of matConfigs) {
      if (solutions.length >= maxSolutions || nodes >= maxNodes) break;
      const board = buildBoardCells(level, placedMats);
      const toyBlocked = new Set((level.toys || []).filter(t => t.onBoard).map(t => keyOf(t.gx, t.gy)));
      const validCells = [...board.values()].filter(c => !toyBlocked.has(keyOf(c.x, c.y)) && !c.wet && !c.hazard);
      const totalNeeded = orderedCats.reduce((s, c) => s + c.cells.length, 0);
      if (validCells.length < totalNeeded) continue;

      // Precompute legal placements per cat for this board (filtering static unary rules like sun/surface/near_toy/shade/edge!)
      const placementsByCat = [];
      let impossible = false;
      for (const cat of orderedCats) {
        const rots = getUniqueRotations(cat.cells);
        const list = [];
        for (const { rot, shape } of rots) {
          for (const baseCell of validCells) {
            const gx = baseCell.x - shape[0][0];
            const gy = baseCell.y - shape[0][1];
            const abs = [];
            let ok = true;
            for (const [dx, dy] of shape) {
              const cx = gx + dx;
              const cy = gy + dy;
              const k = keyOf(cx, cy);
              const cell = board.get(k);
              if (!cell || toyBlocked.has(k) || (cell.wet && !cat.traits?.includes('likes_water')) || cell.hazard) {
                ok = false;
                break;
              }
              abs.push([cx, cy]);
            }
            if (!ok) continue;

            // Static unary rule pre-filtering for huge speedup
            let unaryOk = true;
            for (const rule of cat.rules || []) {
              if (rule.type === 'sun') {
                const hits = abs.filter(([cx, cy]) => board.get(keyOf(cx, cy))?.sun).length;
                if (rule.allCells ? hits !== abs.length : hits < 1) unaryOk = false;
              } else if (rule.type === 'shade') {
                if (abs.some(([cx, cy]) => board.get(keyOf(cx, cy))?.sun)) unaryOk = false;
              } else if (rule.type === 'surface') {
                const want = Array.isArray(rule.surfaces) ? rule.surfaces : [rule.surface];
                if (!abs.every(([cx, cy]) => want.includes(board.get(keyOf(cx, cy))?.surface))) unaryOk = false;
              } else if (rule.type === 'near_toy') {
                const toys = (level.toys || []).filter(t => !rule.toyType || t.type === rule.toyType);
                const near = toys.some(t => abs.some(([cx, cy]) => Math.abs(cx - t.gx) + Math.abs(cy - t.gy) === 1));
                if (!near) unaryOk = false;
              } else if (rule.type === 'edge') {
                const touchesEdge = abs.some(([cx, cy]) => DIRS.some(([ox, oy]) => !board.has(keyOf(cx + ox, cy + oy))));
                if (!touchesEdge) unaryOk = false;
              }
              if (!unaryOk) break;
            }
            if (!unaryOk) continue;

            const keys = abs.map(([cx, cy]) => keyOf(cx, cy));
            // Deduplicate identical (gx, gy, rot)
            list.push({ gx, gy, rot, abs, keys });
          }
        }
        // Deduplicate list by sorted keys
        const uniq = new Map();
        for (const item of list) {
          const sig = [...item.keys].sort().join('|');
          if (!uniq.has(sig)) uniq.set(sig, item);
        }
        const arr = [...uniq.values()];
        if (arr.length === 0) {
          impossible = true;
          break;
        }
        placementsByCat.push(arr);
      }
      if (impossible) continue;

      const used = new Map(); // cellKey -> cat
      const placedCats = {};

      function backtrack(idx) {
        if (solutions.length >= maxSolutions || nodes >= maxNodes) return;
        nodes++;
        if (idx === orderedCats.length) {
          const ev = evaluateState(level, { placedMats, placedCats, clutter: clutterCleared });
          if (ev.perfect) {
            solutions.push({
              placedMats: JSON.parse(JSON.stringify(placedMats)),
              placedCats: JSON.parse(JSON.stringify(placedCats))
            });
          }
          return;
        }

        const cat = orderedCats[idx];
        const list = placementsByCat[idx];
        for (const cand of list) {
          let collide = false;
          for (const k of cand.keys) {
            if (used.has(k)) {
              collide = true;
              break;
            }
          }
          if (collide) continue;

          // Early incremental adjacency pruning for avoid_trait
          let earlyFail = false;
          const adjCats = new Set();
          for (const [cx, cy] of cand.abs) {
            for (const [ox, oy] of DIRS) {
              const neighbor = used.get(keyOf(cx + ox, cy + oy));
              if (neighbor) adjCats.add(neighbor);
            }
          }
          for (const rule of cat.rules || []) {
            if (rule.type === 'avoid_trait') {
              for (const nb of adjCats) {
                if ((nb.traits || []).includes(rule.trait)) earlyFail = true;
              }
            }
            if (rule.type === 'buddy' && placedCats[rule.targetId]) {
              let touchesTarget = false;
              for (const nb of adjCats) {
                if (nb.id === rule.targetId) touchesTarget = true;
              }
              if (!touchesTarget) earlyFail = true;
            }
          }
          if (!earlyFail) {
            // Also check if already placed cats forbid this cat's traits
            for (const nb of adjCats) {
              for (const r of nb.rules || []) {
                if (r.type === 'avoid_trait' && (cat.traits || []).includes(r.trait)) {
                  earlyFail = true;
                  break;
                }
              }
              if (earlyFail) break;
            }
          }
          if (earlyFail) continue;

          for (const k of cand.keys) used.set(k, cat);
          placedCats[cat.id] = { placed: true, gx: cand.gx, gy: cand.gy, rot: cand.rot };
          backtrack(idx + 1);
          delete placedCats[cat.id];
          for (const k of cand.keys) used.delete(k);
        }
      }

      backtrack(0);
    }

    return {
      solvable: solutions.length > 0,
      solutionCount: solutions.length,
      solution: solutions[0] || null,
      nodesVisited: nodes
    };
  }

  return {
    DIRS,
    keyOf,
    normalizeCells,
    rotateCells,
    rotateCellCoord,
    getShapeBounds,
    getUniqueRotations,
    buildBoardCells,
    canPlaceExpansion,
    canPlaceCat,
    evaluateState,
    solveLevel
  };
});
