/* ==========================================================================
   TOPOGRAPHICA II — Top-Down Planar Solid-Line Cartography +
   Center Crosshair Selector + Live Weather & Spatial Soundscape
   ========================================================================== */

(function () {
  "use strict";

  var PRESETS = {
    hk: {
      id: "hk",
      name: "香港 中环",
      lng: 114.1588,
      lat: 22.2819,
      zoom: 15.2,
      landmarks: [
        { name: "国际金融中心二期 (IFC)", cat: "landmark", catLabel: "建筑地标", lng: 114.1592, lat: 22.2855 },
        { name: "中银大厦 (I.M. Pei)", cat: "landmark", catLabel: "建筑地标", lng: 114.1615, lat: 22.2793 },
        { name: "香港公园", cat: "park", catLabel: "公园绿地", lng: 114.1611, lat: 22.2772 },
        { name: "大馆当代美术馆", cat: "culture", catLabel: "咖啡人文", lng: 114.1541, lat: 22.2814 },
        { name: "中环天星码头", cat: "transit", catLabel: "交通节点", lng: 114.1618, lat: 22.2872 },
        { name: "香港动植物公园", cat: "park", catLabel: "公园绿地", lng: 114.1560, lat: 22.2782 }
      ]
    },
    sh: {
      id: "sh",
      name: "上海 陆家嘴",
      lng: 121.5016,
      lat: 31.2369,
      zoom: 15.3,
      landmarks: [
        { name: "上海中心大厦", cat: "landmark", catLabel: "建筑地标", lng: 121.5056, lat: 31.2335 },
        { name: "金茂大厦", cat: "landmark", catLabel: "建筑地标", lng: 121.5057, lat: 31.2353 },
        { name: "陆家嘴中心绿地", cat: "park", catLabel: "公园绿地", lng: 121.5021, lat: 31.2382 },
        { name: "浦东美术馆", cat: "culture", catLabel: "咖啡人文", lng: 121.4959, lat: 31.2397 },
        { name: "陆家嘴地铁站", cat: "transit", catLabel: "交通节点", lng: 121.5022, lat: 31.2384 }
      ]
    },
    cq: {
      id: "cq",
      name: "重庆 渝中半岛",
      lng: 106.5770,
      lat: 29.5572,
      zoom: 15.1,
      landmarks: [
        { name: "来福士广场", cat: "landmark", catLabel: "建筑地标", lng: 106.5868, lat: 29.5661 },
        { name: "解放碑步行街", cat: "landmark", catLabel: "建筑地标", lng: 106.5772, lat: 29.5575 },
        { name: "洪崖洞临江崖壁", cat: "culture", catLabel: "咖啡人文", lng: 106.5790, lat: 29.5622 },
        { name: "鹅岭公园", cat: "park", catLabel: "公园绿地", lng: 106.5372, lat: 29.5518 },
        { name: "小什字轻轨站", cat: "transit", catLabel: "交通节点", lng: 106.5820, lat: 29.5594 }
      ]
    },
    tokyo: {
      id: "tokyo",
      name: "东京 涩谷",
      lng: 139.7016,
      lat: 35.6595,
      zoom: 15.5,
      landmarks: [
        { name: "SHIBUYA SKY 展望台", cat: "landmark", catLabel: "建筑地标", lng: 139.7022, lat: 35.6584 },
        { name: "涩谷站前交叉口", cat: "transit", catLabel: "交通节点", lng: 139.7005, lat: 35.6595 },
        { name: "代代木公园", cat: "park", catLabel: "公园绿地", lng: 139.6949, lat: 35.6717 },
        { name: "宫下公园", cat: "culture", catLabel: "咖啡人文", lng: 139.7020, lat: 35.6620 }
      ]
    },
    sf: {
      id: "sf",
      name: "旧金山 诺布山",
      lng: -122.4119,
      lat: 37.7929,
      zoom: 15.2,
      landmarks: [
        { name: "泛美金字塔", cat: "landmark", catLabel: "建筑地标", lng: -122.4027, lat: 37.7952 },
        { name: "科伊特塔", cat: "landmark", catLabel: "建筑地标", lng: -122.4058, lat: 37.8024 },
        { name: "亨廷顿公园", cat: "park", catLabel: "公园绿地", lng: -122.4122, lat: 37.7920 },
        { name: "Powell 叮当车站", cat: "transit", catLabel: "交通节点", lng: -122.4080, lat: 37.7844 }
      ]
    },
    zurich: {
      id: "zurich",
      name: "苏黎世 河谷",
      lng: 8.5417,
      lat: 47.3724,
      zoom: 15.1,
      landmarks: [
        { name: "苏黎世大教堂", cat: "landmark", catLabel: "建筑地标", lng: 8.5441, lat: 47.3701 },
        { name: "苏黎世联邦理工 ETH", cat: "culture", catLabel: "咖啡人文", lng: 8.5476, lat: 47.3764 },
        { name: "林登霍夫山坡", cat: "park", catLabel: "公园绿地", lng: 8.5409, lat: 47.3730 },
        { name: "苏黎世中央车站 HB", cat: "transit", catLabel: "交通节点", lng: 8.5402, lat: 47.3779 }
      ]
    }
  };

  var state = {
    theme: "dark",
    is3D: false, // Default: pure top-down 2D planar map
    activePresetId: "hk",
    anchorName: "香港 中环",
    userLocation: null,
    weatherOverride: "live", // "live" | "clear" | "cloudy" | "rain" | "snow" | "fog" | "storm"
    liveWeather: {
      mode: "clear",
      label: "同步中",
      temp: "--",
      humidity: 60,
      windSpeed: 8,
      windDir: 45,
      source: "实况同步"
    },
    lastWeatherCoords: null,
    lastRadioCoords: null,
    nearbyOpen: false,
    nearbyFilter: "all",
    spatialDots: [],
    lockedDotKey: null,
    soundEnabled: true
  };

  var map = null;
  var weatherCanvasCtrl = null;
  var demSource = null;
  var contoursAvailable = false;
  var vectorTileConfig = {
    tiles: [
      "https://tiles-a.basemaps.cartocdn.com/v/20251215-01/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt",
      "https://tiles-b.basemaps.cartocdn.com/v/20251215-01/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt",
      "https://tiles-c.basemaps.cartocdn.com/v/20251215-01/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt"
    ],
    minzoom: 0,
    maxzoom: 14
  };

  var userMarker = null;
  var dotMarkers = []; // { key, item, marker, el }
  var radioMarkers = []; // { url, marker, el }
  var toastTimer = null;
  var searchCtrl = null;
  var panIdleTimer = null;
  var dotRefreshTimer = null;
  var lastReticleAt = 0;
  var lastMovePos = null;
  var lastMoveTime = 0;
  var els = {};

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
    }, duration || 2800);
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
    return (meters / 1000).toFixed(2) + " km";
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
     Monochrome Crisp Solid-Line Architectural Cartographic Style
     ------------------------------------------------------------------------ */
  function getPalette(theme) {
    if (theme === "light") {
      return {
        bg: "#f4f3ef",
        landcover: "#ecebe6",
        wood: "#cdebd8",
        grass: "#dff3e6",
        landuseCommercial: "#f9dce6",
        landuseEducation: "#f9f0cc",
        landuseHospital: "#fbe0d2",
        landuseResidential: "#ece7f8",
        landuseIndustrial: "#e0e7f5",
        park: "#d3eedf",
        parkLine: "#a6d6bc",
        water: "#cde5f7",
        waterLine: "#8fb7dc",
        aeroway: "#dedcd6",
        hillShadow: "#cfcec7",
        hillHighlight: "#ffffff",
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
        bldgShadow: "rgba(32, 36, 44, 0.085)",
        bldgBase: "rgba(255, 253, 249, 0.68)",
        bldgMid: "rgba(226, 218, 244, 0.86)",
        bldgHigh: "rgba(247, 211, 223, 0.88)",
        bldgTower: "rgba(202, 228, 248, 0.90)",
        buildingStroke: "#93969e",
        labelText: "#1a1b1f",
        labelHalo: "#f4f3ef"
      };
    }

    return {
      bg: "#08090a",
      landcover: "#0b0c0e",
      wood: "#142a21",
      grass: "#10211a",
      landuseCommercial: "#2b1c24",
      landuseEducation: "#2a2518",
      landuseHospital: "#2e1f19",
      landuseResidential: "#1e1b2b",
      landuseIndustrial: "#181f2d",
      park: "#162d23",
      parkLine: "#28503e",
      water: "#0f2031",
      waterLine: "#3b5f80",
      aeroway: "#1a1d24",
      hillShadow: "#000000",
      hillHighlight: "#3a3f49",
      contourMinor: "rgba(255, 255, 255, 0.14)",
      contourMajor: "rgba(255, 255, 255, 0.32)",
      contourLabel: "#aeb4be",
      roadMinor: "#22262e",
      roadSecondary: "#383f4d",
      roadPrimaryCasing: "#181b22",
      roadPrimary: "#667084",
      roadMotorway: "#9da7bc",
      railBase: "#6b648f",
      railTick: "#12141a",
      bldgShadow: "rgba(0, 0, 0, 0.42)",
      bldgBase: "rgba(25, 29, 37, 0.78)",
      bldgMid: "rgba(49, 41, 72, 0.88)",
      bldgHigh: "rgba(74, 42, 56, 0.90)",
      bldgTower: "rgba(35, 62, 86, 0.92)",
      buildingStroke: "#4d5566",
      labelText: "#e2e4ea",
      labelHalo: "#08090a"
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
    var h = ["coalesce", ["get", "render_height"], ["get", "height"], 5];
    return [
      "case",
      ["<=", h, 14], p.bldgBase,
      ["<=", h, 32], p.bldgMid,
      ["<=", h, 75], p.bldgHigh,
      p.bldgTower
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
      {
        id: "landcover",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landcover",
        paint: { "fill-color": p.landcover, "fill-opacity": 0.45 }
      },
      {
        id: "landcover-wood",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landcover",
        filter: ["==", ["get", "class"], "wood"],
        paint: { "fill-color": p.wood, "fill-opacity": 0.65 }
      },
      {
        id: "landcover-grass",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landcover",
        filter: ["in", ["get", "class"], ["literal", ["grass", "wetland", "farmland"]]],
        paint: { "fill-color": p.grass, "fill-opacity": 0.55 }
      },
      {
        id: "landuse-macaron",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landuse",
        paint: {
          "fill-color": buildLanduseColorExpr(p),
          "fill-opacity": state.theme === "light" ? 0.46 : 0.52
        }
      },
      {
        id: "park",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "park",
        paint: { "fill-color": p.park, "fill-opacity": 0.72 }
      },
      {
        id: "park-outline",
        type: "line",
        source: "openmaptiles",
        "source-layer": "park",
        minzoom: 12,
        paint: { "line-color": p.parkLine, "line-width": 0.85, "line-opacity": 0.7 }
      },
      {
        id: "aeroway-lines",
        type: "line",
        source: "openmaptiles",
        "source-layer": "aeroway",
        minzoom: 11,
        paint: { "line-color": p.aeroway, "line-width": 2.2 }
      },
      {
        id: "hillshade-relief",
        type: "hillshade",
        source: "terrain-dem",
        paint: {
          "hillshade-shadow-color": p.hillShadow,
          "hillshade-highlight-color": p.hillHighlight,
          "hillshade-accent-color": p.hillShadow,
          "hillshade-exaggeration": state.theme === "dark" ? 0.34 : 0.18
        }
      },
      {
        id: "water",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        paint: { "fill-color": p.water }
      },
      {
        id: "water-outline",
        type: "line",
        source: "openmaptiles",
        "source-layer": "water",
        paint: { "line-color": p.waterLine, "line-width": 1.1 }
      },
      {
        id: "waterway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "waterway",
        paint: {
          "line-color": p.waterLine,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.7, 15, 1.6]
        }
      }
    ];

    if (contoursAvailable && demSource) {
      layers.push(
        {
          id: "contours-minor",
          type: "line",
          source: "contours",
          "source-layer": "contours",
          filter: ["==", ["get", "level"], 0],
          paint: { "line-color": p.contourMinor, "line-width": 0.65 }
        },
        {
          id: "contours-major",
          type: "line",
          source: "contours",
          "source-layer": "contours",
          filter: ["==", ["get", "level"], 1],
          paint: { "line-color": p.contourMajor, "line-width": 1.1 }
        },
        {
          id: "contours-label",
          type: "symbol",
          source: "contours",
          "source-layer": "contours",
          minzoom: 13,
          filter: ["==", ["get", "level"], 1],
          layout: {
            "symbol-placement": "line",
            "text-field": ["concat", ["to-string", ["get", "ele"]], "m"],
            "text-font": ["Noto Sans Regular"],
            "text-size": 9,
            "symbol-spacing": 340
          },
          paint: {
            "text-color": p.contourLabel,
            "text-halo-color": p.bg,
            "text-halo-width": 1.2
          }
        }
      );
    }

    layers.push(
      {
        id: "roads-minor",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["minor", "service", "path", "track", "pedestrian"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.roadMinor,
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.5, 16, 1.5]
        }
      },
      {
        id: "roads-secondary",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["secondary", "tertiary"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.roadSecondary,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 16, 2.5]
        }
      },
      {
        id: "roads-primary-casing",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 13,
        filter: ["in", ["get", "class"], ["literal", ["primary", "trunk"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.roadPrimaryCasing,
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3.2, 16, 6.4]
        }
      },
      {
        id: "roads-primary",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["primary", "trunk"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.roadPrimary,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.0, 16, 3.4]
        }
      },
      {
        id: "roads-motorway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["==", ["get", "class"], "motorway"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.roadMotorway,
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.1, 16, 4.2]
        }
      },
      {
        id: "transit-rail-base",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 10.5,
        filter: ["in", ["get", "class"], ["literal", ["rail", "transit"]]],
        paint: {
          "line-color": p.railBase,
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.2, 16, 2.5],
          "line-opacity": 0.78
        }
      },
      {
        id: "transit-rail-ticks",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 11.5,
        filter: ["in", ["get", "class"], ["literal", ["rail", "transit"]]],
        paint: {
          "line-color": p.railTick,
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.7, 16, 1.4],
          "line-dasharray": [3, 3]
        }
      },
      // Subtle 2D architectural drop shadow for crisp figure-ground depth
      {
        id: "building-shadow",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-color": p.bldgShadow,
          "fill-translate": [2.8, 2.8]
        }
      },
      {
        id: "building-footprint",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 12.5,
        paint: {
          "fill-color": buildBuildingColorExpr(p),
          "fill-opacity": 1
        }
      },
      // Dedicated crisp solid architectural outline linework for top-down view
      {
        id: "building-outline-line",
        type: "line",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "line-color": p.buildingStroke,
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 0.55, 16, 1.05],
          "line-opacity": 0.92
        }
      },
      // Restrained optional 2.5D volume layer (hidden by default in 2D planar view)
      {
        id: "building-3d",
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        layout: { visibility: state.is3D ? "visible" : "none" },
        paint: {
          "fill-extrusion-color": buildBuildingColorExpr(p),
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 14],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0],
          "fill-extrusion-opacity": state.theme === "dark" ? 0.86 : 0.88,
          "fill-extrusion-vertical-gradient": true
        }
      },
      {
        id: "water-labels",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "water_name",
        minzoom: 11,
        layout: {
          "text-field": ["coalesce", ["get", "name:zh"], ["get", "name:zh-Hans"], ["get", "name:latin"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10.5
        },
        paint: {
          "text-color": p.waterLine,
          "text-halo-color": p.labelHalo,
          "text-halo-width": 1.6,
          "text-opacity": 0.82
        }
      },
      {
        id: "road-labels",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "transportation_name",
        minzoom: 14.2,
        layout: {
          "symbol-placement": "line",
          "text-field": ["coalesce", ["get", "name:zh"], ["get", "name:zh-Hans"], ["get", "name:latin"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10
        },
        paint: {
          "text-color": p.labelText,
          "text-halo-color": p.labelHalo,
          "text-halo-width": 1.6,
          "text-opacity": 0.62
        }
      },
      {
        id: "place-labels",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        minzoom: 8,
        layout: {
          "text-field": ["coalesce", ["get", "name:zh"], ["get", "name:zh-Hans"], ["get", "name:latin"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 9, 10, 14, 12.5]
        },
        paint: {
          "text-color": p.labelText,
          "text-halo-color": p.labelHalo,
          "text-halo-width": 1.8,
          "text-opacity": 0.74
        }
      },
      {
        id: "poi-query-layer",
        type: "circle",
        source: "openmaptiles",
        "source-layer": "poi",
        minzoom: 12,
        paint: { "circle-radius": 2, "circle-opacity": 0 }
      }
    );

    return {
      version: 8,
      glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
      sources: sources,
      layers: layers
    };
  }

  /* ------------------------------------------------------------------------
     Weather Integration (Live Sync + Manual Override)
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
      els.weatherMeta.textContent =
        "风 " + state.liveWeather.windSpeed + " km/h  湿度 " + state.liveWeather.humidity + "%";
    }
    if (els.weatherSourceTag) {
      els.weatherSourceTag.textContent = isLive ? state.liveWeather.source : "预览模式  " + labelText;
    }

    document.querySelectorAll(".weather-mode-btn").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-weather") === state.weatherOverride);
    });

    if (weatherCanvasCtrl) {
      weatherCanvasCtrl.setMode(mode, {
        windDir: state.liveWeather.windDir,
        windSpeed: state.liveWeather.windSpeed
      });
    }
    window.TopoSound.setWeather(mode);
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

    if (els.coordReadout) {
      els.coordReadout.textContent = formatCoords(c.lng, c.lat);
    }
    if (els.compassNeedle) {
      els.compassNeedle.style.transform = "rotate(" + (-bearing).toFixed(1) + "deg)";
    }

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
    if (els.scaleReadout) {
      els.scaleReadout.textContent = chosen >= 1000 ? chosen / 1000 + " km" : chosen + " m";
    }
  }

  /* ------------------------------------------------------------------------
     Ambient Spatial Beacon Dots ("中心准星即选择器" Targets)
     ------------------------------------------------------------------------ */
  function isCleanPoiName(name) {
    if (!name) return false;
    var low = name.toLowerCase();
    var noisyEn = [
      "prison", "jail", "detention", "procuratorate", "congress", "committee",
      "bureau", "ministry", "administration", "tribunal", "police", "court"
    ];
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
    var out = [];
    var seen = {};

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
          catLabel = "公园绿地";
        } else if (cls.indexOf("cafe") !== -1 || cls.indexOf("library") !== -1 || cls.indexOf("museum") !== -1 || cls.indexOf("school") !== -1 || cls.indexOf("art") !== -1) {
          cat = "culture";
          catLabel = "咖啡人文";
        }

        seen[name] = true;
        out.push({
          key: name + "@" + coords[0].toFixed(4),
          name: name,
          cat: cat,
          catLabel: catLabel,
          lng: coords[0],
          lat: coords[1],
          dist: haversineMeters(centerLng, centerLat, coords[0], coords[1]),
          dir: compassDirection(centerLng, centerLat, coords[0], coords[1])
        });
      });
    }

    var preset = PRESETS[state.activePresetId];
    if (out.length < 4 && preset && preset.landmarks && haversineMeters(centerLng, centerLat, preset.lng, preset.lat) < 5500) {
      preset.landmarks.forEach(function (lm) {
        if (seen[lm.name]) return;
        seen[lm.name] = true;
        out.push({
          key: lm.name + "@" + lm.lng.toFixed(4),
          name: lm.name,
          cat: lm.cat,
          catLabel: lm.catLabel,
          lng: lm.lng,
          lat: lm.lat,
          dist: haversineMeters(centerLng, centerLat, lm.lng, lm.lat),
          dir: compassDirection(centerLng, centerLat, lm.lng, lm.lat)
        });
      });
    }

    out.sort(function (a, b) { return a.dist - b.dist; });
    return out.slice(0, 14);
  }

  function clearDotMarkers() {
    dotMarkers.forEach(function (d) { d.marker.remove(); });
    dotMarkers = [];
  }

  function refreshSpatialDots() {
    if (!map) return;
    var c = map.getCenter();
    var ref = state.userLocation || c;
    state.spatialDots = querySpatialDots(ref.lng, ref.lat);

    clearDotMarkers();
    state.spatialDots.forEach(function (item) {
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
          zoom: Math.max(map.getZoom(), 15.8),
          duration: 820,
          essential: true
        });
        window.TopoSound.onPoiLock(item.cat);
      });

      var m = new maplibregl.Marker({ element: btn, anchor: "center" })
        .setLngLat([item.lng, item.lat])
        .addTo(map);
      dotMarkers.push({ key: item.key, item: item, marker: m, el: btn });
    });

    if (state.nearbyOpen) renderNearbySheet();
  }

  function renderNearbySheet() {
    if (!els.nearbyList) return;
    var list = state.nearbyFilter === "all"
      ? state.spatialDots
      : state.spatialDots.filter(function (d) { return d.cat === state.nearbyFilter; });

    if (!list.length) {
      els.nearbyList.innerHTML = '<div style="padding:22px 12px; text-align:center; font-size:0.75rem; color:var(--ink-muted);">当前分类暂无空间信标</div>';
      return;
    }

    els.nearbyList.innerHTML = list
      .map(function (item) {
        var active = item.key === state.lockedDotKey ? " is-active" : "";
        return (
          '<button class="nearby-item' + active + '" type="button" data-cat="' + item.cat + '" data-dot-key="' + item.key.replace(/"/g, "&quot;") + '">' +
            '<span class="nearby-item-left">' +
              '<span class="nearby-dot-badge"></span>' +
              '<span style="min-width:0;">' +
                '<div class="nearby-name">' + item.name + '</div>' +
                '<div class="nearby-cat">' + item.catLabel + " / " + item.dir + '</div>' +
              '</span>' +
            '</span>' +
            '<span class="nearby-dist">' + formatDistance(item.dist) + '</span>' +
          '</button>'
        );
      })
      .join("");

    els.nearbyList.querySelectorAll("[data-dot-key]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-dot-key");
        var found = state.spatialDots.find(function (d) { return d.key === key; });
        if (!found || !map) return;
        map.flyTo({
          center: [found.lng, found.lat],
          zoom: Math.max(map.getZoom(), 15.8),
          duration: 850,
          essential: true
        });
        window.TopoSound.onPoiLock(found.cat);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Center Crosshair Selector Inspection & Spatial Sound Linkage
     ------------------------------------------------------------------------ */
  function inspectCenterCrosshair() {
    if (!map) return;
    var c = map.getCenter();
    var z = map.getZoom();
    var pt = map.project(c);
    var box = [
      [pt.x - 14, pt.y - 14],
      [pt.x + 14, pt.y + 14]
    ];

    // 1. Priority lock: nearest spatial beacon dot inside crosshair circle (~28px radius)
    var bestDot = null;
    var bestPx = 28;
    dotMarkers.forEach(function (entry) {
      var p = map.project([entry.item.lng, entry.item.lat]);
      var distPx = Math.hypot(p.x - pt.x, p.y - pt.y);
      if (distPx <= bestPx) {
        bestPx = distPx;
        bestDot = entry.item;
      }
    });

    if (bestDot) {
      if (state.lockedDotKey !== bestDot.key) {
        state.lockedDotKey = bestDot.key;
        window.TopoSound.onPoiLock(bestDot.cat);
        if (state.nearbyOpen) renderNearbySheet();
      }
      dotMarkers.forEach(function (entry) {
        entry.el.classList.toggle("is-targeted", entry.key === bestDot.key);
      });
      els.centerReticle.classList.add("is-locked");
      if (els.zoneDot) els.zoneDot.setAttribute("data-zone", bestDot.cat);
      window.TopoSound.setZone(bestDot.cat === "park" ? "park" : "building");
      if (els.reticlePrimary) els.reticlePrimary.textContent = bestDot.name;
      if (els.reticleSecondary) {
        var refLoc = state.userLocation || c;
        var distLabel = state.userLocation
          ? "距您 " + formatDistance(haversineMeters(refLoc.lng, refLoc.lat, bestDot.lng, bestDot.lat)) + " " + bestDot.dir
          : formatCoords(bestDot.lng, bestDot.lat);
        els.reticleSecondary.textContent = bestDot.catLabel + "  " + distLabel;
      }
      return;
    }

    if (state.lockedDotKey !== null) {
      state.lockedDotKey = null;
      dotMarkers.forEach(function (entry) {
        entry.el.classList.remove("is-targeted");
      });
      if (state.nearbyOpen) renderNearbySheet();
    }

    // 2. Inspect rendered vector features directly beneath center crosshair
    var queryLayers = [
      "poi-query-layer",
      "building-3d",
      "building-footprint",
      "roads-motorway",
      "roads-primary",
      "roads-secondary",
      "roads-minor",
      "park",
      "water",
      "waterway",
      "contours-major",
      "contours-minor",
      "place-labels"
    ].filter(function (id) { return Boolean(map.getLayer(id)); });

    var feats = queryLayers.length ? map.queryRenderedFeatures(box, { layers: queryLayers }) : [];
    var zone = "land";
    var zoneLabel = "城市基底";
    var primaryText = state.anchorName + "  中心视区";
    var lockedFeature = false;
    var buildingHeight = 0;

    for (var i = 0; i < feats.length; i++) {
      var f = feats[i];
      var lid = f.layer && f.layer.id;
      var props = f.properties || {};
      var fname = props["name:zh"] || props["name:latin"] || props.name;

      if (lid === "poi-query-layer" && fname) {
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
        primaryText = fname ? fname + (buildingHeight ? "  " + buildingHeight + "m" : "") : "建筑平面体块" + (buildingHeight ? "  " + buildingHeight + "m" : "");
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
        zoneLabel = "公园绿地";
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
      if ((lid === "contours-major" || lid === "contours-minor") && props.ele !== undefined) {
        zone = "land";
        zoneLabel = "高程等高线";
        primaryText = "海拔 " + props.ele + " m";
      } else if (lid === "place-labels" && fname) {
        primaryText = fname;
      }
    }

    els.centerReticle.classList.toggle("is-locked", lockedFeature);
    if (els.zoneDot) els.zoneDot.setAttribute("data-zone", zone);
    window.TopoSound.setZone(zone, { height: buildingHeight });

    if (els.reticlePrimary) els.reticlePrimary.textContent = primaryText;
    if (els.reticleSecondary) {
      var ref = state.userLocation;
      var extra = ref
        ? "距您 " + formatDistance(haversineMeters(ref.lng, ref.lat, c.lng, c.lat)) + " " + compassDirection(ref.lng, ref.lat, c.lng, c.lat)
        : "Z " + z.toFixed(1) + "  " + (state.is3D ? "2.5D 立体" : "2D 俯视");
      els.reticleSecondary.textContent = zoneLabel + "  " + extra;
    }
  }

  /* ------------------------------------------------------------------------
     User Radar Marker, Geolocation & Reverse Geocoding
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
      btn.title = "FM 电台: " + st.name;
      btn.setAttribute("aria-label", "收听电台 " + st.name);
      btn.innerHTML = '<span class="radio-beacon-core"></span>';
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        window.TopoRadio.tuneToStation(st);
        map.flyTo({ center: [st.lng, st.lat], zoom: Math.max(map.getZoom(), 14.5), duration: 900 });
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
      haversineMeters(state.lastRadioCoords.lng, state.lastRadioCoords.lat, lng, lat) < 22000
    ) {
      return;
    }
    state.lastRadioCoords = { lng: lng, lat: lat };
    window.TopoRadio.tuneToRegion(lat, lng, placeInfo).then(function () {
      renderRadioBeacons();
    });
  }

  function reverseGeocode(lng, lat, fallbackTitle, alsoTuneRadio) {
    var url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
      encodeURIComponent(lat) +
      "&lon=" +
      encodeURIComponent(lng) +
      "&accept-language=zh-CN,en";

    fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error("Nominatim HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        var addr = data.address || {};
        var city = addr.city || addr.town || addr.municipality || addr.state || addr.country || "";
        var district = addr.suburb || addr.district || addr.neighbourhood || addr.road || "";
        var label = city && district ? city + " " + district : city || district || fallbackTitle;
        if (label) {
          state.anchorName = label;
          if (els.placeName) els.placeName.textContent = label;
          inspectCenterCrosshair();
        }
        if (alsoTuneRadio) {
          syncRadioForCoords(lat, lng, {
            city: addr.city || addr.town || addr.municipality || "",
            state: addr.state || "",
            countryCode: (addr.country_code || "").toUpperCase(),
            label: label || fallbackTitle
          }, true);
        }
      })
      .catch(function () {});
  }

  function requestGeolocation(isManualReset) {
    if (!navigator.geolocation) {
      if (isManualReset) {
        flyToPreset(state.activePresetId === "gps" ? "hk" : state.activePresetId);
        showToast("浏览器不支持定位，已复位默认城市");
      }
      return;
    }

    if (isManualReset) showToast("正在读取当前位置并同步气象...", 2200);

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        var lng = pos.coords.longitude;
        var lat = pos.coords.latitude;
        state.userLocation = { lng: lng, lat: lat };
        state.activePresetId = "gps";
        updatePresetActiveUI();
        syncUserMarker();

        state.anchorName = "我的位置";
        if (els.placeName) els.placeName.textContent = "我的位置";
        reverseGeocode(lng, lat, "我的位置", true);
        syncWeatherForCoords(lat, lng, true);
        syncRadioForCoords(lat, lng, { label: "我的位置" }, true);

        if (map) {
          map.flyTo({
            center: [lng, lat],
            zoom: 15.5,
            pitch: state.is3D ? 44 : 0,
            bearing: 0,
            duration: 1300,
            essential: true
          });
        }
        window.TopoSound.radarPing();
        showToast("已定位并同步当地实时天气");
      },
      function () {
        if (isManualReset && state.userLocation) {
          map.flyTo({
            center: [state.userLocation.lng, state.userLocation.lat],
            zoom: 15.5,
            pitch: state.is3D ? 44 : 0,
            bearing: 0,
            duration: 1000
          });
          window.TopoSound.radarPing();
          return;
        }
        if (isManualReset) {
          var preset = PRESETS[state.activePresetId] || PRESETS.hk;
          flyToPreset(preset.id);
          showToast("未授予位置权限，已复位至「" + preset.name + "」");
        }
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  }

  /* ------------------------------------------------------------------------
     Presets, Theme Polarity, Restrained 2D / 2.5D Toggle & City Search
     ------------------------------------------------------------------------ */
  function updatePresetActiveUI() {
    document.querySelectorAll(".preset-item[data-preset]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-preset") === state.activePresetId);
    });
  }

  function flyToPreset(presetId) {
    if (presetId === "gps") {
      requestGeolocation(true);
      return;
    }
    var p = PRESETS[presetId];
    if (!p || !map) return;
    state.activePresetId = presetId;
    state.anchorName = p.name;
    if (els.placeName) els.placeName.textContent = p.name;
    updatePresetActiveUI();
    syncWeatherForCoords(p.lat, p.lng, true);
    syncRadioForCoords(p.lat, p.lng, { label: p.name }, true);

    map.flyTo({
      center: [p.lng, p.lat],
      zoom: p.zoom,
      pitch: state.is3D ? 44 : 0,
      bearing: 0,
      duration: 1350,
      essential: true
    });
    window.TopoSound.radarPing();
  }

  function toggle3DMode() {
    if (!map) return;
    state.is3D = !state.is3D;
    els.toggle3DBtn.classList.toggle("is-active", state.is3D);
    els.toggle3DBtn.setAttribute("aria-pressed", String(state.is3D));
    if (els.label3DBtn) els.label3DBtn.textContent = state.is3D ? "2.5D 立体" : "2D 俯视";

    if (map.getLayer("building-3d")) {
      map.setLayoutProperty("building-3d", "visibility", state.is3D ? "visible" : "none");
    }
    if (state.is3D) {
      map.setTerrain({ source: "terrain-dem", exaggeration: 1.22 });
    } else {
      map.setTerrain(null);
    }

    map.easeTo({
      pitch: state.is3D ? 44 : 0,
      bearing: state.is3D ? -18 : 0,
      duration: 850
    });
    window.TopoSound.morph3D(state.is3D);
    inspectCenterCrosshair();
  }

  function applyThemeToMap() {
    if (!map) return;
    var p = getPalette(state.theme);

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
      map.setPaintProperty("hillshade-relief", "hillshade-exaggeration", state.theme === "dark" ? 0.34 : 0.18);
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
    if (map.getLayer("transit-rail-base")) map.setPaintProperty("transit-rail-base", "line-color", p.railBase);
    if (map.getLayer("transit-rail-ticks")) map.setPaintProperty("transit-rail-ticks", "line-color", p.railTick);

    if (map.getLayer("building-shadow")) map.setPaintProperty("building-shadow", "fill-color", p.bldgShadow);
    if (map.getLayer("building-footprint")) {
      map.setPaintProperty("building-footprint", "fill-color", buildBuildingColorExpr(p));
      map.setPaintProperty("building-footprint", "fill-opacity", 1);
    }
    if (map.getLayer("building-outline-line")) map.setPaintProperty("building-outline-line", "line-color", p.buildingStroke);

    if (map.getLayer("building-3d")) {
      map.setPaintProperty("building-3d", "fill-extrusion-color", buildBuildingColorExpr(p));
      map.setPaintProperty("building-3d", "fill-extrusion-opacity", state.theme === "dark" ? 0.86 : 0.88);
    }

    if (map.getLayer("road-labels")) {
      map.setPaintProperty("road-labels", "text-color", p.labelText);
      map.setPaintProperty("road-labels", "text-halo-color", p.labelHalo);
    }
    if (map.getLayer("place-labels")) {
      map.setPaintProperty("place-labels", "text-color", p.labelText);
      map.setPaintProperty("place-labels", "text-halo-color", p.labelHalo);
    }
  }

  function toggleTheme() {
    if (!map) return;
    state.theme = state.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    if (weatherCanvasCtrl) weatherCanvasCtrl.setTheme(state.theme);
    window.TopoSound.themeSwitch(state.theme === "dark");

    var hadTerrain = Boolean(map.getTerrain());
    if (hadTerrain) map.setTerrain(null);
    applyThemeToMap();
    if (hadTerrain || state.is3D) {
      requestAnimationFrame(function () {
        if (map && state.is3D) {
          map.setTerrain({ source: "terrain-dem", exaggeration: 1.22 });
        }
      });
    }
  }

  function searchPlace(queryText) {
    if (!queryText.trim()) return;
    var coordMatch = queryText.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,，\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      var a = parseFloat(coordMatch[1]);
      var b = parseFloat(coordMatch[2]);
      var lat = Math.abs(a) <= 90 ? a : b;
      var lng = Math.abs(a) <= 90 ? b : a;
      closeAllPopovers();
      state.activePresetId = "search";
      state.anchorName = formatCoords(lng, lat);
      updatePresetActiveUI();
      if (els.placeName) els.placeName.textContent = state.anchorName;
      syncWeatherForCoords(lat, lng, true);
      reverseGeocode(lng, lat, state.anchorName, true);
      map.flyTo({ center: [lng, lat], zoom: 15.2, pitch: state.is3D ? 44 : 0, duration: 1350 });
      window.TopoSound.radarPing();
      return;
    }

    if (searchCtrl) searchCtrl.abort();
    searchCtrl = new AbortController();
    els.citySearchResults.hidden = false;
    els.citySearchResults.innerHTML = '<div style="padding:6px 8px; font-size:0.73rem; color:var(--ink-muted);">检索中...</div>';

    fetch(
      "https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=zh-CN,en&q=" +
        encodeURIComponent(queryText),
      { signal: searchCtrl.signal }
    )
      .then(function (r) { return r.json(); })
      .then(function (list) {
        if (!list || !list.length) {
          els.citySearchResults.innerHTML = '<div style="padding:6px 8px; font-size:0.73rem; color:var(--ink-muted);">未匹配到地点</div>';
          return;
        }
        els.citySearchResults.innerHTML = list
          .map(function (item, idx) {
            return (
              '<button class="preset-item" type="button" data-sr-idx="' + idx + '">' +
                '<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + item.display_name + '</span>' +
              '</button>'
            );
          })
          .join("");

        els.citySearchResults.querySelectorAll("[data-sr-idx]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var chosen = list[Number(btn.getAttribute("data-sr-idx"))];
            var lng = parseFloat(chosen.lon);
            var lat = parseFloat(chosen.lat);
            var shortName = chosen.display_name.split(",")[0];
            state.activePresetId = "search";
            state.anchorName = shortName;
            updatePresetActiveUI();
            if (els.placeName) els.placeName.textContent = shortName;
            closeAllPopovers();
            syncWeatherForCoords(lat, lng, true);
            syncRadioForCoords(lat, lng, { label: shortName }, true);
            reverseGeocode(lng, lat, shortName, true);
            map.flyTo({ center: [lng, lat], zoom: 15.2, pitch: state.is3D ? 44 : 0, duration: 1400 });
            window.TopoSound.radarPing();
          });
        });
      })
      .catch(function () {
        els.citySearchResults.innerHTML = '<div style="padding:6px 8px; font-size:0.73rem; color:var(--ink-muted);">检索超时，请试预设城市</div>';
      });
  }

  /* ------------------------------------------------------------------------
     Popover & UI Events
     ------------------------------------------------------------------------ */
  function closeAllPopovers() {
    if (els.controlPopover) els.controlPopover.hidden = true;
    if (els.locationWeatherBtn) els.locationWeatherBtn.setAttribute("aria-expanded", "false");
  }

  function updateSoundUI() {
    if (!els.soundBtn || !els.soundEq) return;
    var soundOn = window.TopoSound.isEnabled();
    var radioOn = window.TopoRadio ? window.TopoRadio.isEnabled() : false;
    var enabled = soundOn || radioOn;
    var radioPlaying = window.TopoRadio ? window.TopoRadio.isPlaying() : false;
    var live = (soundOn && window.TopoSound.isRunning()) || radioPlaying;
    els.soundBtn.classList.toggle("is-active", enabled);
    els.soundBtn.setAttribute("aria-pressed", String(enabled));
    els.soundEq.classList.toggle("is-live", live);
  }

  function updateRadioUI(rs) {
    if (!rs) return;
    if (els.radioSignalDot) {
      els.radioSignalDot.classList.toggle("is-tuning", rs.status === "tuning");
      els.radioSignalDot.classList.toggle("is-playing", rs.status === "playing");
    }
    if (els.radioStationName) {
      var stName = rs.station ? rs.station.name : "正在搜寻当地频段...";
      els.radioStationName.textContent = stName + (rs.regionLabel ? " / " + rs.regionLabel : "");
    }
    if (els.radioStatusTag) {
      var tagMap = {
        idle: "搜寻中",
        ready: "点击收听",
        tuning: "调频中",
        playing: "直播中",
        paused: "已静音"
      };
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
      weatherSourceTag: $("weatherSourceTag"),
      locationWeatherBtn: $("locationWeatherBtn"),
      controlPopover: $("controlPopover"),
      citySearchForm: $("citySearchForm"),
      citySearchInput: $("citySearchInput"),
      citySearchResults: $("citySearchResults"),
      compassBtn: $("compassBtn"),
      compassNeedle: $("compassNeedle"),
      zoomInBtn: $("zoomInBtn"),
      zoomOutBtn: $("zoomOutBtn"),
      scaleLine: $("scaleLine"),
      scaleReadout: $("scaleReadout"),
      centerReticle: $("centerReticle"),
      zoneDot: $("zoneDot"),
      reticlePrimary: $("reticlePrimary"),
      reticleSecondary: $("reticleSecondary"),
      nearbySheet: $("nearbySheet"),
      nearbyList: $("nearbyList"),
      nearbyRefreshBtn: $("nearbyRefreshBtn"),
      nearbyCloseBtn: $("nearbyCloseBtn"),
      locateBtn: $("locateBtn"),
      nearbyBtn: $("nearbyBtn"),
      toggle3DBtn: $("toggle3DBtn"),
      label3DBtn: $("label3DBtn"),
      themeBtn: $("themeBtn"),
      soundBtn: $("soundBtn"),
      soundEq: $("soundEq"),
      radioStationBtn: $("radioStationBtn"),
      radioNextBtn: $("radioNextBtn"),
      radioSignalDot: $("radioSignalDot"),
      radioStationName: $("radioStationName"),
      radioStatusTag: $("radioStatusTag"),
      toast: $("statusToast")
    };

    els.locationWeatherBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = els.controlPopover.hidden;
      closeAllPopovers();
      els.controlPopover.hidden = !open;
      els.locationWeatherBtn.setAttribute("aria-expanded", String(open));
      window.TopoSound.tick();
    });

    document.querySelectorAll(".weather-mode-btn[data-weather]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.weatherOverride = btn.getAttribute("data-weather");
        applyEffectiveWeather();
        window.TopoSound.tick();
        var mode = getEffectiveWeatherMode();
        showToast(
          state.weatherOverride === "live"
            ? "已恢复当地实时气象同步"
            : "已切换气象动态表达：" + (window.TopoWeather.LABELS[mode] || mode),
          2000
        );
      });
    });

    document.querySelectorAll(".preset-item[data-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-preset");
        closeAllPopovers();
        flyToPreset(id);
      });
    });

    els.citySearchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      searchPlace(els.citySearchInput.value);
    });

    els.compassBtn.addEventListener("click", function () {
      if (!map) return;
      map.easeTo({ bearing: 0, duration: 500 });
      window.TopoSound.tick();
    });

    els.zoomInBtn.addEventListener("click", function () {
      if (!map) return;
      map.zoomIn({ duration: 280 });
      window.TopoSound.tick();
    });

    els.zoomOutBtn.addEventListener("click", function () {
      if (!map) return;
      map.zoomOut({ duration: 280 });
      window.TopoSound.tick();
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
      window.TopoSound.tick();
      if (state.nearbyOpen) renderNearbySheet();
    });

    els.nearbyCloseBtn.addEventListener("click", function () {
      state.nearbyOpen = false;
      els.nearbySheet.hidden = true;
      els.nearbyBtn.classList.remove("is-active");
      els.nearbyBtn.setAttribute("aria-pressed", "false");
      window.TopoSound.tick();
    });

    els.nearbyRefreshBtn.addEventListener("click", function () {
      refreshSpatialDots();
      window.TopoSound.radarPing();
    });

    document.querySelectorAll("#nearbyFilters .chip-filter").forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.nearbyFilter = chip.getAttribute("data-cat");
        document.querySelectorAll("#nearbyFilters .chip-filter").forEach(function (c) {
          c.classList.toggle("is-active", c === chip);
        });
        renderNearbySheet();
        window.TopoSound.tick();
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
      var next = !(window.TopoSound.isEnabled() || (window.TopoRadio && window.TopoRadio.isEnabled()));
      window.TopoSound.setEnabled(next);
      if (window.TopoRadio) {
        if (next) window.TopoRadio.unlockAndPlay();
        else window.TopoRadio.setEnabled(false);
      }
      if (next) window.TopoSound.tick();
      updateSoundUI();
      showToast(next ? "当地实时广播与空间声景已开启" : "电台与声景已静音", 1800);
    });

    if (els.radioStationBtn) {
      els.radioStationBtn.addEventListener("click", function () {
        if (!window.TopoRadio) return;
        window.TopoRadio.toggle();
      });
    }

    if (els.radioNextBtn) {
      els.radioNextBtn.addEventListener("click", function () {
        if (!window.TopoRadio) return;
        window.TopoRadio.nextStation();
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
      if (e.pointerType === "touch") return;
      var cx = window.innerWidth / 2;
      var cy = window.innerHeight / 2;
      var dx = e.clientX - cx;
      var dy = e.clientY - cy;
      var distCenter = Math.hypot(dx, dy);

      var inZone = reticleHovered
        ? distCenter <= 68 || (Math.abs(dx) <= 145 && dy >= -48 && dy <= 110)
        : distCenter <= 58;

      if (inZone) {
        clearTimeout(reticleFadeTimer);
        reticleFadeTimer = null;
        if (!reticleHovered) setReticleHovered(true);
      } else if (reticleHovered && !reticleFadeTimer) {
        reticleFadeTimer = setTimeout(function () {
          reticleFadeTimer = null;
          setReticleHovered(false);
        }, 160);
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
        }, 2600);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Vector Tile Source Resolver & Boot
     ------------------------------------------------------------------------ */
  function resolveVectorTiles() {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, 2200);
    return fetch("https://tiles.openfreemap.org/planet", { signal: ctrl.signal })
      .then(function (r) {
        clearTimeout(t);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (tj) {
        if (tj && Array.isArray(tj.tiles) && tj.tiles.length) {
          vectorTileConfig = {
            tiles: tj.tiles,
            minzoom: typeof tj.minzoom === "number" ? tj.minzoom : 0,
            maxzoom: typeof tj.maxzoom === "number" ? tj.maxzoom : 14
          };
        }
      })
      .catch(function () {
        clearTimeout(t);
      });
  }

  function boot() {
    initUI();

    var weatherCanvasEl = $("weatherCanvas");
    if (weatherCanvasEl) {
      weatherCanvasCtrl = window.TopoWeather.initCanvas(weatherCanvasEl, {
        onLightning: function () {
          window.TopoSound.playThunder();
        }
      });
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
      var start = PRESETS.hk;
      map = new maplibregl.Map({
        container: "map",
        style: buildCartoStyle(),
        center: [start.lng, start.lat],
        zoom: start.zoom,
        pitch: 0, // Default top-down planar angle
        bearing: 0,
        maxPitch: 60,
        antialias: true,
        attributionControl: false
      });

      map.on("load", function () {
        updateTelemetry();
        syncWeatherForCoords(start.lat, start.lng, true);
        syncRadioForCoords(start.lat, start.lng, { label: start.name }, true);
        requestGeolocation(false);
        setTimeout(function () {
          refreshSpatialDots();
          inspectCenterCrosshair();
        }, 450);
      });

      map.on("move", function () {
        updateTelemetry();

        if (els.centerReticle) els.centerReticle.classList.add("is-panning");
        clearTimeout(panIdleTimer);
        panIdleTimer = setTimeout(function () {
          if (els.centerReticle) els.centerReticle.classList.remove("is-panning");
        }, 140);

        // Pan velocity feed to spatial drafting sound
        var now = performance.now();
        var centerPx = map.project(map.getCenter());
        if (lastMovePos && now - lastMoveTime > 12) {
          var distPx = Math.hypot(centerPx.x - lastMovePos.x, centerPx.y - lastMovePos.y);
          var speed = (distPx / (now - lastMoveTime)) * 1000;
          window.TopoSound.onPanSpeed(speed);
        }
        lastMovePos = centerPx;
        lastMoveTime = now;

        if (now - lastReticleAt >= 85) {
          lastReticleAt = now;
          inspectCenterCrosshair();
        }
      });

      map.on("moveend", function () {
        if (els.centerReticle) els.centerReticle.classList.remove("is-panning");
        inspectCenterCrosshair();
        var curCenter = map.getCenter();
        if (
          !state.lastRadioCoords ||
          haversineMeters(state.lastRadioCoords.lng, state.lastRadioCoords.lat, curCenter.lng, curCenter.lat) >= 22000
        ) {
          reverseGeocode(curCenter.lng, curCenter.lat, state.anchorName, true);
          syncWeatherForCoords(curCenter.lat, curCenter.lng, true);
        }
        clearTimeout(dotRefreshTimer);
        dotRefreshTimer = setTimeout(function () {
          refreshSpatialDots();
          inspectCenterCrosshair();
        }, 200);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
