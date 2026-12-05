/* ==========================================================================
   TOPOGRAPHICA II — Minimalist Swiss Cartography + 60fps Sculptural 2.5D +
   Minecraft /tp Command Bar + 3D Parallax Photo Lightbox +
   Global Country/Province 2-Level Explorer + Fast Local FM Broadcast
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     On-Demand Lazy Script Loader (Eliminates ~1.1 MB Render-Blocking JS)
     Loads hls.js only when playing an .m3u8 radio stream, and three.js only
     when entering 2.5D sculptural landmark mode.
     ------------------------------------------------------------------------ */
  var lazyPromises = {};
  function loadExternalScript(key, urls, checkFn) {
    if (checkFn()) return Promise.resolve(true);
    if (lazyPromises[key]) return lazyPromises[key];
    lazyPromises[key] = new Promise(function (resolve, reject) {
      var idx = 0;
      function tryNext() {
        if (checkFn()) { resolve(true); return; }
        if (idx >= urls.length) {
          delete lazyPromises[key];
          reject(new Error("Failed to load " + key));
          return;
        }
        var s = document.createElement("script");
        s.src = urls[idx++];
        s.async = true;
        s.onload = function () {
          if (checkFn()) resolve(true);
          else tryNext();
        };
        s.onerror = function () {
          s.remove();
          tryNext();
        };
        document.head.appendChild(s);
      }
      tryNext();
    });
    return lazyPromises[key];
  }

  window.TopoLazy = {
    loadThree: function () {
      return loadExternalScript(
        "three",
        [
          "https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js",
          "https://unpkg.com/three@0.147.0/build/three.min.js"
        ],
        function () { return typeof window.THREE !== "undefined"; }
      );
    },
    loadHls: function () {
      return loadExternalScript(
        "hls",
        [
          "https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js",
          "https://unpkg.com/hls.js@1.5.17/dist/hls.min.js"
        ],
        function () { return typeof window.Hls !== "undefined"; }
      );
    }
  };

  /* ------------------------------------------------------------------------
     Personal Universe Hidden Portal Beacons (Links qilulu.com 3D Works)
     ------------------------------------------------------------------------ */
  var UNIVERSE_PORTALS = [
    {
      id: "portal-sakura",
      title: "桃夭 / 樱花河谷 3D",
      sub: "京都鸭川秘境 / 水墨浮世绘泛舟与实时花吹雪",
      lng: 135.7722,
      lat: 35.0186,
      href: "../sakura-valley/",
      color: "#f4a8be",
      keywords: ["樱花河谷", "桃夭", "sakura", "鸭川"]
    },
    {
      id: "portal-catomino",
      title: "Catomino 吸猫小屋",
      sub: "郑州秘密坐标 / 3D 治愈系拼猫与自由撸猫小屋",
      lng: 113.6894,
      lat: 34.7706,
      href: "../catomino/",
      color: "#f2ba72",
      keywords: ["吸猫小屋", "catomino", "吸猫", "猫屋"]
    },
    {
      id: "portal-ascii",
      title: "ASCII 阳光花丛字符场",
      sub: "维港海滨 / WebGL2 实时生物字符粒子场",
      lng: 114.1656,
      lat: 22.2832,
      href: "../ascii/",
      color: "#7ce8f5",
      keywords: ["字符场", "ascii", "阳光花丛", "glyph"]
    }
  ];

  var state = {
    themeMode: "auto", // "auto" (follows local timezone sunlight) | "dark" | "light"
    theme: "dark",
    solarPhase: "night",
    is3D: false,
    threeMounted: false,
    anchorName: "香港 中环",
    currentAdmin: {
      country: "中国",
      countryCode: "HK",
      state: "香港",
      city: "香港",
      detailName: "中环",
      label: "香港 中环"
    },
    activeRegion: null,
    solarInfo: null,
    userLocation: null,
    weatherOverride: "live",
    liveWeather: {
      mode: "clear",
      label: "同步",
      temp: "--",
      humidity: 60,
      windSpeed: 8,
      windDir: 45
    },
    aqiInfo: { aqi: null, pm25: null, elevation: null },
    naturePhotos: [],
    activeReticlePhoto: null,
    quakes: [],
    lastWeatherCoords: null,
    lastRadioCoords: null,
    lastBiosphereCoords: null,
    lastGeocodeCoords: null,
    nearbyOpen: false,
    nearbyFilter: "all",
    selectedPlace: null,
    spatialDots: [],
    lockedDotKey: null,
    cmdResults: [],
    cmdSelectedIdx: -1
  };

  var map = null;
  var weatherCanvasCtrl = null;
  var demSource = null;
  var contoursAvailable = false;
  var OFM_SNAPSHOT_TILES = [
    "https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf"
  ];
  var CARTO_UNVERSIONED_TILES = [
    "https://tiles-a.basemaps.cartocdn.com/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt",
    "https://tiles-b.basemaps.cartocdn.com/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt",
    "https://tiles-c.basemaps.cartocdn.com/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt",
    "https://tiles-d.basemaps.cartocdn.com/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt"
  ];
  var VECTOR_CHECK_LAYERS = [
    "water",
    "landcover",
    "landuse-macaron",
    "park",
    "roads-minor",
    "roads-secondary",
    "roads-primary",
    "roads-motorway",
    "building-footprint",
    "place-labels"
  ];

  var tileEngine = {
    activeId: "openfreemap",
    providers: {
      openfreemap: {
        id: "openfreemap",
        label: "OpenFreeMap",
        tiles: OFM_SNAPSHOT_TILES.slice(),
        minzoom: 0,
        maxzoom: 14
      },
      carto: {
        id: "carto",
        label: "CARTO",
        tiles: CARTO_UNVERSIONED_TILES.slice(),
        minzoom: 0,
        maxzoom: 14
      }
    },
    errorTimestamps: [],
    switchTimestamps: [],
    lastSwitchAt: 0,
    watchdogTimer: null,
    postTileSyncTimer: null,
    ofmRefreshedAt: 0,
    switchCount: 0
  };

  var vectorTileConfig = {
    tiles: OFM_SNAPSHOT_TILES.slice(),
    minzoom: 0,
    maxzoom: 14
  };

  var userMarker = null;
  var dotMarkers = [];
  var radioMarkers = [];
  var portalMarkers = [];
  var issMarker = null;
  var quakeMarkers = [];
  var issTimer = null;
  var toastTimer = null;
  var searchCtrl = null;
  var geocodeCtrl = null;
  var panIdleTimer = null;
  var dotRefreshTimer = null;
  var trafficPulseTimer = null;
  var trafficPulseStep = 0;
  var radioBreathRaf = null;
  var autopilot = {
    active: false,
    timer: null,
    queue: [],
    idx: 0
  };
  var geocodeTimer = null;
  var els = {};

  // 3D Photo Lightbox spring state
  var lightbox = {
    open: false,
    rafId: null,
    curRX: 0,
    curRY: 0,
    targetRX: 0,
    targetRY: 0,
    glareX: 50,
    glareY: 50,
    lastTriggerEl: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg, duration) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.hidden = true;
    }, duration || 2600);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ------------------------------------------------------------------------
     Cartographic Math Helpers
     ------------------------------------------------------------------------ */
  function formatCoords(lng, lat) {
    var latDir = lat >= 0 ? "N" : "S";
    var lngDir = lng >= 0 ? "E" : "W";
    return Math.abs(lat).toFixed(4) + "° " + latDir + "  " + Math.abs(lng).toFixed(4) + "° " + lngDir;
  }

  function haversineMeters(lng1, lat1, lng2, lat2) {
    var R = 6371000;
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDistance(meters) {
    if (meters < 1000) return Math.round(meters) + " m";
    if (meters < 100000) return (meters / 1000).toFixed(1) + " km";
    return Math.round(meters / 1000) + " km";
  }

  function compassDirection(lng1, lat1, lng2, lat2) {
    var toRad = Math.PI / 180;
    var y = Math.sin((lng2 - lng1) * toRad) * Math.cos(lat2 * toRad);
    var x =
      Math.cos(lat1 * toRad) * Math.sin(lat2 * toRad) -
      Math.sin(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.cos((lng2 - lng1) * toRad);
    var deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    var dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round(deg / 45) % 8];
  }

  /* ------------------------------------------------------------------------
     Architectural Maquette Sculptural Cartographic Palette & Expressions
     Supports real-time solar phase tinting (Golden Hour / Dawn / Dusk / Night)
     ------------------------------------------------------------------------ */
  function getPalette(theme, solarPhase) {
    var phase = solarPhase || state.solarPhase || "night";
    if (theme === "light") {
      var isGolden = phase === "golden" || phase === "dawn";
      return {
        bg: isGolden ? "#f6f2e8" : "#f4f3ef",
        landcover: isGolden ? "#efeae0" : "#ecebe6",
        wood: isGolden ? "#d4ead4" : "#cdebd8",
        grass: isGolden ? "#e5f1df" : "#dff3e6",
        landuseCommercial: isGolden ? "#fae0df" : "#f9dce6",
        landuseEducation: "#f9f0cc",
        landuseHospital: "#fbe0d2",
        landuseResidential: isGolden ? "#f1eaf4" : "#ece7f8",
        landuseIndustrial: "#e0e7f5",
        park: isGolden ? "#d8eed8" : "#d3eedf",
        parkLine: "#a6d6bc",
        water: isGolden ? "#cde1ef" : "#cde5f7",
        waterLine: isGolden ? "#9bb3cc" : "#8fb7dc",
        aeroway: "#dedcd6",
        hillShadow: isGolden ? "#dbd4c6" : "#dad9d3",
        hillHighlight: isGolden ? "#fffaf0" : "#ffffff",
        contourMinor: "rgba(18, 19, 22, 0.14)",
        contourMajor: "rgba(18, 19, 22, 0.34)",
        contourLabel: "#565a62",
        roadMinor: "#d5d3cc",
        roadSecondary: "#b2b4ba",
        roadPrimaryCasing: "#dbd9d2",
        roadPrimary: "#757880",
        roadMotorway: "#34373d",
        railBase: "#9a95b8",
        railTick: "#f4f3ef",
        bldgShadow: isGolden ? "rgba(68, 48, 32, 0.105)" : "rgba(32, 36, 44, 0.095)",
        bldgBase: "rgba(255, 253, 249, 0.72)",
        bldgMid: "rgba(226, 218, 244, 0.88)",
        bldgHigh: "rgba(247, 211, 223, 0.90)",
        bldgTower: "rgba(202, 228, 248, 0.92)",
        extrudePlinth: isGolden ? "#efeae0" : "#ecebe4",
        extrudeBase: isGolden ? "#fcf7ee" : "#faf8f3",
        extrudeMid: isGolden ? "#eee4e8" : "#e7e1f2",
        extrudeHigh: isGolden ? "#f5d7d2" : "#f1d5df",
        extrudeTower: isGolden ? "#d8e3f0" : "#c9e0f4",
        extrudeSupertall: isGolden ? "#f2cfa0" : "#ecd9b2",
        buildingStroke: "#93969e",
        labelText: "#1a1b1f",
        labelHalo: isGolden ? "#f6f2e8" : "#f4f3ef"
      };
    }

    var isTwilight = phase === "dusk" || phase === "dawn";
    return {
      bg: isTwilight ? "#0a0a10" : "#08090a",
      landcover: isTwilight ? "#0e0e16" : "#0b0c0e",
      wood: "#142a21",
      grass: "#10211a",
      landuseCommercial: isTwilight ? "#311e2a" : "#2b1c24",
      landuseEducation: "#2a2518",
      landuseHospital: "#2e1f19",
      landuseResidential: isTwilight ? "#221e32" : "#1e1b2b",
      landuseIndustrial: "#181f2d",
      park: "#162d23",
      parkLine: "#28503e",
      water: isTwilight ? "#132036" : "#0f2031",
      waterLine: isTwilight ? "#526b92" : "#3b5f80",
      aeroway: "#1a1d24",
      hillShadow: "#000000",
      hillHighlight: isTwilight ? "#464558" : "#3a3f49",
      contourMinor: "rgba(255, 255, 255, 0.14)",
      contourMajor: "rgba(255, 255, 255, 0.32)",
      contourLabel: "#aeb4be",
      roadMinor: "#22262e",
      roadSecondary: "#383f4d",
      roadPrimaryCasing: "#181b22",
      roadPrimary: "#667084",
      roadMotorway: isTwilight ? "#a9adc4" : "#9da7bc",
      railBase: "#6b648f",
      railTick: "#12141a",
      bldgShadow: "rgba(0, 0, 0, 0.44)",
      bldgBase: "rgba(25, 29, 37, 0.80)",
      bldgMid: "rgba(49, 41, 72, 0.88)",
      bldgHigh: "rgba(74, 42, 56, 0.90)",
      bldgTower: "rgba(35, 62, 86, 0.92)",
      extrudePlinth: "#1d222e",
      extrudeBase: "#2b3344",
      extrudeMid: isTwilight ? "#484d72" : "#404d6c",
      extrudeHigh: isTwilight ? "#78546d" : "#684d64",
      extrudeTower: isTwilight ? "#6a9ec8" : "#5c9bc4",
      extrudeSupertall: isTwilight ? "#e8bd78" : "#dbb46c",
      buildingStroke: "#4d5566",
      labelText: "#e2e4ea",
      labelHalo: isTwilight ? "#0a0a10" : "#08090a"
    };
  }

  function buildLanduseColorExpr(p) {
    return [
      "match",
      ["coalesce", ["get", "class"], ""],
      ["commercial", "retail"], p.landuseCommercial,
      ["school", "university", "college", "kindergarten"], p.landuseEducation,
      "hospital", p.landuseHospital,
      "residential", p.landuseResidential,
      ["industrial", "railway", "cemetery", "stadium"], p.landuseIndustrial,
      ["park", "grass", "pitch", "playground"], p.park,
      "rgba(0, 0, 0, 0)"
    ];
  }

  function buildBuildingColorExpr(p) {
    var h = ["to-number", ["coalesce", ["get", "render_height"], ["get", "height"], 5], 5];
    return [
      "case",
      ["<=", h, 14], p.bldgBase,
      ["<=", h, 32], p.bldgMid,
      ["<=", h, 75], p.bldgHigh,
      p.bldgTower
    ];
  }

  function buildResolvedHeightRawExpr() {
    var known = ["to-number", ["coalesce", ["get", "render_height"], ["get", "height"], 0], 0];
    var idNum = ["abs", ["to-number", ["id"], 7]];
    var variedFallback = ["+", 12, ["*", ["%", idNum, 7], 4.8]];
    return ["case", [">", known, 6], ["*", known, 1.15], variedFallback];
  }

  function buildExtrusionHeightExpr() {
    return [
      "interpolate",
      ["linear"],
      ["zoom"],
      12.8,
      0,
      14.1,
      ["case", ["boolean", ["feature-state", "hideLandmarkOsm"], false], 0, buildResolvedHeightRawExpr()]
    ];
  }

  function buildExtrusionColorExpr(p) {
    var h = buildResolvedHeightRawExpr();
    return [
      "interpolate",
      ["linear"],
      h,
      0, p.extrudePlinth || p.extrudeBase,
      16, p.extrudeBase,
      36, p.extrudeMid,
      78, p.extrudeHigh,
      145, p.extrudeTower,
      250, p.extrudeSupertall || p.extrudeTower
    ];
  }

  function buildCartoStyle() {
    var p = getPalette(state.theme);
    var sources = {
      openmaptiles: {
        type: "vector",
        tiles: vectorTileConfig.tiles,
        minzoom: vectorTileConfig.minzoom,
        maxzoom: vectorTileConfig.maxzoom
      },
      "terrain-dem": {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14
      }
    };

    if (contoursAvailable && demSource) {
      sources.contours = {
        type: "vector",
        tiles: [
          demSource.contourProtocolUrl({
            multiplier: 1,
            thresholds: {
              10: [200, 1000],
              11: [100, 500],
              12: [50, 200],
              13: [25, 100],
              14: [15, 75],
              15: [10, 50]
            },
            elevationKey: "ele",
            levelKey: "level",
            contourLayer: "contours"
          })
        ],
        maxzoom: 15
      };
    }

    var layers = [
      { id: "background", type: "background", paint: { "background-color": p.bg } },
      { id: "landcover", type: "fill", source: "openmaptiles", "source-layer": "landcover", paint: { "fill-color": p.landcover, "fill-opacity": 0.45 } },
      { id: "landcover-wood", type: "fill", source: "openmaptiles", "source-layer": "landcover", filter: ["==", ["get", "class"], "wood"], paint: { "fill-color": p.wood, "fill-opacity": 0.65 } },
      { id: "landcover-grass", type: "fill", source: "openmaptiles", "source-layer": "landcover", filter: ["in", ["get", "class"], ["literal", ["grass", "wetland", "farmland"]]], paint: { "fill-color": p.grass, "fill-opacity": 0.55 } },
      { id: "landuse-macaron", type: "fill", source: "openmaptiles", "source-layer": "landuse", paint: { "fill-color": buildLanduseColorExpr(p), "fill-opacity": state.theme === "light" ? 0.46 : 0.52 } },
      { id: "park", type: "fill", source: "openmaptiles", "source-layer": "park", paint: { "fill-color": p.park, "fill-opacity": 0.72 } },
      { id: "park-outline", type: "line", source: "openmaptiles", "source-layer": "park", minzoom: 12, paint: { "line-color": p.parkLine, "line-width": 0.85, "line-opacity": 0.7 } },
      { id: "aeroway-lines", type: "line", source: "openmaptiles", "source-layer": "aeroway", minzoom: 11, paint: { "line-color": p.aeroway, "line-width": 2.2 } },
      {
        id: "hillshade-relief",
        type: "hillshade",
        source: "terrain-dem",
        paint: {
          "hillshade-shadow-color": p.hillShadow,
          "hillshade-highlight-color": p.hillHighlight,
          "hillshade-accent-color": p.hillShadow,
          "hillshade-exaggeration": state.theme === "dark" ? 0.26 : 0.11
        }
      },
      { id: "water", type: "fill", source: "openmaptiles", "source-layer": "water", paint: { "fill-color": p.water } },
      { id: "water-outline", type: "line", source: "openmaptiles", "source-layer": "water", paint: { "line-color": p.waterLine, "line-width": 1.1 } },
      { id: "waterway", type: "line", source: "openmaptiles", "source-layer": "waterway", paint: { "line-color": p.waterLine, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.7, 15, 1.6] } }
    ];

    if (contoursAvailable && demSource) {
      layers.push(
        { id: "contours-minor", type: "line", source: "contours", "source-layer": "contours", filter: ["all", ["==", ["get", "level"], 0], [">", ["get", "ele"], 0]], paint: { "line-color": p.contourMinor, "line-width": 0.65 } },
        { id: "contours-major", type: "line", source: "contours", "source-layer": "contours", filter: ["all", ["==", ["get", "level"], 1], [">", ["get", "ele"], 0]], paint: { "line-color": p.contourMajor, "line-width": 1.1 } },
        {
          id: "contours-label",
          type: "symbol",
          source: "contours",
          "source-layer": "contours",
          minzoom: 13,
          filter: ["all", ["==", ["get", "level"], 1], [">", ["get", "ele"], 0]],
          layout: { "symbol-placement": "line", "text-field": ["concat", ["to-string", ["get", "ele"]], "m"], "text-font": ["Noto Sans Regular"], "text-size": 9, "symbol-spacing": 340 },
          paint: { "text-color": p.contourLabel, "text-halo-color": p.bg, "text-halo-width": 1.2 }
        }
      );
    }

    layers.push(
      { id: "roads-minor", type: "line", source: "openmaptiles", "source-layer": "transportation", filter: ["in", ["get", "class"], ["literal", ["minor", "service", "path", "track", "pedestrian"]]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": p.roadMinor, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.5, 16, 1.5] } },
      { id: "roads-secondary", type: "line", source: "openmaptiles", "source-layer": "transportation", filter: ["in", ["get", "class"], ["literal", ["secondary", "tertiary"]]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": p.roadSecondary, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 16, 2.5] } },
      { id: "roads-primary-casing", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 13, filter: ["in", ["get", "class"], ["literal", ["primary", "trunk"]]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": p.roadPrimaryCasing, "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3.2, 16, 6.4] } },
      { id: "roads-primary", type: "line", source: "openmaptiles", "source-layer": "transportation", filter: ["in", ["get", "class"], ["literal", ["primary", "trunk"]]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": p.roadPrimary, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.0, 16, 3.4] } },
      { id: "roads-motorway", type: "line", source: "openmaptiles", "source-layer": "transportation", filter: ["==", ["get", "class"], "motorway"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": p.roadMotorway, "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.1, 16, 4.2] } },
      {
        id: "roads-night-pulse",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 11.2,
        filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]],
        layout: {
          "line-cap": "round",
          "line-join": "round",
          visibility: state.theme === "dark" ? "visible" : "none"
        },
        paint: {
          "line-color": "#ffd996",
          "line-width": ["interpolate", ["linear"], ["zoom"], 11.5, 1.0, 15.5, 1.75],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 11.2, 0, 12.2, 0.34, 16, 0.42],
          "line-dasharray": [0.9, 18]
        }
      },
      { id: "transit-rail-base", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 10.5, filter: ["in", ["get", "class"], ["literal", ["rail", "transit"]]], paint: { "line-color": p.railBase, "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.2, 16, 2.5], "line-opacity": 0.78 } },
      { id: "transit-rail-ticks", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 11.5, filter: ["in", ["get", "class"], ["literal", ["rail", "transit"]]], paint: { "line-color": p.railTick, "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.7, 16, 1.4], "line-dasharray": [3, 3] } },
      { id: "building-shadow", type: "fill", source: "openmaptiles", "source-layer": "building", minzoom: 13, layout: { visibility: "visible" }, paint: { "fill-color": p.bldgShadow, "fill-opacity": state.is3D ? (state.theme === "dark" ? 0.55 : 0.48) : 1, "fill-translate": state.is3D ? [3.4, 3.4] : [2.8, 2.8] } },
      { id: "building-footprint", type: "fill", source: "openmaptiles", "source-layer": "building", minzoom: 12.5, paint: { "fill-color": buildBuildingColorExpr(p), "fill-opacity": state.is3D ? 0.32 : 1 } },
      { id: "building-outline-line", type: "line", source: "openmaptiles", "source-layer": "building", minzoom: 13, layout: { visibility: state.is3D ? "none" : "visible" }, paint: { "line-color": p.buildingStroke, "line-width": ["interpolate", ["linear"], ["zoom"], 13, 0.55, 16, 1.05], "line-opacity": 0.92 } },
      {
        id: "building-3d",
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 12.8,
        layout: { visibility: state.is3D ? "visible" : "none" },
        paint: {
          "fill-extrusion-color": buildExtrusionColorExpr(p),
          "fill-extrusion-height": buildExtrusionHeightExpr(),
          "fill-extrusion-base": ["to-number", ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0], 0],
          "fill-extrusion-opacity": 0.98,
          "fill-extrusion-vertical-gradient": true
        }
      },
      { id: "water-labels", type: "symbol", source: "openmaptiles", "source-layer": "water_name", minzoom: 11, layout: { "text-field": ["coalesce", ["get", "name:zh"], ["get", "name:zh-Hans"], ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 10.5 }, paint: { "text-color": p.waterLine, "text-halo-color": p.labelHalo, "text-halo-width": 1.6, "text-opacity": 0.82 } },
      { id: "road-labels", type: "symbol", source: "openmaptiles", "source-layer": "transportation_name", minzoom: 14.2, layout: { "symbol-placement": "line", "text-field": ["coalesce", ["get", "name:zh"], ["get", "name:zh-Hans"], ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 10 }, paint: { "text-color": p.labelText, "text-halo-color": p.labelHalo, "text-halo-width": 1.6, "text-opacity": 0.62 } },
      { id: "place-labels", type: "symbol", source: "openmaptiles", "source-layer": "place", minzoom: 8, layout: { "text-field": ["coalesce", ["get", "name:zh"], ["get", "name:zh-Hans"], ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 9, 10, 14, 12.5] }, paint: { "text-color": p.labelText, "text-halo-color": p.labelHalo, "text-halo-width": 1.8, "text-opacity": 0.74 } },
      { id: "poi-query-layer", type: "circle", source: "openmaptiles", "source-layer": "poi", minzoom: 12, paint: { "circle-radius": 2, "circle-opacity": 0 } }
    );

    return {
      version: 8,
      glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
      sources: sources,
      layers: layers
    };
  }

  /* ------------------------------------------------------------------------
     3D Photo Lightbox Delegation & Varied Local Nature Photo Selector
     ------------------------------------------------------------------------ */
  function openPhotoLightbox(photo, triggerEl) {
    if (!photo) return;
    if (window.TopoPins && typeof window.TopoPins.openNaturePhoto === "function") {
      window.TopoPins.openNaturePhoto(photo, triggerEl);
    }
  }

  function closePhotoLightbox() {
    if (window.TopoPins && typeof window.TopoPins.closeLightbox === "function") {
      window.TopoPins.closeLightbox();
    }
  }

  function pickVariedNaturePhoto(lng, lat) {
    if (!state.naturePhotos || !state.naturePhotos.length) return null;
    if (state.naturePhotos.length === 1) return state.naturePhotos[0];
    var best = state.naturePhotos[0];
    var bestScore = Infinity;
    for (var i = 0; i < state.naturePhotos.length; i++) {
      var p = state.naturePhotos[i];
      var d = haversineMeters(lng, lat, p.lng, p.lat);
      if (d < bestScore) {
        bestScore = d;
        best = p;
      }
    }
    return best;
  }

  /* ------------------------------------------------------------------------
     Regional Culture, Real-Time Solar Lighting & Biosphere Sync
     ------------------------------------------------------------------------ */
  function applySolarLighting() {
    if (!state.solarInfo) return;
    var isDark = state.theme === "dark";
    var s = state.solarInfo;
    document.documentElement.style.setProperty("--horizon-tint", isDark ? s.horizonDark : s.horizonLight);
    if (!map) return;
    try {
      map.setLight({
        anchor: "map",
        color: isDark ? s.lightColorDark : s.lightColorLight,
        intensity: state.is3D ? (isDark ? s.lightIntensityDark : s.lightIntensityLight) : 0.22,
        position: [1.35, s.azimuth, s.polar]
      });
    } catch (_) {}
  }

  function resolveAutoThemeForSolar(phase) {
    if (phase === "morning" || phase === "midday" || phase === "golden") return "light";
    return "dark";
  }

  function updateThemeButtonUI() {
    if (!els.themeBtn) return;
    els.themeBtn.classList.toggle("is-active", state.themeMode === "auto");
    if (els.themeBtnLabel) {
      els.themeBtnLabel.textContent =
        state.themeMode === "auto" ? "时区" :
        state.themeMode === "dark" ? "夜色" : "纸白";
    }
  }

  function applyResolvedTheme(nextTheme, forceRepaint) {
    var changed = nextTheme !== state.theme;
    state.theme = nextTheme;
    document.documentElement.setAttribute("data-theme", state.theme);
    if (weatherCanvasCtrl) weatherCanvasCtrl.setTheme(state.theme);
    if (window.TopoPins && typeof window.TopoPins.syncTheme === "function") {
      window.TopoPins.syncTheme();
    }
    if (!map) return;
    if (changed || forceRepaint) {
      var hadTerrain = Boolean(map.getTerrain());
      if (changed && hadTerrain) map.setTerrain(null);
      applyThemeToMap();
      applySolarLighting();
      if (changed && (hadTerrain || shouldEnableTerrain())) {
        requestAnimationFrame(function () {
          syncTerrainForState();
        });
      }
    }
  }

  function syncCultureAndSolar(lat, lng, placeInfo) {
    if (!window.TopoCulture) return;
    var prevPhase = state.solarPhase;
    state.activeRegion = window.TopoCulture.resolveRegion(lat, lng, placeInfo);
    state.solarInfo = window.TopoCulture.computeSolarPhase(lat, lng, new Date());

    if (els.solarBadge && state.solarInfo) {
      els.solarBadge.textContent = state.solarInfo.label + " " + state.solarInfo.localTime;
    }
    if (state.solarInfo) {
      state.solarPhase = state.solarInfo.phase || "night";
      document.documentElement.setAttribute("data-solar", state.solarPhase);
    }
    if (weatherCanvasCtrl && state.solarInfo && typeof weatherCanvasCtrl.setSolarPhase === "function") {
      weatherCanvasCtrl.setSolarPhase(state.solarPhase);
    }

    if (state.themeMode === "auto" && state.solarInfo) {
      var desired = resolveAutoThemeForSolar(state.solarPhase);
      applyResolvedTheme(desired, prevPhase !== state.solarPhase);
    } else if (prevPhase !== state.solarPhase) {
      applyThemeToMap();
      applySolarLighting();
    } else {
      applySolarLighting();
    }

    if (state.is3D) syncTerrainForState();
    if (state.nearbyOpen && !state.selectedPlace) {
      renderNearbySheet();
    }
  }

  function syncBiosphereForCoords(lat, lng, force) {
    if (!window.TopoBiosphere) return;
    if (
      !force &&
      state.lastBiosphereCoords &&
      haversineMeters(state.lastBiosphereCoords.lng, state.lastBiosphereCoords.lat, lng, lat) < 15000
    ) {
      return;
    }
    state.lastBiosphereCoords = { lng: lng, lat: lat };

    window.TopoBiosphere.fetchLocalNaturePhoto(lat, lng).then(function (photos) {
      state.naturePhotos = photos || [];
      inspectCenterCrosshair();
    });

    window.TopoBiosphere.fetchAirQuality(lat, lng).then(function (info) {
      state.aqiInfo = info || { aqi: null, pm25: null, elevation: null };
      if (weatherCanvasCtrl && typeof weatherCanvasCtrl.setAqi === "function") {
        weatherCanvasCtrl.setAqi(state.aqiInfo.aqi);
      }
      applyEffectiveWeather();
    });
  }

  function clearQuakeMarkers() {
    quakeMarkers.forEach(function (m) { m.remove(); });
    quakeMarkers = [];
  }

  function syncScaleDrivenLayers() {
    if (!map) return;
    var z = map.getZoom();
    if (z <= 7.5 && state.quakes.length) {
      if (!quakeMarkers.length) {
        state.quakes.forEach(function (q) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quake-pulse-marker";
          btn.title = "M " + q.mag + " / " + q.place + " (" + q.timeAgo + ")";
          btn.setAttribute("aria-label", btn.title);
          btn.innerHTML = '<span class="quake-pulse-core"></span>';
          btn.addEventListener("click", function (e) {
            e.stopPropagation();
            showToast("地震脉动 M " + q.mag + " / 震深 " + q.depthKm + "km / " + q.timeAgo, 3200);
          });
          var mk = new maplibregl.Marker({ element: btn, anchor: "center" })
            .setLngLat([q.lng, q.lat])
            .addTo(map);
          quakeMarkers.push(mk);
        });
      }
    } else if (quakeMarkers.length) {
      clearQuakeMarkers();
    }
  }

  function updateISSMarker(iss) {
    if (!map || !iss) return;
    if (!issMarker) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "iss-orbital-marker";
      btn.title = "ISS 国际空间站 / 高度 " + iss.altitudeKm + " km";
      btn.setAttribute("aria-label", "ISS 国际空间站实时位置");
      btn.innerHTML = '<span class="iss-orbital-core"></span>';
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var latest = window.TopoBiosphere && window.TopoBiosphere.getCachedISS ? window.TopoBiosphere.getCachedISS() : iss;
        showToast("ISS 国际空间站 / 高度 " + latest.altitudeKm + " km / " + latest.velocityKmh + " km/h", 3200);
      });
      issMarker = new maplibregl.Marker({ element: btn, anchor: "center" })
        .setLngLat([iss.lng, iss.lat])
        .addTo(map);
    } else {
      issMarker.setLngLat([iss.lng, iss.lat]);
    }
  }

  function startPlanetaryFeeds() {
    if (!window.TopoBiosphere) return;
    window.TopoBiosphere.fetchISS().then(updateISSMarker);
    clearInterval(issTimer);
    issTimer = setInterval(function () {
      if (!document.hidden && window.TopoBiosphere) {
        window.TopoBiosphere.fetchISS().then(updateISSMarker);
      }
    }, 28000);

    window.TopoBiosphere.fetchGlobalQuakes().then(function (list) {
      state.quakes = list || [];
      syncScaleDrivenLayers();
    });
  }

  /* ------------------------------------------------------------------------
     Weather Integration
     ------------------------------------------------------------------------ */
  function getEffectiveWeatherMode() {
    return state.weatherOverride === "live" ? state.liveWeather.mode : state.weatherOverride;
  }

  function applyEffectiveWeather() {
    var mode = getEffectiveWeatherMode();
    var isLive = state.weatherOverride === "live";
    var tempText = state.liveWeather.temp !== "--" ? state.liveWeather.temp + "°C" : "--°";
    var labelText = isLive ? state.liveWeather.label : window.TopoWeather.LABELS[mode] || mode;

    if (els.weatherIcon) els.weatherIcon.innerHTML = window.TopoWeather.getIconSvg(mode);
    if (els.weatherTemp) els.weatherTemp.textContent = tempText;
    if (els.weatherLabel) els.weatherLabel.textContent = labelText;
    if (els.weatherMeta) {
      var aqiPart = state.aqiInfo && typeof state.aqiInfo.aqi === "number" ? "  AQI " + state.aqiInfo.aqi : "";
      els.weatherMeta.textContent = "风 " + state.liveWeather.windSpeed + " km/h  湿 " + state.liveWeather.humidity + "%" + aqiPart;
    }

    document.querySelectorAll(".weather-seg").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-weather") === state.weatherOverride);
    });

    if (weatherCanvasCtrl) {
      weatherCanvasCtrl.setMode(mode, {
        windDir: state.liveWeather.windDir,
        windSpeed: state.liveWeather.windSpeed
      });
    }
    if (window.TopoSound && typeof window.TopoSound.setWeather === "function") {
      window.TopoSound.setWeather(mode);
    }
  }

  function syncWeatherForCoords(lat, lng, force) {
    if (
      !force &&
      state.lastWeatherCoords &&
      haversineMeters(state.lastWeatherCoords.lng, state.lastWeatherCoords.lat, lng, lat) < 8000
    ) {
      return;
    }
    state.lastWeatherCoords = { lng: lng, lat: lat };

    window.TopoWeather.fetchWeather(lat, lng).then(function (data) {
      state.liveWeather = data;
      applyEffectiveWeather();
    });
  }

  /* ------------------------------------------------------------------------
     Telemetry, Compass & Dynamic Scale Bar
     ------------------------------------------------------------------------ */
  function updateTelemetry() {
    if (!map) return;
    var c = map.getCenter();
    var z = map.getZoom();
    var bearing = map.getBearing();

    if (els.coordReadout) els.coordReadout.textContent = formatCoords(c.lng, c.lat);
    if (els.compassNeedle) els.compassNeedle.style.transform = "rotate(" + (-bearing).toFixed(1) + "deg)";

    var metersPerPx = (156543.03392 * Math.cos((c.lat * Math.PI) / 180)) / Math.pow(2, z);
    var targetPx = 58;
    var rawMeters = metersPerPx * targetPx;
    var niceSteps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
    var chosen = niceSteps[niceSteps.length - 1];
    for (var i = 0; i < niceSteps.length; i++) {
      if (rawMeters <= niceSteps[i] * 1.45) {
        chosen = niceSteps[i];
        break;
      }
    }
    var widthPx = Math.max(26, Math.min(88, chosen / metersPerPx));
    if (els.scaleLine) els.scaleLine.style.width = widthPx.toFixed(0) + "px";
    if (els.scaleReadout) els.scaleReadout.textContent = chosen >= 1000 ? chosen / 1000 + " km" : chosen + " m";
  }

  /* ------------------------------------------------------------------------
     Global 2-Level Regional Landmarks & Culture Explorer ("周边")
     ------------------------------------------------------------------------ */
  function isCleanPoiName(name) {
    if (!name) return false;
    var low = name.toLowerCase();
    var noisyEn = ["prison", "jail", "detention", "procuratorate", "congress", "committee", "bureau", "ministry", "administration", "tribunal", "police", "court"];
    for (var i = 0; i < noisyEn.length; i++) {
      if (low.indexOf(noisyEn[i]) !== -1) return false;
    }
    var noisyZh = ["监狱", "看守所", "检察院", "政府办公", "委员会", "管理局", "公安局"];
    for (var j = 0; j < noisyZh.length; j++) {
      if (name.indexOf(noisyZh[j]) !== -1) return false;
    }
    return true;
  }

  function querySpatialDots(centerLng, centerLat) {
    var curatedOut = [];
    var osmOut = [];
    var seen = {};

    // 1. Always populate with the current country/province's curated iconic architecture & culture
    var reg = state.activeRegion;
    if (reg && Array.isArray(reg.places)) {
      reg.places.forEach(function (pl) {
        if (seen[pl.name]) return;
        seen[pl.name] = true;
        curatedOut.push({
          key: pl.name + "@" + pl.lng.toFixed(4),
          name: pl.name,
          cat: pl.cat || "landmark",
          catLabel: pl.catLabel || "知名地标",
          city: pl.city || reg.title || "",
          summary: pl.summary || "",
          detail: pl.detail || pl.summary || "",
          subspots: pl.subspots || [],
          isCurated: true,
          lng: pl.lng,
          lat: pl.lat,
          dist: haversineMeters(centerLng, centerLat, pl.lng, pl.lat),
          dir: compassDirection(centerLng, centerLat, pl.lng, pl.lat)
        });
      });
    }

    // 2. Supplement with clean rendered OSM POIs in current viewport
    if (map && map.getLayer("poi-query-layer")) {
      var feats = map.queryRenderedFeatures({ layers: ["poi-query-layer"] }) || [];
      feats.forEach(function (f) {
        var props = f.properties || {};
        var name = props["name:zh"] || props["name:zh-Hans"] || props["name:latin"] || props.name;
        if (!isCleanPoiName(name) || seen[name]) return;
        var coords = f.geometry && f.geometry.coordinates;
        if (!coords || coords.length < 2) return;

        var cls = (props.class || props.subclass || "").toLowerCase();
        var cat = "landmark";
        var catLabel = "建筑地标";
        if (cls.indexOf("rail") !== -1 || cls.indexOf("station") !== -1 || cls.indexOf("bus") !== -1 || cls.indexOf("subway") !== -1) {
          cat = "transit";
          catLabel = "交通节点";
        } else if (cls.indexOf("park") !== -1 || cls.indexOf("garden") !== -1 || cls.indexOf("pitch") !== -1) {
          cat = "park";
          catLabel = "公园自然";
        } else if (cls.indexOf("cafe") !== -1 || cls.indexOf("library") !== -1 || cls.indexOf("museum") !== -1 || cls.indexOf("school") !== -1 || cls.indexOf("art") !== -1) {
          cat = "culture";
          catLabel = "人文空间";
        }

        seen[name] = true;
        osmOut.push({
          key: name + "@" + coords[0].toFixed(4),
          name: name,
          cat: cat,
          catLabel: catLabel,
          city: (state.currentAdmin && state.currentAdmin.city) || "",
          summary: catLabel + " / 当前视区周边",
          detail: "位于当前视区附近的「" + name + "」，属于" + catLabel + "节点。点击下方视角可近距离查看建筑轮廓与周边街网。",
          subspots: [],
          isCurated: false,
          lng: coords[0],
          lat: coords[1],
          dist: haversineMeters(centerLng, centerLat, coords[0], coords[1]),
          dir: compassDirection(centerLng, centerLat, coords[0], coords[1])
        });
      });
    }

    curatedOut.sort(function (a, b) { return a.dist - b.dist; });
    osmOut.sort(function (a, b) { return a.dist - b.dist; });
    return curatedOut.concat(osmOut).slice(0, 18);
  }

  function clearDotMarkers() {
    dotMarkers.forEach(function (d) { d.marker.remove(); });
    dotMarkers = [];
  }

  function refreshSpatialDots() {
    if (!map) return;
    var c = map.getCenter();
    var ref = state.userLocation || c;
    state.spatialDots = querySpatialDots(c.lng, c.lat);

    // Only draw dot markers on map for spots within 35km of current center so global zoom stays spotless
    clearDotMarkers();
    state.spatialDots.forEach(function (item) {
      if (haversineMeters(c.lng, c.lat, item.lng, item.lat) > 35000) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spatial-dot" + (item.key === state.lockedDotKey ? " is-targeted" : "");
      btn.setAttribute("data-cat", item.cat);
      btn.title = item.name;
      btn.setAttribute("aria-label", item.name);
      btn.innerHTML = '<span class="spatial-dot-core"></span>';
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeAllPopovers();
        map.flyTo({
          center: [item.lng, item.lat],
          zoom: Math.max(map.getZoom(), 15.6),
          pitch: state.is3D ? 52 : 0,
          duration: 850,
          essential: true
        });
      });

      var m = new maplibregl.Marker({ element: btn, anchor: "center" })
        .setLngLat([item.lng, item.lat])
        .addTo(map);
      dotMarkers.push({ key: item.key, item: item, marker: m, el: btn });
    });

    if (state.nearbyOpen && !state.selectedPlace) {
      renderNearbySheet();
    }
  }

  function closeNearbyDetail() {
    state.selectedPlace = null;
    if (els.nearbyBackBtn) els.nearbyBackBtn.hidden = true;
    if (els.nearbyFilters) els.nearbyFilters.hidden = false;
    if (els.nearbyList) els.nearbyList.hidden = false;
    if (els.nearbyDetail) els.nearbyDetail.hidden = true;
    renderNearbySheet();
  }

  function openNearbyDetail(item) {
    if (!item || !els.nearbyDetail) return;
    state.selectedPlace = item;
    if (els.nearbyBackBtn) els.nearbyBackBtn.hidden = false;
    if (els.nearbyFilters) els.nearbyFilters.hidden = true;
    if (els.nearbyList) els.nearbyList.hidden = true;
    els.nearbyDetail.hidden = false;

    if (els.nearbyTitle) els.nearbyTitle.textContent = item.name;

    var subHtml = "";
    if (item.subspots && item.subspots.length) {
      subHtml =
        '<div class="detail-sub-label">细分看点</div>' +
        '<div class="detail-subspots">' +
          item.subspots
            .map(function (s, idx) {
              return (
                '<button class="subspot-btn" type="button" data-sub-idx="' + idx + '">' +
                  "<span>" + escapeHtml(s.name) + "</span>" +
                  '<span style="color:var(--ink-dim);font-family:var(--font-mono);font-size:0.62rem;">飞抵 ↗</span>' +
                "</button>"
              );
            })
            .join("") +
        "</div>";
    }

    var photoHtml = "";
    var detailPhoto = pickVariedNaturePhoto(item.lng, item.lat);
    if (detailPhoto) {
      var p = detailPhoto;
      photoHtml =
        '<div class="detail-sub-label">周边实拍风物</div>' +
        '<button class="detail-photo-card" type="button" id="detailPhotoBtn">' +
          '<img src="' + escapeHtml(p.thumbUrl) + '" alt="' + escapeHtml(p.name) + '" />' +
          '<span style="min-width:0;">' +
            '<div style="font-size:0.74rem;font-weight:500;">' + escapeHtml(p.name) + "</div>" +
            '<div style="font-size:0.62rem;color:var(--ink-muted);margin-top:2px;">点击展开 3D 大图与来源</div>' +
          "</span>" +
        "</button>";
    }

    els.nearbyDetail.innerHTML =
      '<div class="detail-kicker">' +
        "<span>" + escapeHtml(item.catLabel) + "</span>" +
        (item.city ? "<span>/</span><span>" + escapeHtml(item.city) + "</span>" : "") +
        "<span>/</span><span>" + escapeHtml(formatDistance(item.dist) + " " + item.dir) + "</span>" +
      "</div>" +
      '<div class="detail-heading">' + escapeHtml(item.name) + "</div>" +
      '<p class="detail-body">' + escapeHtml(item.detail || item.summary) + "</p>" +
      '<div class="detail-coords">' + escapeHtml(formatCoords(item.lng, item.lat)) + "</div>" +
      subHtml +
      photoHtml;

    els.nearbyDetail.querySelectorAll("[data-sub-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sub = item.subspots[Number(btn.getAttribute("data-sub-idx"))];
        if (!sub || !map) return;
        map.flyTo({
          center: [sub.lng, sub.lat],
          zoom: 16.2,
          pitch: state.is3D ? 52 : 0,
          duration: 900,
          essential: true
        });
      });
    });

    var detailPhotoBtn = $("detailPhotoBtn");
    if (detailPhotoBtn && detailPhoto) {
      detailPhotoBtn.addEventListener("click", function () {
        openPhotoLightbox(detailPhoto, detailPhotoBtn);
      });
    }
  }

  function renderNearbySheet() {
    if (!els.nearbyList) return;
    var regionTitle =
      (state.activeRegion && state.activeRegion.title) ||
      (state.currentAdmin && (state.currentAdmin.state || state.currentAdmin.country)) ||
      "周边";
    if (els.nearbyTitle && !state.selectedPlace) {
      els.nearbyTitle.textContent = regionTitle + " / 建筑与人文";
    }

    var list = state.nearbyFilter === "all"
      ? state.spatialDots
      : state.spatialDots.filter(function (d) { return d.cat === state.nearbyFilter; });

    if (!list.length) {
      els.nearbyList.innerHTML = '<div style="padding:22px 12px; text-align:center; font-size:0.74rem; color:var(--ink-muted);">该分类暂无记录，可切换「全部」查看</div>';
      return;
    }

    els.nearbyList.innerHTML = list
      .map(function (item) {
        var active = item.key === state.lockedDotKey ? " is-active" : "";
        var subLine = item.summary || (item.catLabel + (item.city ? " / " + item.city : ""));
        return (
          '<button class="nearby-item' + active + '" type="button" data-cat="' + item.cat + '" data-dot-key="' + escapeHtml(item.key) + '">' +
            '<span class="nearby-item-left">' +
              '<span class="nearby-dot-badge"></span>' +
              '<span style="min-width:0;">' +
                '<div class="nearby-name">' + escapeHtml(item.name) + "</div>" +
                '<div class="nearby-cat">' + escapeHtml(subLine) + "</div>" +
              "</span>" +
            "</span>" +
            '<span class="nearby-dist">' + escapeHtml(formatDistance(item.dist)) + "</span>" +
          "</button>"
        );
      })
      .join("");

    els.nearbyList.querySelectorAll("[data-dot-key]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-dot-key");
        var found = state.spatialDots.find(function (d) { return d.key === key; });
        if (!found || !map) return;
        openNearbyDetail(found);
        var cur = map.getCenter();
        var hopMeters = haversineMeters(cur.lng, cur.lat, found.lng, found.lat);
        if (window.TopoFlight && hopMeters >= 600) {
          window.TopoFlight.fly({
            map: map,
            from: [cur.lng, cur.lat],
            to: [found.lng, found.lat],
            endZoom: Math.max(map.getZoom(), 15.8),
            endPitch: state.is3D ? 52 : 0,
            endBearing: state.is3D ? -20 : 0,
            theme: state.theme
          });
        } else {
          map.flyTo({
            center: [found.lng, found.lat],
            zoom: Math.max(map.getZoom(), 15.8),
            pitch: state.is3D ? 52 : 0,
            duration: 950,
            essential: true
          });
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Center Crosshair Inspection & Clickable Photo Reticle
     ------------------------------------------------------------------------ */
  function setReticleStory(storyText) {
    if (!els.reticleStory) return;
    if (storyText) {
      els.reticleStory.textContent = storyText;
      els.reticleStory.hidden = false;
    } else {
      els.reticleStory.textContent = "";
      els.reticleStory.hidden = true;
    }
  }

  function setReticlePhoto(photoObj) {
    state.activeReticlePhoto = photoObj || null;
    if (!els.reticleThumbBtn || !els.reticleThumb || !els.reticleReadout) return;
    if (photoObj && photoObj.thumbUrl) {
      if (els.reticleThumb.src !== photoObj.thumbUrl) els.reticleThumb.src = photoObj.thumbUrl;
      els.reticleThumb.alt = photoObj.name || "当地实拍";
      els.reticleThumbBtn.hidden = false;
      els.reticleReadout.classList.add("has-photo");
    } else {
      els.reticleThumbBtn.hidden = true;
      els.reticleReadout.classList.remove("has-photo");
    }
  }

  function inspectCenterCrosshair() {
    if (!map) return;
    var c = map.getCenter();
    var z = map.getZoom();
    var pt = map.project(c);
    var box = [
      [pt.x - 14, pt.y - 14],
      [pt.x + 14, pt.y + 14]
    ];

    var bestDot = null;
    var bestPx = 30;
    dotMarkers.forEach(function (entry) {
      var p = map.project([entry.item.lng, entry.item.lat]);
      var distPx = Math.hypot(p.x - pt.x, p.y - pt.y);
      if (distPx <= bestPx) {
        bestPx = distPx;
        bestDot = entry.item;
      }
    });

    if (bestDot) {
      state.lockedDotKey = bestDot.key;
      dotMarkers.forEach(function (entry) {
        entry.el.classList.toggle("is-targeted", entry.key === bestDot.key);
      });
      els.centerReticle.classList.add("is-locked");
      if (els.zoneDot) els.zoneDot.setAttribute("data-zone", bestDot.cat);
      if (els.reticlePrimary) els.reticlePrimary.textContent = bestDot.name;
      if (els.reticleSecondary) {
        var refLoc = state.userLocation || c;
        var distLabel = state.userLocation
          ? "距您 " + formatDistance(haversineMeters(refLoc.lng, refLoc.lat, bestDot.lng, bestDot.lat)) + " " + bestDot.dir
          : formatCoords(bestDot.lng, bestDot.lat);
        els.reticleSecondary.textContent = bestDot.catLabel + "  " + distLabel;
      }
      var dotPhoto = (bestDot.cat === "park" && state.naturePhotos.length)
        ? pickVariedNaturePhoto(bestDot.lng, bestDot.lat)
        : null;
      setReticlePhoto(dotPhoto);
      setReticleStory(dotPhoto ? "点击看图 / " + dotPhoto.name : (bestDot.summary || ""));
      return;
    }

    if (state.lockedDotKey !== null) {
      state.lockedDotKey = null;
      dotMarkers.forEach(function (entry) {
        entry.el.classList.remove("is-targeted");
      });
    }
    setReticleStory("");
    setReticlePhoto(null);

    var queryLayers = [
      "poi-query-layer",
      state.is3D ? "building-3d" : "building-footprint",
      "roads-motorway",
      "roads-primary",
      "roads-secondary",
      "roads-minor",
      "park",
      "water",
      "waterway",
      "contours-major",
      "place-labels"
    ].filter(function (id) { return Boolean(map.getLayer(id)); });

    var feats = queryLayers.length ? map.queryRenderedFeatures(box, { layers: queryLayers }) : [];
    var zone = "land";
    var zoneLabel = "城市基底";
    var primaryText = state.anchorName;
    var lockedFeature = false;
    var buildingHeight = 0;
    var placeUnderCursor = "";

    for (var i = 0; i < feats.length; i++) {
      var f = feats[i];
      var lid = f.layer && f.layer.id;
      var props = f.properties || {};
      var fname = props["name:zh"] || props["name:zh-Hans"] || props["name:latin"] || props.name;

      if (lid === "place-labels" && fname) {
        placeUnderCursor = fname;
      }
      if (lid === "poi-query-layer" && fname && isCleanPoiName(fname)) {
        zone = "building";
        zoneLabel = "地标节点";
        primaryText = fname;
        lockedFeature = true;
        break;
      }
      if ((lid === "building-footprint" || lid === "building-3d") && !lockedFeature) {
        zone = "building";
        buildingHeight = Math.round(Number(props.render_height || props.height || 0));
        zoneLabel = buildingHeight > 0 ? "建筑高度 " + buildingHeight + "m" : "建筑体块";
        primaryText = fname ? fname + (buildingHeight ? " " + buildingHeight + "m" : "") : "建筑体块" + (buildingHeight ? " " + buildingHeight + "m" : "");
        lockedFeature = true;
        break;
      }
      if ((lid === "water" || lid === "waterway") && !lockedFeature) {
        zone = "water";
        zoneLabel = "水域水系";
        primaryText = fname || "水域空间";
        lockedFeature = true;
        break;
      }
      if (lid === "park" && !lockedFeature) {
        zone = "park";
        zoneLabel = "公园自然";
        primaryText = fname || "城市绿地";
        lockedFeature = true;
        break;
      }
      if (lid && lid.indexOf("roads-") === 0 && !lockedFeature) {
        zone = "road";
        zoneLabel = "道路轴线";
        primaryText = fname || "城市道路网";
        lockedFeature = true;
        break;
      }
      if (lid === "contours-major" && props.ele !== undefined) {
        zone = "land";
        zoneLabel = "高程等高线";
        primaryText = "海拔 " + props.ele + " m";
      } else if (lid === "place-labels" && fname) {
        primaryText = fname;
      }
    }

    // Immediate zero-latency village/neighborhood reflection in top-left HUD when crosshair hits a place label
    if (placeUnderCursor && els.placeName && state.currentAdmin) {
      var prefix = state.currentAdmin.city || state.currentAdmin.state || "";
      var instantLabel = prefix && placeUnderCursor.indexOf(prefix) === -1 && prefix.indexOf(placeUnderCursor) === -1
        ? prefix + " " + placeUnderCursor
        : placeUnderCursor;
      els.placeName.textContent = instantLabel;
    }

    els.centerReticle.classList.toggle("is-locked", lockedFeature);
    if (els.zoneDot) els.zoneDot.setAttribute("data-zone", zone);

    // Show clickable varied local real-world photo on green/water zones
    var isGreenZone = zone === "park" || zone === "water";
    if (isGreenZone && state.naturePhotos.length) {
      var pick = pickVariedNaturePhoto(c.lng, c.lat);
      if (pick) {
        setReticlePhoto(pick);
        setReticleStory("当地实拍 / " + pick.name + "（点击看图）");
      }
    }

    if (els.reticlePrimary) els.reticlePrimary.textContent = primaryText;
    if (els.reticleSecondary) {
      var ref = state.userLocation;
      var extra = ref
        ? "距您 " + formatDistance(haversineMeters(ref.lng, ref.lat, c.lng, c.lat)) + " " + compassDirection(ref.lng, ref.lat, c.lng, c.lat)
        : "Z " + z.toFixed(1) + "  " + (state.is3D ? "2.5D 雕塑" : "2D 俯视");
      els.reticleSecondary.textContent = zoneLabel + "  " + extra;
    }
  }

  /* ------------------------------------------------------------------------
     Fast Photon-First Reverse Geocoding (~730ms) & Radio Synchronization
     ------------------------------------------------------------------------ */
  function syncUserMarker() {
    if (!map || !state.userLocation) return;
    if (userMarker) userMarker.remove();
    var el = document.createElement("div");
    el.className = "user-radar-marker";
    el.innerHTML = '<span class="user-radar-wave"></span><span class="user-radar-core"></span>';
    userMarker = new maplibregl.Marker({ element: el, anchor: "center" })
      .setLngLat([state.userLocation.lng, state.userLocation.lat])
      .addTo(map);
  }

  function clearRadioBeacons() {
    radioMarkers.forEach(function (r) { r.marker.remove(); });
    radioMarkers = [];
  }

  function renderRadioBeacons() {
    clearRadioBeacons();
    if (!map || !window.TopoRadio) return;
    var stations = window.TopoRadio.getRegionStations();
    var stState = window.TopoRadio.getState();
    var activeUrl = stState.station ? stState.station.url : "";

    stations.forEach(function (st) {
      if (typeof st.lat !== "number" || typeof st.lng !== "number") return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "radio-beacon-dot" + (st.url === activeUrl ? " is-tuned" : "");
      btn.title = "本地电台: " + st.name + (st.freq ? " FM " + st.freq : "");
      btn.setAttribute("aria-label", "收听电台 " + st.name);
      btn.innerHTML = '<span class="radio-beacon-core"></span>';
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        window.TopoRadio.tuneToStation(st);
        map.flyTo({ center: [st.lng, st.lat], zoom: Math.max(map.getZoom(), 14.8), pitch: state.is3D ? 52 : 0, duration: 900 });
      });

      var m = new maplibregl.Marker({ element: btn, anchor: "center" })
        .setLngLat([st.lng, st.lat])
        .addTo(map);
      radioMarkers.push({ url: st.url, marker: m, el: btn });
    });
  }

  function syncRadioForCoords(lat, lng, placeInfo, force) {
    if (!window.TopoRadio) return;
    if (
      !force &&
      state.lastRadioCoords &&
      haversineMeters(state.lastRadioCoords.lng, state.lastRadioCoords.lat, lng, lat) < 12000
    ) {
      return;
    }
    state.lastRadioCoords = { lng: lng, lat: lat };
    window.TopoRadio.tuneToRegion(lat, lng, placeInfo).then(function () {
      renderRadioBeacons();
    });
  }

  function buildPreciseLabel(parts) {
    var out = [];
    parts.forEach(function (p) {
      var s = String(p || "").trim();
      if (!s) return;
      for (var i = 0; i < out.length; i++) {
        if (out[i] === s || out[i].indexOf(s) !== -1 || s.indexOf(out[i]) !== -1) {
          if (s.length > out[i].length) out[i] = s;
          return;
        }
      }
      out.push(s);
    });
    return out.slice(0, 2).join(" ");
  }

  function applyResolvedAdmin(lng, lat, admin, alsoTuneRadio) {
    state.currentAdmin = admin;
    if (admin.label) {
      state.anchorName = admin.label;
      if (els.placeName) els.placeName.textContent = admin.label;
    }
    syncCultureAndSolar(lat, lng, admin);
    refreshSpatialDots();
    inspectCenterCrosshair();
    if (alsoTuneRadio) {
      syncRadioForCoords(lat, lng, admin, true);
    }
  }

  function reverseGeocode(lng, lat, fallbackTitle, alsoTuneRadio) {
    if (geocodeCtrl) geocodeCtrl.abort();
    geocodeCtrl = new AbortController();
    state.lastGeocodeCoords = { lng: lng, lat: lat };

    var photonUrl =
      "https://photon.komoot.io/reverse?lat=" +
      encodeURIComponent(lat.toFixed(5)) +
      "&lon=" +
      encodeURIComponent(lng.toFixed(5));

    var t = setTimeout(function () {
      if (geocodeCtrl) geocodeCtrl.abort();
    }, 2800);

    fetch(photonUrl, { signal: geocodeCtrl.signal })
      .then(function (r) {
        clearTimeout(t);
        if (!r.ok) throw new Error("Photon HTTP " + r.status);
        return r.json();
      })
      .then(function (fc) {
        var feat = fc && fc.features && fc.features[0];
        var p = (feat && feat.properties) || {};
        var city = p.city || p.county || p.state || "";
        var detail = p.name || p.district || p.locality || p.street || "";
        var label = buildPreciseLabel([city || p.country, detail]) || fallbackTitle || formatCoords(lng, lat);

        applyResolvedAdmin(lng, lat, {
          country: p.country || "",
          countryCode: (p.countrycode || "").toUpperCase(),
          state: p.state || "",
          city: p.city || p.county || "",
          detailName: detail,
          label: label
        }, alsoTuneRadio);
      })
      .catch(function () {
        clearTimeout(t);
        // Silent fallback to Nominatim if Photon fails
        var nomUrl =
          "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
          encodeURIComponent(lat.toFixed(5)) +
          "&lon=" +
          encodeURIComponent(lng.toFixed(5)) +
          "&accept-language=zh-CN,en";
        fetch(nomUrl)
          .then(function (r) { if (!r.ok) throw new Error("HTTP"); return r.json(); })
          .then(function (data) {
            var a = data.address || {};
            var city = a.city || a.county || a.town || a.state || a.country || "";
            var detail = a.village || a.hamlet || a.suburb || a.neighbourhood || a.road || "";
            var label = buildPreciseLabel([city, detail]) || fallbackTitle;
            applyResolvedAdmin(lng, lat, {
              country: a.country || "",
              countryCode: (a.country_code || "").toUpperCase(),
              state: a.state || "",
              city: a.city || a.county || a.town || "",
              detailName: detail,
              label: label
            }, alsoTuneRadio);
          })
          .catch(function () {});
      });
  }

  function teleportTo(lng, lat, label, zoom, extraAdmin, flightOpts) {
    if (!map) return;
    closeAllPopovers();
    state.selectedPlace = null;
    if (els.nearbyDetail && !els.nearbyDetail.hidden) closeNearbyDetail();

    var title = label || formatCoords(lng, lat);
    state.anchorName = title;
    if (els.placeName) els.placeName.textContent = title;

    var payload = Object.assign({ label: title }, extraAdmin || {});
    syncCultureAndSolar(lat, lng, payload);
    syncWeatherForCoords(lat, lng, true);
    syncBiosphereForCoords(lat, lng, true);
    // Instant coordinate-first radio tune, refined immediately by Photon reverseGeocode
    syncRadioForCoords(lat, lng, payload, true);
    reverseGeocode(lng, lat, title, true);

    var endZoom = typeof zoom === "number" ? zoom : (state.is3D ? 15.6 : 15.4);
    var endPitch = state.is3D && (typeof zoom !== "number" || zoom >= 12) ? 52 : 0;
    var endBearing = state.is3D && (typeof zoom !== "number" || zoom >= 12) ? -20 : 0;
    var fOpts = flightOpts || {};

    if (!fOpts.skipFlight && window.TopoFlight && typeof window.TopoFlight.fly === "function") {
      if (map.getTerrain()) {
        try { map.setTerrain(null); } catch (_) {}
      }
      var cur = map.getCenter();
      var fromPt = (fOpts.fromCoord && typeof fOpts.fromCoord[0] === "number")
        ? fOpts.fromCoord
        : (fOpts.fromUserLocation && state.userLocation)
          ? [state.userLocation.lng, state.userLocation.lat]
          : [cur.lng, cur.lat];
      window.TopoFlight.fly({
        map: map,
        from: fromPt,
        to: [lng, lat],
        destLabel: title,
        endZoom: endZoom,
        endPitch: endPitch,
        endBearing: endBearing,
        theme: state.theme,
        onArrive: function () {
          if (state.is3D) syncTerrainForState();
          if (typeof fOpts.onArrive === "function") fOpts.onArrive();
        }
      });
    } else {
      map.flyTo({
        center: [lng, lat],
        zoom: endZoom,
        pitch: endPitch,
        bearing: endBearing,
        duration: 1350,
        essential: true
      });
      if (typeof fOpts.onArrive === "function") {
        setTimeout(fOpts.onArrive, 1380);
      }
    }
  }

  function requestGeolocation(isManualReset) {
    var hasDeepLinkPin = new URLSearchParams(window.location.search).has("pin");
    if (!navigator.geolocation) {
      if (isManualReset) {
        teleportTo(113.6885, 34.7690, "郑州 金水区", 15.2, { city: "郑州市", state: "河南省", countryCode: "CN" });
        showToast("浏览器不支持定位，已复位至郑州");
      }
      return;
    }

    if (isManualReset) showToast("正在定位当前位置...", 2000);

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        var lng = pos.coords.longitude;
        var lat = pos.coords.latitude;
        state.userLocation = { lng: lng, lat: lat };
        syncUserMarker();
        // On passive initial load with ?pin= share link, record GPS origin without hijacking the shared pin flight
        if (!isManualReset && hasDeepLinkPin) return;
        teleportTo(lng, lat, "我的位置", 15.4, null, { skipFlight: !isManualReset });
        if (isManualReset) showToast("已复位至当前实时位置", 1800);
      },
      function () {
        if (isManualReset && state.userLocation) {
          teleportTo(state.userLocation.lng, state.userLocation.lat, state.anchorName, 15.4);
          return;
        }
        if (isManualReset) {
          teleportTo(113.6885, 34.7690, "郑州 金水区", 15.2, { city: "郑州市", state: "河南省", countryCode: "CN" });
          showToast("未授予位置权限，已复位默认位置");
        }
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  }

  /* ------------------------------------------------------------------------
     Minecraft-Style /tp Command Bar (Fast Photon Search + @r + ~-)
     ------------------------------------------------------------------------ */
  function runRandomTeleport() {
    if (!window.TopoCulture) return;
    var c = map ? map.getCenter() : { lat: 34.77, lng: 113.68 };
    var dest = window.TopoCulture.pickRandomDestination(c.lat, c.lng);
    if (!dest) return;
    if (els.citySearchInput) els.citySearchInput.value = "/tp @r";
    teleportTo(dest.lng, dest.lat, dest.name, dest.zoom || 15.3);
    showToast("/tp @r → " + dest.name, 2600);
  }

  function runAntipodeTeleport() {
    if (!map || !window.TopoBiosphere) return;
    stopAutopilot(true);
    var c = map.getCenter();
    var anti = window.TopoBiosphere.getAntipode(c.lat, c.lng);
    if (els.citySearchInput) els.citySearchInput.value = "/tp ~-";
    teleportTo(anti.lng, anti.lat, "地球背面", 6.2);
    showToast("/tp ~- → 已穿越地心抵达地球背面", 2800);
  }

  /* ------------------------------------------------------------------------
     /auto Ambient Autopilot Cruise (Blends Community Pins + 3D Landmarks)
     ------------------------------------------------------------------------ */
  function buildAutopilotQueue() {
    var list = [];
    if (window.TopoPins && typeof window.TopoPins.getGlobalPins === "function") {
      window.TopoPins.getGlobalPins().slice(0, 12).forEach(function (p) {
        list.push({
          kind: "pin",
          pinId: p.id,
          name: p.placeLabel || p.caption || (p.authorName ? "@" + p.authorName : "社区图钉"),
          lng: p.lng,
          lat: p.lat,
          zoom: 15.6,
          prefer3D: false
        });
      });
    }
    if (window.TopoLandmarks3D && Array.isArray(window.TopoLandmarks3D.LANDMARKS)) {
      window.TopoLandmarks3D.LANDMARKS.forEach(function (lm) {
        list.push({
          kind: "landmark",
          name: lm.name,
          lng: lm.lng,
          lat: lm.lat,
          zoom: 15.5,
          prefer3D: true
        });
      });
    }
    // Fisher-Yates shuffle so every cruise feels fresh
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function stopAutopilot(silent) {
    if (!autopilot.active) return;
    autopilot.active = false;
    clearTimeout(autopilot.timer);
    autopilot.timer = null;
    if (!silent && window.TopoFlight && window.TopoFlight.isFlying()) {
      window.TopoFlight.cancel();
      if (map) {
        try {
          if (map.getTerrain()) map.setTerrain(null);
          map.easeTo({
            center: map.getCenter(),
            zoom: Math.max(4.5, map.getZoom()),
            pitch: state.is3D ? 45 : 0,
            duration: 280
          });
          map.triggerRepaint();
        } catch (_) {}
      }
    }
    if (els.autopilotPill) els.autopilotPill.hidden = true;
    if (els.cmdAutoBtn) els.cmdAutoBtn.classList.remove("is-active");
    if (!silent) showToast("已退出自动巡航模式", 1800);
  }

  function scheduleNextAutopilotHop() {
    clearTimeout(autopilot.timer);
    if (!autopilot.active) return;
    autopilot.timer = setTimeout(runAutopilotStep, 15500);
  }

  function runAutopilotStep() {
    if (!autopilot.active || !map) return;
    if (!autopilot.queue.length || autopilot.idx >= autopilot.queue.length) {
      autopilot.queue = buildAutopilotQueue();
      autopilot.idx = 0;
    }
    var stop = autopilot.queue[autopilot.idx++];
    if (!stop) {
      stopAutopilot(true);
      return;
    }
    if (els.autopilotLabel) els.autopilotLabel.textContent = "巡航 → " + stop.name;
    teleportTo(stop.lng, stop.lat, stop.name, stop.zoom || 15.5, null, {
      onArrive: function () {
        if (!autopilot.active) return;
        // Activate 2.5D sculptural mode cleanly AFTER landing so Three.js & terrain never clash mid-flight
        if (stop.prefer3D && !state.is3D) {
          set3DMode(true, false);
        }
        scheduleNextAutopilotHop();
      }
    });
  }

  function startAutopilot() {
    if (!map) return;
    closeAllPopovers();
    if (autopilot.active) {
      stopAutopilot(false);
      return;
    }
    autopilot.active = true;
    autopilot.queue = buildAutopilotQueue();
    autopilot.idx = 0;
    if (els.autopilotPill) els.autopilotPill.hidden = false;
    if (els.cmdAutoBtn) els.cmdAutoBtn.classList.add("is-active");
    if (els.autopilotLabel) els.autopilotLabel.textContent = "自动巡航中";
    showToast("/auto 自动巡航已开启，拖动地图或轻点顶部胶囊随时退出", 2800);
    runAutopilotStep();
  }

  /* ------------------------------------------------------------------------
     Personal Universe Hidden Portal Beacons (qilulu.com 3D Works)
     ------------------------------------------------------------------------ */
  function openPortalCard(portal) {
    if (!portal || !els.portalCard) return;
    if (els.portalCardTitle) els.portalCardTitle.textContent = portal.title;
    if (els.portalCardSub) els.portalCardSub.textContent = portal.sub;
    if (els.portalCardLink) els.portalCardLink.href = portal.href;
    els.portalCard.style.setProperty("--portal-color", portal.color || "#ffd278");
    els.portalCard.hidden = false;
  }

  function closePortalCard() {
    if (els.portalCard) els.portalCard.hidden = true;
  }

  function mountUniversePortals() {
    if (!map || portalMarkers.length) return;
    UNIVERSE_PORTALS.forEach(function (portal) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "universe-portal-marker";
      btn.style.setProperty("--portal-color", portal.color);
      btn.title = portal.title + " / 点击探索";
      btn.setAttribute("aria-label", portal.title);
      btn.innerHTML =
        '<span class="portal-prism" aria-hidden="true"></span>' +
        '<span class="portal-label">' + escapeHtml(portal.title.split(" / ")[0]) + "</span>";
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        stopAutopilot(true);
        openPortalCard(portal);
      });
      var mk = new maplibregl.Marker({ element: btn, anchor: "center" })
        .setLngLat([portal.lng, portal.lat])
        .addTo(map);
      portalMarkers.push({ portal: portal, marker: mk, el: btn });
    });
    syncPortalMarkerVisibility();
  }

  function syncPortalMarkerVisibility() {
    if (!map || !portalMarkers.length) return;
    var show = map.getZoom() >= 10.5;
    portalMarkers.forEach(function (item) {
      item.el.classList.toggle("is-hidden-zoom", !show);
    });
  }

  function renderCmdResults(items) {
    state.cmdResults = items || [];
    state.cmdSelectedIdx = items.length ? 0 : -1;
    if (!els.citySearchResults) return;
    if (!items.length) {
      els.citySearchResults.hidden = true;
      els.citySearchResults.innerHTML = "";
      return;
    }
    els.citySearchResults.hidden = false;
    els.citySearchResults.innerHTML = items
      .map(function (it, idx) {
        return (
          '<button class="cmd-result-item' + (idx === 0 ? " is-selected" : "") + '" type="button" data-sr-idx="' + idx + '">' +
            '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(it.name) + "</span>" +
            '<span class="cmd-result-sub">' + escapeHtml(it.sub || "Enter ↵") + "</span>" +
          "</button>"
        );
      })
      .join("");

    els.citySearchResults.querySelectorAll("[data-sr-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var chosen = state.cmdResults[Number(btn.getAttribute("data-sr-idx"))];
        if (!chosen) return;
        teleportTo(chosen.lng, chosen.lat, chosen.name, chosen.zoom || 15.2, chosen.admin);
        showToast("/tp " + chosen.name, 2200);
      });
    });
  }

  function executeCommand(rawText) {
    var trimmed = String(rawText || "").trim();
    if (!trimmed) {
      runRandomTeleport();
      return;
    }

    var low = trimmed.toLowerCase();
    // Handle Minecraft-style /op <code> admin authentication & console
    var opMatch = trimmed.match(/^\/op(?:\s+(.*))?$/i);
    if (opMatch) {
      closeAllPopovers();
      if (els.citySearchInput) els.citySearchInput.value = "";
      if (window.TopoPins && typeof window.TopoPins.handleOpCommand === "function") {
        window.TopoPins.handleOpCommand(opMatch[1] || "");
      }
      return;
    }

    // Handle /auto (Ambient Autopilot Cruise)
    if (low === "/auto" || low === "auto" || low === "巡航" || low === "/cruise") {
      startAutopilot();
      return;
    }
    if (low === "/auto off" || low === "/auto stop" || low === "停止巡航") {
      stopAutopilot(false);
      return;
    }

    // Handle /tp @r (Random Teleport)
    if (low === "/tp @r" || low === "@r" || low === "随机" || low === "random" || low === "/random") {
      stopAutopilot(true);
      runRandomTeleport();
      return;
    }
    // Handle /tp ~- (Antipode / Other Side of Earth)
    if (low === "/tp ~-" || low === "~-" || low === "/tp antipode" || low === "背面" || low === "地球背面") {
      runAntipodeTeleport();
      return;
    }

    // Strip leading /tp command prefix if present
    var query = trimmed.replace(/^\/?(?:tp|teleport)\s+/i, "").trim();
    if (!query) {
      runRandomTeleport();
      return;
    }

    // Match Hidden Personal Universe Portals (/tp 樱花河谷, /tp 吸猫小屋, /tp 字符场)
    var qPortalLow = query.toLowerCase();
    for (var pi = 0; pi < UNIVERSE_PORTALS.length; pi++) {
      var pt = UNIVERSE_PORTALS[pi];
      if (pt.keywords.some(function (kw) { return qPortalLow.indexOf(kw.toLowerCase()) !== -1 || kw.toLowerCase().indexOf(qPortalLow) !== -1; })) {
        stopAutopilot(true);
        teleportTo(pt.lng, pt.lat, pt.title, 15.6, null, {
          onArrive: function () { openPortalCard(pt); }
        });
        showToast("/tp " + pt.title, 2400);
        return;
      }
    }

    // Direct coordinates: /tp 34.77 113.72 or 34.77, 113.72
    var coordMatch = query.match(/^(-?\d+(?:\.\d+)?)\s*[,，\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      var a = parseFloat(coordMatch[1]);
      var b = parseFloat(coordMatch[2]);
      var lat = Math.abs(a) <= 90 ? a : b;
      var lng = Math.abs(a) <= 90 ? b : a;
      teleportTo(lng, lat, formatCoords(lng, lat), 15.2);
      showToast("/tp " + formatCoords(lng, lat), 2200);
      return;
    }

    // If user already highlighted a dropdown result, teleport directly to it
    if (state.cmdResults.length && state.cmdSelectedIdx >= 0 && state.cmdResults[state.cmdSelectedIdx]) {
      var sel = state.cmdResults[state.cmdSelectedIdx];
      if (sel.queryRef === query) {
        teleportTo(sel.lng, sel.lat, sel.name, sel.zoom || 15.2, sel.admin);
        showToast("/tp " + sel.name, 2200);
        return;
      }
    }

    // 1. Instant local match in our curated global Atlas first (0ms latency for iconic landmarks!)
    var localMatches = [];
    if (window.TopoCulture && Array.isArray(window.TopoCulture.ATLAS)) {
      var qLow = query.toLowerCase();
      window.TopoCulture.ATLAS.forEach(function (reg) {
        if (reg.title.toLowerCase().indexOf(qLow) !== -1) {
          localMatches.push({
            name: reg.title,
            sub: reg.subtitle,
            lng: reg.lng,
            lat: reg.lat,
            zoom: 14.5,
            queryRef: query,
            admin: { state: reg.title, countryCode: reg.countryCode, label: reg.title }
          });
        }
        (reg.places || []).forEach(function (pl) {
          if (pl.name.toLowerCase().indexOf(qLow) !== -1 || (pl.city && pl.city.toLowerCase().indexOf(qLow) !== -1)) {
            localMatches.push({
              name: pl.name,
              sub: pl.city || reg.title,
              lng: pl.lng,
              lat: pl.lat,
              zoom: 15.5,
              queryRef: query,
              admin: { city: pl.city || "", state: reg.title, countryCode: reg.countryCode, label: pl.name }
            });
          }
        });
      });
    }

    // 2. Fast Photon global geocoder (~800ms, CORS:*)
    if (searchCtrl) searchCtrl.abort();
    searchCtrl = new AbortController();
    els.citySearchResults.hidden = false;
    if (localMatches.length) {
      renderCmdResults(localMatches.slice(0, 5));
    } else {
      els.citySearchResults.innerHTML = '<div style="padding:6px 8px;font-family:var(--font-mono);font-size:0.68rem;color:var(--ink-muted);">正在解析坐标...</div>';
    }

    fetch(
      "https://photon.komoot.io/api/?q=" + encodeURIComponent(query) + "&limit=6",
      { signal: searchCtrl.signal }
    )
      .then(function (r) { if (!r.ok) throw new Error("HTTP"); return r.json(); })
      .then(function (fc) {
        var feats = (fc && fc.features) || [];
        var photonList = feats
          .filter(function (f) { return f.geometry && f.geometry.coordinates && f.properties; })
          .map(function (f) {
            var p = f.properties;
            var coords = f.geometry.coordinates;
            var name = p.name || p.city || p.state || p.country || query;
            var sub = buildPreciseLabel([p.country, p.state || p.city]);
            return {
              name: name,
              sub: sub,
              lng: coords[0],
              lat: coords[1],
              zoom: p.type === "country" ? 6.5 : p.type === "state" ? 8.5 : 14.8,
              queryRef: query,
              admin: {
                country: p.country || "",
                countryCode: (p.countrycode || "").toUpperCase(),
                state: p.state || "",
                city: p.city || p.county || "",
                label: buildPreciseLabel([p.city || p.state || p.country, name])
              }
            };
          });

        var combined = localMatches.concat(photonList).slice(0, 6);
        if (!combined.length) {
          els.citySearchResults.innerHTML = '<div style="padding:6px 8px;font-size:0.71rem;color:var(--ink-muted);">未匹配到目标，可尝试 /tp @r 随机传送</div>';
          return;
        }
        renderCmdResults(combined);
        // If user pressed Enter directly on an unambiguous search, jump straight to top match!
        if (combined.length === 1 || localMatches.length >= 1) {
          var top = combined[0];
          teleportTo(top.lng, top.lat, top.name, top.zoom || 15.2, top.admin);
          showToast("/tp " + top.name, 2200);
        }
      })
      .catch(function () {
        if (localMatches.length) {
          var top = localMatches[0];
          teleportTo(top.lng, top.lat, top.name, top.zoom || 15.2, top.admin);
          showToast("/tp " + top.name, 2200);
        } else {
          els.citySearchResults.innerHTML = '<div style="padding:6px 8px;font-size:0.71rem;color:var(--ink-muted);">检索超时，试试 /tp @r 随机传送</div>';
        }
      });
  }

  /* ------------------------------------------------------------------------
     2.5D Sculptural Toggle, Smart Terrain & Theme Polarity
     ------------------------------------------------------------------------ */
  function shouldEnableTerrain() {
    return Boolean(state.is3D && state.activeRegion && state.activeRegion.isMountainous);
  }

  function syncTerrainForState() {
    if (!map) return;
    var flying = Boolean(window.TopoFlight && window.TopoFlight.isFlying());
    if (!flying && shouldEnableTerrain() && map.getZoom() >= 11.5) {
      map.setTerrain({ source: "terrain-dem", exaggeration: 1.18 });
    } else if (map.getTerrain()) {
      map.setTerrain(null);
    }
  }

  function ensureThreeLandmarksMounted() {
    if (!map || !window.TopoLandmarks3D || state.threeMounted) return Promise.resolve();
    return window.TopoLazy.loadThree().then(function () {
      if (!map || state.threeMounted || map.getLayer("parametric-landmarks-3d")) {
        state.threeMounted = true;
        return;
      }
      if (window.TopoFlight && window.TopoFlight.isFlying()) {
        // Defer WebGL custom layer creation until flight finishes so MapLibre's frame stays clean
        return;
      }
      try {
        var hadTerrain = Boolean(map.getTerrain());
        if (hadTerrain) map.setTerrain(null);
        map.addLayer(
          window.TopoLandmarks3D.createCustomLayer(function () { return state; }),
          "water-labels"
        );
        state.threeMounted = true;
        map.triggerRepaint();
        if (hadTerrain) {
          requestAnimationFrame(syncTerrainForState);
        }
        if (state.is3D && typeof window.TopoLandmarks3D.suppressGenericOsmAtLandmarks === "function") {
          setTimeout(function () {
            window.TopoLandmarks3D.suppressGenericOsmAtLandmarks(map);
          }, 220);
        }
      } catch (_) {}
    }).catch(function () {});
  }

  function syncBuildingModeLayers() {
    if (!map) return;
    if (map.getLayer("building-3d")) map.setLayoutProperty("building-3d", "visibility", state.is3D ? "visible" : "none");
    if (map.getLayer("building-shadow")) {
      map.setLayoutProperty("building-shadow", "visibility", "visible");
      map.setPaintProperty("building-shadow", "fill-opacity", state.is3D ? (state.theme === "dark" ? 0.55 : 0.48) : 1);
      map.setPaintProperty("building-shadow", "fill-translate", state.is3D ? [3.4, 3.4] : [2.8, 2.8]);
    }
    if (map.getLayer("building-outline-line")) map.setLayoutProperty("building-outline-line", "visibility", state.is3D ? "none" : "visible");
    if (map.getLayer("building-footprint")) map.setPaintProperty("building-footprint", "fill-opacity", state.is3D ? 0.32 : 1);
  }

  function set3DMode(nextIs3D, skipEase) {
    if (!map) return;
    state.is3D = Boolean(nextIs3D);
    document.documentElement.classList.toggle("is-3d", state.is3D);
    if (els.toggle3DBtn) {
      els.toggle3DBtn.classList.toggle("is-active", state.is3D);
      els.toggle3DBtn.setAttribute("aria-pressed", String(state.is3D));
    }
    if (els.label3DBtn) els.label3DBtn.textContent = state.is3D ? "2.5D 雕塑" : "2D 俯视";

    syncBuildingModeLayers();
    syncTerrainForState();
    applySolarLighting();
    if (state.is3D) {
      ensureThreeLandmarksMounted().then(function () {
        if (state.is3D && window.TopoLandmarks3D && typeof window.TopoLandmarks3D.suppressGenericOsmAtLandmarks === "function") {
          window.TopoLandmarks3D.suppressGenericOsmAtLandmarks(map);
        }
      });
    }

    if (!skipEase) {
      map.easeTo({
        pitch: state.is3D ? 52 : 0,
        bearing: state.is3D ? -20 : 0,
        zoom: state.is3D ? Math.max(map.getZoom(), 15.3) : map.getZoom(),
        duration: 780
      });
    }
    inspectCenterCrosshair();
  }

  function toggle3DMode() {
    set3DMode(!state.is3D, false);
  }

  /* ------------------------------------------------------------------------
     Nocturnal Arterial Traffic Light Pulses (Dark Mode Only, ~15fps GPU Dash)
     ------------------------------------------------------------------------ */
  function startNocturnalTrafficPulse() {
    if (trafficPulseTimer) return;
    var DASH_FRAMES = [
      [0.9, 17.1],
      [0, 1.2, 0.9, 15.9],
      [0, 2.4, 0.9, 14.7],
      [0, 3.6, 0.9, 13.5],
      [0, 4.8, 0.9, 12.3],
      [0, 6.0, 0.9, 11.1],
      [0, 7.2, 0.9, 9.9],
      [0, 8.4, 0.9, 8.7],
      [0, 9.6, 0.9, 7.5],
      [0, 10.8, 0.9, 6.3],
      [0, 12.0, 0.9, 5.1],
      [0, 13.2, 0.9, 3.9],
      [0, 14.4, 0.9, 2.7],
      [0, 15.6, 0.9, 1.5],
      [0, 16.8, 0.9, 0.3]
    ];
    trafficPulseTimer = setInterval(function () {
      if (document.hidden || !map || state.theme !== "dark") return;
      if (map.getZoom() < 11.2) return;
      if (window.TopoFlight && window.TopoFlight.isFlying()) return;
      if (!map.getLayer("roads-night-pulse")) return;
      trafficPulseStep = (trafficPulseStep + 1) % DASH_FRAMES.length;
      try {
        map.setPaintProperty("roads-night-pulse", "line-dasharray", DASH_FRAMES[trafficPulseStep]);
      } catch (_) {}
    }, 85);
  }

  /* ------------------------------------------------------------------------
     Audio-Reactive Precision Reticle Micro-Breath (Zero CORS Risk on FM)
     ------------------------------------------------------------------------ */
  function syncRadioReticleBreath(isPlaying) {
    var veil = document.querySelector(".optical-focus-veil");
    if (veil) veil.classList.toggle("is-radio-live", Boolean(isPlaying));
    if (els.centerReticle) els.centerReticle.classList.toggle("is-radio-live", Boolean(isPlaying));

    if (!isPlaying) {
      if (radioBreathRaf) {
        cancelAnimationFrame(radioBreathRaf);
        radioBreathRaf = null;
      }
      document.documentElement.style.setProperty("--radio-scale", "1");
      document.documentElement.style.setProperty("--radio-ring-scale", "1");
      return;
    }
    if (radioBreathRaf) return;
    function tick(now) {
      var playing = window.TopoRadio && window.TopoRadio.isPlaying();
      if (!playing) {
        radioBreathRaf = null;
        document.documentElement.style.setProperty("--radio-scale", "1");
        document.documentElement.style.setProperty("--radio-ring-scale", "1");
        return;
      }
      var t = now * 0.001;
      // Subtle organic 1-2px instrument pulse mimicking warm live broadcast modulation
      var beat = Math.sin(t * 5.2) * 0.45 + Math.sin(t * 2.7 + 0.8) * 0.35 + Math.sin(t * 8.9) * 0.2;
      var norm = Math.max(0, (beat + 1) * 0.5);
      document.documentElement.style.setProperty("--radio-scale", (1 + norm * 0.011).toFixed(4));
      document.documentElement.style.setProperty("--radio-ring-scale", (1 + norm * 0.032).toFixed(4));
      radioBreathRaf = requestAnimationFrame(tick);
    }
    radioBreathRaf = requestAnimationFrame(tick);
  }

  function applyThemeToMap() {
    if (!map) return;
    var p = getPalette(state.theme, state.solarPhase);

    if (map.getLayer("background")) map.setPaintProperty("background", "background-color", p.bg);
    if (map.getLayer("landcover")) map.setPaintProperty("landcover", "fill-color", p.landcover);
    if (map.getLayer("landcover-wood")) map.setPaintProperty("landcover-wood", "fill-color", p.wood);
    if (map.getLayer("landcover-grass")) map.setPaintProperty("landcover-grass", "fill-color", p.grass);
    if (map.getLayer("landuse-macaron")) {
      map.setPaintProperty("landuse-macaron", "fill-color", buildLanduseColorExpr(p));
      map.setPaintProperty("landuse-macaron", "fill-opacity", state.theme === "light" ? 0.46 : 0.52);
    }
    if (map.getLayer("park")) map.setPaintProperty("park", "fill-color", p.park);
    if (map.getLayer("park-outline")) map.setPaintProperty("park-outline", "line-color", p.parkLine);
    if (map.getLayer("aeroway-lines")) map.setPaintProperty("aeroway-lines", "line-color", p.aeroway);
    if (map.getLayer("hillshade-relief")) {
      map.setPaintProperty("hillshade-relief", "hillshade-shadow-color", p.hillShadow);
      map.setPaintProperty("hillshade-relief", "hillshade-highlight-color", p.hillHighlight);
      map.setPaintProperty("hillshade-relief", "hillshade-accent-color", p.hillShadow);
      map.setPaintProperty("hillshade-relief", "hillshade-exaggeration", state.theme === "dark" ? 0.26 : 0.11);
    }
    if (map.getLayer("water")) map.setPaintProperty("water", "fill-color", p.water);
    if (map.getLayer("water-outline")) map.setPaintProperty("water-outline", "line-color", p.waterLine);
    if (map.getLayer("waterway")) map.setPaintProperty("waterway", "line-color", p.waterLine);
    if (map.getLayer("water-labels")) {
      map.setPaintProperty("water-labels", "text-color", p.waterLine);
      map.setPaintProperty("water-labels", "text-halo-color", p.labelHalo);
    }
    if (map.getLayer("contours-minor")) map.setPaintProperty("contours-minor", "line-color", p.contourMinor);
    if (map.getLayer("contours-major")) map.setPaintProperty("contours-major", "line-color", p.contourMajor);
    if (map.getLayer("contours-label")) {
      map.setPaintProperty("contours-label", "text-color", p.contourLabel);
      map.setPaintProperty("contours-label", "text-halo-color", p.bg);
    }
    if (map.getLayer("roads-minor")) map.setPaintProperty("roads-minor", "line-color", p.roadMinor);
    if (map.getLayer("roads-secondary")) map.setPaintProperty("roads-secondary", "line-color", p.roadSecondary);
    if (map.getLayer("roads-primary-casing")) map.setPaintProperty("roads-primary-casing", "line-color", p.roadPrimaryCasing);
    if (map.getLayer("roads-primary")) map.setPaintProperty("roads-primary", "line-color", p.roadPrimary);
    if (map.getLayer("roads-motorway")) map.setPaintProperty("roads-motorway", "line-color", p.roadMotorway);
    if (map.getLayer("roads-night-pulse")) {
      map.setLayoutProperty("roads-night-pulse", "visibility", state.theme === "dark" ? "visible" : "none");
      map.setPaintProperty(
        "roads-night-pulse",
        "line-color",
        (state.solarPhase === "dusk" || state.solarPhase === "dawn") ? "#f4b8c8" : "#ffd996"
      );
    }
    if (map.getLayer("transit-rail-base")) map.setPaintProperty("transit-rail-base", "line-color", p.railBase);
    if (map.getLayer("transit-rail-ticks")) map.setPaintProperty("transit-rail-ticks", "line-color", p.railTick);
    if (map.getLayer("building-shadow")) {
      map.setPaintProperty("building-shadow", "fill-color", p.bldgShadow);
      map.setPaintProperty("building-shadow", "fill-opacity", state.is3D ? (state.theme === "dark" ? 0.55 : 0.48) : 1);
    }
    if (map.getLayer("building-footprint")) {
      map.setPaintProperty("building-footprint", "fill-color", buildBuildingColorExpr(p));
      map.setPaintProperty("building-footprint", "fill-opacity", state.is3D ? 0.32 : 1);
    }
    if (map.getLayer("building-outline-line")) map.setPaintProperty("building-outline-line", "line-color", p.buildingStroke);
    if (map.getLayer("building-3d")) {
      map.setPaintProperty("building-3d", "fill-extrusion-color", buildExtrusionColorExpr(p));
      map.setPaintProperty("building-3d", "fill-extrusion-opacity", 0.98);
    }
    if (map.getLayer("road-labels")) {
      map.setPaintProperty("road-labels", "text-color", p.labelText);
      map.setPaintProperty("road-labels", "text-halo-color", p.labelHalo);
    }
    if (map.getLayer("place-labels")) {
      map.setPaintProperty("place-labels", "text-color", p.labelText);
      map.setPaintProperty("place-labels", "text-halo-color", p.labelHalo);
    }
    if (map.getLayer("landmark-glow-aura")) {
      map.setPaintProperty("landmark-glow-aura", "circle-color", state.theme === "dark" ? "#ffd278" : "#b88a34");
      map.setPaintProperty("landmark-glow-aura", "circle-opacity", state.theme === "dark" ? 0.24 : 0.12);
    }
  }

  function toggleTheme() {
    if (!map) return;
    if (state.themeMode === "auto") {
      state.themeMode = "dark";
      applyResolvedTheme("dark", true);
      showToast("已锁定夜色视图", 1600);
    } else if (state.themeMode === "dark") {
      state.themeMode = "light";
      applyResolvedTheme("light", true);
      showToast("已锁定纸白视图", 1600);
    } else {
      state.themeMode = "auto";
      var desired = resolveAutoThemeForSolar(state.solarPhase);
      applyResolvedTheme(desired, true);
      showToast("已开启实时时区昼夜光影", 1800);
    }
    updateThemeButtonUI();
  }

  /* ------------------------------------------------------------------------
     UI Event Binding (Zero Synthetic Click Beeps)
     ------------------------------------------------------------------------ */
  function closeAllPopovers() {
    if (els.controlPopover) els.controlPopover.hidden = true;
    if (els.locationWeatherBtn) els.locationWeatherBtn.setAttribute("aria-expanded", "false");
  }

  function updateSoundUI() {
    if (!els.soundBtn || !els.soundEq) return;
    var radioOn = window.TopoRadio ? window.TopoRadio.isEnabled() : false;
    var radioPlaying = window.TopoRadio ? window.TopoRadio.isPlaying() : false;
    els.soundBtn.classList.toggle("is-active", radioOn);
    els.soundBtn.setAttribute("aria-pressed", String(radioOn));
    els.soundEq.classList.toggle("is-live", radioPlaying);
    syncRadioReticleBreath(radioPlaying);
  }

  function updateRadioUI(rs) {
    if (!rs) return;
    if (els.radioSignalDot) {
      els.radioSignalDot.classList.toggle("is-tuning", rs.status === "tuning");
      els.radioSignalDot.classList.toggle("is-playing", rs.status === "playing");
    }
    if (els.radioScopeTag) {
      els.radioScopeTag.textContent = rs.scope || "当地";
    }
    if (els.radioStationName) {
      els.radioStationName.textContent = rs.station ? rs.station.name : "正在搜寻当地频段...";
    }
    if (els.radioFreqTag) {
      els.radioFreqTag.textContent = rs.freq ? "FM " + rs.freq : "FM --.-";
    }
    if (els.radioDialNeedle) {
      els.radioDialNeedle.style.left = (typeof rs.dialPct === "number" ? rs.dialPct : 50).toFixed(1) + "%";
    }
    if (els.radioStatusTag) {
      var tagMap = { idle: "搜寻中", ready: "点击收听", tuning: "调频中", playing: "直播中", paused: "已静音" };
      els.radioStatusTag.textContent = tagMap[rs.status] || "待机";
    }
    var activeUrl = rs.station ? rs.station.url : "";
    radioMarkers.forEach(function (entry) {
      entry.el.classList.toggle("is-tuned", entry.url === activeUrl);
    });
    updateSoundUI();
  }

  function initUI() {
    els = {
      placeName: $("placeName"),
      coordReadout: $("coordReadout"),
      weatherIcon: $("weatherIcon"),
      weatherTemp: $("weatherTemp"),
      weatherLabel: $("weatherLabel"),
      weatherMeta: $("weatherMeta"),
      solarBadge: $("solarBadge"),
      locationWeatherBtn: $("locationWeatherBtn"),
      controlPopover: $("controlPopover"),
      citySearchForm: $("citySearchForm"),
      citySearchInput: $("citySearchInput"),
      citySearchResults: $("citySearchResults"),
      cmdRandomBtn: $("cmdRandomBtn"),
      antipodeBtn: $("antipodeBtn"),
      cmdAutoBtn: $("cmdAutoBtn"),
      autopilotPill: $("autopilotPill"),
      autopilotLabel: $("autopilotLabel"),
      portalCard: $("portalCard"),
      portalCardTitle: $("portalCardTitle"),
      portalCardSub: $("portalCardSub"),
      portalCardLink: $("portalCardLink"),
      portalCardClose: $("portalCardClose"),
      compassBtn: $("compassBtn"),
      compassNeedle: $("compassNeedle"),
      zoomInBtn: $("zoomInBtn"),
      zoomOutBtn: $("zoomOutBtn"),
      scaleLine: $("scaleLine"),
      scaleReadout: $("scaleReadout"),
      centerReticle: $("centerReticle"),
      reticleReadout: $("reticleReadout"),
      zoneDot: $("zoneDot"),
      reticleThumbBtn: $("reticleThumbBtn"),
      reticleThumb: $("reticleThumb"),
      reticlePrimary: $("reticlePrimary"),
      reticleSecondary: $("reticleSecondary"),
      reticleStory: $("reticleStory"),
      nearbySheet: $("nearbySheet"),
      nearbyTitle: $("nearbyTitle"),
      nearbyBackBtn: $("nearbyBackBtn"),
      nearbyFilters: $("nearbyFilters"),
      nearbyList: $("nearbyList"),
      nearbyDetail: $("nearbyDetail"),
      nearbyRefreshBtn: $("nearbyRefreshBtn"),
      nearbyCloseBtn: $("nearbyCloseBtn"),
      locateBtn: $("locateBtn"),
      nearbyBtn: $("nearbyBtn"),
      addPinBtn: $("addPinBtn"),
      toggle3DBtn: $("toggle3DBtn"),
      label3DBtn: $("label3DBtn"),
      themeBtn: $("themeBtn"),
      themeBtnLabel: $("themeBtnLabel"),
      soundBtn: $("soundBtn"),
      soundEq: $("soundEq"),
      radioStationBtn: $("radioStationBtn"),
      radioNextBtn: $("radioNextBtn"),
      radioSignalDot: $("radioSignalDot"),
      radioScopeTag: $("radioScopeTag"),
      radioStationName: $("radioStationName"),
      radioFreqTag: $("radioFreqTag"),
      radioDialNeedle: $("radioDialNeedle"),
      radioStatusTag: $("radioStatusTag"),
      photoLightbox: $("photoLightbox"),
      lightboxBackdrop: $("lightboxBackdrop"),
      lightboxCard: $("lightboxCard"),
      lightboxHalo: $("lightboxHalo"),
      lightboxImg: $("lightboxImg"),
      lightboxGlare: $("lightboxGlare"),
      lightboxCloseBtn: $("lightboxCloseBtn"),
      lightboxTitle: $("lightboxTitle"),
      lightboxSub: $("lightboxSub"),
      lightboxSource: $("lightboxSource"),
      toast: $("statusToast")
    };

    els.locationWeatherBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = els.controlPopover.hidden;
      closeAllPopovers();
      els.controlPopover.hidden = !open;
      els.locationWeatherBtn.setAttribute("aria-expanded", String(open));
      if (open && els.citySearchInput) {
        setTimeout(function () { els.citySearchInput.focus(); }, 40);
      }
    });

    document.querySelectorAll(".weather-seg[data-weather]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.weatherOverride = btn.getAttribute("data-weather");
        applyEffectiveWeather();
      });
    });

    els.citySearchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      executeCommand(els.citySearchInput.value);
    });

    els.citySearchInput.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" && state.cmdResults.length) {
        e.preventDefault();
        state.cmdSelectedIdx = (state.cmdSelectedIdx + 1) % state.cmdResults.length;
        els.citySearchResults.querySelectorAll(".cmd-result-item").forEach(function (el, i) {
          el.classList.toggle("is-selected", i === state.cmdSelectedIdx);
        });
      } else if (e.key === "ArrowUp" && state.cmdResults.length) {
        e.preventDefault();
        state.cmdSelectedIdx = (state.cmdSelectedIdx - 1 + state.cmdResults.length) % state.cmdResults.length;
        els.citySearchResults.querySelectorAll(".cmd-result-item").forEach(function (el, i) {
          el.classList.toggle("is-selected", i === state.cmdSelectedIdx);
        });
      }
    });

    if (els.cmdRandomBtn) {
      els.cmdRandomBtn.addEventListener("click", function () {
        stopAutopilot(true);
        runRandomTeleport();
      });
    }
    if (els.antipodeBtn) {
      els.antipodeBtn.addEventListener("click", runAntipodeTeleport);
    }
    if (els.cmdAutoBtn) {
      els.cmdAutoBtn.addEventListener("click", startAutopilot);
    }
    if (els.autopilotPill) {
      els.autopilotPill.addEventListener("click", function () { stopAutopilot(false); });
    }
    if (els.portalCardClose) {
      els.portalCardClose.addEventListener("click", closePortalCard);
    }
    updateThemeButtonUI();

    // Global "/" or Cmd/Ctrl+K opens the Minecraft /tp command bar cleanly
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (autopilot.active) { stopAutopilot(false); return; }
        if (els.portalCard && !els.portalCard.hidden) { closePortalCard(); return; }
        var pinModalEl = $("pinModal");
        if (pinModalEl && !pinModalEl.hidden) { pinModalEl.hidden = true; return; }
        if (window.TopoPins && window.TopoPins.isLightboxOpen()) { closePhotoLightbox(); return; }
        if (window.TopoFlight && window.TopoFlight.isFlying()) { window.TopoFlight.landImmediately(); return; }
        closeAllPopovers();
        return;
      }
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        els.controlPopover.hidden = false;
        els.locationWeatherBtn.setAttribute("aria-expanded", "true");
        els.citySearchInput.value = "/tp ";
        els.citySearchInput.focus();
      }
    });

    // Click thumbnail or story inside hover reticle -> opens silky 3D Photo Lightbox
    if (els.reticleThumbBtn) {
      els.reticleThumbBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (state.activeReticlePhoto) {
          openPhotoLightbox(state.activeReticlePhoto, els.reticleThumbBtn);
        }
      });
    }
    if (els.reticleStory) {
      els.reticleStory.addEventListener("click", function (e) {
        if (state.activeReticlePhoto) {
          e.stopPropagation();
          openPhotoLightbox(state.activeReticlePhoto, els.reticleThumbBtn);
        }
      });
    }

    if (els.addPinBtn) {
      els.addPinBtn.addEventListener("click", function () {
        closeAllPopovers();
        if (window.TopoPins && typeof window.TopoPins.openPinEntry === "function") {
          window.TopoPins.openPinEntry();
        }
      });
    }

    els.compassBtn.addEventListener("click", function () {
      if (map) map.easeTo({ bearing: 0, duration: 500 });
    });
    els.zoomInBtn.addEventListener("click", function () {
      if (map) map.zoomIn({ duration: 280 });
    });
    els.zoomOutBtn.addEventListener("click", function () {
      if (map) map.zoomOut({ duration: 280 });
    });

    els.locateBtn.addEventListener("click", function () {
      closeAllPopovers();
      requestGeolocation(true);
    });

    els.nearbyBtn.addEventListener("click", function () {
      closeAllPopovers();
      state.nearbyOpen = !state.nearbyOpen;
      els.nearbySheet.hidden = !state.nearbyOpen;
      els.nearbyBtn.classList.toggle("is-active", state.nearbyOpen);
      els.nearbyBtn.setAttribute("aria-pressed", String(state.nearbyOpen));
      if (state.nearbyOpen) {
        closeNearbyDetail();
      }
    });

    if (els.nearbyBackBtn) {
      els.nearbyBackBtn.addEventListener("click", closeNearbyDetail);
    }

    els.nearbyCloseBtn.addEventListener("click", function () {
      state.nearbyOpen = false;
      state.selectedPlace = null;
      els.nearbySheet.hidden = true;
      els.nearbyBtn.classList.remove("is-active");
      els.nearbyBtn.setAttribute("aria-pressed", "false");
    });

    els.nearbyRefreshBtn.addEventListener("click", function () {
      closeNearbyDetail();
      refreshSpatialDots();
    });

    document.querySelectorAll("#nearbyFilters .chip-filter").forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.nearbyFilter = chip.getAttribute("data-cat");
        document.querySelectorAll("#nearbyFilters .chip-filter").forEach(function (c) {
          c.classList.toggle("is-active", c === chip);
        });
        renderNearbySheet();
      });
    });

    els.toggle3DBtn.addEventListener("click", function () {
      closeAllPopovers();
      toggle3DMode();
    });

    els.themeBtn.addEventListener("click", function () {
      closeAllPopovers();
      toggleTheme();
    });

    els.soundBtn.addEventListener("click", function () {
      if (!window.TopoRadio) return;
      var next = !window.TopoRadio.isEnabled();
      window.TopoSound.setEnabled(next);
      window.TopoRadio.setEnabled(next);
      updateSoundUI();
      showToast(next ? "当地实时广播已开启" : "广播已静音", 1800);
    });

    if (els.radioStationBtn) {
      els.radioStationBtn.addEventListener("click", function () {
        if (window.TopoRadio) window.TopoRadio.toggle();
      });
    }

    if (els.radioNextBtn) {
      els.radioNextBtn.addEventListener("click", function () {
        if (window.TopoRadio) window.TopoRadio.nextStation();
      });
    }

    if (window.TopoRadio) {
      window.TopoRadio.onStateChange(updateRadioUI);
    }

    window.addEventListener("toposound:state", updateSoundUI);

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".hud-weather-location")) {
        closeAllPopovers();
      }
    });

    bindReticleHover();
  }

  function bindReticleHover() {
    if (!els.centerReticle) return;
    var reticleHovered = false;
    var reticleFadeTimer = null;
    var touchAutoTimer = null;

    function setReticleHovered(show) {
      reticleHovered = show;
      els.centerReticle.classList.toggle("is-hovered", show);
    }

    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch" || (window.TopoPins && window.TopoPins.isLightboxOpen())) return;
      var cx = window.innerWidth / 2;
      var cy = window.innerHeight / 2;
      var dx = e.clientX - cx;
      var dy = e.clientY - cy;
      var distCenter = Math.hypot(dx, dy);

      var inZone = reticleHovered
        ? distCenter <= 72 || (Math.abs(dx) <= 170 && dy >= -48 && dy <= 140)
        : distCenter <= 58;

      if (inZone) {
        clearTimeout(reticleFadeTimer);
        reticleFadeTimer = null;
        if (!reticleHovered) setReticleHovered(true);
      } else if (reticleHovered && !reticleFadeTimer) {
        reticleFadeTimer = setTimeout(function () {
          reticleFadeTimer = null;
          setReticleHovered(false);
        }, 200);
      }
    });

    function clearHoverNow() {
      clearTimeout(reticleFadeTimer);
      reticleFadeTimer = null;
      if (reticleHovered) setReticleHovered(false);
    }

    document.addEventListener("pointerleave", clearHoverNow);
    window.addEventListener("blur", clearHoverNow);

    document.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return;
      var cx = window.innerWidth / 2;
      var cy = window.innerHeight / 2;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) <= 64) {
        clearTimeout(touchAutoTimer);
        setReticleHovered(true);
        touchAutoTimer = setTimeout(function () {
          setReticleHovered(false);
        }, 3200);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Resilient Multi-CDN Vector Tile Resolver, Runtime Failover & Boot
     ------------------------------------------------------------------------ */
  function probeTileUrl(templateUrl, timeoutMs) {
    if (!templateUrl) return Promise.reject(new Error("Empty tile url"));
    var testUrl = templateUrl
      .replace("{z}", "0")
      .replace("{x}", "0")
      .replace("{y}", "0");
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 3400);
    return fetch(testUrl, { signal: ctrl.signal })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.arrayBuffer();
      })
      .then(function (buf) {
        clearTimeout(timer);
        if (!buf || buf.byteLength < 500) throw new Error("Empty tile");
        return true;
      })
      .catch(function (err) {
        clearTimeout(timer);
        throw err;
      });
  }

  function refreshOpenFreeMapTiles(timeoutMs) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 4200);
    return fetch("https://tiles.openfreemap.org/planet", { signal: ctrl.signal })
      .then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (tj) {
        if (tj && Array.isArray(tj.tiles) && tj.tiles.length) {
          tileEngine.providers.openfreemap.tiles = tj.tiles.slice();
          tileEngine.providers.openfreemap.minzoom = typeof tj.minzoom === "number" ? tj.minzoom : 0;
          tileEngine.providers.openfreemap.maxzoom = typeof tj.maxzoom === "number" ? tj.maxzoom : 14;
          tileEngine.ofmRefreshedAt = Date.now();
        }
        return tileEngine.providers.openfreemap.tiles;
      })
      .catch(function () {
        clearTimeout(timer);
        return tileEngine.providers.openfreemap.tiles;
      });
  }

  function selectProviderConfig(providerId) {
    var prov = tileEngine.providers[providerId] || tileEngine.providers.openfreemap;
    tileEngine.activeId = prov.id;
    vectorTileConfig = {
      tiles: prov.tiles.slice(),
      minzoom: prov.minzoom,
      maxzoom: prov.maxzoom
    };
  }

  function resolveVectorTiles() {
    // Refresh latest OpenFreeMap TileJSON in parallel so snapshot URLs never go stale
    var metaPromise = refreshOpenFreeMapTiles(4200);

    var ofmProbe = probeTileUrl(tileEngine.providers.openfreemap.tiles[0], 3200)
      .catch(function () {
        // Snapshot hash may have rotated — wait for fresh /planet metadata and re-probe
        return metaPromise.then(function (freshTiles) {
          return probeTileUrl(freshTiles[0], 3200);
        });
      })
      .then(function () { return "openfreemap"; });

    var cartoProbe = probeTileUrl(tileEngine.providers.carto.tiles[0], 3200)
      .then(function () { return "carto"; });

    return new Promise(function (resolve) {
      var settled = false;
      var ofmDone = false;
      var cartoDone = false;
      var ofmOk = false;
      var cartoOk = false;
      var graceTimer = null;

      function finish(chosenId) {
        if (settled) return;
        settled = true;
        clearTimeout(graceTimer);
        selectProviderConfig(chosenId);
        resolve();
      }

      ofmProbe.then(
        function () {
          ofmDone = true;
          ofmOk = true;
          finish("openfreemap");
        },
        function () {
          ofmDone = true;
          if (cartoOk) finish("carto");
          else if (cartoDone) finish("openfreemap");
        }
      );

      cartoProbe.then(
        function () {
          cartoDone = true;
          cartoOk = true;
          if (ofmDone && !ofmOk) {
            finish("carto");
          } else if (!settled) {
            // Give OpenFreeMap a brief grace window for freshest OSM buildings before picking verified CARTO
            graceTimer = setTimeout(function () {
              finish("carto");
            }, 650);
          }
        },
        function () {
          cartoDone = true;
          if (ofmOk) finish("openfreemap");
          else if (ofmDone) finish("openfreemap");
        }
      );

      // Hard upper bound so slow networks never block map boot
      setTimeout(function () {
        finish(cartoOk && !ofmOk ? "carto" : "openfreemap");
      }, 3800);
    });
  }

  function countRenderedVectorFeatures() {
    if (!map) return 0;
    var activeLayers = VECTOR_CHECK_LAYERS.filter(function (id) {
      return Boolean(map.getLayer(id));
    });
    if (!activeLayers.length) return 0;
    try {
      return (map.queryRenderedFeatures({ layers: activeLayers }) || []).length;
    } catch (_) {
      return 0;
    }
  }

  function hasAnyVectorSourceFeatures() {
    if (!map || !map.getSource("openmaptiles")) return false;
    var srcLayers = ["water", "transportation", "building", "landcover", "place"];
    for (var i = 0; i < srcLayers.length; i++) {
      try {
        var f = map.querySourceFeatures("openmaptiles", { sourceLayer: srcLayers[i] });
        if (f && f.length > 0) return true;
      } catch (_) {}
    }
    return false;
  }

  function scheduleVectorWatchdog(delayMs) {
    clearTimeout(tileEngine.watchdogTimer);
    tileEngine.watchdogTimer = setTimeout(function () {
      if (!map || document.hidden) return;
      if (countRenderedVectorFeatures() > 0) return;

      var srcLoaded = typeof map.isSourceLoaded === "function" ? map.isSourceLoaded("openmaptiles") : true;
      var z = map.getZoom();
      var hasRecentErrors = tileEngine.errorTimestamps.length > 0;
      var emptyCache = z <= 16.8 && !hasAnyVectorSourceFeatures();

      if (!srcLoaded || hasRecentErrors || emptyCache) {
        switchVectorProvider("blank-watchdog", false);
      }
    }, delayMs || 4200);
  }

  function switchVectorProvider(reason, silent) {
    if (!map) return;
    var src = map.getSource("openmaptiles");
    if (!src || typeof src.setTiles !== "function") return;

    var now = Date.now();
    if (now - tileEngine.lastSwitchAt < 5000) return;
    tileEngine.switchTimestamps = tileEngine.switchTimestamps.filter(function (ts) {
      return now - ts < 90000;
    });
    if (tileEngine.switchTimestamps.length >= 6) return;

    tileEngine.lastSwitchAt = now;
    tileEngine.switchTimestamps.push(now);
    tileEngine.errorTimestamps = [];

    var nextId = tileEngine.activeId === "openfreemap" ? "carto" : "openfreemap";

    function applyNext() {
      var nextProv = tileEngine.providers[nextId];
      if (!nextProv || !map) return;
      var liveSrc = map.getSource("openmaptiles");
      if (!liveSrc || typeof liveSrc.setTiles !== "function") return;

      selectProviderConfig(nextId);
      tileEngine.switchCount += 1;
      try {
        liveSrc.setTiles(nextProv.tiles.slice());
      } catch (_) {}

      if (!silent) {
        showToast("底图线路波动，已自动切换至 " + nextProv.label + " 矢量源", 2400);
      }
      scheduleVectorWatchdog(5200);
    }

    if (nextId === "openfreemap" && now - tileEngine.ofmRefreshedAt > 60000) {
      refreshOpenFreeMapTiles(3200).then(applyNext);
    } else {
      applyNext();
    }
  }

  function installVectorFailover() {
    if (!map) return;

    window.__TOPO_TILE_STATE__ = function () {
      return {
        activeId: tileEngine.activeId,
        tiles: vectorTileConfig.tiles.slice(),
        switchCount: tileEngine.switchCount,
        recentErrors: tileEngine.errorTimestamps.length,
        renderedCount: countRenderedVectorFeatures()
      };
    };

    map.on("error", function (e) {
      if (!e || e.sourceId !== "openmaptiles") return;
      var err = e.error || {};
      var msg = String(err.message || "").toLowerCase();
      if (err.name === "AbortError" || msg.indexOf("abort") !== -1) return;

      var now = Date.now();
      tileEngine.errorTimestamps.push(now);
      tileEngine.errorTimestamps = tileEngine.errorTimestamps.filter(function (ts) {
        return now - ts < 12000;
      });

      if (tileEngine.errorTimestamps.length >= 2) {
        switchVectorProvider("tile-error", false);
      }
    });

    map.on("sourcedata", function (e) {
      if (!e || e.sourceId !== "openmaptiles" || !e.isSourceLoaded) return;
      if (countRenderedVectorFeatures() > 0) {
        clearTimeout(tileEngine.watchdogTimer);
        clearTimeout(tileEngine.postTileSyncTimer);
        tileEngine.postTileSyncTimer = setTimeout(function () {
          if (window.TopoLandmarks3D && typeof window.TopoLandmarks3D.suppressGenericOsmAtLandmarks === "function") {
            window.TopoLandmarks3D.suppressGenericOsmAtLandmarks(map);
          }
          refreshSpatialDots();
          inspectCenterCrosshair();
        }, 220);
      }
    });

    window.addEventListener("online", function () {
      if (!map || countRenderedVectorFeatures() > 0) return;
      var src = map.getSource("openmaptiles");
      if (src && typeof src.setTiles === "function") {
        src.setTiles(tileEngine.providers[tileEngine.activeId].tiles.slice());
        scheduleVectorWatchdog(4200);
      }
    });
  }

  function boot() {
    initUI();

    var weatherCanvasEl = $("weatherCanvas");
    if (weatherCanvasEl) {
      weatherCanvasCtrl = window.TopoWeather.initCanvas(weatherCanvasEl, {});
      weatherCanvasCtrl.setTheme(state.theme);
    }

    applyEffectiveWeather();
    updateSoundUI();

    if (typeof maplibregl === "undefined") {
      if (els.placeName) els.placeName.textContent = "地图引擎离线";
      return;
    }

    try {
      if (typeof mlcontour !== "undefined" && mlcontour.DemSource) {
        demSource = new mlcontour.DemSource({
          url: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
          encoding: "terrarium",
          maxzoom: 13,
          worker: window.location.protocol !== "file:"
        });
        demSource.setupMaplibre(maplibregl);
        contoursAvailable = true;
      }
    } catch (_) {
      contoursAvailable = false;
    }

    resolveVectorTiles().then(function () {
      var startLng = 114.1588;
      var startLat = 22.2819;
      var hasDeepLinkPin = new URLSearchParams(window.location.search).has("pin");
      map = new maplibregl.Map({
        container: "map",
        style: buildCartoStyle(),
        center: [startLng, startLat],
        zoom: hasDeepLinkPin ? 10.5 : 12.6,
        pitch: hasDeepLinkPin ? 0 : 18,
        bearing: 0,
        maxPitch: 62,
        antialias: true,
        attributionControl: false
      });

      installVectorFailover();

      map.on("load", function () {
        // Mount Luminous Landmark Ground Aura immediately (pure MapLibre GeoJSON, zero Three.js blocking!)
        // Three.js parametric 3D sculptures lazy-load cleanly on demand when entering 2.5D mode.
        if (window.TopoLandmarks3D) {
          try {
            if (!map.getSource("landmark-glow-src")) {
              map.addSource("landmark-glow-src", {
                type: "geojson",
                data: window.TopoLandmarks3D.buildGlowGeoJson()
              });
              map.addLayer({
                id: "landmark-glow-aura",
                type: "circle",
                source: "landmark-glow-src",
                minzoom: 10.5,
                paint: {
                  "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 14, 15, 38, 17, 64],
                  "circle-color": state.theme === "dark" ? "#ffd278" : "#b88a34",
                  "circle-blur": 0.92,
                  "circle-opacity": state.theme === "dark" ? 0.24 : 0.12
                }
              }, "building-3d");
            }
            if (typeof window.THREE !== "undefined") {
              ensureThreeLandmarksMounted();
            }
          } catch (_) {}
        }

        // Mount Community Photo Pins, Global Star Constellations, 3D Flip/Zoom Lightbox & /op Handler
        if (window.TopoPins) {
          window.TopoPins.init({
            map: map,
            getCenter: function () { return map.getCenter(); },
            getPlaceName: function () { return state.anchorName; },
            getUserLocation: function () { return state.userLocation; },
            getTheme: function () { return state.theme; },
            is3D: function () { return state.is3D; },
            showToast: showToast,
            flyToTarget: function (opts) {
              teleportTo(
                opts.lng,
                opts.lat,
                opts.label,
                opts.zoom || 15.8,
                null,
                {
                  fromCoord: opts.fromCoord || null,
                  fromUserLocation: Boolean(opts.fromUserLocation),
                  onArrive: opts.onArrive
                }
              );
            }
          });
        }

        mountUniversePortals();
        startNocturnalTrafficPulse();

        // Smooth cinematic cloud descent on normal entry (skipped for ?pin= shared arrival flight)
        if (!hasDeepLinkPin) {
          map.easeTo({ center: [startLng, startLat], zoom: 15.2, pitch: 0, duration: 1180 });
        }

        map.on("dragstart", function () {
          if (autopilot.active) stopAutopilot(false);
          closePortalCard();
        });

        updateTelemetry();
        var startPlace = { country: "中国", countryCode: "HK", state: "香港", city: "香港", label: "香港 中环" };
        if (els.placeName) els.placeName.textContent = startPlace.label;
        syncCultureAndSolar(startLat, startLng, startPlace);
        syncWeatherForCoords(startLat, startLng, true);
        syncBiosphereForCoords(startLat, startLng, true);
        syncRadioForCoords(startLat, startLng, startPlace, true);
        startPlanetaryFeeds();
        requestGeolocation(false);
        scheduleVectorWatchdog(4200);
        setTimeout(function () {
          refreshSpatialDots();
          inspectCenterCrosshair();
        }, 420);
      });

      map.on("zoomend", function () {
        syncScaleDrivenLayers();
        syncPortalMarkerVisibility();
      });

      map.on("move", function () {
        updateTelemetry();
        if (els.centerReticle) els.centerReticle.classList.add("is-panning");
        clearTimeout(panIdleTimer);
        panIdleTimer = setTimeout(function () {
          if (els.centerReticle) els.centerReticle.classList.remove("is-panning");
        }, 140);
      });

      map.on("moveend", function () {
        if (window.TopoFlight && window.TopoFlight.isFlying()) return;
        if (els.centerReticle) els.centerReticle.classList.remove("is-panning");
        inspectCenterCrosshair();
        syncScaleDrivenLayers();
        scheduleVectorWatchdog(4200);

        var curCenter = map.getCenter();
        var distFromGeo = state.lastGeocodeCoords
          ? haversineMeters(state.lastGeocodeCoords.lng, state.lastGeocodeCoords.lat, curCenter.lng, curCenter.lat)
          : Infinity;
        var distFromRadio = state.lastRadioCoords
          ? haversineMeters(state.lastRadioCoords.lng, state.lastRadioCoords.lat, curCenter.lng, curCenter.lat)
          : Infinity;

        // Instant coordinate-first radio re-tune whenever panning >= 12km to a new city/region
        var shouldTuneRadio = distFromRadio >= 12000;
        if (shouldTuneRadio) {
          syncRadioForCoords(curCenter.lat, curCenter.lng, { label: state.anchorName }, true);
          syncWeatherForCoords(curCenter.lat, curCenter.lng, true);
          syncBiosphereForCoords(curCenter.lat, curCenter.lng, true);
        }

        // Fast Photon reverse-geocode update whenever crosshair moves >= 350m (keeps village/street exact!)
        if (distFromGeo >= 350 || shouldTuneRadio) {
          clearTimeout(geocodeTimer);
          geocodeTimer = setTimeout(function () {
            reverseGeocode(curCenter.lng, curCenter.lat, state.anchorName, shouldTuneRadio);
          }, 420);
        }

        clearTimeout(dotRefreshTimer);
        dotRefreshTimer = setTimeout(function () {
          if (window.TopoLandmarks3D && typeof window.TopoLandmarks3D.suppressGenericOsmAtLandmarks === "function") {
            window.TopoLandmarks3D.suppressGenericOsmAtLandmarks(map);
          }
          refreshSpatialDots();
          inspectCenterCrosshair();
        }, 180);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
