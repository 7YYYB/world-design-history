/* ==========================================================================
   CHRONICA — Seven Epochs Curated Museum Gallery
   Renders authentic historical architectural SVG motifs, interactive pigment
   swatches, and smooth epoch transitions.
   ========================================================================== */

window.CHRONICA_CHRONICLE = (function () {
  "use strict";

  let currentIdx = 2; // Default highlight: III · Bauhaus
  let els = {};

  function buildMotifSVG(motif) {
    switch (motif) {
      case "morris":
        return `
          <svg viewBox="0 0 320 320" width="88%" height="88%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="26" y="26" width="268" height="268" rx="4" stroke="rgba(245,203,167,0.22)" stroke-width="1"/>
            <rect x="40" y="40" width="240" height="240" rx="2" stroke="rgba(245,203,167,0.14)" stroke-dasharray="4 4"/>
            <g stroke="#f5cba7" stroke-width="1.35" opacity="0.88">
              <path d="M160 52 C195 104, 195 216, 160 268 C125 216, 125 104, 160 52 Z" fill="rgba(142,75,59,0.22)"/>
              <path d="M52 160 C104 125, 216 125, 268 160 C216 195, 104 195, 52 160 Z" fill="rgba(77,99,79,0.22)"/>
              <path d="M84 84 C140 105, 180 180, 236 236" opacity="0.5"/>
              <path d="M236 84 C180 105, 140 180, 84 236" opacity="0.5"/>
              <circle cx="160" cy="160" r="36" fill="#0d0c0b" stroke="#f5cba7" stroke-width="1.5"/>
              <circle cx="160" cy="160" r="16" fill="rgba(245,203,167,0.24)" stroke="#f5cba7"/>
              <circle cx="160" cy="160" r="4" fill="#f5cba7"/>
            </g>
            <g fill="#cfa06b" opacity="0.72">
              <circle cx="160" cy="70" r="3.5"/><circle cx="160" cy="250" r="3.5"/>
              <circle cx="70" cy="160" r="3.5"/><circle cx="250" cy="160" r="3.5"/>
            </g>
          </svg>`;

      case "nouveau":
        return `
          <svg viewBox="0 0 320 320" width="88%" height="88%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M72 276 V142 C72 82, 248 82, 248 142 V276" stroke="#cfa06b" stroke-width="1.6"/>
            <path d="M94 276 V150 C94 106, 226 106, 226 150 V276" stroke="rgba(245,203,167,0.4)" stroke-width="1"/>
            <path d="M160 44 C122 86, 198 118, 160 166 C122 214, 194 238, 160 276" stroke="#f5cba7" stroke-width="1.8"/>
            <path d="M160 166 C112 142, 92 184, 114 218 C134 248, 186 248, 206 218 C228 184, 208 142, 160 166 Z"
                  fill="rgba(207,160,107,0.14)" stroke="#cfa06b" stroke-width="1.2"/>
            <circle cx="160" cy="96" r="24" fill="rgba(80,120,109,0.28)" stroke="#f5cba7" stroke-width="1.4"/>
            <circle cx="160" cy="96" r="8" fill="#f5cba7"/>
            <rect x="64" y="268" width="192" height="8" rx="4" fill="rgba(245,203,167,0.18)"/>
          </svg>`;

      case "bauhaus":
        return `
          <svg viewBox="0 0 320 320" width="88%" height="88%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <line x1="40" y1="260" x2="280" y2="260" stroke="rgba(245,203,167,0.22)" stroke-width="1"/>
            <line x1="76" y1="42" x2="76" y2="278" stroke="rgba(245,203,167,0.22)" stroke-width="1"/>
            <circle cx="132" cy="138" r="64" fill="rgba(56,91,130,0.58)" stroke="#8cb0d4" stroke-width="1.4"/>
            <rect x="132" y="138" width="96" height="96" fill="rgba(200,90,66,0.68)" stroke="#f0a08d" stroke-width="1.4"/>
            <polygon points="184,54 260,186 108,186" fill="rgba(229,185,92,0.72)" stroke="#fae0a8" stroke-width="1.4"/>
            <line x1="50" y1="234" x2="270" y2="94" stroke="#f5cba7" stroke-width="1.5"/>
            <circle cx="132" cy="138" r="4" fill="#faf5ee"/>
            <circle cx="228" cy="234" r="4" fill="#faf5ee"/>
          </svg>`;

      case "swiss":
        return `
          <svg viewBox="0 0 320 320" width="88%" height="88%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <g stroke="rgba(245,203,167,0.14)" stroke-width="1">
              <line x1="64" y1="32" x2="64" y2="288"/><line x1="128" y1="32" x2="128" y2="288"/>
              <line x1="192" y1="32" x2="192" y2="288"/><line x1="256" y1="32" x2="256" y2="288"/>
              <line x1="32" y1="80" x2="288" y2="80"/><line x1="32" y1="160" x2="288" y2="160"/>
              <line x1="32" y1="240" x2="288" y2="240"/>
            </g>
            <g transform="rotate(-24 160 160)">
              <rect x="62" y="88" width="44" height="44" fill="#c84b3d"/>
              <rect x="116" y="88" width="76" height="76" fill="#f7f3ec" opacity="0.9"/>
              <rect x="202" y="88" width="54" height="54" fill="rgba(245,203,167,0.34)" stroke="#f5cba7"/>
              <rect x="62" y="142" width="44" height="92" fill="rgba(247,243,236,0.14)" stroke="rgba(247,243,236,0.4)"/>
              <rect x="116" y="174" width="140" height="28" fill="#c84b3d" opacity="0.88"/>
            </g>
          </svg>`;

      case "braun":
        return `
          <svg viewBox="0 0 320 320" width="88%" height="88%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="46" y="58" width="228" height="204" rx="14" fill="#161412" stroke="rgba(245,203,167,0.34)" stroke-width="1.5"/>
            <g fill="rgba(245,203,167,0.42)">
              ${Array.from({ length: 6 }, (_, r) =>
                Array.from({ length: 8 }, (_, c) =>
                  `<circle cx="${72 + c * 14}" cy="${84 + r * 14}" r="2.2"/>`
                ).join("")
              ).join("")}
            </g>
            <circle cx="222" cy="118" r="32" fill="#0d0c0b" stroke="#f5cba7" stroke-width="1.6"/>
            <line x1="222" y1="92" x2="222" y2="106" stroke="#d97943" stroke-width="3" stroke-linecap="round"/>
            <rect x="70" y="196" width="180" height="36" rx="6" fill="#0d0c0b" stroke="rgba(255,244,232,0.14)"/>
            <rect x="82" y="208" width="24" height="12" rx="3" fill="#d97943"/>
            <rect x="116" y="208" width="24" height="12" rx="3" fill="#7ea895"/>
            <rect x="150" y="208" width="88" height="12" rx="3" fill="rgba(245,203,167,0.2)"/>
          </svg>`;

      case "memphis":
        return `
          <svg viewBox="0 0 320 320" width="88%" height="88%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M44 92 L64 72 L84 92 L104 72 L124 92 L144 72" stroke="#68a69b" stroke-width="3.2" stroke-linecap="round"/>
            <rect x="128" y="88" width="64" height="156" fill="#d67a6e" opacity="0.82"/>
            <polygon points="74,244 128,144 128,244" fill="#e6c16c" opacity="0.88"/>
            <polygon points="246,244 192,144 192,244" fill="#68a69b" opacity="0.82"/>
            <circle cx="226" cy="96" r="28" fill="none" stroke="#f5cba7" stroke-width="4" stroke-dasharray="10 7"/>
            <rect x="94" y="138" width="132" height="14" transform="rotate(-14 160 145)" fill="#faf5ee"/>
            <rect x="86" y="244" width="148" height="14" rx="2" fill="#f5cba7"/>
          </svg>`;

      case "spatial":
      default:
        return `
          <svg viewBox="0 0 320 320" width="88%" height="88%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="spatialCore" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#f5cba7" stop-opacity="0.5"/>
                <stop offset="100%" stop-color="#f5cba7" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <circle cx="160" cy="160" r="108" fill="url(#spatialCore)"/>
            <ellipse cx="160" cy="160" rx="106" ry="44" transform="rotate(-24 160 160)" stroke="rgba(245,203,167,0.45)" stroke-width="1.2"/>
            <ellipse cx="160" cy="160" rx="106" ry="44" transform="rotate(24 160 160)" stroke="rgba(126,168,149,0.45)" stroke-width="1.2"/>
            <rect x="82" y="96" width="156" height="128" rx="18" fill="rgba(20,18,16,0.72)" stroke="rgba(245,203,167,0.52)" stroke-width="1.5"/>
            <rect x="98" y="114" width="66" height="10" rx="5" fill="#f5cba7" opacity="0.85"/>
            <rect x="98" y="134" width="124" height="44" rx="10" fill="rgba(245,203,167,0.08)" stroke="rgba(255,244,232,0.16)"/>
            <circle cx="120" cy="156" r="10" fill="#f5cba7"/>
            <circle cx="160" cy="156" r="10" fill="#7ea895"/>
            <circle cx="200" cy="156" r="10" fill="#c87d65"/>
            <rect x="98" y="190" width="124" height="16" rx="8" fill="rgba(255,248,240,0.09)"/>
          </svg>`;
    }
  }

  function renderRail() {
    const epochs = window.CHRONICA_DATA.EPOCHS;
    const shortNames = ["工艺美术", "新艺术派", "包豪斯", "瑞士国际", "乌尔姆博朗", "后现代孟菲斯", "数字空间"];
    els.rail.innerHTML = epochs.map((ep, idx) => `
      <button class="epoch-tab ${idx === currentIdx ? "is-active" : ""}" data-epoch-idx="${idx}" title="${ep.title} (${ep.years})">
        <div class="epoch-tab-top">
          <span>${ep.num}</span>
          <span>${ep.years.split(" ")[0]}</span>
        </div>
        <div class="epoch-tab-name">${shortNames[idx] || ep.title}</div>
      </button>
    `).join("");

    els.rail.querySelectorAll("[data-epoch-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectEpoch(Number(btn.getAttribute("data-epoch-idx")));
      });
    });
  }

  function selectEpoch(idx, immediate) {
    const epochs = window.CHRONICA_DATA.EPOCHS;
    currentIdx = (idx + epochs.length) % epochs.length;
    const ep = epochs[currentIdx];

    els.rail.querySelectorAll(".epoch-tab").forEach((tab, i) => {
      tab.classList.toggle("is-active", i === currentIdx);
    });

    const applyContent = () => {
      if (els.halo) {
        els.halo.style.background = `radial-gradient(circle, ${ep.accentGlow} 0%, transparent 70%)`;
      }

      els.content.innerHTML = `
        <div class="epoch-meta-bar">
          <span class="epoch-num-pill">EPOCH ${ep.num}</span>
          <span>${ep.years}</span>
          <span>·</span>
          <span>${ep.region}</span>
        </div>
        <h3 class="epoch-heading">${ep.title}</h3>
        <div class="epoch-en-heading">${ep.enTitle}</div>
        <p class="epoch-tagline">${ep.tagline}</p>
        <p class="epoch-desc">${ep.description}</p>

        <div class="epoch-works-grid">
          ${ep.works.map((w) => `
            <div class="epoch-work-card">
              <div class="epoch-work-year">${w.year}</div>
              <div class="epoch-work-name">${w.name}</div>
            </div>
          `).join("")}
        </div>

        <div class="epoch-palette-bar">
          <div class="swatch-group">
            ${ep.swatches.map((sw) => `
              <button class="swatch-pill" data-swatch-hex="${sw.hex}" data-swatch-name="${sw.name}" title="点击复制色值并预览氛围光晕">
                <span class="swatch-dot" style="background:${sw.hex}"></span>
                <span>${sw.name}</span>
              </button>
            `).join("")}
          </div>
          <div class="epoch-nav-arrows">
            <button class="circle-arrow-btn" id="epochPrevBtn" aria-label="上一纪元">←</button>
            <button class="circle-arrow-btn" id="epochNextBtn" aria-label="下一纪元">→</button>
          </div>
        </div>
      `;

      els.svgWrap.innerHTML = buildMotifSVG(ep.motif);
      if (els.visualCaptionLeft) els.visualCaptionLeft.textContent = `FIG. 0${currentIdx + 1} · ${ep.enTitle}`;
      if (els.visualCaptionRight) els.visualCaptionRight.textContent = ep.years;

      // Bind pigment swatch click
      els.content.querySelectorAll("[data-swatch-hex]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const hex = btn.getAttribute("data-swatch-hex");
          const name = btn.getAttribute("data-swatch-name");
          if (els.halo) {
            els.halo.style.background = `radial-gradient(circle, ${hex}44 0%, transparent 72%)`;
          }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(hex).catch(() => {});
          }
          if (window.CHRONICA_UI) {
            window.CHRONICA_UI.toast(`已切换时代色谱：${name} (${hex})`);
          }
        });
      });

      const prevBtn = document.getElementById("epochPrevBtn");
      const nextBtn = document.getElementById("epochNextBtn");
      if (prevBtn) prevBtn.addEventListener("click", () => selectEpoch(currentIdx - 1));
      if (nextBtn) nextBtn.addEventListener("click", () => selectEpoch(currentIdx + 1));

      els.content.classList.remove("is-switching");
      els.svgWrap.classList.remove("is-switching");
    };

    if (immediate) {
      applyContent();
    } else {
      els.content.classList.add("is-switching");
      els.svgWrap.classList.add("is-switching");
      setTimeout(applyContent, 200);
    }
  }

  function selectById(epochId) {
    const idx = window.CHRONICA_DATA.EPOCHS.findIndex((e) => e.id === epochId);
    if (idx !== -1) selectEpoch(idx);
  }

  function init() {
    els = {
      rail: document.getElementById("epochRail"),
      content: document.getElementById("epochContent"),
      svgWrap: document.getElementById("epochSvgWrap"),
      halo: document.getElementById("epochAmbientHalo"),
      visualCaptionLeft: document.getElementById("epochVisualCaptionLeft"),
      visualCaptionRight: document.getElementById("epochVisualCaptionRight")
    };
    if (!els.rail || !els.content) return;

    renderRail();
    selectEpoch(currentIdx, true);
  }

  return { init, selectById };
})();
