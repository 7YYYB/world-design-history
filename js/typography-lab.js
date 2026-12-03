/* ==========================================================================
   CHRONICA — Interactive Typography & Optical Proportion Atelier
   Live editable classical/Swiss/editorial Chinese specimens with optical
   guides and real-time Scale / Tracking / Leading controls.
   ========================================================================== */

window.CHRONICA_TYPOGRAPHY = (function () {
  "use strict";

  function init() {
    const display = document.getElementById("typeEditableDisplay");
    const subCaption = document.getElementById("typeSubCaption");
    const ratioBadge = document.getElementById("typeRatioBadge");
    const guidesLayer = document.getElementById("typeGuidesLayer");
    const guidesBtn = document.getElementById("typeGuidesToggle");
    const sizeRange = document.getElementById("typeSizeRange");
    const trackRange = document.getElementById("typeTrackRange");
    const leadRange = document.getElementById("typeLeadRange");
    const sizeOut = document.getElementById("typeSizeOut");
    const trackOut = document.getElementById("typeTrackOut");
    const leadOut = document.getElementById("typeLeadOut");
    const sampleBtn = document.getElementById("typeCycleSampleBtn");
    const tabs = Array.from(document.querySelectorAll("[data-type-specimen]"));

    if (!display) return;

    const specimens = window.CHRONICA_DATA.TYPE_SPECIMENS;
    let currentKey = "classical";
    let sampleIdx = 0;

    function applyTypography() {
      const size = Number(sizeRange.value);
      const track = Number(trackRange.value);
      const lead = Number(leadRange.value);

      display.style.fontSize = `clamp(1.8rem, ${(size / 16).toFixed(2)}rem, ${size}px)`;
      display.style.letterSpacing = `${track}em`;
      display.style.lineHeight = `${lead}`;

      if (sizeOut) sizeOut.textContent = `${size}px`;
      if (trackOut) trackOut.textContent = `${track > 0 ? "+" : ""}${track.toFixed(3)}em`;
      if (leadOut) leadOut.textContent = lead.toFixed(2);
    }

    function loadSpecimen(key) {
      const spec = specimens[key];
      if (!spec) return;
      currentKey = key;
      sampleIdx = 0;

      tabs.forEach((t) => t.classList.toggle("is-active", t.getAttribute("data-type-specimen") === key));

      display.style.fontFamily = spec.fontFamily;
      display.textContent = spec.samples[0].text;
      if (subCaption) subCaption.textContent = spec.samples[0].cn;
      if (ratioBadge) ratioBadge.textContent = `${spec.meta} · ${spec.ratioNote}`;

      sizeRange.value = spec.defaultSize;
      trackRange.value = spec.defaultTracking;
      leadRange.value = spec.defaultLeading;
      applyTypography();
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        loadSpecimen(tab.getAttribute("data-type-specimen"));
      });
    });

    if (guidesBtn && guidesLayer) {
      guidesBtn.addEventListener("click", () => {
        const next = !guidesBtn.classList.contains("is-on");
        guidesBtn.classList.toggle("is-on", next);
        guidesLayer.classList.toggle("is-hidden", !next);
      });
    }

    if (sampleBtn) {
      sampleBtn.addEventListener("click", () => {
        const spec = specimens[currentKey];
        sampleIdx = (sampleIdx + 1) % spec.samples.length;
        display.textContent = spec.samples[sampleIdx].text;
        if (subCaption) subCaption.textContent = spec.samples[sampleIdx].cn;
      });
    }

    [sizeRange, trackRange, leadRange].forEach((input) => {
      input.addEventListener("input", applyTypography);
    });

    loadSpecimen("classical");
  }

  return { init };
})();
