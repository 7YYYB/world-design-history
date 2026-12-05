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
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M24 5C25.2 5 26 7.4 26 11.2V19.2L41.5 28.4V31.4L26 26.8V35.8L31.4 39.6V42L24 39.9L16.6 42V39.6L22 35.8V26.8L6.5 31.4V28.4L22 19.2V11.2C22 7.4 22.8 5 24 5Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>' +
          '<path d="M24 8.5V37.5" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.6" stroke-linecap="round"/>' +
        "</svg>"
    },
    {
      id: "paper_plane",
      label: "纸飞机",
      upright: false,
      weight: 24,
      svg:
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M24 6L39.5 38.5L24 31.2L8.5 38.5L24 6Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>' +
          '<path d="M24 6V31.2M24 31.2L27.5 37.5L24 31.2Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>' +
          '<path d="M24 6L28.5 33.4" stroke="currentColor" stroke-width="0.85" stroke-opacity="0.45"/>' +
        "</svg>"
    },
    {
      id: "balloon",
      label: "热气球",
      upright: true,
      weight: 16,
      svg:
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M24 6C16.2 6 11.2 11.8 11.2 19C11.2 25.5 16.6 30.2 19.8 34H28.2C31.4 30.2 36.8 25.5 36.8 19C36.8 11.8 31.8 6 24 6Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.35"/>' +
          '<path d="M24 6C19.5 10.5 18.5 23.5 21.2 34M24 6C28.5 10.5 29.5 23.5 26.8 34M12.2 19H35.8" stroke="currentColor" stroke-width="0.85" stroke-opacity="0.5"/>' +
          '<path d="M20.5 34L21.2 38M27.5 34L26.8 38" stroke="currentColor" stroke-width="1"/>' +
          '<rect x="20.4" y="38" width="7.2" height="4.5" rx="1.2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.2"/>' +
        "</svg>"
    },
    {
      id: "airship",
      label: "飞艇",
      upright: false,
      weight: 14,
      svg:
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<ellipse cx="24" cy="22" rx="8.6" ry="15.5" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1.35"/>' +
          '<path d="M24 6.5V37.5M18.6 10.5C21.5 16.5 21.5 27.5 18.6 33.5M29.4 10.5C26.5 16.5 26.5 27.5 29.4 33.5" stroke="currentColor" stroke-width="0.8" stroke-opacity="0.48"/>' +
          '<path d="M18.2 32.5L13.5 38.5H19.5M29.8 32.5L34.5 38.5H28.5" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>' +
          '<path d="M24 37.5V41.5" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/>' +
        "</svg>"
    },
    {
      id: "helicopter",
      label: "直升机",
      upright: false,
      weight: 12,
      svg:
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<ellipse cx="24" cy="19.5" rx="5.6" ry="9.2" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.3"/>' +
          '<path d="M24 28.7V40.5M20.2 39.2H27.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>' +
          '<g class="flight-rotor">' +
            '<path d="M9.5 19.5H38.5M24 5V34" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.82"/>' +
            '<circle cx="24" cy="19.5" r="2.1" fill="currentColor"/>' +
          "</g>" +
        "</svg>"
    },
    {
      id: "glider",
      label: "滑翔翼",
      upright: false,
      weight: 12,
      svg:
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M24 9L43 32.5L24 25.5L5 32.5L24 9Z" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>' +
          '<path d="M24 9V34.5M14.5 24.5H33.5" stroke="currentColor" stroke-width="1" stroke-opacity="0.6" stroke-linecap="round"/>' +
        "</svg>"
    },
    {
      id: "rocket",
      label: "航天器",
      upright: false,
      weight: 10,
      longHaulBoost: 36,
      svg:
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M24 5.5C28.4 11.2 29.8 18.6 29.2 31H18.8C18.2 18.6 19.6 11.2 24 5.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>' +
          '<path d="M18.8 25.5L13 33.5L19.5 31.2M29.2 25.5L35 33.5L28.5 31.2" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>' +
          '<circle cx="24" cy="18.2" r="2.3" stroke="currentColor" stroke-width="1.15"/>' +
          '<path d="M21.8 34.5L24 42.5L26.2 34.5" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.72" stroke-linecap="round" stroke-linejoin="round"/>' +
        "</svg>"
    },
    {
      id: "ufo",
      label: "未知飞行器",
      upright: true,
      weight: 3,
      svg:
        '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M16.5 22C16.5 16.8 19.9 13.5 24 13.5C28.1 13.5 31.5 16.8 31.5 22" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.3"/>' +
          '<ellipse cx="24" cy="23.5" rx="15.5" ry="5.2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.35"/>' +
          '<circle cx="16" cy="24" r="1.1" fill="currentColor"/><circle cx="24" cy="25.2" r="1.1" fill="currentColor"/><circle cx="32" cy="24" r="1.1" fill="currentColor"/>' +
          '<path d="M19 30.5L16.5 38.5M29 30.5L31.5 38.5" stroke="currentColor" stroke-width="0.85" stroke-dasharray="2 3" stroke-opacity="0.5"/>' +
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

      // Gentle scale lift at mid-flight (aircraft rises visually higher off the ground)
      var craftScale = 0.88 + 0.34 * arch;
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
