/* ==========================================================================
   CHRONICA — Interactive World Design History Lineage Studio
   Features: Live Draggable Nodes, Smooth Pan & Zoom, Animated Cubic Bézier
   Flow Pulses, Real-Time Inspector Panel, View Switching & Guided Tour.
   ========================================================================== */

window.CHRONICA_STUDIO = (function () {
  "use strict";

  const NODE_WIDTH = 214;
  const NODE_HALF_H = 54;

  const state = {
    viewId: "modernism",
    selectedId: "bauhaus",
    positions: {},
    cam: { x: 16, y: 18, scale: 0.92, tx: 16, ty: 18, tscale: 0.92 },
    isPanning: false,
    panStart: { x: 0, y: 0, cx: 0, cy: 0 },
    draggingNode: null,
    dragOffset: { x: 0, y: 0, moved: false },
    tourTimer: null,
    tourIndex: 0,
    hasInteracted: false,
    filterQuery: ""
  };

  let els = {};
  let pulseRaf = null;
  let camRaf = null;
  let pulsePhase = 0;

  function getView() {
    return window.CHRONICA_DATA.LINEAGE_VIEWS[state.viewId];
  }

  function initPositionsForView(view) {
    state.positions = {};
    view.nodes.forEach((n) => {
      state.positions[n.id] = { x: n.x, y: n.y };
    });
  }

  function fitCamera(immediate) {
    const view = getView();
    if (!els.viewport || !view) return;
    const vw = els.viewport.clientWidth || 680;
    const vh = els.viewport.clientHeight || 560;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    view.nodes.forEach((n) => {
      const pos = state.positions[n.id] || { x: n.x, y: n.y };
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + NODE_WIDTH);
      maxY = Math.max(maxY, pos.y + 112);
    });

    const graphW = maxX - minX + 80;
    const graphH = maxY - minY + 80;
    const fitScale = Math.min(1.02, Math.max(0.56, Math.min(vw / graphW, vh / graphH)));
    const cx = (vw - (maxX - minX) * fitScale) / 2 - minX * fitScale;
    const cy = (vh - (maxY - minY) * fitScale) / 2 - minY * fitScale;

    state.cam.tscale = Number(fitScale.toFixed(2));
    state.cam.tx = cx;
    state.cam.ty = cy;

    if (immediate) {
      state.cam.scale = state.cam.tscale;
      state.cam.x = state.cam.tx;
      state.cam.y = state.cam.ty;
      applyTransform();
    } else {
      startCameraLoop();
    }
  }

  function focusNode(nodeId) {
    const pos = state.positions[nodeId];
    if (!pos || !els.viewport) return;
    const vw = els.viewport.clientWidth || 680;
    const vh = els.viewport.clientHeight || 560;
    const targetScale = Math.max(0.84, Math.min(1.04, state.cam.tscale));
    state.cam.tscale = targetScale;
    state.cam.tx = vw / 2 - (pos.x + NODE_WIDTH / 2) * targetScale;
    state.cam.ty = vh / 2 - (pos.y + NODE_HALF_H) * targetScale;
    startCameraLoop();
  }

  function applyTransform() {
    if (!els.world) return;
    els.world.style.transform = `translate3d(${state.cam.x.toFixed(2)}px, ${state.cam.y.toFixed(2)}px, 0) scale(${state.cam.scale.toFixed(4)})`;
    if (els.zoomVal) {
      els.zoomVal.textContent = `${Math.round(state.cam.scale * 100)}%`;
    }
  }

  function startCameraLoop() {
    if (camRaf) return;
    const tick = () => {
      const dx = state.cam.tx - state.cam.x;
      const dy = state.cam.ty - state.cam.y;
      const ds = state.cam.tscale - state.cam.scale;

      state.cam.x += dx * 0.14;
      state.cam.y += dy * 0.14;
      state.cam.scale += ds * 0.14;
      applyTransform();

      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25 || Math.abs(ds) > 0.001) {
        camRaf = requestAnimationFrame(tick);
      } else {
        state.cam.x = state.cam.tx;
        state.cam.y = state.cam.ty;
        state.cam.scale = state.cam.tscale;
        applyTransform();
        camRaf = null;
      }
    };
    camRaf = requestAnimationFrame(tick);
  }

  function computeBezier(fromPos, toPos) {
    const x1 = fromPos.x + NODE_WIDTH;
    const y1 = fromPos.y + NODE_HALF_H;
    const x2 = toPos.x;
    const y2 = toPos.y + NODE_HALF_H;
    const dist = Math.max(55, Math.abs(x2 - x1) * 0.52);

    // Handle backward or vertical curves gracefully
    const cx1 = x2 >= x1 - 40 ? x1 + dist : x1 + 90;
    const cx2 = x2 >= x1 - 40 ? x2 - dist : x2 - 90;

    return {
      d: `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`,
      x1, y1, cx1, cx2, x2, y2
    };
  }

  function pointOnCubic(b, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;

    const x = uuu * b.x1 + 3 * uu * t * b.cx1 + 3 * u * tt * b.cx2 + ttt * b.x2;
    const y = uuu * b.y1 + 3 * uu * t * b.y1 + 3 * u * tt * b.y2 + ttt * b.y2;
    return { x, y };
  }

  function getRelatedEdgeAndNodeSets(view, selectedId) {
    const relatedNodes = new Set([selectedId]);
    const relatedEdges = new Set();
    view.edges.forEach((e, idx) => {
      if (e.from === selectedId || e.to === selectedId) {
        relatedEdges.add(idx);
        relatedNodes.add(e.from);
        relatedNodes.add(e.to);
      }
    });
    return { relatedNodes, relatedEdges };
  }

  function renderEdges() {
    const view = getView();
    if (!els.edgesSvg || !view) return;
    const { relatedEdges } = getRelatedEdgeAndNodeSets(view, state.selectedId);

    const parts = [];
    view.edges.forEach((edge, idx) => {
      const p1 = state.positions[edge.from];
      const p2 = state.positions[edge.to];
      if (!p1 || !p2) return;

      const b = computeBezier(p1, p2);
      const isRelated = relatedEdges.has(idx);
      const cls = [
        "edge-path-base",
        edge.dashed ? "is-dashed" : "",
        isRelated ? "is-related" : "is-dimmed"
      ].filter(Boolean).join(" ");

      const mid = pointOnCubic(b, 0.5);
      parts.push(`
        <g data-edge-idx="${idx}">
          <path class="${cls}" d="${b.d}" />
          ${edge.label ? `<text class="edge-label-pill ${isRelated ? "is-related" : ""}" x="${mid.x.toFixed(1)}" y="${(mid.y - 7).toFixed(1)}">${edge.label}</text>` : ""}
          ${isRelated ? `<circle class="edge-pulse" data-pulse-idx="${idx}" r="3.2" cx="${b.x1}" cy="${b.y1}"></circle>` : ""}
        </g>
      `);
    });

    els.edgesSvg.innerHTML = parts.join("");
  }

  function animateEdgePulses() {
    const view = getView();
    if (view && els.edgesSvg) {
      pulsePhase = (pulsePhase + 0.0065) % 1;
      const pulses = els.edgesSvg.querySelectorAll(".edge-pulse");
      pulses.forEach((circle, i) => {
        const idx = Number(circle.getAttribute("data-pulse-idx"));
        const edge = view.edges[idx];
        if (!edge) return;
        const p1 = state.positions[edge.from];
        const p2 = state.positions[edge.to];
        if (!p1 || !p2) return;
        const b = computeBezier(p1, p2);
        const t = (pulsePhase + i * 0.27) % 1;
        const pt = pointOnCubic(b, t);
        circle.setAttribute("cx", pt.x.toFixed(1));
        circle.setAttribute("cy", pt.y.toFixed(1));
      });
    }
    pulseRaf = requestAnimationFrame(animateEdgePulses);
  }

  function renderNodes() {
    const view = getView();
    if (!els.nodesLayer || !view) return;
    const { relatedNodes } = getRelatedEdgeAndNodeSets(view, state.selectedId);
    const icons = {
      origin: "✦",
      movement: "◈",
      catalyst: "△",
      core: "▣",
      system: "⊞",
      rebellion: "✺",
      future: "◎"
    };

    els.nodesLayer.innerHTML = view.nodes.map((node) => {
      const pos = state.positions[node.id] || { x: node.x, y: node.y };
      const isSelected = node.id === state.selectedId;
      const isRelated = relatedNodes.has(node.id);
      const dimCls = !isRelated ? "is-dimmed" : "";
      const selCls = isSelected ? "is-selected" : "";

      return `
        <article class="graph-node ${selCls} ${dimCls}"
                 data-node-id="${node.id}"
                 style="left:${pos.x}px; top:${pos.y}px;"
                 role="button"
                 tabindex="0"
                 aria-label="${node.title} ${node.year}">
          <span class="node-port node-port-in"></span>
          <span class="node-port node-port-out"></span>
          <div class="node-head">
            <span class="node-badge">
              <span class="node-icon-dot">${icons[node.type] || "◈"}</span>
              ${node.badge}
            </span>
            <span class="node-status-dot" style="background:${node.statusColor}; box-shadow:0 0 8px ${node.statusColor}80;"></span>
          </div>
          <h4 class="node-title">${node.title}</h4>
          <div class="node-en">${node.enTitle}</div>
          <div class="node-tags">
            ${node.tags.map((t) => `<span class="node-tag">${t}</span>`).join("")}
          </div>
        </article>
      `;
    }).join("");

    // Bind pointer drag & select events on nodes
    els.nodesLayer.querySelectorAll(".graph-node").forEach((el) => {
      el.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        markInteracted();
        stopTour();

        const id = el.getAttribute("data-node-id");
        state.draggingNode = id;
        const pos = state.positions[id];
        state.dragOffset = {
          startX: e.clientX,
          startY: e.clientY,
          origX: pos.x,
          origY: pos.y,
          moved: false
        };
        el.classList.add("is-dragging");
        el.setPointerCapture(e.pointerId);
      });

      el.addEventListener("pointermove", (e) => {
        if (state.draggingNode !== el.getAttribute("data-node-id")) return;
        const dx = (e.clientX - state.dragOffset.startX) / state.cam.scale;
        const dy = (e.clientY - state.dragOffset.startY) / state.cam.scale;
        if (Math.hypot(dx, dy) > 4) state.dragOffset.moved = true;
        if (!state.dragOffset.moved) return;

        const nextX = Math.max(12, Math.min(820, state.dragOffset.origX + dx));
        const nextY = Math.max(12, Math.min(500, state.dragOffset.origY + dy));
        state.positions[state.draggingNode] = { x: nextX, y: nextY };
        el.style.left = `${nextX}px`;
        el.style.top = `${nextY}px`;
        renderEdges();
      });

      el.addEventListener("pointerup", (e) => {
        const id = el.getAttribute("data-node-id");
        if (state.draggingNode === id) {
          el.classList.remove("is-dragging");
          try { el.releasePointerCapture(e.pointerId); } catch (_) {}
          state.draggingNode = null;
          selectNode(id, false);
        }
      });

      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectNode(el.getAttribute("data-node-id"), true);
        }
      });
    });
  }

  function renderSidebar() {
    const view = getView();
    if (!els.sidebarList || !view) return;
    const q = state.filterQuery.trim().toLowerCase();

    const filtered = view.nodes.filter((n) => {
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.enTitle.toLowerCase().includes(q) ||
        n.year.toLowerCase().includes(q) ||
        n.pioneers.some((p) => p.toLowerCase().includes(q)) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (filtered.length === 0) {
      els.sidebarList.innerHTML = `<li style="padding:10px 8px; font-size:0.74rem; color:var(--text-muted);">未匹配到相关思潮节点</li>`;
      return;
    }

    els.sidebarList.innerHTML = filtered.map((node) => {
      const shortYear = node.year.split(" ")[0];
      const active = node.id === state.selectedId ? "is-active" : "";
      return `
        <li>
          <button class="sidebar-item-btn ${active}" data-select-node="${node.id}">
            <span class="sidebar-dot" style="background:${node.statusColor}"></span>
            <span class="sidebar-item-label">${node.title}</span>
            <span class="sidebar-item-year">${shortYear}</span>
          </button>
        </li>
      `;
    }).join("");

    els.sidebarList.querySelectorAll("[data-select-node]").forEach((btn) => {
      btn.addEventListener("click", () => {
        markInteracted();
        stopTour();
        selectNode(btn.getAttribute("data-select-node"), true);
      });
    });
  }

  function renderInspector() {
    const view = getView();
    const node = view.nodes.find((n) => n.id === state.selectedId) || view.nodes[0];
    if (!node || !els.inspector) return;

    const incoming = view.edges
      .filter((e) => e.to === node.id)
      .map((e) => view.nodes.find((n) => n.id === e.from))
      .filter(Boolean);
    const outgoing = view.edges
      .filter((e) => e.from === node.id)
      .map((e) => view.nodes.find((n) => n.id === e.to))
      .filter(Boolean);

    els.inspector.innerHTML = `
      <div class="inspector-header">
        <div class="inspector-emblem">${node.enTitle.charAt(0)}</div>
        <div>
          <div class="inspector-title">${node.title}</div>
          <div class="inspector-meta">${node.year} · ${node.location}</div>
        </div>
      </div>

      <div>
        <div class="inspector-section-label">时代宣言 · MANIFESTO</div>
        <blockquote class="inspector-quote">
          ${node.manifesto}
          <cite>— ${node.manifestoAuthor}</cite>
        </blockquote>
      </div>

      <div>
        <div class="inspector-section-label">脉络解析 · CONTEXT</div>
        <p class="inspector-summary">${node.summary}</p>
      </div>

      <div>
        <div class="inspector-section-label">美学基因维度 · DESIGN DNA</div>
        <div class="dna-metrics">
          <div class="dna-row">
            <span>几何理性</span>
            <div class="dna-bar-track"><div class="dna-bar-fill" style="width:${node.metrics.rationality}%"></div></div>
            <span class="dna-val">${node.metrics.rationality}</span>
          </div>
          <div class="dna-row">
            <span>装饰克制</span>
            <div class="dna-bar-track"><div class="dna-bar-fill" style="width:${node.metrics.restraint}%"></div></div>
            <span class="dna-val">${node.metrics.restraint}</span>
          </div>
          <div class="dna-row">
            <span>大众普及</span>
            <div class="dna-bar-track"><div class="dna-bar-fill" style="width:${node.metrics.democracy}%"></div></div>
            <span class="dna-val">${node.metrics.democracy}</span>
          </div>
          <div class="dna-row">
            <span>范式革新</span>
            <div class="dna-bar-track"><div class="dna-bar-fill" style="width:${node.metrics.innovation}%"></div></div>
            <span class="dna-val">${node.metrics.innovation}</span>
          </div>
        </div>
      </div>

      <div>
        <div class="inspector-section-label">代表典藏 · CANONICAL ARTIFACT</div>
        <div class="inspector-artifact">
          <div class="artifact-top">
            <span class="artifact-name">${node.artifact.name}</span>
            <span class="artifact-year">${node.artifact.year}</span>
          </div>
          <p class="artifact-note">${node.artifact.note}</p>
        </div>
      </div>

      <div>
        <div class="inspector-section-label">核心先驱 · PIONEERS</div>
        <div class="pioneer-chips">
          ${node.pioneers.map((p) => `<span class="pioneer-chip">${p}</span>`).join("")}
        </div>
      </div>

      ${(incoming.length || outgoing.length) ? `
      <div>
        <div class="inspector-section-label">影响谱系跳转 · LINEAGE</div>
        <div class="lineage-jump-chips">
          ${incoming.map((n) => `<button class="lineage-jump-btn" data-jump-node="${n.id}">← 溯源：${n.title}</button>`).join("")}
          ${outgoing.map((n) => `<button class="lineage-jump-btn" data-jump-node="${n.id}">流向：${n.title} →</button>`).join("")}
        </div>
      </div>
      ` : ""}
    `;

    els.inspector.querySelectorAll("[data-jump-node]").forEach((btn) => {
      btn.addEventListener("click", () => {
        markInteracted();
        stopTour();
        selectNode(btn.getAttribute("data-jump-node"), true);
      });
    });
  }

  function selectNode(nodeId, shouldFocus) {
    const view = getView();
    if (!view.nodes.some((n) => n.id === nodeId)) return;
    state.selectedId = nodeId;
    renderNodes();
    renderEdges();
    renderSidebar();
    renderInspector();
    if (shouldFocus) focusNode(nodeId);
  }

  function switchView(viewId, targetNodeId) {
    if (!window.CHRONICA_DATA.LINEAGE_VIEWS[viewId]) return;
    stopTour();
    state.viewId = viewId;
    const view = getView();
    state.selectedId = targetNodeId || view.defaultNode;
    initPositionsForView(view);

    if (els.breadcrumb) {
      els.breadcrumb.innerHTML = `${view.breadcrumb.replace(/\/([^/]+)$/, "/ <strong>$1</strong>")}`;
    }

    document.querySelectorAll(".studio-tab").forEach((tab) => {
      tab.classList.toggle("is-active", tab.getAttribute("data-studio-view") === viewId);
    });

    renderNodes();
    renderEdges();
    renderSidebar();
    renderInspector();
    fitCamera(false);
  }

  function markInteracted() {
    if (state.hasInteracted) return;
    state.hasInteracted = true;
    if (els.curatorCursor) {
      els.curatorCursor.classList.add("is-hidden");
    }
  }

  function startTour() {
    stopTour();
    markInteracted();
    const view = getView();
    state.tourIndex = 0;

    if (els.tourBtn) {
      els.tourBtn.classList.add("is-active");
      els.tourBtn.innerHTML = `<span style="color:var(--accent-champagne);">■</span> 停止导览`;
    }

    const step = () => {
      const node = view.nodes[state.tourIndex];
      if (!node) return;
      selectNode(node.id, true);
      if (window.CHRONICA_UI && window.CHRONICA_UI.toast) {
        window.CHRONICA_UI.toast(`导览 ${state.tourIndex + 1}/${view.nodes.length}：${node.title} (${node.year})`);
      }
      state.tourIndex = (state.tourIndex + 1) % view.nodes.length;
    };

    step();
    state.tourTimer = setInterval(step, 3600);
  }

  function stopTour() {
    if (state.tourTimer) {
      clearInterval(state.tourTimer);
      state.tourTimer = null;
    }
    if (els.tourBtn) {
      els.tourBtn.classList.remove("is-active");
      els.tourBtn.innerHTML = `<span>▷</span> 自动导览`;
    }
  }

  function toggleTour() {
    if (state.tourTimer) stopTour();
    else startTour();
  }

  function bindCanvasInteractions() {
    if (!els.viewport) return;

    els.viewport.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".graph-node") || e.target.closest(".canvas-zoom-pill")) return;
      markInteracted();
      stopTour();
      state.isPanning = true;
      els.viewport.classList.add("is-panning");
      state.panStart = {
        x: e.clientX,
        y: e.clientY,
        cx: state.cam.tx,
        cy: state.cam.ty
      };
      els.viewport.setPointerCapture(e.pointerId);
    });

    els.viewport.addEventListener("pointermove", (e) => {
      if (!state.isPanning) return;
      state.cam.tx = state.panStart.cx + (e.clientX - state.panStart.x);
      state.cam.ty = state.panStart.cy + (e.clientY - state.panStart.y);
      state.cam.x = state.cam.tx;
      state.cam.y = state.cam.ty;
      applyTransform();
    });

    const endPan = (e) => {
      if (!state.isPanning) return;
      state.isPanning = false;
      els.viewport.classList.remove("is-panning");
      try { els.viewport.releasePointerCapture(e.pointerId); } catch (_) {}
    };

    els.viewport.addEventListener("pointerup", endPan);
    els.viewport.addEventListener("pointercancel", endPan);

    // Zoom buttons
    const adjustZoom = (delta) => {
      markInteracted();
      const vw = els.viewport.clientWidth / 2;
      const vh = els.viewport.clientHeight / 2;
      const prev = state.cam.tscale;
      const next = Math.max(0.55, Math.min(1.38, Number((prev + delta).toFixed(2))));
      const ratio = next / prev;
      state.cam.tx = vw - (vw - state.cam.tx) * ratio;
      state.cam.ty = vh - (vh - state.cam.ty) * ratio;
      state.cam.tscale = next;
      startCameraLoop();
    };

    els.zoomIn.addEventListener("click", () => adjustZoom(0.1));
    els.zoomOut.addEventListener("click", () => adjustZoom(-0.1));

    // Ctrl/Meta wheel zoom
    els.viewport.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      adjustZoom(e.deltaY < 0 ? 0.08 : -0.08);
    }, { passive: false });
  }

  function init() {
    els = {
      viewport: document.getElementById("studioViewport"),
      world: document.getElementById("studioWorld"),
      edgesSvg: document.getElementById("studioEdgesSvg"),
      nodesLayer: document.getElementById("studioNodesLayer"),
      sidebarList: document.getElementById("studioSidebarList"),
      sidebarSearch: document.getElementById("studioSidebarSearch"),
      inspector: document.getElementById("studioInspector"),
      breadcrumb: document.getElementById("studioBreadcrumb"),
      zoomIn: document.getElementById("studioZoomIn"),
      zoomOut: document.getElementById("studioZoomOut"),
      zoomVal: document.getElementById("studioZoomVal"),
      resetBtn: document.getElementById("studioResetBtn"),
      tourBtn: document.getElementById("studioTourBtn"),
      plusBtn: document.getElementById("studioCycleBtn"),
      curatorCursor: document.getElementById("curatorCursor")
    };

    if (!els.viewport) return;

    const view = getView();
    initPositionsForView(view);
    renderNodes();
    renderEdges();
    renderSidebar();
    renderInspector();
    fitCamera(true);
    bindCanvasInteractions();

    // Tabs
    document.querySelectorAll(".studio-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        markInteracted();
        switchView(tab.getAttribute("data-studio-view"));
      });
    });

    // Search
    if (els.sidebarSearch) {
      els.sidebarSearch.addEventListener("input", (e) => {
        state.filterQuery = e.target.value;
        renderSidebar();
      });
    }

    // Reset button
    if (els.resetBtn) {
      els.resetBtn.addEventListener("click", () => {
        stopTour();
        initPositionsForView(getView());
        renderNodes();
        renderEdges();
        fitCamera(false);
        if (window.CHRONICA_UI) window.CHRONICA_UI.toast("已重置图谱节点与画布视角");
      });
    }

    // Tour button
    if (els.tourBtn) {
      els.tourBtn.addEventListener("click", toggleTour);
    }

    // Sidebar + button cycles to next node smoothly
    if (els.plusBtn) {
      els.plusBtn.addEventListener("click", () => {
        markInteracted();
        stopTour();
        const nodes = getView().nodes;
        const idx = nodes.findIndex((n) => n.id === state.selectedId);
        const next = nodes[(idx + 1) % nodes.length];
        selectNode(next.id, true);
      });
    }

    window.addEventListener("resize", () => fitCamera(false), { passive: true });
    pulseRaf = requestAnimationFrame(animateEdgePulses);
  }

  return {
    init,
    switchView,
    selectNode,
    startTour,
    stopTour
  };
})();
