/* ==========================================================================
   CHRONICA — Editorial Bento Interactive Exhibits
   1. Classical Philosopher Connected Orbs (Elastic Parallax Tether)
   2. Colonnade Linked Glass Pipeline
   3. Kandinsky × Bauhaus Spring Physics Canvas Lab
   4. Swiss Modular Grid & Golden Spiral Deconstructor
   5. Dieter Rams' 10 Principles Tactile Braun Rotary Dial
   ========================================================================== */

window.CHRONICA_BENTO = (function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Philosopher Starry Sky Connected Warm-Peach Orbs
     ------------------------------------------------------------------------ */
  function initPhilosophyOrbs() {
    const card = document.getElementById("philosopherCard");
    const svg = document.getElementById("orbTetherSvg");
    const captionTitle = document.getElementById("orbCaptionTitle");
    const captionEra = document.getElementById("orbCaptionEra");
    const captionQuote = document.getElementById("orbCaptionQuote");
    const orbBtns = Array.from(document.querySelectorAll(".orb-node-btn"));
    if (!card || !svg || !orbBtns.length) return;

    const orbsData = window.CHRONICA_DATA.PHILOSOPHY_ORBS;
    const baseCoords = [
      { x: 0.52, y: 0.20 },
      { x: 0.74, y: 0.33 },
      { x: 0.38, y: 0.36 }
    ];

    const offset = { x: 0, y: 0, tx: 0, ty: 0 };
    let activeIdx = 0;
    let hovering = false;
    let raf = null;

    function selectOrb(idx) {
      activeIdx = idx;
      const item = orbsData[idx];
      orbBtns.forEach((b, i) => b.classList.toggle("is-active", i === idx));
      if (captionTitle) captionTitle.textContent = item.label;
      if (captionEra) captionEra.textContent = item.era;
      if (captionQuote) captionQuote.textContent = item.quote;
    }

    function layout() {
      const w = card.clientWidth || 440;
      const h = card.clientHeight || 460;
      const pts = baseCoords.map((b, i) => {
        const depth = 1 + i * 0.45;
        const px = b.x * w + offset.x * depth * 12;
        const py = b.y * h + offset.y * depth * 10;
        if (orbBtns[i]) {
          orbBtns[i].style.left = `${px.toFixed(1)}px`;
          orbBtns[i].style.top = `${py.toFixed(1)}px`;
        }
        return { x: px, y: py };
      });

      svg.innerHTML = `
        <defs>
          <linearGradient id="orbTetherGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4e6" stop-opacity="0.92" />
            <stop offset="100%" stop-color="#f5cba7" stop-opacity="0.55" />
          </linearGradient>
        </defs>
        <line x1="${pts[0].x}" y1="${pts[0].y}" x2="${pts[1].x}" y2="${pts[1].y}"
              stroke="url(#orbTetherGrad)" stroke-width="5" stroke-linecap="round" opacity="0.88" />
        <line x1="${pts[0].x}" y1="${pts[0].y}" x2="${pts[2].x}" y2="${pts[2].y}"
              stroke="#f5cba7" stroke-width="1.6" stroke-dasharray="4 5" opacity="0.52" />
        <line x1="${pts[1].x}" y1="${pts[1].y}" x2="${pts[2].x}" y2="${pts[2].y}"
              stroke="#f5cba7" stroke-width="1.4" stroke-dasharray="3 6" opacity="0.34" />
      `;
    }

    function tick() {
      offset.x += (offset.tx - offset.x) * 0.1;
      offset.y += (offset.ty - offset.y) * 0.1;
      layout();

      if (hovering || Math.abs(offset.tx - offset.x) > 0.004 || Math.abs(offset.ty - offset.y) > 0.004) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = null;
      }
    }

    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      offset.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      offset.ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      hovering = true;
      if (!raf) raf = requestAnimationFrame(tick);
    });

    card.addEventListener("pointerleave", () => {
      offset.tx = 0;
      offset.ty = 0;
      hovering = false;
      if (!raf) raf = requestAnimationFrame(tick);
    });

    orbBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => selectOrb(idx));
      btn.addEventListener("mouseenter", () => selectOrb(idx));
    });

    window.addEventListener("resize", layout, { passive: true });
    selectOrb(0);
    layout();
  }

  /* ------------------------------------------------------------------------
     2. Colonnade Linked 3-Stage Glass Pipeline
     ------------------------------------------------------------------------ */
  function initColonnadePipeline() {
    const cards = Array.from(document.querySelectorAll(".pipeline-glass-card"));
    const quoteEl = document.getElementById("pipelineQuoteText");
    const yearEl = document.getElementById("pipelineQuoteYear");
    if (!cards.length) return;

    const stages = window.CHRONICA_DATA.PIPELINE_STAGES;

    function setActive(idx) {
      const st = stages[idx];
      if (!st) return;
      cards.forEach((c, i) => c.classList.toggle("is-active", i === idx));
      if (quoteEl) quoteEl.textContent = st.quote;
      if (yearEl) yearEl.textContent = `EPOCH · ${st.year}`;
    }

    cards.forEach((card, idx) => {
      card.addEventListener("click", () => setActive(idx));
      card.addEventListener("mouseenter", () => setActive(idx));
    });

    setActive(1);
  }

  /* ------------------------------------------------------------------------
     3. Kandinsky × Bauhaus Dynamic Form Spring Physics Lab
     ------------------------------------------------------------------------ */
  function initBauhausLab() {
    const canvas = document.getElementById("bauhausCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const modeBtns = Array.from(document.querySelectorAll("[data-bauhaus-mode]"));

    let width = 320;
    let height = 224;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let mode = "harmony";
    let isVisible = false;
    let raf = null;
    let t = 0;
    const pointer = { x: -999, y: -999, active: false };
    const ripples = [];

    // 3 Iconic Kandinsky Primary Shapes harmonized in refined museum pigments
    const shapes = [
      { kind: "circle", color: "#4b6f94", stroke: "#8cb0d4", r: 30, x: 90, y: 110, vx: 0, vy: 0, rot: 0, vrot: 0 },
      { kind: "square", color: "#c86852", stroke: "#f0a08d", r: 28, x: 165, y: 112, vx: 0, vy: 0, rot: 0, vrot: 0 },
      { kind: "triangle", color: "#e5ba6a", stroke: "#fae0a8", r: 33, x: 240, y: 112, vx: 0, vy: 0, rot: 0, vrot: 0 }
    ];

    function getTargets() {
      const cx = width * 0.5;
      const cy = height * 0.52;
      if (mode === "harmony") {
        return [
          { x: width * 0.27, y: cy + Math.sin(t * 0.9) * 5, rot: 0 },
          { x: cx, y: cy + Math.cos(t * 0.9) * 5, rot: 0 },
          { x: width * 0.74, y: cy - Math.sin(t * 0.9) * 5, rot: 0 }
        ];
      }
      if (mode === "tension") {
        return [
          { x: width * 0.30, y: height * 0.70, rot: 0.1 },
          { x: width * 0.51, y: height * 0.46, rot: -0.42 },
          { x: width * 0.72, y: height * 0.28, rot: 0.36 }
        ];
      }
      // orbital
      return [
        { x: cx + Math.cos(t * 0.9) * (width * 0.25), y: cy + Math.sin(t * 0.9) * 48, rot: t * 0.3 },
        { x: cx + Math.cos(t * 0.9 + 2.1) * (width * 0.25), y: cy + Math.sin(t * 0.9 + 2.1) * 48, rot: -t * 0.5 },
        { x: cx + Math.cos(t * 0.9 + 4.2) * (width * 0.25), y: cy + Math.sin(t * 0.9 + 4.2) * 48, rot: t * 0.65 }
      ];
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 320;
      height = rect.height || 224;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw() {
      if (!isVisible) {
        raf = null;
        return;
      }
      t += 0.016;
      const targets = getTargets();

      ctx.clearRect(0, 0, width, height);

      // Subtle architectural grid & diagonal Bauhaus construction lines
      ctx.strokeStyle = "rgba(245, 203, 167, 0.075)";
      ctx.lineWidth = 1;
      for (let x = 28; x < width; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = 28; y < height; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }

      // Click impulse ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 3.2;
        rp.a *= 0.93;
        if (rp.a < 0.015) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(245, 203, 167, ${rp.a.toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Physics update
      shapes.forEach((s, i) => {
        const tg = targets[i];
        const ax = (tg.x - s.x) * 0.065;
        const ay = (tg.y - s.y) * 0.065;
        s.vx = (s.vx + ax) * 0.82;
        s.vy = (s.vy + ay) * 0.82;

        // Smooth pointer magnetic deflection
        if (pointer.active) {
          const dx = s.x - pointer.x;
          const dy = s.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 110 && dist > 1) {
            const push = (1 - dist / 110) * 2.8;
            s.vx += (dx / dist) * push;
            s.vy += (dy / dist) * push;
          }
        }

        s.x += s.vx;
        s.y += s.vy;
        s.rot += (tg.rot - s.rot) * 0.09;
      });

      // Connecting harmonic geometry triangle
      ctx.strokeStyle = "rgba(245, 203, 167, 0.22)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(shapes[0].x, shapes[0].y);
      ctx.lineTo(shapes[1].x, shapes[1].y);
      ctx.lineTo(shapes[2].x, shapes[2].y);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      // Render shapes
      shapes.forEach((s) => {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);

        ctx.fillStyle = s.color;
        ctx.strokeStyle = s.stroke;
        ctx.lineWidth = 1.4;
        ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;

        ctx.beginPath();
        if (s.kind === "circle") {
          ctx.arc(0, 0, s.r, 0, Math.PI * 2);
        } else if (s.kind === "square") {
          ctx.rect(-s.r, -s.r, s.r * 2, s.r * 2);
        } else {
          for (let k = 0; k < 3; k++) {
            const ang = -Math.PI / 2 + (k * Math.PI * 2) / 3;
            const px = Math.cos(ang) * (s.r * 1.18);
            const py = Math.sin(ang) * (s.r * 1.18);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.stroke();

        // Center compass crosshair
        ctx.fillStyle = "rgba(255, 248, 240, 0.85)";
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      raf = requestAnimationFrame(draw);
    }

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.getAttribute("data-bauhaus-mode");
        modeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        shapes.forEach((s) => {
          s.vx += (Math.random() - 0.5) * 6;
          s.vy += (Math.random() - 0.5) * 6;
        });
      });
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    });

    canvas.addEventListener("pointerleave", () => {
      pointer.active = false;
    });

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      ripples.push({ x: cx, y: cy, r: 4, a: 0.65 });
      shapes.forEach((s) => {
        const dx = s.x - cx;
        const dy = s.y - cy;
        const d = Math.max(18, Math.hypot(dx, dy));
        s.vx += (dx / d) * 9;
        s.vy += (dy / d) * 9;
      });
    });

    resize();
    window.addEventListener("resize", resize, { passive: true });

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        isVisible = entries[0].isIntersecting;
        if (isVisible && !raf) raf = requestAnimationFrame(draw);
      }, { threshold: 0.05 });
      io.observe(canvas);
    } else {
      isVisible = true;
      raf = requestAnimationFrame(draw);
    }
  }

  /* ------------------------------------------------------------------------
     4. Swiss Modular Grid & Golden Spiral Deconstructor
     ------------------------------------------------------------------------ */
  function initSwissGridLab() {
    const btns = Array.from(document.querySelectorAll("[data-swiss-layer]"));
    if (!btns.length) return;

    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-swiss-layer");
        const layer = document.getElementById(`swissLayer-${key}`);
        if (!layer) return;
        const next = !btn.classList.contains("is-active");
        btn.classList.toggle("is-active", next);
        layer.classList.toggle("is-on", next);
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Dieter Rams' 10 Principles Tactile Braun Rotary Dial
     ------------------------------------------------------------------------ */
  function initBraunDial() {
    const wrap = document.getElementById("braunDialWrap");
    const knob = document.getElementById("braunKnob");
    const cap = document.getElementById("braunKnobCap");
    const ticksSvg = document.getElementById("braunTicksSvg");
    const titleEl = document.getElementById("braunTitle");
    const deEl = document.getElementById("braunDe");
    const descEl = document.getElementById("braunDesc");
    if (!wrap || !knob || !ticksSvg) return;

    const principles = window.CHRONICA_DATA.RAMS_PRINCIPLES;
    let current = 9; // Start on #10: "Weniger, aber besser"
    let dragging = false;

    const START_DEG = -135;
    const STEP_DEG = 270 / (principles.length - 1);

    function renderTicks() {
      const cx = 85;
      const cy = 85;
      const rInner = 64;
      const rOuter = 74;
      const parts = [];

      principles.forEach((p, i) => {
        const deg = START_DEG + i * STEP_DEG;
        const rad = ((deg - 90) * Math.PI) / 180;
        const x1 = cx + Math.cos(rad) * rInner;
        const y1 = cy + Math.sin(rad) * rInner;
        const x2 = cx + Math.cos(rad) * rOuter;
        const y2 = cy + Math.sin(rad) * rOuter;
        const active = i === current;

        parts.push(`
          <line class="braun-tick" data-tick-idx="${i}"
                x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}"
                x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
                stroke="${active ? "#f5cba7" : "rgba(255,244,232,0.22)"}"
                stroke-width="${active ? "3" : "1.8"}"
                stroke-linecap="round" />
          <circle data-tick-idx="${i}" cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="8" fill="transparent" style="cursor:pointer;" />
        `);
      });

      ticksSvg.innerHTML = parts.join("");
      ticksSvg.querySelectorAll("[data-tick-idx]").forEach((el) => {
        el.addEventListener("click", () => {
          setIndex(Number(el.getAttribute("data-tick-idx")));
        });
      });
    }

    function setIndex(idx) {
      current = Math.max(0, Math.min(principles.length - 1, idx));
      const deg = START_DEG + current * STEP_DEG;
      knob.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      const p = principles[current];
      if (cap) {
        cap.textContent = p.index;
        cap.style.transform = `rotate(${(-deg).toFixed(1)}deg)`;
      }
      if (titleEl) titleEl.textContent = `${p.index}. ${p.title}`;
      if (deEl) deEl.textContent = p.de;
      if (descEl) descEl.textContent = p.desc;
      renderTicks();
    }

    function updateFromPointer(e) {
      const rect = wrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const angleRad = Math.atan2(e.clientY - cy, e.clientX - cx);
      let deg = (angleRad * 180) / Math.PI + 90;
      if (deg > 180) deg -= 360;
      const clamped = Math.max(START_DEG, Math.min(135, deg));
      const idx = Math.round((clamped - START_DEG) / STEP_DEG);
      if (idx !== current) setIndex(idx);
    }

    knob.addEventListener("pointerdown", (e) => {
      dragging = true;
      knob.classList.add("is-dragging");
      knob.setPointerCapture(e.pointerId);
      updateFromPointer(e);
    });

    knob.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      updateFromPointer(e);
    });

    const stopDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      knob.classList.remove("is-dragging");
      try { knob.releasePointerCapture(e.pointerId); } catch (_) {}
    };

    knob.addEventListener("pointerup", stopDrag);
    knob.addEventListener("pointercancel", stopDrag);

    wrap.addEventListener("wheel", (e) => {
      e.preventDefault();
      setIndex(current + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });

    setIndex(current);
  }

  function init() {
    initPhilosophyOrbs();
    initColonnadePipeline();
    initBauhausLab();
    initSwissGridLab();
    initBraunDial();
  }

  return { init };
})();
