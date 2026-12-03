/* ==========================================================================
   CHRONICA — Master Orchestrator, Scroll Choreography, Spotlight Cards,
   Magnetic Micro-Interactions & Global ⌘K Command Palette
   ========================================================================== */

window.CHRONICA_UI = (function () {
  "use strict";

  let toastTimer = null;

  function toast(message) {
    const el = document.getElementById("atelierToast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("is-show");
    }, 2600);
  }

  /* ------------------------------------------------------------------------
     1. Consolidated Scroll Loop (Progress Bar, Navbar, Parallax, Scroll Spy)
     ------------------------------------------------------------------------ */
  function initScrollChoreography() {
    const nav = document.getElementById("siteNav");
    const progress = document.getElementById("scrollProgress");
    const heroPainting = document.getElementById("heroPainting");
    const navLinks = Array.from(document.querySelectorAll(".nav-links a[href^='#']"));
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);

    let ticking = false;

    function onScrollFrame() {
      ticking = false;
      const sy = window.scrollY || window.pageYOffset;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

      if (progress) {
        progress.style.transform = `scaleX(${Math.min(1, sy / maxScroll).toFixed(4)})`;
      }

      if (nav) {
        nav.classList.toggle("is-scrolled", sy > 36);
      }

      // Whisper-smooth classical hero painting depth parallax
      if (heroPainting && sy < 960) {
        const shift = sy * 0.14;
        heroPainting.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scale(1.06)`;
      }

      // Active navigation scroll spy
      let activeId = "";
      for (let i = sections.length - 1; i >= 0; i--) {
        const sec = sections[i];
        if (sec.getBoundingClientRect().top <= 200) {
          activeId = `#${sec.id}`;
          break;
        }
      }
      navLinks.forEach((a) => {
        a.classList.toggle("is-active", a.getAttribute("href") === activeId);
      });
    }

    window.addEventListener("scroll", () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onScrollFrame);
      }
    }, { passive: true });

    onScrollFrame();
  }

  /* ------------------------------------------------------------------------
     2. Editorial Masked Scroll Reveals
     ------------------------------------------------------------------------ */
  function initEditorialReveals() {
    const nodes = document.querySelectorAll("[data-reveal]");
    if (!nodes.length) return;

    if (!("IntersectionObserver" in window)) {
      nodes.forEach((n) => n.classList.add("is-visible"));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -40px 0px" });

    nodes.forEach((n) => io.observe(n));
  }

  /* ------------------------------------------------------------------------
     3. Spotlight Pointer Tracking & Gentle Magnetic Buttons
     ------------------------------------------------------------------------ */
  function initPointerCraft() {
    document.querySelectorAll(".spotlight-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
      }, { passive: true });
    });

    if (window.matchMedia("(pointer: fine)").matches) {
      document.querySelectorAll(".magnetic-btn").forEach((btn) => {
        btn.addEventListener("pointermove", (e) => {
          const rect = btn.getBoundingClientRect();
          const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
          const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
          btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        });
        btn.addEventListener("pointerleave", () => {
          btn.style.transform = "translate3d(0, 0, 0)";
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     4. Global ⌘K Command Palette (Instant Jump to Any Movement, Era, or Lab)
     ------------------------------------------------------------------------ */
  function initCommandPalette() {
    const backdrop = document.getElementById("cmdBackdrop");
    const input = document.getElementById("cmdInput");
    const list = document.getElementById("cmdResults");
    const openBtns = document.querySelectorAll("[data-open-cmd]");
    if (!backdrop || !input || !list) return;

    const index = [];

    // Index all Lineage Studio nodes
    Object.values(window.CHRONICA_DATA.LINEAGE_VIEWS).forEach((view) => {
      view.nodes.forEach((n) => {
        index.push({
          title: n.title,
          sub: `${n.enTitle} · ${n.pioneers.slice(0, 2).join(", ")}`,
          tag: `图谱 · ${n.year.split(" ")[0]}`,
          keywords: `${n.title} ${n.enTitle} ${n.year} ${n.pioneers.join(" ")} ${n.tags.join(" ")}`.toLowerCase(),
          action: () => {
            document.getElementById("atlas").scrollIntoView({ behavior: "smooth" });
            if (window.CHRONICA_STUDIO) {
              window.CHRONICA_STUDIO.switchView(view.id, n.id);
              setTimeout(() => window.CHRONICA_STUDIO.selectNode(n.id, true), 260);
            }
          }
        });
      });
    });

    // Index 7 Epochs
    window.CHRONICA_DATA.EPOCHS.forEach((ep) => {
      index.push({
        title: `纪元 ${ep.num}：${ep.title}`,
        sub: `${ep.enTitle} · ${ep.tagline}`,
        tag: `档案 · ${ep.years.split(" ")[0]}`,
        keywords: `${ep.title} ${ep.enTitle} ${ep.years} ${ep.pioneers.join(" ")}`.toLowerCase(),
        action: () => {
          document.getElementById("chronicle").scrollIntoView({ behavior: "smooth" });
          if (window.CHRONICA_CHRONICLE) window.CHRONICA_CHRONICLE.selectById(ep.id);
        }
      });
    });

    // Index Interactive Exhibits
    [
      { title: "包豪斯三原形动力学实验室", sub: "康定斯基圆/方/三角弹簧物理交互", tag: "实验室", target: "#philosophy" },
      { title: "迪特·拉姆斯博朗十诫旋钮", sub: "旋转机械刻度探索好设计十条准则", tag: "实验室", target: "#philosophy" },
      { title: "字体解剖与光学比例工坊", sub: "罗马铭文衬线、瑞士无衬线与新古典宋体对比", tag: "实验室", target: "#typography" },
      { title: "古典神殿 × 数字网格 X 光透视", sub: "拖动光学幕帘透视古典构图中的现代设计令牌", tag: "实验室", target: "#anatomy" }
    ].forEach((lab) => {
      index.push({
        title: lab.title,
        sub: lab.sub,
        tag: lab.tag,
        keywords: `${lab.title} ${lab.sub}`.toLowerCase(),
        action: () => {
          const t = document.querySelector(lab.target);
          if (t) t.scrollIntoView({ behavior: "smooth" });
        }
      });
    });

    let activeIdx = 0;
    let filtered = index.slice(0, 8);

    function renderResults() {
      const q = input.value.trim().toLowerCase();
      filtered = q
        ? index.filter((item) => item.keywords.includes(q)).slice(0, 10)
        : index.slice(0, 8);
      activeIdx = 0;

      if (!filtered.length) {
        list.innerHTML = `<div style="padding:20px; text-align:center; font-size:0.82rem; color:var(--text-muted);">未找到与 “${input.value}” 相关的设计史条目</div>`;
        return;
      }

      list.innerHTML = filtered.map((item, idx) => `
        <button class="cmd-item ${idx === activeIdx ? "is-highlighted" : ""}" data-cmd-idx="${idx}">
          <div>
            <div class="cmd-item-title">${item.title}</div>
            <div class="cmd-item-sub">${item.sub}</div>
          </div>
          <span class="cmd-item-tag">${item.tag}</span>
        </button>
      `).join("");

      list.querySelectorAll("[data-cmd-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = filtered[Number(btn.getAttribute("data-cmd-idx"))];
          closePalette();
          if (item) item.action();
        });
      });
    }

    function openPalette() {
      backdrop.classList.add("is-open");
      input.value = "";
      renderResults();
      setTimeout(() => input.focus(), 40);
    }

    function closePalette() {
      backdrop.classList.remove("is-open");
    }

    openBtns.forEach((btn) => btn.addEventListener("click", openPalette));

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closePalette();
    });

    input.addEventListener("input", renderResults);

    window.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (backdrop.classList.contains("is-open")) closePalette();
        else openPalette();
        return;
      }

      if (!backdrop.classList.contains("is-open")) return;

      if (e.key === "Escape") {
        closePalette();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % Math.max(1, filtered.length);
        list.querySelectorAll(".cmd-item").forEach((el, i) => el.classList.toggle("is-highlighted", i === activeIdx));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + filtered.length) % Math.max(1, filtered.length);
        list.querySelectorAll(".cmd-item").forEach((el, i) => el.classList.toggle("is-highlighted", i === activeIdx));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        const chosen = filtered[activeIdx];
        closePalette();
        chosen.action();
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Bind Global Trigger Buttons (Guided Tour & Back To Top)
     ------------------------------------------------------------------------ */
  function initGlobalButtons() {
    document.querySelectorAll("[data-start-tour]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const atlas = document.getElementById("atlas");
        if (atlas) atlas.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => {
          if (window.CHRONICA_STUDIO) window.CHRONICA_STUDIO.startTour();
        }, 420);
      });
    });

    const backTop = document.getElementById("backToTopBtn");
    if (backTop) {
      backTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  function boot() {
    initScrollChoreography();
    initEditorialReveals();
    initPointerCraft();
    initCommandPalette();
    initGlobalButtons();

    if (window.CHRONICA_HERO_DUST) window.CHRONICA_HERO_DUST.init();
    if (window.CHRONICA_STUDIO) window.CHRONICA_STUDIO.init();
    if (window.CHRONICA_BENTO) window.CHRONICA_BENTO.init();
    if (window.CHRONICA_CHRONICLE) window.CHRONICA_CHRONICLE.init();
    if (window.CHRONICA_TYPOGRAPHY) window.CHRONICA_TYPOGRAPHY.init();
    if (window.CHRONICA_XRAY) window.CHRONICA_XRAY.init();
  }

  document.addEventListener("DOMContentLoaded", boot);

  return { toast };
})();
