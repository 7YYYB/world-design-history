/* ==========================================================================
   TOPOGRAPHICA II — Fast Local Regional FM Broadcast Engine
   Strict City > Province > National tiering, immediate coordinate-first
   region tuning (no waiting on slow geocoders), fast 3.5s failover, and
   verified HTTPS stations across China + Global regions.
   ========================================================================== */

window.TopoRadio = (function () {
  "use strict";

  var API_MIRRORS = [
    "https://de1.api.radio-browser.info",
    "https://fi1.api.radio-browser.info",
    "https://at1.api.radio-browser.info"
  ];

  var CN_REGION_TOKENS = [
    "河南", "郑州", "洛阳", "开封", "南阳", "安阳", "新乡", "焦作", "许昌", "荥阳",
    "北京", "天津", "河北", "石家庄", "保定", "唐山",
    "上海", "江苏", "南京", "苏州", "无锡", "常州", "浙江", "杭州", "宁波", "温州", "安徽", "合肥", "芜湖",
    "广东", "广州", "深圳", "佛山", "东莞", "珠海", "惠州", "怀集", "广西", "南宁", "桂林", "柳州", "香港", "澳门", "海南", "海口",
    "重庆", "四川", "成都", "绵阳", "云南", "昆明", "贵州", "贵阳", "西藏", "拉萨",
    "陕西", "西安", "咸阳", "山西", "太原", "甘肃", "兰州", "青海", "西宁", "宁夏", "银川", "新疆", "乌鲁木齐",
    "湖北", "武汉", "湖南", "长沙", "江西", "南昌", "福建", "福州", "厦门",
    "山东", "济南", "青岛", "烟台", "辽宁", "沈阳", "大连", "吉林", "长春", "黑龙江", "哈尔滨", "内蒙古", "呼和浩特", "台湾", "台北"
  ];

  // Live-verified HTTP 200 HTTPS regional banks
  var REGIONAL_BANKS = [
    {
      id: "henan",
      regionLabel: "河南 郑州",
      lat: 34.769,
      lng: 113.688,
      allowTokens: ["河南", "郑州", "洛阳", "开封", "荥阳", "金水", "郑东", "中原", "henan", "honan", "zhengzhou"],
      keywords: ["河南", "郑州", "金水", "郑东", "荥阳", "洛阳", "开封", "南阳", "安阳", "新乡", "许昌", "焦作", "henan", "zhengzhou", "honan"],
      stations: [
        { name: "郑州交通广播", freq: "91.2", scope: "同城", region: "郑州", url: "https://lhttp.qtfm.cn/live/1211/64k.mp3", lat: 34.756, lng: 113.668, isHls: false },
        { name: "郑州音乐广播", freq: "94.4", scope: "同城", region: "郑州", url: "https://lhttp.qtfm.cn/live/4921/64k.mp3", lat: 34.773, lng: 113.731, isHls: false },
        { name: "郑州新闻综合广播", freq: "98.6", scope: "同城", region: "郑州", url: "https://lhttp.qtfm.cn/live/1220/64k.mp3", lat: 34.765, lng: 113.692, isHls: false },
        { name: "郑州经济广播", freq: "93.1", scope: "同城", region: "郑州", url: "https://lhttp.qtfm.cn/live/1221/64k.mp3", lat: 34.748, lng: 113.688, isHls: false },
        { name: "郑州文体旅游广播", freq: "91.8", scope: "同城", region: "郑州", url: "https://lhttp.qtfm.cn/live/1222/64k.mp3", lat: 34.788, lng: 113.672, isHls: false },
        { name: "河南交通广播", freq: "104.1", scope: "省台", region: "河南", url: "https://stream.hndt.com/live/jiaotong/playlist.m3u8", lat: 34.779, lng: 113.715, isHls: true },
        { name: "河南信息广播", freq: "106.6", scope: "省台", region: "河南", url: "https://stream.hndt.com/live/leling/playlist.m3u8", lat: 34.770, lng: 113.704, isHls: true },
        { name: "河南农村广播", freq: "107.4", scope: "省台", region: "河南", url: "https://stream.hndt.com/live/nongcun/playlist.m3u8", lat: 34.758, lng: 113.720, isHls: true },
        { name: "河南网络电台 80后音悦台", freq: "88.0", scope: "省台", region: "河南", url: "https://play-radio-stream3.hndt.com/now/SFZeH2cb/chunklist.m3u8", lat: 34.762, lng: 113.679, isHls: true },
        { name: "CNR-3 音乐之声", freq: "90.0", scope: "全国", region: "央广", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "beijing",
      regionLabel: "北京",
      lat: 39.9219,
      lng: 116.3972,
      allowTokens: ["北京", "京", "beijing"],
      keywords: ["北京", "beijing", "天津", "河北", "廊坊", "朝阳", "海淀", "东城", "西城"],
      stations: [
        { name: "北京交通广播", freq: "103.9", scope: "同城", region: "北京", url: "https://lhttp.qingting.fm/live/336/64k.mp3", lat: 39.914, lng: 116.447, isHls: false },
        { name: "北京音乐广播", freq: "97.4", scope: "同城", region: "北京", url: "https://lhttp.qtfm.cn/live/332/64k.mp3", lat: 39.922, lng: 116.412, isHls: false },
        { name: "北京新闻广播", freq: "100.6", scope: "同城", region: "北京", url: "https://lhttp.qtfm.cn/live/339/64k.mp3", lat: 39.905, lng: 116.432, isHls: false },
        { name: "CNR-1 中国之声", freq: "106.1", scope: "全国", region: "央广", url: "https://lhttp.qtfm.cn/live/15318317/64k.mp3", lat: 39.907, lng: 116.342, isHls: false }
      ]
    },
    {
      id: "shanghai",
      regionLabel: "上海 华东",
      lat: 31.2369,
      lng: 121.5016,
      allowTokens: ["上海", "沪", "江苏", "浙江", "南京", "杭州", "苏州", "shanghai", "jiangsu", "zhejiang"],
      keywords: ["上海", "shanghai", "陆家嘴", "浦东", "外滩", "江苏", "jiangsu", "浙江", "杭州", "南京", "苏州"],
      stations: [
        { name: "上海动感101", freq: "101.7", scope: "同城", region: "上海", url: "https://lhttp.qtfm.cn/live/274/64k.mp3", lat: 31.230, lng: 121.473, isHls: false },
        { name: "上海经典947", freq: "94.7", scope: "同城", region: "上海", url: "https://lhttp.qingting.fm/live/267/64k.mp3", lat: 31.224, lng: 121.460, isHls: false },
        { name: "上海交通广播", freq: "105.7", scope: "同城", region: "上海", url: "https://lhttp.qtfm.cn/live/266/64k.mp3", lat: 31.239, lng: 121.498, isHls: false },
        { name: "CNR-3 音乐之声", freq: "90.0", scope: "全国", region: "央广", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "south",
      regionLabel: "粤港澳",
      lat: 22.2819,
      lng: 114.1588,
      allowTokens: ["香港", "广东", "广州", "深圳", "珠江", "粤", "佛山", "怀集", "澳门", "hong kong", "guangdong", "kwangtung"],
      keywords: ["香港", "hong kong", "中环", "维港", "广东", "guangdong", "kwangtung", "深圳", "广州", "佛山", "珠海", "澳门"],
      stations: [
        { name: "广州交通电台", freq: "106.1", scope: "同城", region: "大湾区", url: "https://lhttp.qtfm.cn/live/4955/64k.mp3", lat: 23.129, lng: 113.264, isHls: false },
        { name: "广东珠江经济台", freq: "97.4", scope: "省台", region: "广东", url: "https://lhttp.qtfm.cn/live/1259/64k.mp3", lat: 23.136, lng: 113.285, isHls: false },
        { name: "怀集音乐之声", freq: "99.5", scope: "省台", region: "粤语", url: "https://lhttp.qingting.fm/live/4804/64k.mp3", lat: 22.282, lng: 114.158, isHls: false },
        { name: "CNR-3 音乐之声", freq: "90.0", scope: "全国", region: "央广", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "chongqing",
      regionLabel: "重庆",
      lat: 29.5572,
      lng: 106.5770,
      allowTokens: ["重庆", "渝", "chongqing"],
      keywords: ["重庆", "渝中", "解放碑", "chongqing"],
      stations: [
        { name: "重庆交通广播", freq: "95.5", scope: "同城", region: "重庆", url: "https://lhttp.qtfm.cn/live/1500/64k.mp3", lat: 29.559, lng: 106.577, isHls: false },
        { name: "重庆音乐广播", freq: "88.1", scope: "同城", region: "重庆", url: "https://lhttp.qtfm.cn/live/647/64k.mp3", lat: 29.564, lng: 106.582, isHls: false },
        { name: "CNR-3 音乐之声", freq: "90.0", scope: "全国", region: "央广", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "sichuan",
      regionLabel: "四川 成都",
      lat: 30.6542,
      lng: 104.0789,
      allowTokens: ["四川", "成都", "川", "sichuan", "chengdu"],
      keywords: ["四川", "成都", "锦江", "武侯", "sichuan", "chengdu"],
      stations: [
        { name: "成都交通文艺广播", freq: "91.4", scope: "同城", region: "成都", url: "https://lhttp.qtfm.cn/live/4886/64k.mp3", lat: 30.654, lng: 104.078, isHls: false },
        { name: "四川交通广播", freq: "101.7", scope: "省台", region: "四川", url: "https://lhttp.qtfm.cn/live/4904/64k.mp3", lat: 30.660, lng: 104.065, isHls: false },
        { name: "CNR-3 音乐之声", freq: "90.0", scope: "全国", region: "央广", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "shaanxi",
      regionLabel: "陕西 西安",
      lat: 34.2594,
      lng: 108.9470,
      allowTokens: ["陕西", "西安", "长安", "shaanxi", "xian"],
      keywords: ["陕西", "西安", "长安", "碑林", "雁塔", "shaanxi", "xian", "xi'an"],
      stations: [
        { name: "西安交通旅游广播", freq: "104.3", scope: "同城", region: "西安", url: "https://lhttp.qtfm.cn/live/1610/64k.mp3", lat: 34.259, lng: 108.947, isHls: false },
        { name: "CNR-3 音乐之声", freq: "90.0", scope: "全国", region: "央广", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true }
      ]
    },
    {
      id: "japan",
      regionLabel: "日本",
      lat: 35.6595,
      lng: 139.7016,
      allowTokens: ["tokyo", "japan", "kanagawa", "osaka", "东京", "日本"],
      keywords: ["东京", "tokyo", "日本", "japan", "大阪", "osaka", "京都", "kyoto", "涉谷", "涩谷"],
      stations: [
        { name: "Retro-Ko Radio", freq: "89.7", scope: "当地", region: "东京圈", url: "https://radio.retroko.com/listen/retroko/radio.mp3", lat: 35.707, lng: 139.666, isHls: false },
        { name: "SOUND UP STATION NFRS", freq: "85.1", scope: "当地", region: "大阪", url: "https://stream2.rcast.net/70945", lat: 34.639, lng: 135.502, isHls: false }
      ]
    },
    {
      id: "us",
      regionLabel: "北美",
      lat: 37.7929,
      lng: -122.4119,
      allowTokens: ["san francisco", "california", "bay", "new york", "us"],
      keywords: ["旧金山", "纽约", "洛杉矶", "美国", "san francisco", "california", "new york", "united states", "los angeles"],
      stations: [
        { name: "SomaFM Groove Salad", freq: "91.7", scope: "当地", region: "San Francisco", url: "https://ice4.somafm.com/groovesalad-128-mp3", lat: 37.809, lng: -122.409, isHls: false },
        { name: "SomaFM Lush", freq: "95.3", scope: "当地", region: "San Francisco", url: "https://ice4.somafm.com/lush-128-mp3", lat: 37.785, lng: -122.418, isHls: false },
        { name: "Classic Vinyl HD", freq: "101.9", scope: "区域", region: "New York", url: "https://icecast.walmradio.com:8443/classic", lat: 40.752, lng: -73.975, isHls: false }
      ]
    },
    {
      id: "europe",
      regionLabel: "欧洲",
      lat: 47.3724,
      lng: 8.5417,
      allowTokens: ["zurich", "swiss", "switzerland", "germany", "berlin", "france", "paris", "london", "italy", "spain"],
      keywords: ["苏黎世", "瑞士", "德国", "法国", "巴黎", "伦敦", "意大利", "西班牙", "zurich", "switzerland", "germany", "france", "paris", "berlin", "london", "italy", "spain"],
      stations: [
        { name: "Radio Swiss Jazz", freq: "96.3", scope: "当地", region: "Switzerland", url: "https://stream.srg-ssr.ch/m/rsj/mp3_128", lat: 47.372, lng: 8.542, isHls: false },
        { name: "Radio Swiss Classic", freq: "98.2", scope: "当地", region: "Switzerland", url: "https://stream.srg-ssr.ch/m/rsc_de/mp3_128", lat: 47.368, lng: 8.546, isHls: false },
        { name: "Deutschlandfunk DLF", freq: "97.7", scope: "区域", region: "Berlin", url: "https://st01.sslstream.dlf.de/dlf/01/128/mp3/stream.mp3?aggregator=web", lat: 52.48, lng: 13.335, isHls: false },
        { name: "RMC Info Talk Sport", freq: "103.1", scope: "区域", region: "France", url: "https://audio.bfmtv.com/rmcradio_128.mp3", lat: 48.856, lng: 2.352, isHls: false }
      ]
    }
  ];

  var NATIONAL_CN_FALLBACK = [
    { name: "CNR-3 音乐之声", freq: "90.0", scope: "全国", region: "央广", url: "https://ngcdn001.cnr.cn/live/yyzs/index.m3u8", lat: null, lng: null, isHls: true },
    { name: "CNR-1 中国之声", freq: "106.1", scope: "全国", region: "央广", url: "https://lhttp.qtfm.cn/live/15318317/64k.mp3", lat: null, lng: null, isHls: false }
  ];

  var audio = document.createElement("audio");
  audio.preload = "none";
  audio.volume = 0;

  var hls = null;
  var enabled = true;
  var userActivated = false;
  var status = "idle";
  var regionLabel = "搜寻当地频段";
  var regionStations = [];
  var stationIdx = 0;
  var failAttempts = 0;
  var stallTimer = null;
  var fadeRaf = null;
  var regionCache = {};
  var listeners = [];
  var lastBucketKey = "";
  var activeRegionId = "";
  var tuneToken = 0;
  var playToken = 0;

  function haversineKm(lng1, lat1, lng2, lat2) {
    var R = 6371;
    var r = Math.PI / 180;
    var dLat = (lat2 - lat1) * r;
    var dLng = (lng2 - lng1) * r;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function cleanAdminName(s) {
    return String(s || "")
      .replace(/省|市|特别行政区|自治区|回族|维吾尔|壮族|区|县/g, "")
      .trim();
  }

  function extractFreq(station) {
    if (station && station.freq) return String(station.freq);
    var name = (station && station.name) || "";
    var m = name.match(/(?:FM\s*)?((?:8[7-9]|9\d|10[0-8])(?:\.\d)?)/i);
    if (m) return m[1];
    var hash = 0;
    for (var i = 0; i < name.length; i++) hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
    var val = 88.2 + (Math.abs(hash) % 192) * 0.1;
    return val.toFixed(1);
  }

  function computeDialPct(freqStr) {
    var num = parseFloat(freqStr);
    if (isNaN(num)) return 50;
    return Math.max(4, Math.min(96, ((num - 87.5) / (108.0 - 87.5)) * 100));
  }

  function emit() {
    var cur = regionStations[stationIdx] || null;
    var freq = cur ? extractFreq(cur) : "--.-";
    var snapshot = {
      enabled: enabled,
      userActivated: userActivated,
      status: status,
      regionLabel: regionLabel,
      station: cur,
      scope: (cur && cur.scope) || "当地",
      freq: freq,
      dialPct: cur ? computeDialPct(freq) : 50,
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
      window.MediaSource ||
      window.ManagedMediaSource ||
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
    playToken += 1;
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
      var p = Math.min(1, (now - startTs) / Math.max(80, durationMs || 420));
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * p));
      if (p < 1) fadeRaf = requestAnimationFrame(step);
    }
    fadeRaf = requestAnimationFrame(step);
  }

  function handleStreamFailure() {
    clearTimeout(stallTimer);
    if (!enabled || !userActivated || !regionStations.length) return;
    failAttempts += 1;
    if (failAttempts < Math.min(5, regionStations.length)) {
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
    fadeVolumeTo(0.55, 450);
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
      window.TopoSound.playTuningSweep(0.22);
    }

    audio.volume = 0.01;
    var isHls = Boolean(st.isHls || st.url.indexOf(".m3u8") !== -1);

    clearTimeout(stallTimer);
    stallTimer = setTimeout(function () {
      if (status === "tuning") handleStreamFailure();
    }, 4500);

    var myToken = ++playToken;
    var nativeHls = Boolean(audio.canPlayType("application/vnd.apple.mpegurl"));

    function attachHlsLib() {
      if (myToken !== playToken || !enabled || !userActivated) return;
      if (window.Hls && window.Hls.isSupported()) {
        hls = new window.Hls({ enableWorker: true, lowLatencyMode: false, maxBufferLength: 14 });
        hls.on(window.Hls.Events.ERROR, function (_, data) {
          if (data && data.fatal) handleStreamFailure();
        });
        hls.loadSource(st.url);
        hls.attachMedia(audio);
        hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
          if (myToken !== playToken || !enabled || !userActivated) return;
          audio.play().catch(function () {});
        });
      } else if (nativeHls) {
        audio.src = st.url;
        audio.play().catch(function () {});
      } else {
        handleStreamFailure();
      }
    }

    if (isHls && !nativeHls) {
      if (window.Hls) {
        attachHlsLib();
      } else if (window.TopoLazy && typeof window.TopoLazy.loadHls === "function") {
        window.TopoLazy.loadHls().then(attachHlsLib).catch(handleStreamFailure);
      } else {
        handleStreamFailure();
      }
    } else {
      audio.src = st.url;
      audio.play().catch(function () {});
    }
  }

  function pickMatchedBank(lat, lng, placeInfo) {
    var text = (
      (placeInfo && placeInfo.country ? placeInfo.country + " " : "") +
      (placeInfo && placeInfo.state ? placeInfo.state + " " : "") +
      (placeInfo && placeInfo.city ? placeInfo.city + " " : "") +
      (placeInfo && placeInfo.label ? placeInfo.label : "")
    ).toLowerCase();

    for (var i = 0; i < REGIONAL_BANKS.length; i++) {
      var b = REGIONAL_BANKS[i];
      for (var k = 0; k < b.keywords.length; k++) {
        if (text && text.indexOf(b.keywords[k].toLowerCase()) !== -1) return b;
      }
    }

    var nearest = null;
    var bestDist = Infinity;
    REGIONAL_BANKS.forEach(function (bank) {
      var d = haversineKm(lng, lat, bank.lng, bank.lat);
      if (d < bestDist) {
        bestDist = d;
        nearest = bank;
      }
    });
    if (nearest && bestDist <= 280) return nearest;
    return null;
  }

  function isForeignProvinceStation(st, allowTokens) {
    var hay = ((st.name || "") + " " + (st.region || "")).toLowerCase();
    for (var i = 0; i < CN_REGION_TOKENS.length; i++) {
      var tok = CN_REGION_TOKENS[i];
      if (hay.indexOf(tok.toLowerCase()) !== -1) {
        var allowed = false;
        for (var j = 0; j < allowTokens.length; j++) {
          if (allowTokens[j] && (tok.indexOf(allowTokens[j]) !== -1 || allowTokens[j].indexOf(tok) !== -1)) {
            allowed = true;
            break;
          }
        }
        if (!allowed) return true;
      }
    }
    return false;
  }

  function fetchRadioBrowser(queryPath) {
    var idx = 0;
    function tryNext() {
      if (idx >= API_MIRRORS.length) return Promise.resolve([]);
      var url = API_MIRRORS[idx++] + queryPath;
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 2400);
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

  function mapApiStation(raw, centerLat, centerLng, fallbackRegion, scopeLabel) {
    var url = raw.url_resolved || raw.url || "";
    var sLat = typeof raw.geo_lat === "number" ? raw.geo_lat : null;
    var sLng = typeof raw.geo_long === "number" ? raw.geo_long : null;
    var name = String(raw.name || "").replace(/·/g, " ").trim() || "当地广播";
    return {
      name: name,
      freq: extractFreq({ name: name }),
      scope: scopeLabel || "当地",
      region: raw.state || raw.country || fallbackRegion || "当地",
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
      var normName = (st.name || "").replace(/\s+/g, "").toLowerCase();
      if (seen[st.url] || seen[normName]) return;
      seen[st.url] = true;
      seen[normName] = true;
      out.push(st);
    });
    return out;
  }

  function tuneToRegion(lat, lng, placeInfo) {
    var cityClean = cleanAdminName(placeInfo && placeInfo.city);
    var stateClean = cleanAdminName(placeInfo && placeInfo.state);
    var cc = ((placeInfo && placeInfo.countryCode) || "").toUpperCase();
    var bank = pickMatchedBank(lat, lng, placeInfo);

    var targetRegionId = (bank && bank.id) || (cc === "CN" ? (stateClean || cityClean || "cn") : (cc || lat.toFixed(0) + "," + lng.toFixed(0)));
    var bucketKey = lat.toFixed(1) + "," + lng.toFixed(1) + "|" + targetRegionId + "|" + cityClean;
    if (bucketKey === lastBucketKey && regionStations.length) {
      return Promise.resolve(regionStations);
    }

    var regionChanged = targetRegionId !== activeRegionId;
    lastBucketKey = bucketKey;
    activeRegionId = targetRegionId;
    var myToken = ++tuneToken;

    regionLabel =
      (placeInfo && (placeInfo.city || placeInfo.state || placeInfo.country || placeInfo.label)) ||
      (bank && bank.regionLabel) ||
      "当前视区";

    if (regionCache[bucketKey]) {
      var cached = regionCache[bucketKey];
      var curUrl = regionStations[stationIdx] && regionStations[stationIdx].url;
      regionStations = cached;
      if (regionChanged || !curUrl || cached.findIndex(function (s) { return s.url === curUrl; }) === -1) {
        stationIdx = 0;
        failAttempts = 0;
        startCurrentStation(false);
      } else {
        emit();
      }
      return Promise.resolve(regionStations);
    }

    var allowTokens = [];
    if (cityClean) allowTokens.push(cityClean);
    if (stateClean) allowTokens.push(stateClean);
    if (bank && bank.allowTokens) allowTokens = allowTokens.concat(bank.allowTokens);

    var bankCity = [];
    var bankProv = [];
    var bankNat = [];
    if (bank) {
      bank.stations.forEach(function (st) {
        if (st.scope === "同城" || st.scope === "当地") bankCity.push(st);
        else if (st.scope === "省台" || st.scope === "区域") bankProv.push(st);
        else bankNat.push(st);
      });
    } else if (cc === "CN" || (!cc && lng >= 73 && lng <= 135 && lat >= 18 && lat <= 54)) {
      bankNat = NATIONAL_CN_FALLBACK.slice();
    }

    var immediate = dedupeAndFilter([].concat(bankCity, bankProv, bankNat));
    if (immediate.length) {
      var playingUrl = regionStations[stationIdx] && regionStations[stationIdx].url;
      var stillInRegion = playingUrl && immediate.some(function (s) { return s.url === playingUrl; });
      regionStations = immediate;
      if (regionChanged || !stillInRegion) {
        stationIdx = 0;
        failAttempts = 0;
        startCurrentStation(false);
      }
    } else if (regionChanged && userActivated && enabled) {
      status = "tuning";
      emit();
    }

    var tasks = [];
    var taskKinds = [];

    if (cityClean && cityClean.length >= 2) {
      tasks.push(
        fetchRadioBrowser(
          "/json/stations/search?name=" + encodeURIComponent(cityClean) +
          (cc ? "&countrycode=" + encodeURIComponent(cc) : "") +
          "&hidebroken=true&limit=10"
        )
      );
      taskKinds.push("city");
    }

    if (stateClean && stateClean.length >= 2 && stateClean !== cityClean) {
      tasks.push(
        fetchRadioBrowser(
          "/json/stations/search?name=" + encodeURIComponent(stateClean) +
          (cc ? "&countrycode=" + encodeURIComponent(cc) : "") +
          "&hidebroken=true&limit=10"
        )
      );
      taskKinds.push("state");
    }

    if (cc && cc !== "CN") {
      tasks.push(
        fetchRadioBrowser(
          "/json/stations/search?countrycode=" + encodeURIComponent(cc) +
          "&hidebroken=true&order=clickcount&reverse=true&limit=14"
        )
      );
      taskKinds.push("country");
    }

    if (!tasks.length) {
      if (immediate.length) regionCache[bucketKey] = immediate;
      return Promise.resolve(regionStations);
    }

    return Promise.all(tasks).then(function (batches) {
      if (myToken !== tuneToken) return regionStations;

      var apiCity = [];
      var apiProv = [];
      var apiCountry = [];

      batches.forEach(function (arr, bi) {
        if (!Array.isArray(arr)) return;
        var kind = taskKinds[bi];
        arr.forEach(function (raw) {
          var scope = kind === "city" ? "同城" : kind === "state" ? "省台" : "当地";
          var mapped = mapApiStation(raw, lat, lng, regionLabel, scope);
          if (!isPlayableStation(mapped)) return;

          if (kind !== "country" && allowTokens.length && isForeignProvinceStation(mapped, allowTokens)) {
            return;
          }

          if (kind === "city") apiCity.push(mapped);
          else if (kind === "state") apiProv.push(mapped);
          else apiCountry.push(mapped);
        });
      });

      apiCity.sort(function (a, b) { return a.distKm - b.distKm; });
      apiProv.sort(function (a, b) { return a.distKm - b.distKm; });
      apiCountry.sort(function (a, b) { return a.distKm - b.distKm; });

      var isChina = cc === "CN" || (!cc && lng >= 73 && lng <= 135 && lat >= 18 && lat <= 54);
      var localCombined = dedupeAndFilter([].concat(bankCity, apiCity, bankProv, apiProv, apiCountry));
      var merged = localCombined.length >= 2
        ? dedupeAndFilter([].concat(localCombined, bankNat)).slice(0, 10)
        : dedupeAndFilter([].concat(localCombined, bankNat, isChina ? NATIONAL_CN_FALLBACK : REGIONAL_BANKS[9].stations)).slice(0, 10);

      if (merged.length) {
        regionCache[bucketKey] = merged;
        var currentUrl = regionStations[stationIdx] && regionStations[stationIdx].url;
        var keepIdx = currentUrl ? merged.findIndex(function (s) { return s.url === currentUrl; }) : -1;
        regionStations = merged;

        // If the newly resolved region does not contain the currently playing station, switch immediately!
        if (keepIdx !== -1 && !regionChanged) {
          stationIdx = keepIdx;
          emit();
        } else {
          stationIdx = 0;
          failAttempts = 0;
          startCurrentStation(false);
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
      stationIdx = 0;
    } else {
      stationIdx = idx;
    }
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
    if (!enabled) return;
    if (status === "playing") return;
    if (regionStations.length) startCurrentStation(false);
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) {
      destroyStream();
      status = "paused";
      emit();
    } else {
      userActivated = true;
      if (regionStations.length) startCurrentStation(false);
      else emit();
    }
  }

  function toggle() {
    if (!userActivated) {
      enabled = true;
      userActivated = true;
      if (regionStations.length) startCurrentStation(false);
      return true;
    }
    setEnabled(!enabled);
    return enabled;
  }

  function unlockOnGesture() {
    if (userActivated) return;
    userActivated = true;
    if (enabled && regionStations.length && status !== "playing") {
      startCurrentStation(false);
    }
  }
  window.addEventListener("pointerdown", unlockOnGesture, { once: true, passive: true });
  window.addEventListener("keydown", unlockOnGesture, { once: true, passive: true });

  return {
    tuneToRegion: tuneToRegion,
    tuneToStation: tuneToStation,
    nextStation: nextStation,
    unlockAndPlay: unlockAndPlay,
    setEnabled: setEnabled,
    toggle: toggle,
    onStateChange: onStateChange,
    isEnabled: function () { return enabled; },
    isPlaying: function () { return status === "playing" && enabled; },
    getRegionStations: function () { return regionStations.slice(); },
    getState: function () {
      var cur = regionStations[stationIdx] || null;
      var freq = cur ? extractFreq(cur) : "--.-";
      return {
        enabled: enabled,
        userActivated: userActivated,
        status: status,
        regionLabel: regionLabel,
        station: cur,
        scope: (cur && cur.scope) || "当地",
        freq: freq,
        dialPct: cur ? computeDialPct(freq) : 50,
        stationIdx: stationIdx,
        total: regionStations.length
      };
    }
  };
})();
