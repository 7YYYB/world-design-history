/* ==========================================================================
   CHRONICA — Classical ↔ Modern Mathematical X-Ray Lens Curtain
   Damped spring-interpolated vertical optical splitter revealing Golden Ratio
   wireframes and modern CSS design tokens beneath classical painting.
   ========================================================================== */

window.CHRONICA_XRAY = (function () {
  "use strict";

  function init() {
    const frame = document.getElementById("xrayFrame");
    const blueprintLayer = document.getElementById("xrayBlueprintLayer");
    const handle = document.getElementById("xrayHandle");
    if (!frame || !blueprintLayer || !handle) return;

    let currentPct = 52;
    let targetPct = 52;
    let isDragging = false;
    let raf = null;

    function updateVisual(pct) {
      const clamped = Math.max(6, Math.min(94, pct));
      blueprintLayer.style.clipPath = `inset(0 0 0 ${clamped.toFixed(2)}%)`;
      handle.style.left = `${clamped.toFixed(2)}%`;
    }

    function animate() {
      currentPct += (targetPct - currentPct) * 0.16;
      updateVisual(currentPct);
      if (Math.abs(targetPct - currentPct) > 0.05 || isDragging) {
        raf = requestAnimationFrame(animate);
      } else {
        currentPct = targetPct;
        updateVisual(currentPct);
        raf = null;
      }
    }

    function setFromClientX(clientX) {
      const rect = frame.getBoundingClientRect();
      const pct = ((clientX - rect.left) / rect.width) * 100;
      targetPct = Math.max(6, Math.min(94, pct));
      if (!raf) raf = requestAnimationFrame(animate);
    }

    frame.addEventListener("pointerdown", (e) => {
      isDragging = true;
      frame.setPointerCapture(e.pointerId);
      setFromClientX(e.clientX);
    });

    frame.addEventListener("pointermove", (e) => {
      if (isDragging) {
        setFromClientX(e.clientX);
      }
    });

    const endDrag = (e) => {
      if (!isDragging) return;
      isDragging = false;
      try { frame.releasePointerCapture(e.pointerId); } catch (_) {}
    };

    frame.addEventListener("pointerup", endDrag);
    frame.addEventListener("pointercancel", endDrag);

    // Subtle keyboard accessibility
    frame.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        targetPct = Math.max(6, targetPct - 5);
        if (!raf) raf = requestAnimationFrame(animate);
      } else if (e.key === "ArrowRight") {
        targetPct = Math.min(94, targetPct + 5);
        if (!raf) raf = requestAnimationFrame(animate);
      }
    });

    updateVisual(currentPct);
  }

  return { init };
})();
