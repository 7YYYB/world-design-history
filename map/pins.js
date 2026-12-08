/* ==========================================================================
   TOPOGRAPHICA II — Community Photo Pins, 3D Zoom & Flip Collector Card,
   Auto Browser WebP Compression, Username/Password Auth, IP-Tagged Comments,
   Community Vote Retention & /op Admin Integration
   ========================================================================== */

window.TopoPins = (function () {
  "use strict";

  var ctx = {
    map: null,
    getCenter: null,
    getPlaceName: null,
    getUserLocation: null,
    getTheme: null,
    is3D: null,
    showToast: null,
    flyToTarget: null
  };

  var state = {
    user: null,
    isAdmin: false,
    ipDisplay: "",
    visitorGeo: null,
    pins: [],
    globalPins: [],
    pinMap: {},
    markers: [],
    constellationBound: false,
    fetchTimer: null,
    activeCard: null, // { kind: 'pin'|'nature', pin?, photo?, comments: [], flipped: false }
    selectedFile: null,
    compressedMain: null,
    compressedThumb: null,
    retentionMode: "24h",
    pendingAttachAfterAuth: false
  };

  // Interactive 3D Lightbox Zoom + Parallax + Horizontal Drag-Flip Physics
  var lb = {
    open: false,
    isTextOnly: false,
    flipped: false,
    zoom: 1,
    panX: 0,
    panY: 0,
    curRX: 0,
    curRY: 0,
    targetRX: 0,
    targetRY: 0,
    dragFlipDeg: 0,
    isDraggingCard: false,
    isPanningImg: false,
    dragStartX: 0,
    dragStartY: 0,
    panStartX: 0,
    panStartY: 0,
    lastDragTime: 0,
    lastDragX: 0,
    dragVelocityX: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    lastTapAt: 0,
    glareX: 50,
    glareY: 50,
    rafId: null,
    openTimer: null,
    closeTimer: null,
    lastTriggerEl: null
  };

  var els = {};

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatCoords(lng, lat) {
    return Math.abs(lat).toFixed(4) + "°" + (lat >= 0 ? "N" : "S") + " " +
      Math.abs(lng).toFixed(4) + "°" + (lng >= 0 ? "E" : "W");
  }

  function formatRelativeTime(ts) {
    var diff = Math.max(0, Date.now() - Number(ts || 0));
    var min = Math.floor(diff / 60000);
    if (min < 1) return "刚刚";
    if (min < 60) return min + "m";
    var hr = Math.floor(min / 60);
    if (hr < 24) return hr + "h";
    return Math.floor(hr / 24) + "d";
  }

  function formatRemainingBadge(pin) {
    if (!pin || pin.isTextOnly || pin.photoStatus === "text_only") return "";
    if (pin.photoStatus !== "active") {
      if (pin.photoStatus === "expired_votes") return "评议隐去";
      if (pin.photoStatus === "expired_no_likes") return "12h 消散";
      if (pin.photoStatus === "removed_admin") return "已隐藏";
      return "已到期";
    }
    if (pin.retentionMode === "infinite") {
      var ratio = typeof pin.approvalRatio === "number" ? " " + pin.approvalRatio + "%" : "";
      return "∞" + ratio;
    }
    if (pin.expiresAt) {
      var remMs = Math.max(0, pin.expiresAt - Date.now());
      var remMin = Math.ceil(remMs / 60000);
      if (remMin < 60) return remMin + "m";
      return Math.ceil(remMin / 60) + "h";
    }
    return pin.retentionMode || "";
  }

  function toast(msg, ms) {
    if (ctx.showToast) ctx.showToast(msg, ms || 2400);
  }

  function apiFetch(url, opts) {
    var options = Object.assign({ credentials: "same-origin" }, opts || {});
    return fetch(url, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        return { ok: r.ok, status: r.status, data: data };
      });
    });
  }

  /* ------------------------------------------------------------------------
     Browser-Side Automatic Dual Image Compression (<= 1MB WebP + ~50KB Thumb)
     ------------------------------------------------------------------------ */
  function canvasToBlob(canvas, mime, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b); }, mime, quality);
    });
  }

  function loadImageFromFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("无法解析该图片文件"));
      };
      img.src = url;
    });
  }

  function compressImageDual(file) {
    return loadImageFromFile(file).then(function (img) {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;

      // 1. High-res main display image (max edge 2048px, adaptive WebP <= 980KB)
      var maxEdge = 2048;
      var scale = Math.min(1, maxEdge / Math.max(w, h));
      var tw = Math.max(1, Math.round(w * scale));
      var th = Math.max(1, Math.round(h * scale));

      var mainCanvas = document.createElement("canvas");
      mainCanvas.width = tw;
      mainCanvas.height = th;
      var mctx = mainCanvas.getContext("2d");
      mctx.drawImage(img, 0, 0, tw, th);

      // 2. Fast crisp thumbnail (max edge 360px)
      var thumbScale = Math.min(1, 360 / Math.max(w, h));
      var thumbCanvas = document.createElement("canvas");
      thumbCanvas.width = Math.max(1, Math.round(w * thumbScale));
      thumbCanvas.height = Math.max(1, Math.round(h * thumbScale));
      thumbCanvas.getContext("2d").drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);

      var targetBytes = 980 * 1024;
      var qualities = [0.88, 0.82, 0.74, 0.66, 0.56, 0.46];

      function tryEncode(mime, idx) {
        if (idx >= qualities.length) {
          // Downscale slightly if still above 1MB (rare ultra-dense PNG/noise)
          var c2 = document.createElement("canvas");
          c2.width = Math.round(tw * 0.72);
          c2.height = Math.round(th * 0.72);
          c2.getContext("2d").drawImage(mainCanvas, 0, 0, c2.width, c2.height);
          return canvasToBlob(c2, mime, 0.72);
        }
        return canvasToBlob(mainCanvas, mime, qualities[idx]).then(function (blob) {
          if (!blob) return tryEncode("image/jpeg", idx);
          if (blob.size <= targetBytes) return blob;
          return tryEncode(mime, idx + 1);
        });
      }

      return Promise.all([
        tryEncode("image/webp", 0),
        canvasToBlob(thumbCanvas, "image/webp", 0.76).then(function (tb) {
          return tb || canvasToBlob(thumbCanvas, "image/jpeg", 0.74);
        })
      ]).then(function (pair) {
        return { main: pair[0], thumb: pair[1], width: tw, height: th };
      });
    });
  }

  /* ------------------------------------------------------------------------
     Session & /op Admin State
     ------------------------------------------------------------------------ */
  function syncAdminBadge() {
    if (!els.opConsolePill) return;
    els.opConsolePill.hidden = !state.isAdmin;
  }

  function refreshSession() {
    return apiFetch("/api/auth/me").then(function (res) {
      if (res.ok && res.data) {
        state.user = res.data.user || null;
        state.isAdmin = Boolean(res.data.isAdmin);
        state.ipDisplay = res.data.ipDisplay || "";
        if (res.data.geo && typeof res.data.geo.lat === "number" && typeof res.data.geo.lng === "number") {
          state.visitorGeo = res.data.geo;
        }
        syncAdminBadge();
      }
      return state;
    }).catch(function () { return state; });
  }

  function handleOpCommand(argText) {
    var arg = String(argText || "").trim();
    if (!arg) {
      if (state.isAdmin) {
        window.open("./admin/", "_blank", "noopener");
      } else {
        toast("用法：/op <口令> 开启管理模式", 2400);
      }
      return;
    }
    if (arg.toLowerCase() === "off" || arg.toLowerCase() === "logout") {
      apiFetch("/api/admin/logout", { method: "POST" }).then(function () {
        state.isAdmin = false;
        syncAdminBadge();
        if (lb.open) renderLightboxBack();
        toast("已退出管理员 OP 模式", 2000);
      });
      return;
    }
    if (arg.toLowerCase() === "list" || arg.toLowerCase() === "panel") {
      window.open("./admin/", "_blank", "noopener");
      return;
    }

    apiFetch("/api/admin/op", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: arg })
    }).then(function (res) {
      if (!res.ok) {
        toast(res.data.error || "管理员口令校验失败", 2400);
        return;
      }
      state.isAdmin = true;
      syncAdminBadge();
      if (lb.open) renderLightboxBack();
      toast("OP 权限已激活，可点击左下角进入检阅后台", 3000);
    });
  }

  /* ------------------------------------------------------------------------
     Viewport User Photo Pins Loader & Minimalist Luminous Map Markers
     ------------------------------------------------------------------------ */
  function clearPinMarkers() {
    state.markers.forEach(function (m) { m.marker.remove(); });
    state.markers = [];
  }

  function formatNoteSnippet(text, maxUnits, cutUnits) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return "坐标笔记";
    var chars = Array.from(clean);
    var total = 0;
    for (var i = 0; i < chars.length; i++) {
      var cp = chars[i].codePointAt(0);
      total += cp > 0x2e7f ? 1 : (cp <= 0x00ff ? 0.56 : 0.85);
    }
    if (total <= (maxUnits || 8.5)) return clean;
    var acc = 0;
    var out = "";
    var limit = cutUnits || 7.0;
    for (var j = 0; j < chars.length; j++) {
      var c = chars[j];
      var w = c.codePointAt(0) > 0x2e7f ? 1 : (c.codePointAt(0) <= 0x00ff ? 0.56 : 0.85);
      if (acc + w > limit) break;
      out += c;
      acc += w;
    }
    return out.replace(/[\s，,。\.、；;：:！!？?…]+$/, "") + "……";
  }

  function renderPinMarkers() {
    if (!ctx.map) return;
    clearPinMarkers();

    state.pins.forEach(function (pin) {
      var isActive = pin.photoStatus === "active" && pin.thumbUrl;
      var isTextOnly = pin.isTextOnly || pin.photoStatus === "text_only";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "user-pin-marker" + (isActive ? " is-photo" : isTextOnly ? " is-note" : " is-memory");
      var authorLabel = pin.authorName ? ("@" + pin.authorName) : pin.authorIpDisplay;
      btn.title = pin.caption || pin.placeLabel || authorLabel;
      btn.setAttribute("aria-label", btn.title);

      if (isActive) {
        btn.innerHTML =
          '<span class="user-pin-frame">' +
            '<img src="' + esc(pin.thumbUrl) + '" alt="" loading="lazy" />' +
          "</span>";
      } else if (isTextOnly) {
        var snippet = formatNoteSnippet(pin.caption, 8.5, 7.0);
        btn.innerHTML =
          '<span class="user-pin-note-pill">' +
            '<span class="user-pin-note-dot"></span>' +
            '<span class="user-pin-note-text">' + esc(snippet) + "</span>" +
          "</span>";
      } else {
        btn.innerHTML = '<span class="user-pin-memory-dot"></span>';
      }

      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        openPinById(pin.id, btn, false);
      });

      var mk = new maplibregl.Marker({ element: btn, anchor: "center" })
        .setLngLat([pin.lng, pin.lat])
        .addTo(ctx.map);
      state.markers.push({ id: pin.id, marker: mk, el: btn });
    });
  }

  function buildConstellationGeoJson() {
    return {
      type: "FeatureCollection",
      features: state.globalPins.map(function (p) {
        return {
          type: "Feature",
          properties: {
            id: p.id,
            label: p.placeLabel || p.caption || (p.authorName ? "@" + p.authorName : p.authorIpDisplay),
            hasPhoto: p.photoStatus === "active" && p.thumbUrl ? 1 : 0
          },
          geometry: {
            type: "Point",
            coordinates: [p.lng, p.lat]
          }
        };
      })
    };
  }

  function syncConstellationTheme() {
    if (!ctx.map) return;
    var isDark = !ctx.getTheme || ctx.getTheme() !== "light";
    if (ctx.map.getLayer("community-constellation-halo")) {
      ctx.map.setPaintProperty("community-constellation-halo", "circle-color", isDark ? "#ffd078" : "#c7852b");
      ctx.map.setPaintProperty("community-constellation-halo", "circle-opacity", isDark ? 0.32 : 0.22);
    }
    if (ctx.map.getLayer("community-constellation-core")) {
      ctx.map.setPaintProperty("community-constellation-core", "circle-color", isDark ? "#fff4d6" : "#9c5e12");
      ctx.map.setPaintProperty("community-constellation-core", "circle-stroke-color", isDark ? "rgba(255, 208, 120, 0.72)" : "rgba(255, 250, 240, 0.92)");
    }
  }

  function ensureConstellationLayers() {
    if (!ctx.map) return;
    var data = buildConstellationGeoJson();
    if (!ctx.map.getSource("community-constellation-src")) {
      try {
        ctx.map.addSource("community-constellation-src", { type: "geojson", data: data });
        var beforeId = ctx.map.getLayer("place-labels") ? "place-labels" : undefined;
        ctx.map.addLayer({
          id: "community-constellation-halo",
          type: "circle",
          source: "community-constellation-src",
          maxzoom: 12.2,
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 9, 6, 14, 11, 20],
            "circle-color": "#ffd078",
            "circle-blur": 0.95,
            "circle-opacity": 0.32
          }
        }, beforeId);
        ctx.map.addLayer({
          id: "community-constellation-core",
          type: "circle",
          source: "community-constellation-src",
          maxzoom: 12.2,
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 3.2, 7, 4.4, 11, 5.4],
            "circle-color": "#fff4d6",
            "circle-stroke-width": 1.3,
            "circle-stroke-color": "rgba(255, 208, 120, 0.72)"
          }
        }, beforeId);
      } catch (_) {}
    } else {
      ctx.map.getSource("community-constellation-src").setData(data);
    }
    syncConstellationTheme();

    if (!state.constellationBound) {
      state.constellationBound = true;
      ctx.map.on("mouseenter", "community-constellation-core", function () {
        ctx.map.getCanvas().style.cursor = "pointer";
      });
      ctx.map.on("mouseleave", "community-constellation-core", function () {
        ctx.map.getCanvas().style.cursor = "";
      });
      ctx.map.on("click", "community-constellation-core", function (e) {
        var feat = e && e.features && e.features[0];
        if (!feat || !feat.properties || !feat.properties.id) return;
        openPinById(feat.properties.id, null, true);
      });
    }
  }

  function loadGlobalConstellations() {
    apiFetch("/api/pins?limit=80").then(function (res) {
      if (!res.ok || !res.data || !Array.isArray(res.data.pins)) return;
      state.globalPins = res.data.pins;
      ensureConstellationLayers();
    }).catch(function () {});
  }

  function loadPinsInViewport() {
    if (!ctx.map) return;
    // At global/macro zoom (< 10.6), show clean luminous amber star constellations instead of cluttered DOM thumbnails
    if (ctx.map.getZoom() < 10.6) {
      clearPinMarkers();
      ensureConstellationLayers();
      return;
    }
    var b = ctx.map.getBounds();
    if (!b) return;
    var url =
      "/api/pins?minLng=" + b.getWest().toFixed(4) +
      "&maxLng=" + b.getEast().toFixed(4) +
      "&minLat=" + b.getSouth().toFixed(4) +
      "&maxLat=" + b.getNorth().toFixed(4) +
      "&limit=55";

    apiFetch(url).then(function (res) {
      if (!res.ok || !res.data || !Array.isArray(res.data.pins)) return;
      state.pins = res.data.pins;
      state.pinMap = {};
      state.pins.forEach(function (p) { state.pinMap[p.id] = p; });
      renderPinMarkers();
    }).catch(function () {});
  }

  function scheduleViewportReload() {
    clearTimeout(state.fetchTimer);
    state.fetchTimer = setTimeout(loadPinsInViewport, 360);
  }

  function openPinById(pinId, triggerEl, flyFirst, isSharedArrival) {
    apiFetch("/api/pins/" + encodeURIComponent(pinId)).then(function (res) {
      if (!res.ok || !res.data || !res.data.pin) {
        toast((res.data && res.data.error) || "该坐标照片不存在或已被移除", 2600);
        return;
      }
      var pin = res.data.pin;
      var comments = res.data.comments || [];
      state.pinMap[pin.id] = pin;
      if (!state.pins.some(function (x) { return x.id === pin.id; })) {
        state.pins.unshift(pin);
        if (ctx.map && ctx.map.getZoom() >= 10.6) renderPinMarkers();
      }

      if (flyFirst && ctx.flyToTarget) {
        var userLoc = ctx.getUserLocation ? ctx.getUserLocation() : null;
        var origin = userLoc || (state.visitorGeo && typeof state.visitorGeo.lng === "number" ? state.visitorGeo : null);
        if (isSharedArrival && origin && ctx.map) {
          // Position briefly at visitor's own city so the shared-link flight departs dramatically from home
          ctx.map.jumpTo({ center: [origin.lng, origin.lat], zoom: 9.8, pitch: 0, bearing: 0 });
          var fromLabel = (state.visitorGeo && state.visitorGeo.region) ? state.visitorGeo.region : "当前所在城市";
          toast("正从 " + fromLabel + " 起飞前往分享坐标...", 2600);
        }
        ctx.flyToTarget({
          lng: pin.lng,
          lat: pin.lat,
          label: pin.placeLabel || (pin.authorName ? "@" + pin.authorName : pin.authorIpDisplay),
          zoom: 15.8,
          fromCoord: isSharedArrival && origin ? [origin.lng, origin.lat] : null,
          fromUserLocation: !isSharedArrival,
          onArrive: function () {
            openLightbox({ kind: "pin", pin: pin, comments: comments }, null);
          }
        });
      } else {
        openLightbox({ kind: "pin", pin: pin, comments: comments }, triggerEl || null);
      }
    }).catch(function () {
      toast("加载坐标卡片失败", 2200);
    });
  }

  /* ------------------------------------------------------------------------
     3D Zoomable & Drag-Flippable Instagram-Style Collector Card Lightbox
     ------------------------------------------------------------------------ */
  function clampPan() {
    if (lb.zoom <= 1.01) {
      lb.panX = 0;
      lb.panY = 0;
      return;
    }
    var frame = els.lightboxFrame;
    if (!frame) return;
    var maxX = (frame.clientWidth * (lb.zoom - 1)) / 2;
    var maxY = (frame.clientHeight * (lb.zoom - 1)) / 2;
    lb.panX = Math.max(-maxX, Math.min(maxX, lb.panX));
    lb.panY = Math.max(-maxY, Math.min(maxY, lb.panY));
  }

  function applyImgZoomTransform() {
    if (!els.lightboxImg) return;
    clampPan();
    els.lightboxImg.style.transform =
      "translate3d(" + lb.panX.toFixed(1) + "px," + lb.panY.toFixed(1) + "px,0) scale(" + lb.zoom.toFixed(3) + ")";
    if (els.lightboxFrame) {
      els.lightboxFrame.classList.toggle("is-zoomed", lb.zoom > 1.02);
    }
  }

  function resetImgZoom() {
    lb.zoom = 1;
    lb.panX = 0;
    lb.panY = 0;
    applyImgZoomTransform();
  }

  function wakeFromSettledBack() {
    if (!els.lightboxCard || !els.lightboxFlipper) return;
    if (els.lightboxCard.classList.contains("is-back-settled")) {
      els.lightboxCard.classList.remove("is-back-settled");
      els.lightboxCard.classList.add("is-3d-active");
      els.lightboxFlipper.style.transform = "rotateX(0deg) rotateY(180deg)";
      void els.lightboxFlipper.offsetWidth;
    }
  }

  function setFlipped(nextFlipped) {
    if (lb.isTextOnly) return;
    wakeFromSettledBack();
    lb.flipped = Boolean(nextFlipped);
    lb.dragFlipDeg = 0;
    lb.targetRX = 0;
    lb.targetRY = 0;
    if (lb.flipped) resetImgZoom();
    if (els.lightboxCard) {
      els.lightboxCard.classList.toggle("is-flipped", lb.flipped);
      els.lightboxCard.classList.add("is-3d-active");
    }
    startLightboxLoop();
  }

  function startLightboxLoop() {
    if (!lb.open || lb.isTextOnly) return;
    cancelAnimationFrame(lb.rafId);
    lb.rafId = null;

    function tick() {
      if (!lb.open || lb.isTextOnly) {
        lb.rafId = null;
        return;
      }

      // Only apply 3D hover tilt on the front photo face; keep the comment back face dead flat & crisp
      var allowTilt = !lb.flipped && lb.zoom <= 1.02 && !lb.isDraggingCard;
      var baseFlip = lb.flipped ? 180 : 0;
      var desiredY = baseFlip + lb.dragFlipDeg + (allowTilt ? lb.targetRY : 0);
      var desiredX = allowTilt ? lb.targetRX : 0;
      var lerp = lb.isDraggingCard ? 0.34 : 0.14;

      lb.curRX += (desiredX - lb.curRX) * lerp;
      lb.curRY += (desiredY - lb.curRY) * lerp;

      // Once flipped back face settles at 180deg, flatten into crisp native 2D rendering (zero GPU text blur)
      if (lb.flipped && !lb.isDraggingCard && Math.abs(lb.curRY - 180) < 0.25 && Math.abs(lb.curRX) < 0.25) {
        lb.curRY = 180;
        lb.curRX = 0;
        if (els.lightboxFlipper) els.lightboxFlipper.style.transform = "";
        if (els.lightboxCard) {
          els.lightboxCard.classList.remove("is-3d-active");
          els.lightboxCard.classList.add("is-back-settled");
        }
        lb.rafId = null;
        return;
      }

      // Once front photo face settles at rest (0, 0), clear 3D transform for native 1:1 sharpness
      if (!lb.flipped && !lb.isDraggingCard && Math.abs(desiredX) < 0.05 && Math.abs(desiredY) < 0.05 && Math.abs(lb.curRX) < 0.08 && Math.abs(lb.curRY) < 0.08) {
        lb.curRX = 0;
        lb.curRY = 0;
        if (els.lightboxFlipper) els.lightboxFlipper.style.transform = "";
        if (els.lightboxCard) els.lightboxCard.classList.remove("is-3d-active");
        lb.rafId = null;
        return;
      }

      if (els.lightboxCard) {
        els.lightboxCard.classList.remove("is-back-settled");
        els.lightboxCard.classList.add("is-3d-active");
      }
      if (els.lightboxFlipper) {
        els.lightboxFlipper.style.transform =
          "rotateX(" + lb.curRX.toFixed(2) + "deg) rotateY(" + lb.curRY.toFixed(2) + "deg)";
      }
      if (els.lightboxGlare && !lb.flipped && lb.zoom <= 1.02) {
        els.lightboxGlare.style.background =
          "radial-gradient(circle at " + lb.glareX.toFixed(1) + "% " + lb.glareY.toFixed(1) + "%, rgba(255,255,255,0.20), transparent 56%)";
      }
      lb.rafId = requestAnimationFrame(tick);
    }

    lb.rafId = requestAnimationFrame(tick);
  }

  function renderLightboxBack() {
    var card = state.activeCard;
    if (!card || !els.cardBackContent) return;

    if (card.kind === "nature") {
      var ph = card.photo;
      els.cardBackContent.innerHTML =
        '<div class="back-header">' +
          '<div class="back-author-wrap">' +
            '<span class="back-author">' + esc(ph.observer || "iNaturalist") + "</span>" +
            '<span class="back-coords">' + esc(ph.observedOn || "当地生态实拍") + "</span>" +
          "</div>" +
          '<div class="back-head-right">' +
            '<button class="back-icon-btn" type="button" data-flip-back title="翻回正面" aria-label="翻回正面">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.6 5.7L4 15.5M4 20v-4.5h4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            "</button>" +
          "</div>" +
        "</div>" +
        '<div class="back-nature-body">' +
          '<div class="back-nature-title">' + esc(ph.name || "当地实拍") + "</div>" +
          (ph.latin ? '<div class="back-nature-latin">' + esc(ph.latin) + "</div>" : "") +
          (ph.placeGuess ? '<div class="back-nature-meta">' + esc(ph.placeGuess) + "</div>" : "") +
          '<a class="back-nature-link" href="' + esc(ph.sourceUrl || "https://www.inaturalist.org/") + '" target="_blank" rel="noopener noreferrer">来源 iNaturalist ↗</a>' +
          '<div class="back-nature-tip">登录账号后点击底部「+ 标记」，即可上传可点赞评论的坐标实拍照片。</div>' +
        "</div>";

      var flipBtn = els.cardBackContent.querySelector("[data-flip-back]");
      if (flipBtn) flipBtn.addEventListener("click", function () { setFlipped(false); });
      return;
    }

    // Community Pin Back Face (Instagram Collector Card — Pure Crisp SVG Symbols ONLY!)
    var pin = card.pin;
    var isTextOnly = Boolean(pin.isTextOnly || pin.photoStatus === "text_only");
    var comments = card.comments || [];
    var badge = formatRemainingBadge(pin);
    var isLiked = pin.myVote === 1;
    var isDisliked = pin.myVote === -1;
    var isBookmarked = Boolean(pin.myBookmarked);
    var authorDisplay = pin.authorName ? ("@" + pin.authorName) : pin.authorIpDisplay;

    var ratioHtml = "";
    if (!isTextOnly && pin.retentionMode === "infinite" && pin.photoStatus === "active") {
      var totalV = pin.likesCount + pin.dislikesCount;
      var pct = totalV > 0 ? Math.round((pin.likesCount / totalV) * 100) : 100;
      ratioHtml =
        '<div class="back-survival-track" title="社区留存比例">' +
          '<span class="back-survival-fill" style="width:' + pct + '%;"></span>' +
        "</div>";
    }

    var expiredNotice = "";
    if (!isTextOnly && pin.photoStatus !== "active") {
      var reasonText =
        pin.photoStatus === "expired_votes"
          ? "照片未通过社区留存评议，已隐去画面（评论永久保留）"
          : pin.photoStatus === "expired_no_likes"
            ? "超过 12 小时无人点赞，照片已隐去（评论永久保留）"
            : pin.photoStatus === "removed_admin"
              ? "管理员已隐藏此照片（评论保留）"
              : "定时展期已结束，照片已消散（评论永久保留）";
      expiredNotice = '<div class="back-expired-note">' + esc(reasonText) + "</div>";
    }

    var commentsHtml = comments.length
      ? comments
          .map(function (c) {
            var identityHtml = c.authorName
              ? '<span class="bc-user">@' + esc(c.authorName) + '</span><span class="bc-ip">' + esc(c.ipDisplay) + "</span>"
              : '<span class="bc-ip-guest">' + esc(c.ipDisplay) + "</span>";
            var adminDel = state.isAdmin
              ? '<button class="bc-del" type="button" data-del-cmt="' + esc(c.id) + '" title="删除留言">×</button>'
              : "";
            return (
              '<div class="back-cmt-item">' +
                '<div class="bc-head">' +
                  '<span class="bc-id">' + identityHtml + "</span>" +
                  '<span class="bc-right"><span class="bc-time">' + esc(formatRelativeTime(c.createdAt)) + "</span>" + adminDel + "</span>" +
                "</div>" +
                '<div class="bc-body">' + esc(c.body) + "</div>" +
              "</div>"
            );
          })
          .join("")
      : '<div class="back-cmt-empty">暂无留言，留下第一条坐标印记</div>';

    var adminTrashHtml = state.isAdmin
      ? '<button class="back-icon-btn is-danger" type="button" data-op-del-pin title="OP 删除" aria-label="删除">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        "</button>"
      : "";

    var rightActionBtn = isTextOnly
      ? '<button class="back-icon-btn" type="button" data-close-card title="关闭" aria-label="关闭">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
        "</button>"
      : '<button class="back-icon-btn" type="button" data-flip-back title="翻回照片" aria-label="翻回照片">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.6 5.7L4 15.5M4 20v-4.5h4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        "</button>";

    var inputPlaceholder = state.user
      ? "以 @" + state.user.username + " 留言..."
      : "以 " + (state.ipDisplay || "当前 IP") + " 留言...";

    els.cardBackContent.innerHTML =
      '<div class="back-header">' +
        '<div class="back-author-wrap">' +
          '<span class="back-author">' + esc(authorDisplay) + "</span>" +
          '<span class="back-coords">' + esc((pin.placeLabel ? pin.placeLabel + "  " : "") + formatCoords(pin.lng, pin.lat)) + "</span>" +
        "</div>" +
        '<div class="back-head-right">' +
          (badge ? '<span class="back-ttl-chip">' + esc(badge) + "</span>" : "") +
          adminTrashHtml +
          rightActionBtn +
        "</div>" +
      "</div>" +
      (pin.caption ? '<div class="' + (isTextOnly ? "back-text-hero" : "back-caption") + '">' + esc(pin.caption) + "</div>" : "") +
      expiredNotice +
      '<div class="back-comments-scroll" id="backCommentsScroll">' + commentsHtml + "</div>" +
      ratioHtml +
      // Pure Symbol Instagram-Style Action Row (ZERO words: Like, Dislike, Comment, Share, Bookmark)
      '<div class="back-symbol-bar">' +
        '<div class="back-sym-left">' +
          '<button class="sym-btn' + (isLiked ? " is-liked" : "") + '" type="button" data-vote="like" aria-label="Like">' +
            '<svg width="19" height="19" viewBox="0 0 24 24" fill="' + (isLiked ? "currentColor" : "none") + '"><path d="M12 20.4l-1.35-1.23C5.4 14.42 2 11.34 2 7.55 2 4.47 4.42 2.1 7.5 2.1c1.74 0 3.41.81 4.5 2.09C13.09 2.91 14.76 2.1 16.5 2.1 19.58 2.1 22 4.47 22 7.55c0 3.79-3.4 6.87-8.65 11.63L12 20.4z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>' +
            '<span>' + pin.likesCount + "</span>" +
          "</button>" +
          '<button class="sym-btn' + (isDisliked ? " is-disliked" : "") + '" type="button" data-vote="dislike" aria-label="Dislike">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="' + (isDisliked ? "currentColor" : "none") + '"><path d="M10 15v4a3 3 0 0 0 3 3l3.6-8.4V3H6.8a2 2 0 0 0-2 1.7l-1.3 7.8a2 2 0 0 0 2 2.5H10zm6.6-12H19a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-2.4" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '<span>' + pin.dislikesCount + "</span>" +
          "</button>" +
          '<button class="sym-btn" type="button" data-focus-cmt aria-label="Comment">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '<span>' + pin.commentsCount + "</span>" +
          "</button>" +
          '<button class="sym-btn" type="button" data-share-pin title="复制分享链接（对方点开将飞行抵达此坐标）" aria-label="Share">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M21.5 3.5L10.2 14.8M21.5 3.5L14.6 21L10.2 14.8L3.5 10.4L21.5 3.5Z" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          "</button>" +
        "</div>" +
        '<button class="sym-btn' + (isBookmarked ? " is-bookmarked" : "") + '" type="button" data-vote="bookmark" aria-label="Bookmark">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="' + (isBookmarked ? "currentColor" : "none") + '"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '<span>' + pin.bookmarksCount + "</span>" +
        "</button>" +
      "</div>" +
      '<form class="back-cmt-form" id="backCmtForm">' +
        '<input type="text" id="backCmtInput" maxlength="260" autocomplete="off" placeholder="' + esc(inputPlaceholder) + '" />' +
        '<button type="submit" class="back-cmt-send" aria-label="发送">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 19V5M5 12l7-7 7 7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        "</button>" +
      "</form>";

    // Bind back-face interactions
    var fBtn = els.cardBackContent.querySelector("[data-flip-back]");
    if (fBtn) fBtn.addEventListener("click", function () { setFlipped(false); });
    var cBtn = els.cardBackContent.querySelector("[data-close-card]");
    if (cBtn) cBtn.addEventListener("click", closeLightbox);

    els.cardBackContent.querySelectorAll("[data-vote]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var action = btn.getAttribute("data-vote");
        apiFetch("/api/pins/" + encodeURIComponent(pin.id) + "/vote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: action })
        }).then(function (res) {
          if (!res.ok || !res.data.pin) {
            toast((res.data && res.data.error) || "操作失败", 2000);
            return;
          }
          var updated = res.data.pin;
          state.activeCard.pin = updated;
          state.pinMap[updated.id] = updated;
          updatePinInList(updated);
          renderLightboxFront();
          renderLightboxBack();
        });
      });
    });

    var focusCmt = els.cardBackContent.querySelector("[data-focus-cmt]");
    if (focusCmt) {
      focusCmt.addEventListener("click", function () {
        var inp = $("backCmtInput");
        if (inp) inp.focus();
      });
    }

    var shareBtn = els.cardBackContent.querySelector("[data-share-pin]");
    if (shareBtn) {
      var copyTimer = null;
      function markCopied() {
        shareBtn.classList.add("is-copied");
        clearTimeout(copyTimer);
        copyTimer = setTimeout(function () {
          shareBtn.classList.remove("is-copied");
        }, 1600);
        toast("已复制坐标分享链接，对方点开将飞行抵达", 2600);
      }
      function legacyCopyText(text) {
        try {
          var ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.top = "-9999px";
          ta.style.left = "-9999px";
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          var ok = document.execCommand("copy");
          document.body.removeChild(ta);
          return Boolean(ok);
        } catch (_) {
          return false;
        }
      }
      shareBtn.addEventListener("click", function () {
        var shareUrl = window.location.origin + "/map/?pin=" + encodeURIComponent(pin.id);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(markCopied).catch(function () {
            if (legacyCopyText(shareUrl)) markCopied();
            else toast(shareUrl, 3600);
          });
        } else if (legacyCopyText(shareUrl)) {
          markCopied();
        } else {
          toast(shareUrl, 3600);
        }
      });
    }

    var opDelBtn = els.cardBackContent.querySelector("[data-op-del-pin]");
    if (opDelBtn) {
      opDelBtn.addEventListener("click", function () {
        var action = isTextOnly ? "delete_pins_hard" : "delete_photos_keep_comments";
        var promptTxt = isTextOnly
          ? "确定彻底删除这条纯文字坐标标记及其留言？"
          : "点击「确定」仅删照片（保留评论）；如需彻底连评论删除请进入 OP 后台。";
        if (!window.confirm(promptTxt)) return;
        apiFetch("/api/admin/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: action, ids: [pin.id] })
        }).then(function (res) {
          if (res.ok) {
            if (isTextOnly) {
              closeLightbox();
              toast("坐标标记已删除", 2200);
            } else {
              toast("已隐藏并清除云端照片（评论已保留）", 2400);
              openPinById(pin.id, null, false);
            }
            loadPinsInViewport();
          }
        });
      });
    }

    els.cardBackContent.querySelectorAll("[data-del-cmt]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cid = btn.getAttribute("data-del-cmt");
        apiFetch("/api/admin/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete_comments", ids: [cid] })
        }).then(function (res) {
          if (res.ok) {
            state.activeCard.comments = state.activeCard.comments.filter(function (x) { return x.id !== cid; });
            state.activeCard.pin.commentsCount = state.activeCard.comments.length;
            renderLightboxBack();
            toast("留言已删除", 1800);
          }
        });
      });
    });

    var form = $("backCmtForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var inp = $("backCmtInput");
        var text = inp ? inp.value.trim() : "";
        if (!text) return;
        inp.disabled = true;
        apiFetch("/api/pins/" + encodeURIComponent(pin.id) + "/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: text })
        }).then(function (res) {
          inp.disabled = false;
          if (!res.ok || !res.data.comment) {
            toast((res.data && res.data.error) || "评论发送失败", 2200);
            return;
          }
          state.activeCard.comments.push(res.data.comment);
          state.activeCard.pin.commentsCount += 1;
          updatePinInList(state.activeCard.pin);
          renderLightboxBack();
          var scroller = $("backCommentsScroll");
          if (scroller) scroller.scrollTop = scroller.scrollHeight;
        }).catch(function () {
          inp.disabled = false;
          toast("评论发送失败", 2000);
        });
      });
    }
  }

  function updatePinInList(updated) {
    var found = false;
    for (var i = 0; i < state.pins.length; i++) {
      if (state.pins[i].id === updated.id) {
        state.pins[i] = updated;
        found = true;
        break;
      }
    }
    if (!found) state.pins.unshift(updated);
    renderPinMarkers();
  }

  function renderLightboxFront() {
    var card = state.activeCard;
    if (!card) return;

    if (card.kind === "nature") {
      var ph = card.photo;
      if (els.lightboxExpiredPlaceholder) els.lightboxExpiredPlaceholder.hidden = true;
      if (els.lightboxImg) {
        els.lightboxImg.hidden = false;
        els.lightboxImg.alt = ph.name || "当地实拍";
        els.lightboxImg.src = ph.thumbUrl || ph.largeUrl;
        if (ph.largeUrl && ph.largeUrl !== ph.thumbUrl) {
          var hi = new Image();
          hi.onload = function () {
            if (lb.open && state.activeCard === card && els.lightboxImg) {
              els.lightboxImg.src = ph.largeUrl;
            }
          };
          hi.src = ph.largeUrl;
        }
      }
      if (els.lightboxHalo) els.lightboxHalo.style.backgroundImage = 'url("' + (ph.thumbUrl || ph.largeUrl) + '")';
      if (els.lightboxTitle) els.lightboxTitle.textContent = ph.name || "当地实拍";
      if (els.lightboxSub) els.lightboxSub.textContent = [ph.latin, ph.observedOn].filter(Boolean).join("  ");
      if (els.lightboxSource) {
        els.lightboxSource.hidden = false;
        els.lightboxSource.href = ph.sourceUrl || "https://www.inaturalist.org/";
        els.lightboxSource.textContent = "来源 iNaturalist ↗";
      }
      return;
    }

    var pin = card.pin;
    var active = pin.photoStatus === "active" && pin.photoUrl;
    if (active) {
      if (els.lightboxExpiredPlaceholder) els.lightboxExpiredPlaceholder.hidden = true;
      if (els.lightboxImg) {
        els.lightboxImg.hidden = false;
        els.lightboxImg.alt = pin.caption || pin.placeLabel || "用户坐标照片";
        els.lightboxImg.src = pin.thumbUrl || pin.photoUrl;
        if (pin.photoUrl && pin.photoUrl !== pin.thumbUrl) {
          var hiPin = new Image();
          hiPin.onload = function () {
            if (lb.open && state.activeCard === card && els.lightboxImg) {
              els.lightboxImg.src = pin.photoUrl;
            }
          };
          hiPin.src = pin.photoUrl;
        }
      }
      if (els.lightboxHalo) els.lightboxHalo.style.backgroundImage = 'url("' + (pin.thumbUrl || pin.photoUrl) + '")';
    } else {
      if (els.lightboxImg) els.lightboxImg.hidden = true;
      if (els.lightboxHalo) els.lightboxHalo.style.backgroundImage = "none";
      if (els.lightboxExpiredPlaceholder) {
        els.lightboxExpiredPlaceholder.hidden = false;
        els.lightboxExpiredPlaceholder.innerHTML =
          '<div class="expired-veil-title">画面已随时间消散</div>' +
          '<div class="expired-veil-sub">翻转背面仍可查看此坐标保留的 ' + pin.commentsCount + " 条记忆留言</div>";
      }
    }

    var authorLabel = pin.authorName ? ("@" + pin.authorName + "  " + pin.authorIpDisplay) : pin.authorIpDisplay;
    if (els.lightboxTitle) els.lightboxTitle.textContent = pin.caption || pin.placeLabel || (pin.authorName ? "@" + pin.authorName : pin.authorIpDisplay);
    if (els.lightboxSub) els.lightboxSub.textContent = authorLabel;
    if (els.lightboxSource) els.lightboxSource.hidden = true;
  }

  function openLightbox(cardData, triggerEl) {
    if (!els.photoLightbox || !els.lightboxCard) return;
    clearTimeout(lb.openTimer);
    clearTimeout(lb.closeTimer);
    cancelAnimationFrame(lb.rafId);
    lb.rafId = null;

    state.activeCard = cardData;
    var isTextOnly = Boolean(
      cardData && cardData.kind === "pin" && cardData.pin &&
      (cardData.pin.isTextOnly || cardData.pin.photoStatus === "text_only")
    );
    lb.lastTriggerEl = triggerEl || null;
    lb.open = true;
    lb.isTextOnly = isTextOnly;
    lb.flipped = false;
    lb.curRX = 0;
    lb.curRY = 0;
    lb.targetRX = 0;
    lb.targetRY = 0;
    lb.dragFlipDeg = 0;
    resetImgZoom();
    els.lightboxCard.classList.remove("is-flipped", "is-back-settled", "is-3d-active");
    els.lightboxCard.classList.toggle("is-text-only", isTextOnly);
    var metaEl = els.lightboxCard.querySelector(".photo-lightbox-meta");
    if (metaEl) metaEl.hidden = isTextOnly;

    renderLightboxFront();
    renderLightboxBack();

    els.photoLightbox.hidden = false;
    els.photoLightbox.classList.remove("is-open");

    if (els.lightboxFlipper) els.lightboxFlipper.style.transform = "";
    els.lightboxCard.style.transition = "none";
    els.lightboxCard.style.opacity = "0";

    if (isTextOnly) {
      // Zero scale() transform on text-only reading card so Chromium never locks a low-res bitmap cache
      els.lightboxCard.style.transform = "translate3d(0, 14px, 0)";
      void els.lightboxCard.offsetWidth;
      els.photoLightbox.classList.add("is-open");
      els.lightboxCard.style.transition = "transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease";
      els.lightboxCard.style.opacity = "1";
      els.lightboxCard.style.transform = "translate3d(0, 0, 0)";

      lb.openTimer = setTimeout(function () {
        if (!lb.open) return;
        els.lightboxCard.style.transition = "";
        els.lightboxCard.style.transform = "";
      }, 260);
    } else {
      var dx = 0;
      var dy = 20;
      if (triggerEl && typeof triggerEl.getBoundingClientRect === "function") {
        var rect = triggerEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          dx = (rect.left + rect.width / 2 - window.innerWidth / 2) * 0.32;
          dy = (rect.top + rect.height / 2 - window.innerHeight / 2) * 0.32;
        }
      }
      // Keep startScale high (0.86) and clear transform after settle so GPU rasterization stays native 1:1
      els.lightboxCard.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0) scale(0.86)";
      void els.lightboxCard.offsetWidth;
      els.photoLightbox.classList.add("is-open");
      els.lightboxCard.style.transition = "transform 0.34s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.26s ease";
      els.lightboxCard.style.opacity = "1";
      els.lightboxCard.style.transform = "translate3d(0, 0, 0) scale(1)";

      lb.openTimer = setTimeout(function () {
        if (!lb.open) return;
        els.lightboxCard.style.transition = "";
        els.lightboxCard.style.transform = "";
      }, 360);
    }
  }

  function closeLightbox() {
    if (!lb.open || !els.photoLightbox || !els.lightboxCard) return;
    clearTimeout(lb.openTimer);
    clearTimeout(lb.closeTimer);
    lb.open = false;
    cancelAnimationFrame(lb.rafId);
    lb.rafId = null;
    resetImgZoom();

    els.photoLightbox.classList.remove("is-open");
    if (lb.isTextOnly) {
      els.lightboxCard.style.transition = "transform 0.20s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease";
      els.lightboxCard.style.transform = "translate3d(0, 10px, 0)";
      els.lightboxCard.style.opacity = "0";
    } else {
      els.lightboxCard.style.transition = "transform 0.24s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.20s ease";
      els.lightboxCard.style.transform = "translate3d(0, 12px, 0) scale(0.92)";
      els.lightboxCard.style.opacity = "0";
    }

    lb.closeTimer = setTimeout(function () {
      if (!lb.open && els.photoLightbox) {
        els.photoLightbox.hidden = true;
        els.lightboxCard.classList.remove("is-flipped", "is-back-settled", "is-3d-active");
        els.lightboxCard.style.transition = "";
        els.lightboxCard.style.transform = "";
        if (els.lightboxFlipper) els.lightboxFlipper.style.transform = "";
      }
    }, 250);
  }

  function bindLightboxGestures() {
    if (!els.photoLightbox || !els.lightboxCard) return;

    if (els.lightboxBackdrop) els.lightboxBackdrop.addEventListener("click", closeLightbox);
    if (els.lightboxCloseBtn) els.lightboxCloseBtn.addEventListener("click", closeLightbox);
    if (els.lightboxFlipBtn) {
      els.lightboxFlipBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        setFlipped(!lb.flipped);
      });
    }

    // Mouse parallax tilt on front photo face ONLY (never blur text-only or flipped comment sheet)
    els.photoLightbox.addEventListener("pointermove", function (e) {
      if (!lb.open || lb.isTextOnly || lb.flipped || e.pointerType === "touch") return;
      if (!lb.isDraggingCard && !lb.isPanningImg && lb.zoom <= 1.02) {
        var nx = (e.clientX / window.innerWidth) * 2 - 1;
        var ny = (e.clientY / window.innerHeight) * 2 - 1;
        lb.targetRY = nx * 8.5;
        lb.targetRX = -ny * 6.5;
        lb.glareX = 50 + nx * 32;
        lb.glareY = 50 + ny * 32;
        if (!lb.rafId) startLightboxLoop();
      }
    });
    els.photoLightbox.addEventListener("pointerleave", function () {
      lb.targetRX = 0;
      lb.targetRY = 0;
      if (lb.open && !lb.isTextOnly && !lb.flipped && !lb.rafId) startLightboxLoop();
    });

    // PC Mouse Wheel Zoom on Front Photo (1x - 4x)
    if (els.lightboxFrame) {
      els.lightboxFrame.addEventListener("wheel", function (e) {
        if (!lb.open || lb.flipped) return;
        e.preventDefault();
        var delta = -e.deltaY * 0.0018;
        var nextZoom = Math.max(1, Math.min(4, lb.zoom * (1 + delta)));
        lb.zoom = nextZoom;
        applyImgZoomTransform();
      }, { passive: false });

      // Double-click / Double-tap zoom toggle
      els.lightboxFrame.addEventListener("dblclick", function (e) {
        if (!lb.open || lb.flipped) return;
        e.preventDefault();
        lb.zoom = lb.zoom > 1.2 ? 1 : 2.35;
        applyImgZoomTransform();
      });

      // Mobile 2-finger pinch-to-zoom
      els.lightboxFrame.addEventListener("touchstart", function (e) {
        if (!lb.open || lb.flipped) return;
        if (e.touches.length === 2) {
          lb.pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          lb.pinchStartZoom = lb.zoom;
        }
      }, { passive: true });

      els.lightboxFrame.addEventListener("touchmove", function (e) {
        if (!lb.open || lb.flipped) return;
        if (e.touches.length === 2 && lb.pinchStartDist > 0) {
          e.preventDefault();
          var d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          lb.zoom = Math.max(1, Math.min(4, lb.pinchStartZoom * (d / lb.pinchStartDist)));
          applyImgZoomTransform();
        }
      }, { passive: false });
    }

    // Horizontal Drag to Flip (when zoom === 1 and NOT a text-only card) OR Pan (when zoom > 1)
    els.lightboxCard.addEventListener("pointerdown", function (e) {
      if (!lb.open) return;
      if (els.lightboxCard.classList.contains("is-text-only")) return;
      if (e.target.closest("button, a, input, textarea, .back-comments-scroll")) return;
      lb.dragStartX = e.clientX;
      lb.dragStartY = e.clientY;
      lb.lastDragX = e.clientX;
      lb.lastDragTime = performance.now();
      lb.dragVelocityX = 0;

      if (!lb.flipped && lb.zoom > 1.02) {
        lb.isPanningImg = true;
        lb.panStartX = lb.panX;
        lb.panStartY = lb.panY;
      } else {
        lb.isDraggingCard = true;
      }
    });

    window.addEventListener("pointermove", function (e) {
      if (!lb.open) return;
      if (lb.isPanningImg) {
        lb.panX = lb.panStartX + (e.clientX - lb.dragStartX);
        lb.panY = lb.panStartY + (e.clientY - lb.dragStartY);
        applyImgZoomTransform();
        return;
      }
      if (lb.isDraggingCard) {
        var dx = e.clientX - lb.dragStartX;
        if (Math.abs(dx) < 6 && Math.abs(lb.dragFlipDeg) < 0.5) return;
        wakeFromSettledBack();
        if (!lb.rafId) startLightboxLoop();
        var now = performance.now();
        var dt = Math.max(8, now - lb.lastDragTime);
        lb.dragVelocityX = (e.clientX - lb.lastDragX) / dt;
        lb.lastDragX = e.clientX;
        lb.lastDragTime = now;

        // Map horizontal drag smoothly onto 3D card flip angle
        lb.dragFlipDeg = Math.max(-175, Math.min(175, dx * 0.55));
      }
    });

    function finishPointerDrag() {
      if (lb.isPanningImg) {
        lb.isPanningImg = false;
      }
      if (lb.isDraggingCard) {
        lb.isDraggingCard = false;
        var moved = Math.abs(lb.dragFlipDeg) > 0.5;
        var shouldToggle = Math.abs(lb.dragFlipDeg) > 48 || (moved && Math.abs(lb.dragVelocityX) > 0.55);
        if (shouldToggle) {
          setFlipped(!lb.flipped);
        } else {
          lb.dragFlipDeg = 0;
          if (moved && !lb.rafId) startLightboxLoop();
        }
      }
    }

    window.addEventListener("pointerup", finishPointerDrag);
    window.addEventListener("pointercancel", finishPointerDrag);
  }

  /* ------------------------------------------------------------------------
     Swiss-Architectural Coordinate Note/Photo Sheet & Minimalist Auth
     ------------------------------------------------------------------------ */
  function openPinEntry() {
    if (!els.pinModal) return;
    els.pinModal.hidden = false;
    // Open directly into the Coordinate Composer for ALL users (no photo required!)
    showComposerView();
    setTimeout(function () {
      if (els.pinCaptionInput) els.pinCaptionInput.focus();
    }, 40);
  }

  function closePinModal() {
    state.pendingAttachAfterAuth = false;
    if (els.pinModal) els.pinModal.hidden = true;
  }

  function showAuthView(mode, customHint) {
    if (!els.pinAuthView || !els.pinComposerView) return;
    els.pinAuthView.hidden = false;
    els.pinComposerView.hidden = true;
    els.pinModal.setAttribute("data-auth-mode", mode);
    if (els.authTabLogin) els.authTabLogin.classList.toggle("is-active", mode === "login");
    if (els.authTabRegister) els.authTabRegister.classList.toggle("is-active", mode === "register");
    if (els.authLimitTag) els.authLimitTag.hidden = mode !== "register";
    if (els.authSubmitBtn) els.authSubmitBtn.textContent = mode === "register" ? "注册 ↵" : "登录 ↵";
    if (els.authHintLine) {
      els.authHintLine.textContent = customHint || (
        mode === "register"
          ? "仅需用户名与密码即可创建账号，解锁上传坐标照片"
          : "登录后可在任意坐标附加高清照片与专属标识"
      );
    }
    if (els.authError) els.authError.hidden = true;
    setTimeout(function () {
      if (els.authUsername) els.authUsername.focus();
    }, 30);
  }

  function syncComposerIdentity() {
    var loggedIn = Boolean(state.user);
    if (els.openAuthFromComposerBtn) els.openAuthFromComposerBtn.hidden = loggedIn;
    if (els.composerUserBox) els.composerUserBox.hidden = !loggedIn;
    if (els.composerUserTag && state.user) {
      els.composerUserTag.textContent = "@" + state.user.username;
    }
    if (els.composerIdentityNote) {
      els.composerIdentityNote.textContent = loggedIn
        ? ""
        : (state.ipDisplay || "游客 IP 标记");
    }
  }

  function showComposerView() {
    if (!els.pinAuthView || !els.pinComposerView) return;
    els.pinAuthView.hidden = true;
    els.pinComposerView.hidden = false;
    var c = ctx.getCenter ? ctx.getCenter() : { lng: 113.7211, lat: 34.7719 };
    var pname = ctx.getPlaceName ? ctx.getPlaceName() : "";
    if (els.composerPlaceTag) els.composerPlaceTag.textContent = pname || "当前坐标";
    if (els.composerCoordTag) els.composerCoordTag.textContent = formatCoords(c.lng, c.lat);
    syncComposerIdentity();
    if (els.composerError) els.composerError.hidden = true;
  }

  function clearAttachedPhoto() {
    state.selectedFile = null;
    state.compressedMain = null;
    state.compressedThumb = null;
    if (els.pinFileInput) els.pinFileInput.value = "";
    if (els.pinPreviewImg) els.pinPreviewImg.src = "";
    if (els.pinPhotoPreviewWrap) els.pinPhotoPreviewWrap.hidden = true;
    if (els.pinTtlSection) els.pinTtlSection.hidden = true;
  }

  function resetComposerForm() {
    clearAttachedPhoto();
    if (els.pinCaptionInput) els.pinCaptionInput.value = "";
  }

  function bindModalEvents() {
    if (!els.pinModal) return;

    if (els.pinModalBackdrop) els.pinModalBackdrop.addEventListener("click", closePinModal);
    if (els.pinModalClose) els.pinModalClose.addEventListener("click", closePinModal);
    if (els.pinAuthClose) els.pinAuthClose.addEventListener("click", closePinModal);
    if (els.openAuthFromComposerBtn) {
      els.openAuthFromComposerBtn.addEventListener("click", function () {
        state.pendingAttachAfterAuth = false;
        showAuthView("login");
      });
    }
    if (els.backToTextComposerBtn) {
      els.backToTextComposerBtn.addEventListener("click", function () {
        state.pendingAttachAfterAuth = false;
        showComposerView();
      });
    }
    if (els.authTabLogin) els.authTabLogin.addEventListener("click", function () { showAuthView("login"); });
    if (els.authTabRegister) els.authTabRegister.addEventListener("click", function () { showAuthView("register"); });

    if (els.authTogglePwd && els.authPassword) {
      els.authTogglePwd.addEventListener("click", function () {
        var nextType = els.authPassword.type === "password" ? "text" : "password";
        els.authPassword.type = nextType;
      });
    }

    if (els.pinAuthForm) {
      els.pinAuthForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var mode = els.pinModal.getAttribute("data-auth-mode") || "login";
        var username = els.authUsername.value.trim();
        var password = els.authPassword.value;
        els.authError.hidden = true;
        els.authSubmitBtn.disabled = true;

        apiFetch(mode === "register" ? "/api/auth/register" : "/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: username, password: password })
        }).then(function (res) {
          els.authSubmitBtn.disabled = false;
          if (!res.ok || !res.data.user) {
            els.authError.textContent = (res.data && res.data.error) || "操作失败";
            els.authError.hidden = false;
            return;
          }
          state.user = res.data.user;
          if (res.data.ipDisplay) state.ipDisplay = res.data.ipDisplay;
          els.authPassword.value = "";
          var openPicker = state.pendingAttachAfterAuth;
          state.pendingAttachAfterAuth = false;
          toast(mode === "register" ? ("欢迎 @" + state.user.username) : ("已登录 @" + state.user.username), 2200);
          showComposerView();
          if (openPicker && els.pinFileInput) {
            setTimeout(function () { els.pinFileInput.click(); }, 120);
          }
        }).catch(function () {
          els.authSubmitBtn.disabled = false;
          els.authError.textContent = "网络连接异常，请稍后再试";
          els.authError.hidden = false;
        });
      });
    }

    if (els.composerLogoutBtn) {
      els.composerLogoutBtn.addEventListener("click", function () {
        apiFetch("/api/auth/logout", { method: "POST" }).then(function () {
          state.user = null;
          clearAttachedPhoto();
          syncComposerIdentity();
          toast("已退出当前账号", 1800);
        });
      });
    }

    if (els.pinAttachBtn && els.pinFileInput) {
      els.pinAttachBtn.addEventListener("click", function () {
        if (!state.user) {
          state.pendingAttachAfterAuth = true;
          showAuthView("login", "附加照片需先登录账号（纯文字标记无需登录）");
          return;
        }
        els.pinFileInput.click();
      });

      els.pinFileInput.addEventListener("change", function () {
        var f = els.pinFileInput.files && els.pinFileInput.files[0];
        if (!f) return;
        state.selectedFile = f;
        els.composerError.hidden = true;
        if (els.pinPhotoPreviewWrap) els.pinPhotoPreviewWrap.hidden = false;
        if (els.pinTtlSection) els.pinTtlSection.hidden = false;
        if (els.pinCompressInfo) els.pinCompressInfo.textContent = "优化中...";

        compressImageDual(f).then(function (res) {
          state.compressedMain = res.main;
          state.compressedThumb = res.thumb;
          var previewUrl = URL.createObjectURL(res.thumb || res.main);
          if (els.pinPreviewImg) els.pinPreviewImg.src = previewUrl;
          if (els.pinCompressInfo) {
            els.pinCompressInfo.textContent =
              (res.main.size / 1024).toFixed(0) + " KB WebP";
          }
        }).catch(function (err) {
          clearAttachedPhoto();
          els.composerError.textContent = err.message || "图片处理失败";
          els.composerError.hidden = false;
        });
      });
    }

    if (els.pinRemovePhotoBtn) {
      els.pinRemovePhotoBtn.addEventListener("click", clearAttachedPhoto);
    }

    document.querySelectorAll(".ttl-pill[data-ttl]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.retentionMode = btn.getAttribute("data-ttl");
        document.querySelectorAll(".ttl-pill[data-ttl]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        if (els.ttlExplain) {
          els.ttlExplain.textContent = state.retentionMode === "infinite"
            ? "12h 零赞隐去 / 赞踩共决"
            : "到期清图留评";
        }
      });
    });

    if (els.pinComposerForm) {
      els.pinComposerForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var caption = (els.pinCaptionInput.value || "").trim();
        var hasPhoto = Boolean(state.compressedMain);

        if (!hasPhoto && !caption) {
          els.composerError.textContent = "写点什么，或附上一张照片";
          els.composerError.hidden = false;
          return;
        }
        if (hasPhoto && !state.user) {
          state.pendingAttachAfterAuth = false;
          showAuthView("login", "附加照片需先登录账号");
          return;
        }

        var c = ctx.getCenter ? ctx.getCenter() : { lng: 113.7211, lat: 34.7719 };
        var placeLabel = ctx.getPlaceName ? ctx.getPlaceName() : "";

        els.pinPublishBtn.disabled = true;
        els.pinPublishBtn.textContent = "发布中...";
        els.composerError.hidden = true;

        var reqPromise;
        if (hasPhoto) {
          var fd = new FormData();
          fd.append("photo", state.compressedMain, "photo.webp");
          if (state.compressedThumb) fd.append("thumb", state.compressedThumb, "thumb.webp");
          fd.append("lng", String(c.lng));
          fd.append("lat", String(c.lat));
          fd.append("placeLabel", placeLabel);
          fd.append("caption", caption);
          fd.append("retentionMode", state.retentionMode);
          reqPromise = apiFetch("/api/pins", { method: "POST", body: fd });
        } else {
          reqPromise = apiFetch("/api/pins", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lng: c.lng,
              lat: c.lat,
              placeLabel: placeLabel,
              caption: caption
            })
          });
        }

        reqPromise.then(function (res) {
          els.pinPublishBtn.disabled = false;
          els.pinPublishBtn.textContent = "发布 ↵";
          if (!res.ok || !res.data.pin) {
            els.composerError.textContent = (res.data && res.data.error) || "发布失败";
            els.composerError.hidden = false;
            return;
          }
          var createdPin = res.data.pin;
          var shareUrl = window.location.origin + "/map/?pin=" + encodeURIComponent(createdPin.id);
          resetComposerForm();
          closePinModal();
          updatePinInList(createdPin);
          state.globalPins.unshift(createdPin);
          ensureConstellationLayers();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).catch(function () {});
          }
          toast("已发布至当前坐标，分享链接已复制", 2800);
          openLightbox({ kind: "pin", pin: createdPin, comments: [] }, null);
        }).catch(function () {
          els.pinPublishBtn.disabled = false;
          els.pinPublishBtn.textContent = "发布 ↵";
          els.composerError.textContent = "网络异常，发布未完成";
          els.composerError.hidden = false;
        });
      });
    }
  }

  function init(options) {
    ctx = Object.assign(ctx, options || {});
    els = {
      photoLightbox: $("photoLightbox"),
      lightboxBackdrop: $("lightboxBackdrop"),
      lightboxCard: $("lightboxCard"),
      lightboxFlipper: $("lightboxFlipper"),
      lightboxHalo: $("lightboxHalo"),
      lightboxFrame: $("lightboxFrame"),
      lightboxImg: $("lightboxImg"),
      lightboxExpiredPlaceholder: $("lightboxExpiredPlaceholder"),
      lightboxGlare: $("lightboxGlare"),
      lightboxCloseBtn: $("lightboxCloseBtn"),
      lightboxFlipBtn: $("lightboxFlipBtn"),
      lightboxTitle: $("lightboxTitle"),
      lightboxSub: $("lightboxSub"),
      lightboxSource: $("lightboxSource"),
      cardBackContent: $("cardBackContent"),
      pinModal: $("pinModal"),
      pinModalBackdrop: $("pinModalBackdrop"),
      pinModalClose: $("pinModalClose"),
      pinAuthClose: $("pinAuthClose"),
      pinAuthView: $("pinAuthView"),
      pinComposerView: $("pinComposerView"),
      openAuthFromComposerBtn: $("openAuthFromComposerBtn"),
      backToTextComposerBtn: $("backToTextComposerBtn"),
      authTabLogin: $("authTabLogin"),
      authTabRegister: $("authTabRegister"),
      authLimitTag: $("authLimitTag"),
      pinAuthForm: $("pinAuthForm"),
      authUsername: $("authUsername"),
      authPassword: $("authPassword"),
      authTogglePwd: $("authTogglePwd"),
      authHintLine: $("authHintLine"),
      authError: $("authError"),
      authSubmitBtn: $("authSubmitBtn"),
      composerPlaceTag: $("composerPlaceTag"),
      composerCoordTag: $("composerCoordTag"),
      composerUserBox: $("composerUserBox"),
      composerUserTag: $("composerUserTag"),
      composerLogoutBtn: $("composerLogoutBtn"),
      composerIdentityNote: $("composerIdentityNote"),
      pinComposerForm: $("pinComposerForm"),
      pinAttachBtn: $("pinAttachBtn"),
      pinFileInput: $("pinFileInput"),
      pinPhotoPreviewWrap: $("pinPhotoPreviewWrap"),
      pinPreviewImg: $("pinPreviewImg"),
      pinRemovePhotoBtn: $("pinRemovePhotoBtn"),
      pinCompressInfo: $("pinCompressInfo"),
      pinTtlSection: $("pinTtlSection"),
      pinCaptionInput: $("pinCaptionInput"),
      ttlExplain: $("ttlExplain"),
      composerError: $("composerError"),
      pinPublishBtn: $("pinPublishBtn"),
      opConsolePill: $("opConsolePill")
    };

    bindLightboxGestures();
    bindModalEvents();
    var sessionPromise = refreshSession();

    if (ctx.map) {
      ctx.map.on("moveend", scheduleViewportReload);
      setTimeout(loadPinsInViewport, 500);
      setTimeout(loadGlobalConstellations, 650);
    }

    // Check URL for shared ?pin=<id> deep-link -> wait briefly for visitor city geo, then launch cross-city arrival flight!
    var params = new URLSearchParams(window.location.search);
    var sharedPinId = params.get("pin");
    if (sharedPinId) {
      sessionPromise.then(function () {
        setTimeout(function () {
          openPinById(sharedPinId, null, true, true);
        }, 480);
      });
    }
  }

  return {
    init: init,
    openPinEntry: openPinEntry,
    openNaturePhoto: function (photo, triggerEl) {
      openLightbox({ kind: "nature", photo: photo, comments: [] }, triggerEl);
    },
    openPinById: openPinById,
    closeLightbox: closeLightbox,
    isLightboxOpen: function () { return lb.open; },
    handleOpCommand: handleOpCommand,
    reloadPins: loadPinsInViewport,
    syncTheme: syncConstellationTheme,
    getGlobalPins: function () { return state.globalPins.slice(); },
    getVisitorGeo: function () { return state.visitorGeo; }
  };
})();
