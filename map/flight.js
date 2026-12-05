/* ==========================================================================
   TOPOGRAPHICA II — Swiss Minimalist Random Aircraft Great-Circle Flight
   Smooth geodesic arc animation with custom geometric hairline SVG aircraft,
   live countdown distance + total distance micro-telemetry beneath craft,
   and instant tap-to-land skip.
   ========================================================================== */

window.TopoFlight = (function () {
  "use strict";

  var AIRCRAFT_POOL = [
    {
      id: "airliner",
      label: "客机",
      upright: false,
      weight: 28,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-jet" x="-60%" y="-40%" width="220%" height="220%"><feGaussianBlur stdDeviation="0.7 3.2"/></filter>' +
            '<linearGradient id="fl-wake-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity="0.52"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient>' +
          "</defs>" +
          '<g class="flight-motion-trail" filter="url(#fl-mb-jet)">' +
            '<rect x="19.2" y="31" width="2.4" height="22" rx="1.2" fill="url(#fl-wake-g)"/>' +
            '<rect x="34.4" y="31" width="2.4" height="22" rx="1.2" fill="url(#fl-wake-g)"/>' +
          "</g>" +
          '<path d="M28 5C29.7 5 30.8 7.6 30.8 12.2V21.5L47.8 31.6V35.2L30.8 30.2V40.6L37.4 45.2V48.1L28 45.6L18.6 48.1V45.2L25.2 40.6V30.2L8.2 35.2V31.6L25.2 21.5V12.2C25.2 7.6 26.3 5 28 5Z" fill="currentColor"/>' +
          '<path d="M28 5C29.7 5 30.8 7.6 30.8 12.2V21.5L47.8 31.6V35.2L30.8 30.2V40.6L37.4 45.2V48.1L28 45.6V5Z" fill="#000" fill-opacity="0.14"/>' +
          '<rect x="19" y="24.2" width="2.8" height="6.2" rx="1.4" fill="currentColor"/>' +
          '<rect x="34.2" y="24.2" width="2.8" height="6.2" rx="1.4" fill="currentColor"/>' +
        "</svg>"
    },
    {
      id: "paper_plane",
      label: "纸飞机",
      upright: false,
      weight: 24,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-paper" x="-60%" y="-40%" width="220%" height="220%"><feGaussianBlur stdDeviation="0.6 2.8"/></filter>' +
            '<linearGradient id="fl-paper-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity="0.44"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient>' +
          "</defs>" +
          '<g class="flight-motion-trail" filter="url(#fl-mb-paper)">' +
            '<rect x="26.8" y="38" width="2.4" height="19" rx="1.2" fill="url(#fl-paper-w)"/>' +
          "</g>" +
          '<path d="M28 6.5L10 44.5L25.2 37.6L28 6.5Z" fill="currentColor"/>' +
          '<path d="M28 6.5L46 44.5L30.8 37.6L28 6.5Z" fill="currentColor" fill-opacity="0.82"/>' +
          '<path d="M28 6.5L25.2 37.6L28 45.5L30.8 37.6L28 6.5Z" fill="currentColor" fill-opacity="0.54"/>' +
        "</svg>"
    },
    {
      id: "balloon",
      label: "热气球",
      upright: true,
      weight: 16,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-burner" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.1"/></filter>' +
          "</defs>" +
          '<circle class="flight-glow-pulse" cx="28" cy="39.5" r="4.2" fill="#ffc970" opacity="0.68" filter="url(#fl-mb-burner)"/>' +
          '<path d="M28 6.5C18.5 6.5 12.6 13.1 12.6 21.6C12.6 29.2 18.8 34.4 23 39.2H33C37.2 34.4 43.4 29.2 43.4 21.6C43.4 13.1 37.5 6.5 28 6.5Z" fill="currentColor"/>' +
          '<path d="M28 6.5C22.4 11.4 21.6 26.8 24.4 39.2H31.6C34.4 26.8 33.6 11.4 28 6.5Z" fill="#000" fill-opacity="0.16"/>' +
          '<path d="M28 6.5C37.5 6.5 43.4 13.1 43.4 21.6C43.4 29.2 37.2 34.4 33 39.2H28V6.5Z" fill="#000" fill-opacity="0.09"/>' +
          '<rect x="23.4" y="42.4" width="9.2" height="5.8" rx="1.6" fill="currentColor" fill-opacity="0.9"/>' +
          '<path d="M24.6 39.2L25.2 42.4M31.4 39.2L30.8 42.4" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.72"/>' +
        "</svg>"
    },
    {
      id: "airship",
      label: "飞艇",
      upright: false,
      weight: 14,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-blimp" x="-60%" y="-40%" width="220%" height="220%"><feGaussianBlur stdDeviation="0.9 2.6"/></filter>' +
            '<linearGradient id="fl-blimp-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity="0.46"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient>' +
          "</defs>" +
          '<g class="flight-motion-trail" filter="url(#fl-mb-blimp)">' +
            '<rect x="25.8" y="44" width="4.4" height="14" rx="2.2" fill="url(#fl-blimp-w)"/>' +
          "</g>" +
          '<path d="M21 37.5L14.5 44.5H23.2L24.5 39.5Z" fill="currentColor" fill-opacity="0.76"/>' +
          '<path d="M35 37.5L41.5 44.5H32.8L31.5 39.5Z" fill="currentColor" fill-opacity="0.62"/>' +
          '<ellipse cx="28" cy="24.5" rx="10.4" ry="18.2" fill="currentColor"/>' +
          '<path d="M28 6.3A10.4 18.2 0 0 1 28 42.7V6.3Z" fill="#000" fill-opacity="0.16"/>' +
          '<rect x="26.8" y="38.5" width="2.4" height="9.2" rx="1.2" fill="currentColor" fill-opacity="0.88"/>' +
        "</svg>"
    },
    {
      id: "helicopter",
      label: "直升机",
      upright: false,
      weight: 16,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-rotor" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.45"/></filter>' +
            '<filter id="fl-mb-tail" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="1.1"/></filter>' +
          "</defs>" +
          '<!-- Solid sculpted skids & fuselage & tail boom -->' +
          '<rect x="18.4" y="14.5" width="1.9" height="17.5" rx="0.95" fill="currentColor" fill-opacity="0.68"/>' +
          '<rect x="35.7" y="14.5" width="1.9" height="17.5" rx="0.95" fill="currentColor" fill-opacity="0.68"/>' +
          '<rect x="19.5" y="18.5" width="17" height="1.5" rx="0.75" fill="currentColor" fill-opacity="0.56"/>' +
          '<rect x="19.5" y="26.5" width="17" height="1.5" rx="0.75" fill="currentColor" fill-opacity="0.56"/>' +
          '<path d="M28 11C32.4 11 35 15.6 35 21.8C35 26.8 32.8 30.8 30.1 32.6L29.6 46.8C29.6 47.7 28.9 48.4 28 48.4C27.1 48.4 26.4 47.7 26.4 46.8L25.9 32.6C23.2 30.8 21 26.8 21 21.8C21 15.6 23.6 11 28 11Z" fill="currentColor"/>' +
          '<path d="M28 11C32.4 11 35 15.6 35 21.8C35 26.8 32.8 30.8 30.1 32.6L29.6 46.8C29.6 47.7 28.9 48.4 28 48.4V11Z" fill="#000" fill-opacity="0.14"/>' +
          '<path d="M23.5 16.4C24.5 13.7 26.2 12.6 28 12.6C29.8 12.6 31.5 13.7 32.5 16.4C31.1 17.3 29.6 17.7 28 17.7C26.4 17.7 24.9 17.3 23.5 16.4Z" fill="#000" fill-opacity="0.28"/>' +
          '<rect x="21.5" y="42.4" width="13" height="2.6" rx="1.3" fill="currentColor" fill-opacity="0.88"/>' +
          '<ellipse cx="31.8" cy="46.2" rx="1.6" ry="3.8" fill="currentColor" opacity="0.42" filter="url(#fl-mb-tail)"/>' +
          '<!-- High-speed motion-blurred spinning main rotor disc -->' +
          '<circle class="flight-rotor-disc" cx="28" cy="22.5" r="20.5" fill="currentColor" fill-opacity="0.11" filter="url(#fl-mb-rotor)"/>' +
          '<g class="flight-rotor" filter="url(#fl-mb-rotor)">' +
            '<path d="M28 22.5 L21.5 3.6 A20.5 20.5 0 0 1 31.5 2.3 Z" fill="currentColor" fill-opacity="0.62"/>' +
            '<path d="M28 22.5 L34.5 41.4 A20.5 20.5 0 0 1 24.5 42.7 Z" fill="currentColor" fill-opacity="0.62"/>' +
            '<path d="M28 22.5 L46.9 16.0 A20.5 20.5 0 0 1 48.2 26.0 Z" fill="currentColor" fill-opacity="0.46"/>' +
            '<path d="M28 22.5 L9.1 29.0 A20.5 20.5 0 0 1 7.8 19.0 Z" fill="currentColor" fill-opacity="0.46"/>' +
          "</g>" +
          '<circle cx="28" cy="22.5" r="2.7" fill="currentColor"/>' +
          '<circle cx="28" cy="22.5" r="1.2" fill="#000" fill-opacity="0.34"/>' +
        "</svg>"
    },
    {
      id: "glider",
      label: "滑翔翼",
      upright: false,
      weight: 12,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-glide" x="-60%" y="-40%" width="220%" height="220%"><feGaussianBlur stdDeviation="0.55 3.0"/></filter>' +
            '<linearGradient id="fl-glide-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity="0.42"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient>' +
          "</defs>" +
          '<g class="flight-motion-trail" filter="url(#fl-mb-glide)">' +
            '<rect x="7.4" y="34" width="1.8" height="19" rx="0.9" fill="url(#fl-glide-w)"/>' +
            '<rect x="46.8" y="34" width="1.8" height="19" rx="0.9" fill="url(#fl-glide-w)"/>' +
          "</g>" +
          '<path d="M28 11.5L6.5 36.2L28 28.4V11.5Z" fill="currentColor"/>' +
          '<path d="M28 11.5L49.5 36.2L28 28.4V11.5Z" fill="currentColor" fill-opacity="0.80"/>' +
          '<rect x="26.5" y="17.5" width="3" height="23.5" rx="1.5" fill="currentColor" fill-opacity="0.92"/>' +
        "</svg>"
    },
    {
      id: "rocket",
      label: "航天器",
      upright: false,
      weight: 10,
      longHaulBoost: 36,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-flame" x="-80%" y="-40%" width="260%" height="240%"><feGaussianBlur stdDeviation="1.0 3.6"/></filter>' +
            '<linearGradient id="fl-flame-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff4c4"/><stop offset="40%" stop-color="#ffbb52" stop-opacity="0.9"/><stop offset="100%" stop-color="#ff6e3a" stop-opacity="0"/></linearGradient>' +
          "</defs>" +
          '<g class="flight-motion-trail flight-flame-pulse" filter="url(#fl-mb-flame)">' +
            '<path d="M23.5 37H32.5L28 58Z" fill="url(#fl-flame-g)"/>' +
          "</g>" +
          '<path d="M21.8 28.5L14.2 38.2L22.5 35.6Z" fill="currentColor" fill-opacity="0.78"/>' +
          '<path d="M34.2 28.5L41.8 38.2L33.5 35.6Z" fill="currentColor" fill-opacity="0.64"/>' +
          '<path d="M28 5.8C33.2 12.2 34.8 21.4 34 36.8H22C21.2 21.4 22.8 12.2 28 5.8Z" fill="currentColor"/>' +
          '<path d="M28 5.8C33.2 12.2 34.8 21.4 34 36.8H28V5.8Z" fill="#000" fill-opacity="0.15"/>' +
          '<circle cx="28" cy="20.5" r="2.8" fill="#000" fill-opacity="0.34"/>' +
        "</svg>"
    },
    {
      id: "ufo",
      label: "未知飞行器",
      upright: true,
      weight: 4,
      svg:
        '<svg viewBox="0 0 56 56" overflow="visible" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs>' +
            '<filter id="fl-mb-ufo" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.6"/></filter>' +
          "</defs>" +
          '<ellipse class="flight-glow-pulse" cx="28" cy="33.5" rx="13.5" ry="5.5" fill="#7be8ff" opacity="0.46" filter="url(#fl-mb-ufo)"/>' +
          '<path d="M18.8 25.5C18.8 19.2 22.9 15.2 28 15.2C33.1 15.2 37.2 19.2 37.2 25.5H18.8Z" fill="currentColor" fill-opacity="0.72"/>' +
          '<ellipse cx="28" cy="27.2" rx="18.2" ry="6.2" fill="currentColor"/>' +
          '<ellipse cx="28" cy="28.6" rx="15.2" ry="3.8" fill="#000" fill-opacity="0.18"/>' +
          '<circle cx="18.2" cy="27.2" r="1.4" fill="#7be8ff"/><circle cx="28" cy="28.6" r="1.5" fill="#7be8ff"/><circle cx="37.8" cy="27.2" r="1.4" fill="#7be8ff"/>' +
        "</svg>"
    }
  ];

  var activeFlight = null;
  var overlayEl = null;
  var craftEl = null;
  var craftGlyphEl = null;
  var remainEl = null;
  var totalEl = null;

  function toRad(d) { return (d * Math.PI) / 180; }
  function toDeg(r) { return (r * 180) / Math.PI; }

  function haversineMeters(lng1, lat1, lng2, lat2) {
    var R = 6371000;
    var dLat = toRad(lat2 - lat1);
    var dLng = toRad(lng2 - lng1);
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDist(meters) {
    if (meters < 1000) return Math.max(0, Math.round(meters)) + " m";
    if (meters < 10000) return (meters / 1000).toFixed(2) + " km";
    if (meters < 100000) return (meters / 1000).toFixed(1) + " km";
    return Math.round(meters / 1000).toLocaleString("en-US") + " km";
  }

  function lngLatToVec(lng, lat) {
    var phi = toRad(lat);
    var lam = toRad(lng);
    var cp = Math.cos(phi);
    return [cp * Math.cos(lam), cp * Math.sin(lam), Math.sin(phi)];
  }

  function vecToLngLat(v) {
    var hyp = Math.hypot(v[0], v[1]);
    return [toDeg(Math.atan2(v[1], v[0])), toDeg(Math.atan2(v[2], hyp))];
  }

  function sampleGreatCircle(fromLngLat, toLngLat, segments) {
    var v0 = lngLatToVec(fromLngLat[0], fromLngLat[1]);
    var v1 = lngLatToVec(toLngLat[0], toLngLat[1]);
    var dot = Math.max(-1, Math.min(1, v0[0] * v1[0] + v0[1] * v1[1] + v0[2] * v1[2]));
    var omega = Math.acos(dot);
    var pts = [];

    if (omega < 0.0001) {
      for (var i = 0; i <= segments; i++) {
        var f = i / segments;
        pts.push([
          fromLngLat[0] + (toLngLat[0] - fromLngLat[0]) * f,
          fromLngLat[1] + (toLngLat[1] - fromLngLat[1]) * f
        ]);
      }
      return pts;
    }

    // Handle exact antipode gracefully by nudging perpendicular axis
    if (Math.PI - omega < 0.002) {
      var midLng = (fromLngLat[0] + 90) % 180;
      return sampleGreatCircle(fromLngLat, [midLng, 15], Math.floor(segments / 2))
        .concat(sampleGreatCircle([midLng, 15], toLngLat, Math.ceil(segments / 2)).slice(1));
    }

    var sinO = Math.sin(omega);
    for (var s = 0; s <= segments; s++) {
      var t = s / segments;
      var w0 = Math.sin((1 - t) * omega) / sinO;
      var w1 = Math.sin(t * omega) / sinO;
      pts.push(vecToLngLat([
        w0 * v0[0] + w1 * v1[0],
        w0 * v0[1] + w1 * v1[1],
        w0 * v0[2] + w1 * v1[2]
      ]));
    }
    return pts;
  }

  function splitAntimeridian(coords) {
    var lines = [];
    var cur = [];
    for (var i = 0; i < coords.length; i++) {
      if (cur.length && Math.abs(coords[i][0] - cur[cur.length - 1][0]) > 180) {
        lines.push(cur);
        cur = [];
      }
      cur.push(coords[i]);
    }
    if (cur.length >= 2) lines.push(cur);
    return lines;
  }

  function pickRandomAircraft(distMeters) {
    var totalW = 0;
    var weights = AIRCRAFT_POOL.map(function (a) {
      var w = a.weight + (distMeters > 2500000 && a.longHaulBoost ? a.longHaulBoost : 0);
      totalW += w;
      return w;
    });
    var r = Math.random() * totalW;
    for (var i = 0; i < AIRCRAFT_POOL.length; i++) {
      r -= weights[i];
      if (r <= 0) return AIRCRAFT_POOL[i];
    }
    return AIRCRAFT_POOL[0];
  }

  function ensureOverlayDom() {
    if (overlayEl) return;
    overlayEl = document.createElement("div");
    overlayEl.className = "flight-overlay";
    overlayEl.hidden = true;
    overlayEl.innerHTML =
      '<div class="flight-craft-wrap" id="flightCraftWrap">' +
        '<div class="flight-craft-glyph" id="flightCraftGlyph"></div>' +
        '<div class="flight-craft-hud">' +
          '<span class="flight-remain" id="flightRemain"></span>' +
          '<span class="flight-total" id="flightTotal"></span>' +
        "</div>" +
      "</div>" +
      '<button class="flight-skip-pill" id="flightSkipBtn" type="button">轻点直接着陆</button>';
    document.body.appendChild(overlayEl);

    craftEl = document.getElementById("flightCraftWrap");
    craftGlyphEl = document.getElementById("flightCraftGlyph");
    remainEl = document.getElementById("flightRemain");
    totalEl = document.getElementById("flightTotal");

    var skipBtn = document.getElementById("flightSkipBtn");
    if (skipBtn) {
      skipBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        landImmediately();
      });
    }
    overlayEl.addEventListener("pointerdown", function (e) {
      if (e.target === overlayEl) {
        landImmediately();
      }
    });
  }

  function ensureMapArcLayers(map, theme) {
    if (!map) return;
    var isDark = theme !== "light";
    var baseColor = isDark ? "rgba(235, 240, 248, 0.28)" : "rgba(24, 28, 36, 0.26)";
    var wakeColor = isDark ? "rgba(255, 224, 152, 0.88)" : "rgba(20, 24, 32, 0.78)";

    if (!map.getSource("flight-arc-src")) {
      map.addSource("flight-arc-src", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
      map.addLayer({
        id: "flight-arc-base",
        type: "line",
        source: "flight-arc-src",
        filter: ["==", ["get", "kind"], "base"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": baseColor,
          "line-width": 1.35,
          "line-dasharray": [3, 4]
        }
      });
      map.addLayer({
        id: "flight-arc-wake",
        type: "line",
        source: "flight-arc-src",
        filter: ["==", ["get", "kind"], "wake"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": wakeColor,
          "line-width": 2.0
        }
      });
    } else {
      if (map.getLayer("flight-arc-base")) map.setPaintProperty("flight-arc-base", "line-color", baseColor);
      if (map.getLayer("flight-arc-wake")) map.setPaintProperty("flight-arc-wake", "line-color", wakeColor);
    }
  }

  function updateArcSource(map, fullCoords, progressIdx) {
    if (!map || !map.getSource("flight-arc-src")) return;
    var features = [];
    splitAntimeridian(fullCoords).forEach(function (seg) {
      features.push({ type: "Feature", properties: { kind: "base" }, geometry: { type: "LineString", coordinates: seg } });
    });
    if (progressIdx >= 1) {
      splitAntimeridian(fullCoords.slice(0, progressIdx + 1)).forEach(function (seg) {
        features.push({ type: "Feature", properties: { kind: "wake" }, geometry: { type: "LineString", coordinates: seg } });
      });
    }
    map.getSource("flight-arc-src").setData({ type: "FeatureCollection", features: features });
  }

  function clearFlightVisuals(map) {
    if (overlayEl) {
      overlayEl.classList.remove("is-flying");
      overlayEl.hidden = true;
    }
    if (map && map.getSource("flight-arc-src")) {
      map.getSource("flight-arc-src").setData({ type: "FeatureCollection", features: [] });
    }
  }

  function landImmediately() {
    if (!activeFlight) return;
    var f = activeFlight;
    activeFlight = null;
    cancelAnimationFrame(f.rafId);
    clearFlightVisuals(f.map);
    f.map.easeTo({
      center: f.to,
      zoom: f.endZoom,
      pitch: f.endPitch,
      bearing: f.endBearing,
      duration: 420,
      essential: true
    });
    if (typeof f.onArrive === "function") {
      setTimeout(f.onArrive, 440);
    }
  }

  function cancel() {
    if (!activeFlight) return;
    var f = activeFlight;
    activeFlight = null;
    cancelAnimationFrame(f.rafId);
    clearFlightVisuals(f.map);
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  /**
   * Launch a minimalist aircraft flight from `opts.from` to `opts.to`
   * opts: { map, from: [lng, lat], to: [lng, lat], endZoom, endPitch, endBearing, theme, onArrive }
   */
  function fly(opts) {
    var map = opts && opts.map;
    if (!map || !opts.to) return;

    cancel();

    var curCenter = map.getCenter();
    var from = opts.from && typeof opts.from[0] === "number" ? opts.from : [curCenter.lng, curCenter.lat];
    var to = opts.to;
    var distMeters = haversineMeters(from[0], from[1], to[0], to[1]);

    var endZoom = typeof opts.endZoom === "number" ? opts.endZoom : 15.2;
    var endPitch = typeof opts.endPitch === "number" ? opts.endPitch : 0;
    var endBearing = typeof opts.endBearing === "number" ? opts.endBearing : 0;

    // Very short hops (< 350m) just ease directly without launching an aircraft
    if (distMeters < 350) {
      map.flyTo({
        center: to,
        zoom: endZoom,
        pitch: endPitch,
        bearing: endBearing,
        duration: 820,
        essential: true
      });
      if (typeof opts.onArrive === "function") {
        setTimeout(opts.onArrive, 840);
      }
      return;
    }

    ensureOverlayDom();
    ensureMapArcLayers(map, opts.theme || "dark");

    var craft = pickRandomAircraft(distMeters);
    var startZoom = map.getZoom();
    var startPitch = map.getPitch();
    var startBearing = map.getBearing();

    // Scale cruise altitude & duration naturally with real Earth distance
    var cruiseZoom =
      distMeters > 8000000 ? 2.4 :
      distMeters > 3000000 ? 3.5 :
      distMeters > 1000000 ? 4.8 :
      distMeters > 300000 ? 6.6 :
      distMeters > 60000 ? 9.0 :
      distMeters > 10000 ? 11.4 : 13.0;
    cruiseZoom = Math.min(cruiseZoom, startZoom - 0.8, endZoom - 0.8);

    var durationMs = Math.max(2100, Math.min(4400, 1850 + Math.log10(Math.max(1000, distMeters)) * 520));
    var samples = 96;
    var arcPts = sampleGreatCircle(from, to, samples);
    var totalStr = "总距 " + formatDist(distMeters);
    var destTag = opts.destLabel ? (" → " + String(opts.destLabel).slice(0, 18)) : "";

    craftGlyphEl.innerHTML = craft.svg;
    craftEl.setAttribute("data-craft", craft.id);
    if (totalEl) totalEl.textContent = craft.label + destTag + "  " + totalStr;
    if (remainEl) remainEl.textContent = "距你 " + formatDist(distMeters);

    overlayEl.hidden = false;
    void overlayEl.offsetWidth;
    overlayEl.classList.add("is-flying");

    var t0 = performance.now();
    var flightState = {
      map: map,
      to: to,
      endZoom: endZoom,
      endPitch: endPitch,
      endBearing: endBearing,
      onArrive: opts.onArrive,
      rafId: null
    };
    activeFlight = flightState;

    function frame(now) {
      if (activeFlight !== flightState) return;
      var rawT = Math.max(0, Math.min(1, (now - t0) / durationMs));
      var eased = easeInOutCubic(rawT);

      // Interpolate position along sampled great-circle path
      var exactIdx = Math.max(0, Math.min(samples, eased * samples));
      var idx0 = Math.max(0, Math.min(samples - 1, Math.floor(exactIdx)));
      var frac = Math.max(0, Math.min(1, exactIdx - idx0));
      var p0 = arcPts[idx0] || from;
      var p1 = arcPts[Math.min(samples, idx0 + 1)] || to;
      var curLng = p0[0] + (p1[0] - p0[0]) * frac;
      var curLat = p0[1] + (p1[1] - p0[1]) * frac;

      // Parabolic cruise altitude curve (lift -> cruise -> gentle landing approach)
      var arch = Math.sin(rawT * Math.PI);
      var baseZoom = startZoom + (endZoom - startZoom) * eased;
      var curZoom = baseZoom - (baseZoom - cruiseZoom) * Math.pow(arch, 0.85);
      var curPitch = startPitch + (endPitch - startPitch) * eased;
      var curBearing = startBearing + (endBearing - startBearing) * eased;

      map.jumpTo({
        center: [curLng, curLat],
        zoom: curZoom,
        pitch: curPitch,
        bearing: curBearing
      });

      updateArcSource(map, arcPts, Math.max(1, Math.round(exactIdx)));

      // Project craft screen coordinates & screen-space heading angle
      var scrNow = map.project([curLng, curLat]);
      var lookIdx = Math.min(samples, idx0 + 2);
      var scrNext = map.project(arcPts[lookIdx]);
      var dx = scrNext.x - scrNow.x;
      var dy = scrNext.y - scrNow.y;
      var angleDeg = 0;
      if (!craft.upright && (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05)) {
        angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      } else if (craft.upright) {
        angleDeg = Math.sin(now * 0.004) * 5;
      }

      // Gentle scale lift & dynamic cruise speed variable for motion-blur intensity + floating shadow
      var craftScale = 0.88 + 0.34 * arch;
      craftEl.style.setProperty("--flight-speed", arch.toFixed(3));
      craftEl.style.transform =
        "translate3d(" + scrNow.x.toFixed(1) + "px," + scrNow.y.toFixed(1) + "px,0)";
      craftGlyphEl.style.transform =
        "rotate(" + angleDeg.toFixed(1) + "deg) scale(" + craftScale.toFixed(3) + ")";

      var remainMeters = distMeters * (1 - eased);
      if (remainEl) {
        if (remainMeters < 15) remainEl.textContent = "已抵达";
        else if (rawT > 0.88) remainEl.textContent = "正在降落 " + formatDist(remainMeters);
        else remainEl.textContent = "距你 " + formatDist(remainMeters);
      }

      if (rawT < 1) {
        flightState.rafId = requestAnimationFrame(frame);
      } else {
        activeFlight = null;
        setTimeout(function () {
          clearFlightVisuals(map);
          if (typeof opts.onArrive === "function") opts.onArrive();
        }, 280);
      }
    }

    flightState.rafId = requestAnimationFrame(frame);
  }

  return {
    fly: fly,
    cancel: cancel,
    landImmediately: landImmediately,
    isFlying: function () { return Boolean(activeFlight); }
  };
})();
