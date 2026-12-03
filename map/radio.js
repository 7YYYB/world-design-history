/* ==========================================================================
   TOPOGRAPHICA II — Radio Garden-Style Live Regional Broadcast Engine
   Discovers HTTPS broadcasts via Radio Browser API + verified regional streams,
   plays MP3/AAC natively and .m3u8 via hls.js, with automatic failover.
   ========================================================================== */

window.TopoRadio = (function () {
  "use strict";

  var API_MIRRORS = [
    "https://de1.api.radio-browser.info",
    "https://fi1.api.radio-browser.info",
    "https://at1.api.radio-browser.info"
  ];

  // Verified HTTPS regional fallback bank so every region plays cleanly
  var REGIONAL_BANKS = [
    {
      id: "henan",
      regionLabel: "河南 郑州",
      lat: 34.769,
      lng: 113.688,
      keywords: ["河南", "郑州", "henan", "zhengzhou", "洛阳", "开封", "honan"],
      stations: [
        { name: "80后音悦台 河南网络电台", region: "河南", url: "https://play-radio-stream3.hndt.com/now/SFZeH2cb/chunklist.m3u8", lat: 34.756, lng: 113.668, isHls: true },
        { name: "河南广播电台", region: "河南", url: "https://lhttp.qtfm.cn/live/20500038/64k.mp3", lat: 34.765, lng: 113.715, isHls: false },
        { name: "CNR-3 音乐之声", region: "中国之声", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "beijing",
      regionLabel: "北京",
      lat: 39.904,
      lng: 116.407,
      keywords: ["北京", "beijing", "天津", "河北", "廊坊"],
      stations: [
        { name: "北京交通广播 FM103.9", region: "北京", url: "https://lhttp.qingting.fm/live/336/64k.mp3", lat: 39.914, lng: 116.447, isHls: false },
        { name: "北京新闻广播", region: "北京", url: "https://lhttp.qtfm.cn/live/339/64k.mp3", lat: 39.905, lng: 116.432, isHls: false },
        { name: "CNR-1 中国之声", region: "北京", url: "https://lhttp.qtfm.cn/live/15318317/64k.mp3", lat: 39.907, lng: 116.342, isHls: false }
      ]
    },
    {
      id: "east",
      regionLabel: "华东 上海",
      lat: 31.236,
      lng: 121.501,
      keywords: ["上海", "shanghai", "江苏", "jiangsu", "浙江", "杭州", "南京", "苏州"],
      stations: [
        { name: "江苏经典流行音乐广播", region: "江苏 / 华东", url: "https://lhttp.qtfm.cn/live/4938/64k.mp3", lat: 32.043, lng: 118.783, isHls: false },
        { name: "华东音乐之声", region: "华东", url: "https://lhttp.qtfm.cn/live/20211686/64k.mp3", lat: null, lng: null, isHls: false },
        { name: "CNR-3 音乐之声", region: "全国", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "south",
      regionLabel: "香港 粤港澳",
      lat: 22.282,
      lng: 114.159,
      keywords: ["香港", "hong kong", "广东", "guangdong", "kwangtung", "深圳", "广州", "广西", "澳门"],
      stations: [
        { name: "怀集音乐之声", region: "粤语 / 华南", url: "https://lhttp.qingting.fm/live/4804/64k.mp3", lat: null, lng: null, isHls: false },
        { name: "两广之声音乐台", region: "两广 / 粤港澳", url: "https://lhttp.qtfm.cn/live/20500149/64k.mp3", lat: null, lng: null, isHls: false },
        { name: "清晨音乐台", region: "华南", url: "https://lhttp.qingting.fm/live/4915/64k.mp3", lat: null, lng: null, isHls: false }
      ]
    },
    {
      id: "southwest",
      regionLabel: "重庆 西南",
      lat: 29.557,
      lng: 106.577,
      keywords: ["重庆", "chongqing", "四川", "成都", "云南", "贵州"],
      stations: [
        { name: "清晨音乐台", region: "西南", url: "https://lhttp.qingting.fm/live/4915/64k.mp3", lat: null, lng: null, isHls: false },
        { name: "CNR-3 音乐之声", region: "全国", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true },
        { name: "CNR-1 中国之声", region: "全国", url: "https://lhttp.qtfm.cn/live/15318317/64k.mp3", lat: null, lng: null, isHls: false }
      ]
    },
    {
      id: "japan",
      regionLabel: "东京 日本",
      lat: 35.659,
      lng: 139.701,
      keywords: ["东京", "tokyo", "日本", "japan", "大阪", "osaka", "kanagawa", "涉谷", "涩谷"],
      stations: [
        { name: "Retro-Ko Radio", region: "神奈川 / 东京圈", url: "https://radio.retroko.com/listen/retroko/radio.mp3", lat: 35.707, lng: 139.666, isHls: false },
        { name: "SOUND UP STATION NFRS", region: "大阪 / 日本", url: "https://stream2.rcast.net/70945", lat: 34.639, lng: 135.502, isHls: false }
      ]
    },
    {
      id: "us",
      regionLabel: "旧金山 北美",
      lat: 37.793,
      lng: -122.412,
      keywords: ["旧金山", "san francisco", "california", "new york", "united states", "america", "us"],
      stations: [
        { name: "SomaFM Groove Salad", region: "San Francisco", url: "https://ice4.somafm.com/groovesalad-128-mp3", lat: 37.809, lng: -122.409, isHls: false },
        { name: "Classic Vinyl HD", region: "New York", url: "https://icecast.walmradio.com:8443/classic", lat: 40.752, lng: -73.975, isHls: false }
      ]
    },
    {
      id: "europe",
      regionLabel: "苏黎世 欧洲",
      lat: 47.372,
      lng: 8.542,
      keywords: ["苏黎世", "zurich", "zürich", "switzerland", "germany", "france", "berlin", "paris", "london", "ch"],
      stations: [
        { name: "Radio Swiss Jazz", region: "Switzerland", url: "https://stream.srg-ssr.ch/m/rsj/mp3_128", lat: 47.372, lng: 8.542, isHls: false },
        { name: "Deutschlandfunk DLF", region: "Berlin", url: "https://st01.sslstream.dlf.de/dlf/01/128/mp3/stream.mp3?aggregator=web", lat: 52.48, lng: 13.335, isHls: false },
        { name: "RMC Info Talk Sport", region: "France", url: "https://audio.bfmtv.com/rmcradio_128.mp3", lat: 47.279, lng: 3.164, isHls: false }
      ]
    }
  ];

  var audio = document.createElement("audio");
  audio.preload = "none";
  audio.volume = 0;

  var hls = null;
  var enabled = true;
  var userActivated = false;
  var status = "idle"; // "idle" | "ready" | "tuning" | "playing" | "paused"
  var regionLabel = "搜寻当地频段";
  var regionStations = [];
  var stationIdx = 0;
  var failAttempts = 0;
  var stallTimer = null;
  var fadeRaf = null;
  var regionCache = {};
  var listeners = [];
  var lastBucketKey = "";

  function haversineKm(lng1, lat1, lng2, lat2) {
    var R = 6371;
    var r = Math.PI / 180;
    var dLat = (lat2 - lat1) * r;
    var dLng = (lng2 - lng1) * r;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function emit() {
    var cur = regionStations[stationIdx] || null;
    var snapshot = {
      enabled: enabled,
      userActivated: userActivated,
      status: status,
      regionLabel: regionLabel,
      station: cur,
      stationIdx: stationIdx,
      total: regionStations.length
    };
    listeners.forEach(function (fn) {
      try { fn(snapshot); } catch (_) {}
    });
    if (window.TopoSound && typeof window.TopoSound.setRadioActive === "function") {
      window.TopoSound.setRadioActive(status === "playing" && enabled);
    }
  }

  function onStateChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function supportsHls() {
    return Boolean(
      (window.Hls && window.Hls.isSupported()) ||
      audio.canPlayType("application/vnd.apple.mpegurl")
    );
  }

  function isPlayableStation(st) {
    if (!st || !st.url || st.url.indexOf("https://") !== 0) return false;
    var isHls = Boolean(st.isHls || st.url.indexOf(".m3u8") !== -1);
    if (isHls && !supportsHls()) return false;
    return true;
  }

  function destroyStream() {
    clearTimeout(stallTimer);
    cancelAnimationFrame(fadeRaf);
    if (hls) {
      try { hls.destroy(); } catch (_) {}
      hls = null;
    }
    try {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    } catch (_) {}
  }

  function fadeVolumeTo(target, durationMs) {
    cancelAnimationFrame(fadeRaf);
    var startVol = audio.volume;
    var startTs = performance.now();
    function step(now) {
      var p = Math.min(1, (now - startTs) / Math.max(80, durationMs || 500));
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * p));
      if (p < 1) fadeRaf = requestAnimationFrame(step);
    }
    fadeRaf = requestAnimationFrame(step);
  }

  function handleStreamFailure() {
    clearTimeout(stallTimer);
    if (!enabled || !userActivated || !regionStations.length) return;
    failAttempts += 1;
    if (failAttempts < Math.min(4, regionStations.length)) {
      stationIdx = (stationIdx + 1) % regionStations.length;
      startCurrentStation(true);
    } else {
      status = "ready";
      emit();
    }
  }

  audio.addEventListener("playing", function () {
    clearTimeout(stallTimer);
    failAttempts = 0;
    status = "playing";
    fadeVolumeTo(0.55, 620);
    emit();
  });

  audio.addEventListener("error", function () {
    if (status === "tuning" || status === "playing") {
      handleStreamFailure();
    }
  });

  function startCurrentStation(isRetry) {
    var st = regionStations[stationIdx];
    if (!st) return;

    destroyStream();

    if (!enabled) {
      status = "paused";
      emit();
      return;
    }
    if (!userActivated) {
      status = "ready";
      emit();
      return;
    }

    status = "tuning";
    emit();
    if (!isRetry && window.TopoSound && typeof window.TopoSound.playTuningSweep === "function") {
      window.TopoSound.playTuningSweep(0.42);
    }

    audio.volume = 0.01;
    var isHls = Boolean(st.isHls || st.url.indexOf(".m3u8") !== -1);

    clearTimeout(stallTimer);
    stallTimer = setTimeout(function () {
      if (status === "tuning") handleStreamFailure();
    }, 6000);

    if (isHls && window.Hls && window.Hls.isSupported()) {
      hls = new window.Hls({ enableWorker: true, lowLatencyMode: false, maxBufferLength: 16 });
      hls.on(window.Hls.Events.ERROR, function (_, data) {
        if (data && data.fatal) handleStreamFailure();
      });
      hls.loadSource(st.url);
      hls.attachMedia(audio);
      hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
        if (!enabled || !userActivated) return;
        audio.play().catch(function () {});
      });
    } else {
      audio.src = st.url;
      audio.play().catch(function () {});
    }
  }

  function pickFallbackBank(lat, lng, placeInfo) {
    var text = (
      (placeInfo && placeInfo.state ? placeInfo.state + " " : "") +
      (placeInfo && placeInfo.city ? placeInfo.city + " " : "") +
      (placeInfo && placeInfo.label ? placeInfo.label : "")
    ).toLowerCase();

    for (var i = 0; i < REGIONAL_BANKS.length; i++) {
      var b = REGIONAL_BANKS[i];
      for (var k = 0; k < b.keywords.length; k++) {
        if (text.indexOf(b.keywords[k].toLowerCase()) !== -1) return b;
      }
    }

    var nearest = REGIONAL_BANKS[0];
    var bestDist = Infinity;
    REGIONAL_BANKS.forEach(function (bank) {
      var d = haversineKm(lng, lat, bank.lng, bank.lat);
      if (d < bestDist) {
        bestDist = d;
        nearest = bank;
      }
    });
    return nearest;
  }

  function fetchRadioBrowser(queryPath) {
    var idx = 0;
    function tryNext() {
      if (idx >= API_MIRRORS.length) return Promise.resolve([]);
      var url = API_MIRRORS[idx++] + queryPath;
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 3800);
      return fetch(url, { signal: ctrl.signal })
        .then(function (r) {
          clearTimeout(timer);
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .catch(function () {
          clearTimeout(timer);
          return tryNext();
        });
    }
    return tryNext();
  }

  function mapApiStation(raw, centerLat, centerLng, fallbackRegion) {
    var url = raw.url_resolved || raw.url || "";
    var sLat = typeof raw.geo_lat === "number" ? raw.geo_lat : null;
    var sLng = typeof raw.geo_long === "number" ? raw.geo_long : null;
    return {
      name: String(raw.name || "").trim() || "Local FM",
      region: raw.state || raw.country || fallbackRegion || "Live FM",
      url: url,
      lat: sLat,
      lng: sLng,
      isHls: url.indexOf(".m3u8") !== -1 || Number(raw.hls) === 1,
      distKm: sLat !== null && sLng !== null ? haversineKm(centerLng, centerLat, sLng, sLat) : 9999
    };
  }

  function dedupeAndFilter(list) {
    var seen = {};
    var out = [];
    list.forEach(function (st) {
      if (!isPlayableStation(st)) return;
      var cleanName = (st.name || "").toLowerCase();
      if (seen[st.url] || seen[cleanName]) return;
      seen[st.url] = true;
      seen[cleanName] = true;
      out.push(st);
    });
    return out;
  }

  function tuneToRegion(lat, lng, placeInfo) {
    var bucketKey = lat.toFixed(1) + "," + lng.toFixed(1) + "|" + ((placeInfo && placeInfo.countryCode) || "");
    if (bucketKey === lastBucketKey && regionStations.length) {
      return Promise.resolve(regionStations);
    }
    lastBucketKey = bucketKey;

    var bank = pickFallbackBank(lat, lng, placeInfo);
    regionLabel = (placeInfo && (placeInfo.city || placeInfo.state || placeInfo.label)) || bank.regionLabel;

    if (regionCache[bucketKey]) {
      regionStations = regionCache[bucketKey];
      stationIdx = 0;
      failAttempts = 0;
      startCurrentStation(false);
      return Promise.resolve(regionStations);
    }

    // Immediate bank stations while live Radio Browser enriches nearby geo stations
    var immediate = dedupeAndFilter(bank.stations.slice());
    if (immediate.length) {
      regionStations = immediate;
      stationIdx = 0;
      failAttempts = 0;
      startCurrentStation(false);
    }

    var cc = ((placeInfo && placeInfo.countryCode) || "").toUpperCase();
    var cityHint = (placeInfo && (placeInfo.state || placeInfo.city)) || "";
    var tasks = [];

    if (cc) {
      tasks.push(
        fetchRadioBrowser(
          "/json/stations/search?countrycode=" + encodeURIComponent(cc) +
          "&has_geo_info=true&hidebroken=true&order=clickcount&reverse=true&limit=16"
        )
      );
      if (cityHint) {
        tasks.push(
          fetchRadioBrowser(
            "/json/stations/search?name=" + encodeURIComponent(cityHint.replace(/省|市|区/g, "")) +
            "&countrycode=" + encodeURIComponent(cc) + "&hidebroken=true&limit=12"
          )
        );
      }
      tasks.push(
        fetchRadioBrowser(
          "/json/stations/search?countrycode=" + encodeURIComponent(cc) +
          "&codec=MP3&hidebroken=true&order=clickcount&reverse=true&limit=16"
        )
      );
    }

    return Promise.all(tasks).then(function (batches) {
      var apiList = [];
      batches.forEach(function (arr) {
        if (!Array.isArray(arr)) return;
        arr.forEach(function (raw) {
          apiList.push(mapApiStation(raw, lat, lng, regionLabel));
        });
      });

      // Prefer geographically nearest stations within 600km first
      apiList.sort(function (a, b) {
        return a.distKm - b.distKm;
      });

      var nearbyGeo = apiList.filter(function (s) { return s.distKm <= 600; });
      var merged = dedupeAndFilter([].concat(nearbyGeo, bank.stations, apiList)).slice(0, 12);

      if (merged.length) {
        regionCache[bucketKey] = merged;
        var currentUrl = regionStations[stationIdx] && regionStations[stationIdx].url;
        regionStations = merged;
        var keepIdx = currentUrl ? regionStations.findIndex(function (s) { return s.url === currentUrl; }) : -1;
        if (keepIdx !== -1) {
          stationIdx = keepIdx;
          emit();
        } else {
          stationIdx = 0;
          failAttempts = 0;
          if (!userActivated || status !== "playing") {
            startCurrentStation(false);
          } else {
            emit();
          }
        }
      }
      return regionStations;
    });
  }

  function tuneToStation(station) {
    if (!station) return;
    userActivated = true;
    enabled = true;
    var idx = regionStations.findIndex(function (s) { return s.url === station.url; });
    if (idx === -1) {
      regionStations.unshift(station);
      idx = 0;
    }
    stationIdx = idx;
    failAttempts = 0;
    startCurrentStation(false);
  }

  function nextStation() {
    if (!regionStations.length) return;
    userActivated = true;
    enabled = true;
    stationIdx = (stationIdx + 1) % regionStations.length;
    failAttempts = 0;
    startCurrentStation(false);
  }

  function unlockAndPlay() {
    userActivated = true;
    enabled = true;
    if (status !== "playing" && status !== "tuning" && regionStations.length) {
      startCurrentStation(false);
    }
  }

  function toggle() {
    userActivated = true;
    if (enabled && (status === "playing" || status === "tuning")) {
      enabled = false;
      destroyStream();
      status = "paused";
      emit();
    } else {
      enabled = true;
      failAttempts = 0;
      if (regionStations.length) startCurrentStation(false);
    }
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (!enabled) {
      destroyStream();
      status = "paused";
      emit();
    } else if (userActivated && regionStations.length) {
      failAttempts = 0;
      startCurrentStation(false);
    } else {
      emit();
    }
  }

  return {
    tuneToRegion: tuneToRegion,
    tuneToStation: tuneToStation,
    nextStation: nextStation,
    unlockAndPlay: unlockAndPlay,
    toggle: toggle,
    setEnabled: setEnabled,
    isEnabled: function () { return enabled; },
    isPlaying: function () { return status === "playing"; },
    getRegionStations: function () { return regionStations.slice(); },
    getState: function () {
      return {
        enabled: enabled,
        userActivated: userActivated,
        status: status,
        regionLabel: regionLabel,
        station: regionStations[stationIdx] || null,
        stationIdx: stationIdx,
        total: regionStations.length
      };
    },
    onStateChange: onStateChange
  };
})();
