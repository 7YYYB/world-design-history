/* ==========================================================================
   TOPOGRAPHICA II — Living Biosphere, Orbital & Planetary Geo-Sense Engine
   100% CORS-verified direct public APIs:
   - iNaturalist real local wild birdsong recordings (.m4a) & wildlife photos
   - Open-Meteo real-time Air Quality (US AQI / PM2.5) & elevation
   - WhereTheISS live International Space Station orbital telemetry
   - USGS real-time 24h global seismic pulse feed (scale-gated z <= 7.5)
   - Antipode & Same-Latitude World Twins + local greeting voice egg
   ========================================================================== */

window.TopoBiosphere = (function () {
  "use strict";

  var WORLD_CITIES = [
    { name: "雷克雅未克", lat: 64.1466, lng: -21.9426 },
    { name: "赫尔辛基", lat: 60.1699, lng: 24.9384 },
    { name: "伦敦", lat: 51.5074, lng: -0.1278 },
    { name: "巴黎", lat: 48.8566, lng: 2.3522 },
    { name: "苏黎世", lat: 47.3724, lng: 8.5417 },
    { name: "哈尔滨", lat: 45.8038, lng: 126.5349 },
    { name: "罗马", lat: 41.9028, lng: 12.4964 },
    { name: "纽约", lat: 40.7128, lng: -74.0060 },
    { name: "北京", lat: 39.9219, lng: 116.3972 },
    { name: "雅典", lat: 37.9838, lng: 23.7275 },
    { name: "旧金山", lat: 37.7929, lng: -122.4119 },
    { name: "首尔", lat: 37.5665, lng: 126.9780 },
    { name: "东京", lat: 35.6595, lng: 139.7016 },
    { name: "郑州", lat: 34.7690, lng: 113.6885 },
    { name: "大阪", lat: 34.6937, lng: 135.5023 },
    { name: "西安", lat: 34.2594, lng: 108.9470 },
    { name: "洛杉矶", lat: 34.0522, lng: -118.2437 },
    { name: "上海", lat: 31.2369, lng: 121.5016 },
    { name: "成都", lat: 30.6542, lng: 104.0789 },
    { name: "开罗", lat: 30.0444, lng: 31.2357 },
    { name: "重庆", lat: 29.5572, lng: 106.5770 },
    { name: "迈阿密", lat: 25.7617, lng: -80.1918 },
    { name: "迪拜", lat: 25.2048, lng: 55.2708 },
    { name: "香港", lat: 22.2819, lng: 114.1588 },
    { name: "檀香山", lat: 21.3069, lng: -157.8583 },
    { name: "曼谷", lat: 13.7563, lng: 100.5018 },
    { name: "新加坡", lat: 1.3521, lng: 103.8198 },
    { name: "内罗毕", lat: -1.2921, lng: 36.8219 },
    { name: "里约热内卢", lat: -22.9068, lng: -43.1729 },
    { name: "悉尼", lat: -33.8688, lng: 151.2093 },
    { name: "布宜诺斯艾利斯", lat: -34.6037, lng: -58.3816 },
    { name: "开普敦", lat: -33.9249, lng: 18.4241 },
    { name: "奥克兰", lat: -36.8485, lng: 174.7633 }
  ];

  var GREETINGS = {
    zz: { text: "中！欢迎来到中原商都郑州，聆听黄河平原的律动。", lang: "zh-CN" },
    hk: { text: "你好，欢迎来到维多利亚港畔的中环。", lang: "zh-HK" },
    sh: { text: "侬好，欢迎来到黄浦江畔的上海陆家嘴。", lang: "zh-CN" },
    cq: { text: "要得，欢迎来到两江交汇的山城重庆。", lang: "zh-CN" },
    bj: { text: "您好，欢迎来到北京壮美中轴线。", lang: "zh-CN" },
    cd: { text: "巴适得板，欢迎来到锦官城成都。", lang: "zh-CN" },
    xa: { text: "嘹咋咧，欢迎来到十三朝古都长安。", lang: "zh-CN" },
    tokyo: { text: "こんにちは、東京渋谷へようこそ。", lang: "ja-JP" },
    sf: { text: "Welcome to Nob Hill, San Francisco.", lang: "en-US" },
    zurich: { text: "Grüezi, welcome to Zurich by the Limmat.", lang: "en-GB" }
  };

  var birdAudio = document.createElement("audio");
  birdAudio.preload = "none";
  birdAudio.loop = true;
  birdAudio.volume = 0;

  var birdState = {
    active: false,
    playing: false,
    loading: false,
    items: [],
    idx: 0,
    bucketKey: "",
    failCount: 0,
    ambientMix: false
  };

  var naturePhotoCache = {};
  var birdCache = {};
  var aqiCache = {};
  var quakesCache = { ts: 0, items: [] };
  var issData = null;
  var fadeRaf = null;
  var stallTimer = null;
  var birdListeners = [];

  function haversineKm(lng1, lat1, lng2, lat2) {
    var R = 6371;
    var r = Math.PI / 180;
    var dLat = (lat2 - lat1) * r;
    var dLng = (lng2 - lng1) * r;
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function fetchJsonTimeout(url, ms) {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, ms || 4200);
    return fetch(url, { signal: ctrl.signal })
      .then(function (r) {
        clearTimeout(t);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .catch(function (err) {
        clearTimeout(t);
        throw err;
      });
  }

  function emitBird() {
    var cur = birdState.items[birdState.idx] || null;
    var snap = {
      active: birdState.active,
      playing: birdState.playing,
      loading: birdState.loading,
      current: cur,
      idx: birdState.idx,
      total: birdState.items.length
    };
    birdListeners.forEach(function (fn) {
      try { fn(snap); } catch (_) {}
    });
  }

  function onBirdState(fn) {
    if (typeof fn === "function") birdListeners.push(fn);
  }

  function fadeBirdVolume(target, ms) {
    cancelAnimationFrame(fadeRaf);
    var start = birdAudio.volume;
    var t0 = performance.now();
    var dur = Math.max(80, ms || 500);
    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      birdAudio.volume = Math.max(0, Math.min(1, start + (target - start) * p));
      if (p < 1) fadeRaf = requestAnimationFrame(step);
    }
    fadeRaf = requestAnimationFrame(step);
  }

  function stopBirdAudio() {
    clearTimeout(stallTimer);
    cancelAnimationFrame(fadeRaf);
    birdState.playing = false;
    birdState.loading = false;
    try {
      birdAudio.pause();
      birdAudio.removeAttribute("src");
      birdAudio.load();
    } catch (_) {}
    emitBird();
  }

  function startCurrentBird(targetVol) {
    var cur = birdState.items[birdState.idx];
    if (!cur || !cur.audioUrl) {
      birdState.playing = false;
      birdState.loading = false;
      emitBird();
      return;
    }
    clearTimeout(stallTimer);
    birdState.loading = true;
    emitBird();

    var vol = typeof targetVol === "number" ? targetVol : 0.62;
    birdAudio.volume = 0.01;
    birdAudio.src = cur.audioUrl;
    birdAudio.play().catch(function () {
      birdState.loading = false;
      emitBird();
    });

    stallTimer = setTimeout(function () {
      if (birdState.loading && (birdState.active || birdState.ambientMix)) {
        tryNextBirdOnFail(vol);
      }
    }, 5500);
  }

  function tryNextBirdOnFail(targetVol) {
    birdState.failCount += 1;
    if (birdState.failCount < Math.min(4, birdState.items.length)) {
      birdState.idx = (birdState.idx + 1) % birdState.items.length;
      startCurrentBird(targetVol);
    } else {
      birdState.loading = false;
      birdState.playing = false;
      emitBird();
    }
  }

  birdAudio.addEventListener("playing", function () {
    clearTimeout(stallTimer);
    birdState.failCount = 0;
    birdState.loading = false;
    birdState.playing = true;
    fadeBirdVolume(birdState.active ? 0.62 : 0.22, 650);
    emitBird();
  });

  birdAudio.addEventListener("error", function () {
    if (birdState.active || birdState.ambientMix) {
      tryNextBirdOnFail(birdState.active ? 0.62 : 0.22);
    }
  });

  /* ------------------------------------------------------------------------
     1. Real Local Wild Birdsong Recordings (iNaturalist CORS:* API)
     ------------------------------------------------------------------------ */
  function fetchLocalBirds(lat, lng) {
    var key = lat.toFixed(1) + "," + lng.toFixed(1);
    if (birdCache[key]) {
      birdState.bucketKey = key;
      birdState.items = birdCache[key];
      birdState.idx = 0;
      if (birdState.active) startCurrentBird(0.62);
      else emitBird();
      return Promise.resolve(birdState.items);
    }

    var url =
      "https://api.inaturalist.org/v1/observations?lat=" +
      encodeURIComponent(lat.toFixed(4)) +
      "&lng=" +
      encodeURIComponent(lng.toFixed(4)) +
      "&radius=140&sounds=true&iconic_taxa=Aves&per_page=14&locale=zh-CN";

    return fetchJsonTimeout(url, 4800)
      .then(function (data) {
        var out = [];
        var seenAudio = {};
        var results = (data && data.results) || [];
        results.forEach(function (obs) {
          var sounds = obs.sounds || [];
          var playable = null;
          for (var i = 0; i < sounds.length; i++) {
            var u = sounds[i] && sounds[i].file_url;
            if (u && u.indexOf("https://") === 0 && /\.(m4a|mp3|ogg|wav)(\?|$)/i.test(u)) {
              playable = u;
              break;
            }
          }
          if (!playable || seenAudio[playable]) return;
          seenAudio[playable] = true;

          var tax = obs.taxon || {};
          var commonName = tax.preferred_common_name || tax.name || "当地野鸟";
          var coords = obs.geojson && obs.geojson.coordinates;
          var oLng = coords ? coords[0] : lng;
          var oLat = coords ? coords[1] : lat;
          var thumb =
            (obs.observation_photos && obs.observation_photos[0] && obs.observation_photos[0].photo && obs.observation_photos[0].photo.url) ||
            (tax.default_photo && tax.default_photo.square_url) ||
            "";
          if (thumb) thumb = thumb.replace("square.", "small.");

          out.push({
            name: commonName,
            latin: tax.name || "",
            audioUrl: playable,
            thumbUrl: thumb,
            lat: oLat,
            lng: oLng,
            distKm: Math.max(1, Math.round(haversineKm(lng, lat, oLng, oLat)))
          });
        });

        out.sort(function (a, b) {
          var aNamed = a.name !== "鸟纲" && a.name !== "当地野鸟" ? 0 : 1;
          var bNamed = b.name !== "鸟纲" && b.name !== "当地野鸟" ? 0 : 1;
          if (aNamed !== bNamed) return aNamed - bNamed;
          return a.distKm - b.distKm;
        });

        birdCache[key] = out;
        birdState.bucketKey = key;
        birdState.items = out;
        birdState.idx = 0;
        birdState.failCount = 0;
        if (birdState.active && out.length) {
          startCurrentBird(0.62);
        } else {
          emitBird();
        }
        return out;
      })
      .catch(function () {
        emitBird();
        return [];
      });
  }

  function setBirdModeActive(active) {
    birdState.active = Boolean(active);
    if (birdState.active) {
      birdState.ambientMix = false;
      if (birdState.items.length) {
        startCurrentBird(0.62);
      } else {
        emitBird();
      }
    } else if (!birdState.ambientMix) {
      stopBirdAudio();
    }
  }

  // Subtle background birdsong layer when crosshair rests over a park/wetland in FM mode
  function setParkAmbientBird(shouldPlay) {
    if (birdState.active) return;
    if (shouldPlay && birdState.items.length) {
      if (!birdState.ambientMix) {
        birdState.ambientMix = true;
        startCurrentBird(0.18);
      }
    } else if (birdState.ambientMix) {
      birdState.ambientMix = false;
      stopBirdAudio();
    }
  }

  function nextBird() {
    if (!birdState.items.length) return;
    birdState.idx = (birdState.idx + 1) % birdState.items.length;
    birdState.failCount = 0;
    if (birdState.active) {
      startCurrentBird(0.62);
    } else {
      emitBird();
    }
  }

  /* ------------------------------------------------------------------------
     2. Real Local Wildlife / Flora Micro-Photos (for Hover Reticle Thumbnail)
     ------------------------------------------------------------------------ */
  function fetchLocalNaturePhoto(lat, lng) {
    var key = lat.toFixed(1) + "," + lng.toFixed(1);
    if (naturePhotoCache[key]) return Promise.resolve(naturePhotoCache[key]);

    var url =
      "https://api.inaturalist.org/v1/observations?lat=" +
      encodeURIComponent(lat.toFixed(4)) +
      "&lng=" +
      encodeURIComponent(lng.toFixed(4)) +
      "&radius=32&photos=true&quality_grade=research&per_page=8&locale=zh-CN";

    return fetchJsonTimeout(url, 4200)
      .then(function (data) {
        var list = [];
        ((data && data.results) || []).forEach(function (obs) {
          var tax = obs.taxon || {};
          var photo = obs.observation_photos && obs.observation_photos[0] && obs.observation_photos[0].photo;
          var thumb = (photo && photo.url) || (tax.default_photo && tax.default_photo.square_url) || "";
          if (!thumb || thumb.indexOf("https://") !== 0) return;
          var name = tax.preferred_common_name || tax.name;
          if (!name) return;
          list.push({
            name: name,
            thumbUrl: thumb.replace("square.", "small.")
          });
        });
        naturePhotoCache[key] = list;
        return list;
      })
      .catch(function () {
        return [];
      });
  }

  /* ------------------------------------------------------------------------
     3. Open-Meteo Real-Time Air Quality (AQI / PM2.5) & Exact Elevation
     ------------------------------------------------------------------------ */
  function fetchAirQuality(lat, lng) {
    var key = lat.toFixed(1) + "," + lng.toFixed(1);
    if (aqiCache[key]) return Promise.resolve(aqiCache[key]);

    var url =
      "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" +
      encodeURIComponent(lat.toFixed(4)) +
      "&longitude=" +
      encodeURIComponent(lng.toFixed(4)) +
      "&current=pm2_5,us_aqi";

    return fetchJsonTimeout(url, 4000)
      .then(function (data) {
        var cur = (data && data.current) || {};
        var aqi = typeof cur.us_aqi === "number" ? Math.round(cur.us_aqi) : null;
        var pm25 = typeof cur.pm2_5 === "number" ? Math.round(cur.pm2_5) : null;
        var elev = typeof data.elevation === "number" ? Math.round(data.elevation) : null;
        var out = { aqi: aqi, pm25: pm25, elevation: elev };
        aqiCache[key] = out;
        return out;
      })
      .catch(function () {
        return { aqi: null, pm25: null, elevation: null };
      });
  }

  /* ------------------------------------------------------------------------
     4. Real-Time International Space Station (WhereTheISS CORS:* API)
     ------------------------------------------------------------------------ */
  function fetchISS() {
    return fetchJsonTimeout("https://api.wheretheiss.at/v1/satellites/25544", 4200)
      .then(function (d) {
        if (!d || typeof d.latitude !== "number" || typeof d.longitude !== "number") return issData;
        issData = {
          lat: d.latitude,
          lng: d.longitude,
          altitudeKm: Math.round(d.altitude || 420),
          velocityKmh: Math.round(d.velocity || 27600),
          visibility: d.visibility || "daylight"
        };
        return issData;
      })
      .catch(function () {
        return issData;
      });
  }

  /* ------------------------------------------------------------------------
     5. Real-Time Global 24h Earthquakes (USGS CORS:* API)
     ------------------------------------------------------------------------ */
  function fetchGlobalQuakes() {
    var now = Date.now();
    if (quakesCache.items.length && now - quakesCache.ts < 300000) {
      return Promise.resolve(quakesCache.items);
    }
    return fetchJsonTimeout("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson", 4500)
      .then(function (fc) {
        var feats = (fc && fc.features) || [];
        var list = feats
          .filter(function (f) { return f && f.geometry && f.geometry.coordinates && f.properties; })
          .slice(0, 38)
          .map(function (f) {
            var c = f.geometry.coordinates;
            var p = f.properties;
            var hrs = Math.max(0.1, (now - (p.time || now)) / 3600000);
            var ago = hrs < 1 ? Math.round(hrs * 60) + "分钟前" : hrs.toFixed(1) + "小时前";
            return {
              id: f.id,
              lng: c[0],
              lat: c[1],
              depthKm: Math.round(c[2] || 10),
              mag: Number((p.mag || 2.5).toFixed(1)),
              place: p.place || "地震震中",
              timeAgo: ago
            };
          });
        quakesCache = { ts: now, items: list };
        return list;
      })
      .catch(function () {
        return quakesCache.items;
      });
  }

  /* ------------------------------------------------------------------------
     6. Antipode Portal, Same-Latitude World Twins & Local Greeting Voice Egg
     ------------------------------------------------------------------------ */
  function getAntipode(lat, lng) {
    var aLat = -lat;
    var aLng = lng >= 0 ? lng - 180 : lng + 180;
    return { lat: aLat, lng: aLng };
  }

  function getSameLatitudeTwins(lat, lng) {
    var candidates = WORLD_CITIES.filter(function (c) {
      return haversineKm(lng, lat, c.lng, c.lat) > 900;
    }).map(function (c) {
      return {
        name: c.name,
        lat: c.lat,
        lng: c.lng,
        latDiff: Math.abs(c.lat - lat)
      };
    });
    candidates.sort(function (a, b) { return a.latDiff - b.latDiff; });
    return candidates.slice(0, 3);
  }

  function speakGreeting(regionId, fallbackName) {
    if (!("speechSynthesis" in window)) return false;
    try {
      window.speechSynthesis.cancel();
      var g = GREETINGS[regionId] || {
        text: "欢迎探索 " + (fallbackName || "这片坐标视区") + "。",
        lang: "zh-CN"
      };
      var u = new SpeechSynthesisUtterance(g.text);
      u.lang = g.lang;
      u.rate = 0.96;
      u.pitch = 1.0;
      u.volume = 0.85;
      window.speechSynthesis.speak(u);
      return true;
    } catch (_) {
      return false;
    }
  }

  return {
    fetchLocalBirds: fetchLocalBirds,
    setBirdModeActive: setBirdModeActive,
    setParkAmbientBird: setParkAmbientBird,
    nextBird: nextBird,
    stopBirdAudio: stopBirdAudio,
    onBirdState: onBirdState,
    getBirdState: function () {
      return {
        active: birdState.active,
        playing: birdState.playing,
        loading: birdState.loading,
        current: birdState.items[birdState.idx] || null,
        idx: birdState.idx,
        total: birdState.items.length
      };
    },
    fetchLocalNaturePhoto: fetchLocalNaturePhoto,
    fetchAirQuality: fetchAirQuality,
    fetchISS: fetchISS,
    getCachedISS: function () { return issData; },
    fetchGlobalQuakes: fetchGlobalQuakes,
    getAntipode: getAntipode,
    getSameLatitudeTwins: getSameLatitudeTwins,
    speakGreeting: speakGreeting
  };
})();
