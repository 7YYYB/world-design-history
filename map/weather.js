/* ==========================================================================
   TOPOGRAPHICA II — Real-Time Weather Sync & Atmospheric Map Canvas Renderer
   ========================================================================== */

window.TopoWeather = (function () {
  "use strict";

  var LABELS = {
    clear: "晴朗",
    cloudy: "多云",
    rain: "阵雨",
    snow: "降雪",
    fog: "薄雾",
    storm: "雷暴"
  };

  function mapWmoCode(code) {
    if (code === 0 || code === 1) return { mode: "clear", label: code === 0 ? "晴朗" : "晴间微云" };
    if (code === 2 || code === 3) return { mode: "cloudy", label: code === 2 ? "多云" : "阴天" };
    if (code === 45 || code === 48) return { mode: "fog", label: "薄雾" };
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { mode: "rain", label: code >= 63 ? "中雨" : "微雨" };
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { mode: "snow", label: "降雪" };
    if (code >= 95) return { mode: "storm", label: "雷阵雨" };
    return { mode: "cloudy", label: "多云" };
  }

  function mapWttrDesc(desc) {
    var s = (desc || "").toLowerCase();
    if (s.indexOf("thunder") !== -1 || s.indexOf("storm") !== -1) return { mode: "storm", label: "雷暴" };
    if (s.indexOf("snow") !== -1 || s.indexOf("sleet") !== -1 || s.indexOf("ice") !== -1) return { mode: "snow", label: "降雪" };
    if (s.indexOf("rain") !== -1 || s.indexOf("drizzle") !== -1 || s.indexOf("shower") !== -1) return { mode: "rain", label: "微雨" };
    if (s.indexOf("fog") !== -1 || s.indexOf("mist") !== -1 || s.indexOf("haze") !== -1) return { mode: "fog", label: "薄雾" };
    if (s.indexOf("cloud") !== -1 || s.indexOf("overcast") !== -1) return { mode: "cloudy", label: "多云" };
    return { mode: "clear", label: "晴朗" };
  }

  function getIconSvg(mode) {
    if (mode === "clear") {
      return '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.25"/><path d="M8 1.6V3.1M8 12.9V14.4M1.6 8H3.1M12.9 8H14.4M3.5 3.5L4.6 4.6M11.4 11.4L12.5 12.5M12.5 3.5L11.4 4.6M4.6 11.4L3.5 12.5" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>';
    }
    if (mode === "rain") {
      return '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4.2 10.2H11.8A2.2 2.2 0 0 0 12.2 5.9A3.3 3.3 0 0 0 5.9 5.2A2.5 2.5 0 0 0 4.2 10.2Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M5.5 12.2L4.6 14.3M8.4 12.2L7.5 14.3M11.3 12.2L10.4 14.3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';
    }
    if (mode === "snow") {
      return '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 2V14M2.8 5L13.2 11M13.2 5L2.8 11" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/></svg>';
    }
    if (mode === "fog") {
      return '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M2.2 5.2H13.8M3.4 8.2H12.6M1.8 11.2H14.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>';
    }
    if (mode === "storm") {
      return '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4.2 9.6H11.8A2.2 2.2 0 0 0 12.2 5.4A3.2 3.2 0 0 0 6 4.8A2.4 2.4 0 0 0 4.2 9.6Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M8.7 9.8L6.8 12.3H9L7.4 14.8" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    return '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4.2 11H11.8A2.3 2.3 0 0 0 12.2 6.5A3.4 3.4 0 0 0 5.8 5.8A2.6 2.6 0 0 0 4.2 11Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/></svg>';
  }

  function fetchWithTimeout(url, ms) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, ms);
    return fetch(url, { signal: ctrl.signal }).finally(function () {
      clearTimeout(timer);
    });
  }

  function fetchWeather(lat, lng) {
    var omUrl =
      "https://api.open-meteo.com/v1/forecast?latitude=" +
      encodeURIComponent(lat.toFixed(4)) +
      "&longitude=" +
      encodeURIComponent(lng.toFixed(4)) +
      "&current=temperature_2m,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&timezone=auto";

    return fetchWithTimeout(omUrl, 4500)
      .then(function (r) {
        if (!r.ok) throw new Error("Open-Meteo HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        var cur = data && data.current;
        if (!cur) throw new Error("Missing current weather");
        var mapped = mapWmoCode(Number(cur.weather_code));
        return {
          mode: mapped.mode,
          label: mapped.label,
          temp: Math.round(cur.temperature_2m),
          humidity: Math.round(cur.relative_humidity_2m || 60),
          windSpeed: Math.round(cur.wind_speed_10m || 8),
          windDir: Math.round(cur.wind_direction_10m || 45),
          cloudCover: Math.round(cur.cloud_cover || 25),
          isDay: Boolean(cur.is_day),
          source: "Open-Meteo 实况"
        };
      })
      .catch(function () {
        var wttrUrl = "https://wttr.in/" + lat.toFixed(3) + "," + lng.toFixed(3) + "?format=j1";
        return fetchWithTimeout(wttrUrl, 4000)
          .then(function (r) {
            if (!r.ok) throw new Error("wttr HTTP " + r.status);
            return r.json();
          })
          .then(function (json) {
            var cc = json && json.current_condition && json.current_condition[0];
            if (!cc) throw new Error("Missing wttr condition");
            var desc = cc.weatherDesc && cc.weatherDesc[0] ? cc.weatherDesc[0].value : "Clear";
            var mapped = mapWttrDesc(desc);
            return {
              mode: mapped.mode,
              label: mapped.label,
              temp: Math.round(Number(cc.temp_C || 20)),
              humidity: Math.round(Number(cc.humidity || 60)),
              windSpeed: Math.round(Number(cc.windspeedKmph || 8)),
              windDir: Math.round(Number(cc.winddirDegree || 45)),
              cloudCover: Math.round(Number(cc.cloudcover || 25)),
              isDay: true,
              source: "wttr 实况"
            };
          })
          .catch(function () {
            return {
              mode: "clear",
              label: "晴朗",
              temp: 22,
              humidity: 58,
              windSpeed: 9,
              windDir: 40,
              cloudCover: 20,
              isDay: true,
              source: "本地估算"
            };
          });
      });
  }

  /* ------------------------------------------------------------------------
     Full-Bleed 60fps Atmospheric Weather Canvas
     ------------------------------------------------------------------------ */
  function initCanvas(canvasEl, callbacks) {
    var ctx = canvasEl.getContext("2d");
    var mode = "clear";
    var theme = "dark";
    var windAngle = 0.22;
    var windStrength = 1;
    var width = 0;
    var height = 0;
    var dpr = 1;
    var rafId = null;
    var lastTime = performance.now();

    var particles = [];
    var ripples = [];
    var clouds = [];
    var fogBands = [];
    var lightningAlpha = 0;
    var nextLightningAt = performance.now() + 4500;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvasEl.width = Math.round(width * dpr);
      canvasEl.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedPools();
    }

    function seedPools() {
      particles = [];
      ripples = [];
      clouds = [];
      fogBands = [];

      var count = mode === "storm" ? 165 : mode === "rain" ? 110 : mode === "snow" ? 90 : mode === "clear" ? 28 : 0;
      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          len: 10 + Math.random() * 18,
          speed: (mode === "storm" ? 720 : mode === "rain" ? 560 : mode === "snow" ? 34 : 14) * (0.7 + Math.random() * 0.65),
          r: mode === "snow" ? 1.1 + Math.random() * 2.5 : 1 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.55
        });
      }

      var cloudCount = mode === "cloudy" ? 9 : mode === "storm" ? 5 : 0;
      for (var c = 0; c < cloudCount; c++) {
        clouds.push({
          x: Math.random() * width * 1.4 - width * 0.2,
          y: Math.random() * height,
          rx: Math.max(width, height) * (0.24 + Math.random() * 0.22),
          ry: Math.max(width, height) * (0.14 + Math.random() * 0.14),
          vx: (12 + Math.random() * 14) * Math.max(0.7, windStrength),
          vy: (3 + Math.random() * 5),
          alpha: 0.14 + Math.random() * 0.12
        });
      }

      if (mode === "fog") {
        for (var f = 0; f < 6; f++) {
          fogBands.push({
            x: Math.random() * width,
            y: (f / 5) * height,
            w: width * (0.85 + Math.random() * 0.5),
            h: height * (0.28 + Math.random() * 0.18),
            vx: (f % 2 === 0 ? 1 : -1) * (6 + Math.random() * 8),
            alpha: 0.14 + Math.random() * 0.1
          });
        }
      }
    }

    function setMode(nextMode, params) {
      mode = LABELS[nextMode] ? nextMode : "clear";
      if (params) {
        if (typeof params.windDir === "number") {
          windAngle = (((params.windDir % 180) - 90) / 90) * 0.26;
        }
        if (typeof params.windSpeed === "number") {
          windStrength = Math.max(0.6, Math.min(2.0, params.windSpeed / 14));
        }
      }
      document.documentElement.classList.toggle("weather-fog", mode === "fog");
      nextLightningAt = performance.now() + 2600 + Math.random() * 4500;
      seedPools();
    }

    function setTheme(nextTheme) {
      theme = nextTheme === "light" ? "light" : "dark";
    }

    function drawFrame(now) {
      rafId = requestAnimationFrame(drawFrame);
      if (document.hidden || !width || !height) {
        lastTime = now;
        return;
      }

      var dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      ctx.clearRect(0, 0, width, height);

      var isDark = theme === "dark";
      var inkRgb = isDark ? "238, 240, 244" : "22, 24, 28";

      // Clear mode: subtle sweeping sunlight shaft & drifting golden-white dust motes
      if (mode === "clear") {
        var sweep = Math.sin(now * 0.00022) * 0.08 + 0.52;
        var grad = ctx.createLinearGradient(width * (sweep - 0.3), 0, width * (sweep + 0.35), height);
        grad.addColorStop(0, "rgba(" + inkRgb + ", 0)");
        grad.addColorStop(0.45, "rgba(" + inkRgb + ", " + (isDark ? "0.045" : "0.06") + ")");
        grad.addColorStop(1, "rgba(" + inkRgb + ", 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        for (var i = 0; i < particles.length; i++) {
          var m = particles[i];
          m.x += Math.cos(now * 0.0004 + m.phase) * 9 * dt;
          m.y -= m.speed * dt;
          if (m.y < -12) { m.y = height + 12; m.x = Math.random() * width; }
          if (m.x < -12) m.x = width + 12;
          if (m.x > width + 12) m.x = -12;
          ctx.fillStyle = "rgba(" + inkRgb + ", " + (m.alpha * 0.35).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Cloudy / Storm: soft blurred drifting cloud shadow strata
      if (clouds.length) {
        var shadowRgb = isDark ? "190, 198, 212" : "18, 20, 24";
        for (var c = 0; c < clouds.length; c++) {
          var cl = clouds[c];
          cl.x += cl.vx * dt;
          cl.y += cl.vy * dt;
          if (cl.x - cl.rx > width + 80) cl.x = -cl.rx - 40;
          if (cl.y - cl.ry > height + 80) cl.y = -cl.ry - 40;

          ctx.save();
          ctx.translate(cl.x, cl.y);
          ctx.scale(1, cl.ry / cl.rx);
          var cg = ctx.createRadialGradient(0, 0, cl.rx * 0.1, 0, 0, cl.rx);
          cg.addColorStop(0, "rgba(" + shadowRgb + ", " + (isDark ? cl.alpha * 0.42 : cl.alpha * 0.72).toFixed(3) + ")");
          cg.addColorStop(0.6, "rgba(" + shadowRgb + ", " + (isDark ? cl.alpha * 0.16 : cl.alpha * 0.28).toFixed(3) + ")");
          cg.addColorStop(1, "rgba(" + shadowRgb + ", 0)");
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(0, 0, cl.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Rain & Storm: wind-slanted rain streaks + ground ripple rings
      if (mode === "rain" || mode === "storm") {
        var slant = windAngle * 0.48 + (mode === "storm" ? 0.14 : 0.06);
        ctx.lineCap = "round";
        for (var r = 0; r < particles.length; r++) {
          var drop = particles[r];
          var dx = Math.sin(slant) * drop.speed * dt;
          var dy = Math.cos(slant) * drop.speed * dt;
          drop.x += dx;
          drop.y += dy;

          if (drop.y > height + 20 || drop.x < -40 || drop.x > width + 40) {
            if (ripples.length < (mode === "storm" ? 24 : 16) && Math.random() < 0.25) {
              ripples.push({
                x: Math.random() * width,
                y: Math.random() * height,
                radius: 2,
                maxRadius: 16 + Math.random() * 20,
                alpha: isDark ? 0.42 : 0.34
              });
            }
            drop.x = Math.random() * width;
            drop.y = -20 - Math.random() * 60;
          }

          ctx.strokeStyle = "rgba(" + inkRgb + ", " + (drop.alpha * (isDark ? 0.55 : 0.45)).toFixed(3) + ")";
          ctx.lineWidth = mode === "storm" ? 1.05 : 0.85;
          ctx.beginPath();
          ctx.moveTo(drop.x, drop.y);
          ctx.lineTo(drop.x - Math.sin(slant) * drop.len, drop.y - Math.cos(slant) * drop.len);
          ctx.stroke();
        }

        // Surface rain ripples
        for (var k = ripples.length - 1; k >= 0; k--) {
          var rip = ripples[k];
          rip.radius += 28 * dt;
          rip.alpha -= 0.42 * dt;
          if (rip.alpha <= 0 || rip.radius >= rip.maxRadius) {
            ripples.splice(k, 1);
            continue;
          }
          ctx.strokeStyle = "rgba(" + inkRgb + ", " + rip.alpha.toFixed(3) + ")";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(rip.x, rip.y, rip.radius, rip.radius * 0.82, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Snow: slow swaying layered snow flakes
      if (mode === "snow") {
        for (var s = 0; s < particles.length; s++) {
          var fl = particles[s];
          fl.x += (Math.sin(now * 0.0014 + fl.phase) * 18 + windAngle * 24) * dt;
          fl.y += fl.speed * dt;
          if (fl.y > height + 10) { fl.y = -10; fl.x = Math.random() * width; }
          if (fl.x < -10) fl.x = width + 10;
          if (fl.x > width + 10) fl.x = -10;

          ctx.fillStyle = "rgba(" + inkRgb + ", " + (fl.alpha * (isDark ? 0.82 : 0.65)).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Fog: slow layered atmospheric mist bands
      if (mode === "fog") {
        var fogRgb = isDark ? "216, 220, 228" : "245, 244, 238";
        for (var fb = 0; fb < fogBands.length; fb++) {
          var band = fogBands[fb];
          band.x += band.vx * dt;
          if (band.x > width + band.w * 0.5) band.x = -band.w * 0.5;
          if (band.x < -band.w * 0.5) band.x = width + band.w * 0.5;

          var fg = ctx.createRadialGradient(band.x, band.y, band.w * 0.08, band.x, band.y, band.w * 0.55);
          fg.addColorStop(0, "rgba(" + fogRgb + ", " + band.alpha.toFixed(3) + ")");
          fg.addColorStop(1, "rgba(" + fogRgb + ", 0)");
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, width, height);
        }
      }

      // Storm periodic distant sheet lightning
      if (mode === "storm") {
        if (now >= nextLightningAt) {
          lightningAlpha = isDark ? 0.34 : 0.42;
          nextLightningAt = now + 5200 + Math.random() * 6800;
          if (callbacks && typeof callbacks.onLightning === "function") {
            callbacks.onLightning();
          }
        }
        if (lightningAlpha > 0.005) {
          ctx.fillStyle = "rgba(255, 255, 255, " + lightningAlpha.toFixed(3) + ")";
          ctx.fillRect(0, 0, width, height);
          lightningAlpha *= Math.pow(0.06, dt);
        } else {
          lightningAlpha = 0;
        }
      }
    }

    resize();
    window.addEventListener("resize", resize);
    rafId = requestAnimationFrame(drawFrame);

    return {
      setMode: setMode,
      setTheme: setTheme,
      resize: resize,
      destroy: function () {
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener("resize", resize);
      }
    };
  }

  return {
    LABELS: LABELS,
    getIconSvg: getIconSvg,
    fetchWeather: fetchWeather,
    initCanvas: initCanvas
  };
})();
