/* ==========================================================================
   CHRONICA — Chiaroscuro Atmospheric Golden Dust Canvas
   Lightweight, GPU-friendly ambient motes drifting across the Hero Rotunda.
   Auto-pauses when off-screen for locked 60/120fps scrolling performance.
   ========================================================================== */

window.CHRONICA_HERO_DUST = (function () {
  "use strict";

  function init() {
    const canvas = document.getElementById("heroDustCanvas");
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = null;
    let isVisible = true;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const PARTICLE_COUNT = 46;
    const particles = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createParticles() {
      particles.length = 0;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.7 + Math.random() * 1.9,
          depth: 0.25 + Math.random() * 0.75,
          vx: (Math.random() - 0.5) * 0.14,
          vy: -0.06 - Math.random() * 0.16,
          phase: Math.random() * Math.PI * 2,
          phaseSpeed: 0.006 + Math.random() * 0.012,
          warmth: Math.random()
        });
      }
    }

    function render() {
      if (!isVisible) {
        rafId = null;
        return;
      }

      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.phase += p.phaseSpeed;

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const px = p.x + pointer.x * p.depth * 18;
        const py = p.y + pointer.y * p.depth * 12;

        // Vertical fade so particles softly dissolve into the obsidian abyss (clamped >= 0 to avoid NaN)
        const normalizedY = Math.max(0, Math.min(1, py / Math.max(1, height)));
        const verticalMask = Math.max(0, 1 - Math.pow(normalizedY, 1.8));
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase));
        const alpha = twinkle * verticalMask * (0.22 + p.depth * 0.42);

        if (alpha <= 0.01) continue;

        const grad = ctx.createRadialGradient(px, py, 0, px, py, p.r * 3.2);
        const coreColor = p.warmth > 0.35 ? "245, 203, 167" : "255, 240, 222";
        grad.addColorStop(0, `rgba(${coreColor}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(212, 163, 115, ${(alpha * 0.35).toFixed(3)})`);
        grad.addColorStop(1, "rgba(212, 163, 115, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    }

    resize();
    createParticles();

    window.addEventListener("resize", () => {
      resize();
      if (particles.length === 0) createParticles();
    }, { passive: true });

    window.addEventListener("pointermove", (e) => {
      if (!isVisible) return;
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        isVisible = entries[0].isIntersecting;
        if (isVisible && !rafId) {
          rafId = requestAnimationFrame(render);
        }
      }, { threshold: 0.02 });
      io.observe(canvas);
    }

    rafId = requestAnimationFrame(render);
  }

  return { init };
})();
