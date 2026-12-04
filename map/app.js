/* ==========================================================================
   TOPOGRAPHICA II — Top-Down Planar Solid-Line Cartography +
   60fps Sculptural Architectural Maquette 2.5D + Regional Heritage +
   Real-Time Solar Phase + Strict Local FM Broadcast
   ========================================================================== */

(function () {
  "use strict";

  var PRESETS = {};
  if (window.TopoCulture && Array.isArray(window.TopoCulture.REGIONS)) {
    window.TopoCulture.REGIONS.forEach(function (reg) {
      PRESETS[reg.id] = reg;
    });
  }

  var state = {
    theme: "dark",
    is3D: false, // Default: pure top-down 2D planar map
    terrainMode: "auto", // "auto" (mountain regions only) | "on" | "off"
    activePresetId: "hk",
    anchorName: "香港 中环",
    activeRegion: PRESETS.hk || null,
    solarInfo: null,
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
    lastBiosphereCoords: null,
    audioMode: "fm", // "fm" | "birds" | "harp"
    harpDialPct: 50,
    aqiInfo: { aqi: null, pm25: null, elevation: null },
    naturePhotos: [],
    quakes: [],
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
  var issMarker = null;
  var quakeMarkers = [];
  var issTimer = null;
  var toastTimer = null;
  var searchCtrl = null;
  var panIdleTimer = null;
  var dotRefreshTimer = null;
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

  function hexToRgba(hex, alpha) {
    var h = String(hex || "#6cc0df").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var num = parseInt(h, 16);
    if (isNaN(num)) return "rgba(108, 192, 223, " + alpha + ")";
    return "rgba(" + ((num >> 16) & 255) + ", " + ((num >> 8) & 255) + ", " + (num & 255) + ", " + alpha + ")";
  }

  /* ------------------------------------------------------------------------
     Architectural Maquette Sculptural Cartographic Palette & Expressions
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
        bldgBase: "rgba(255, 253, 249, 0.72)",
        bldgMid: "rgba(226, 218, 244, 0.88)",
        bldgHigh: "rgba(247, 211, 223, 0.90)",
        bldgTower: "rgba(202, 228, 248, 0.92)",
        // Solid architectural plaster maquette tones for 2.5D sculptural mode
        extrudeBase: "#faf8f3",
        extrudeMid: "#e7e1f2",
        extrudeHigh: "#f1d5df",
        extrudeTower: "#c9e0f4",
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
      bldgBase: "rgba(25, 29, 37, 0.80)",
      bldgMid: "rgba(49, 41, 72, 0.88)",
      bldgHigh: "rgba(74, 42, 56, 0.90)",
      bldgTower: "rgba(35, 62, 86, 0.92)",
      // Solid sculpted obsidian architectural tones for 2.5D nocturnal maquette
      extrudeBase: "#2b3344",
      extrudeMid: "#404d6c",
      extrudeHigh: "#684d64",
      extrudeTower: "#4c80a6",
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
    var h = ["to-number", ["coalesce", ["get", "render_height"], ["get", "height"], 5], 5];
    return [
      "case",
      ["<=", h, 14], p.bldgBase,
      ["<=", h, 32], p.bldgMid,
      ["<=", h, 75], p.bldgHigh,
      p.bldgTower
    ];
  }

  // OpenFreeMap tags unknown buildings with 5m; give them sculptural varied heights (12m..41m)
  function buildResolvedHeightRawExpr() {
    var known = ["to-number", ["coalesce", ["get", "render_height"], ["get", "height"], 0], 0];
    var idNum = ["abs", ["to-number", ["id"], 7]];
    var variedFallback = ["+", 12, ["*", ["%", idNum, 7], 4.8]];
    return ["case", [">", known, 6], ["*", known, 1.15], variedFallback];
  }

  function buildExtrusionHeightExpr() {
    return ["interpolate", ["linear"], ["zoom"], 12.8, 0, 14.1, buildResolvedHeightRawExpr()];
  }

  function buildExtrusionColorExpr(p) {
    var h = buildResolvedHeightRawExpr();
    return [
      "case",
      ["<=", h, 17], p.extrudeBase,
      ["<=", h, 28], p.extrudeMid,
      ["<=", h, 46], p.extrudeHigh,
      p.extrudeTower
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
      // 2D architectural drop shadow (automatically hidden in 2.5D to prevent z-fighting)
      {
        id: "building-shadow",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        layout: { visibility: state.is3D ? "none" : "visible" },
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
          "fill-opacity": state.is3D ? 0.32 : 1
        }
      },
      // Crisp 2D outline linework (automatically hidden in 2.5D for clean maquette base)
      {
        id: "building-outline-line",
        type: "line",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        layout: { visibility: state.is3D ? "none" : "visible" },
        paint: {
          "line-color": p.buildingStroke,
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 0.55, 16, 1.05],
          "line-opacity": 0.92
        }
      },
      // Solid opaque architectural maquette 2.5D volume layer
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
     Regional Cultural Palette, Heritage Card & Real-Time Solar Lighting
     ------------------------------------------------------------------------ */
  function applyRegionalAccentCSS() {
    var reg = state.activeRegion;
    if (!reg) return;
    var isDark = state.theme === "dark";
    var accent = isDark ? (reg.accentDark || "#6cc0df") : (reg.accentLight || "#2c7fa0");
    var accent2 = isDark ? (reg.accentDark2 || "#8ce0c5") : (reg.accentLight2 || "#3b8f79");
    document.documentElement.style.setProperty("--region-accent", accent);
    document.documentElement.style.setProperty("--region-accent-2", accent2);
    document.documentElement.style.setProperty("--region-glow", hexToRgba(accent, isDark ? 0.42 : 0.28));
  }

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

  function renderHeritageCard() {
    var reg = state.activeRegion;
    if (!reg) return;
    if (els.regionCultureTag) els.regionCultureTag.textContent = reg.regionTag || reg.name;
    if (els.heritageCardTag) els.heritageCardTag.textContent = reg.regionTag || reg.name;
    if (els.paletteNameText) els.paletteNameText.textContent = reg.paletteName || "测绘青 / 银灰";
    if (els.heritageEpithet) els.heritageEpithet.textContent = reg.epithet || "";

    if (els.heritageChips) {
      var list = Array.isArray(reg.landmarks) ? reg.landmarks.slice(0, 6) : [];
      if (!list.length) {
        els.heritageChips.innerHTML = "";
        els.heritageChips.hidden = true;
      } else {
        els.heritageChips.hidden = false;
        els.heritageChips.innerHTML = list
          .map(function (lm, idx) {
            return '<button class="heritage-chip" type="button" data-lm-idx="' + idx + '">' + lm.name + "</button>";
          })
          .join("");
        els.heritageChips.querySelectorAll("[data-lm-idx]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var lm = list[Number(btn.getAttribute("data-lm-idx"))];
            if (!lm || !map) return;
            closeAllPopovers();
            map.flyTo({
              center: [lm.lng, lm.lat],
              zoom: Math.max(map.getZoom(), 15.8),
              pitch: state.is3D ? 52 : 0,
              duration: 950,
              essential: true
            });
            window.TopoSound.onPoiLock("landmark");
            if (lm.story) showToast(lm.name + " / " + lm.story, 3400);
          });
        });
      }
    }
  }

  function syncCultureAndSolar(lat, lng, placeInfo) {
    if (!window.TopoCulture) return;
    state.activeRegion = window.TopoCulture.resolveRegion(lat, lng, placeInfo);
    state.solarInfo = window.TopoCulture.computeSolarPhase(lat, lng, new Date());

    if (els.solarBadge && state.solarInfo) {
      els.solarBadge.textContent = state.solarInfo.label + " " + state.solarInfo.localTime;
    }
    if (weatherCanvasCtrl && state.solarInfo && typeof weatherCanvasCtrl.setSolarPhase === "function") {
      weatherCanvasCtrl.setSolarPhase(state.solarInfo.phase);
    }

    applyRegionalAccentCSS();
    renderHeritageCard();
    renderSameLatitudeTwins(lat, lng);
    applySolarLighting();
    if (state.is3D) syncTerrainForState();
  }

  function renderSameLatitudeTwins(lat, lng) {
    if (!els.sameLatChips || !window.TopoBiosphere) return;
    var twins = window.TopoBiosphere.getSameLatitudeTwins(lat, lng);
    els.sameLatChips.innerHTML = twins
      .map(function (c, i) {
        return '<button class="portal-twin-chip" type="button" data-twin-idx="' + i + '" title="同纬度直飞对比当地天气与昼夜">' + c.name + "</button>";
      })
      .join("");
    els.sameLatChips.querySelectorAll("[data-twin-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var c = twins[Number(btn.getAttribute("data-twin-idx"))];
        if (!c || !map) return;
        closeAllPopovers();
        state.activePresetId = "twin";
        state.anchorName = c.name;
        if (els.placeName) els.placeName.textContent = c.name;
        updatePresetActiveUI();
        syncCultureAndSolar(c.lat, c.lng, { city: c.name, label: c.name });
        syncWeatherForCoords(c.lat, c.lng, true);
        syncBiosphereForCoords(c.lat, c.lng, true);
        reverseGeocode(c.lng, c.lat, c.name, true);
        map.flyTo({ center: [c.lng, c.lat], zoom: 14.8, pitch: state.is3D ? 52 : 0, duration: 1500, essential: true });
        window.TopoSound.radarPing();
        showToast("同纬度漫游至「" + c.name + "」", 2400);
      });
    });
  }

  function syncBiosphereForCoords(lat, lng, force) {
    if (!window.TopoBiosphere) return;
    if (
      !force &&
      state.lastBiosphereCoords &&
      haversineMeters(state.lastBiosphereCoords.lng, state.lastBiosphereCoords.lat, lng, lat) < 18000
    ) {
      return;
    }
    state.lastBiosphereCoords = { lng: lng, lat: lat };

    window.TopoBiosphere.fetchLocalBirds(lat, lng).then(function () {
      if (state.audioMode === "birds") refreshAudioBarUI();
    });

    window.TopoBiosphere.fetchLocalNaturePhoto(lat, lng).then(function (photos) {
      state.naturePhotos = photos || [];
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
    // Scale-gated global earthquakes: ONLY bloom when zoomed out to continental/country scale (z <= 7.5)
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
            showToast("地震脉动 M " + q.mag + " / 震深 " + q.depthKm + "km / " + q.timeAgo, 3400);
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
        showToast("ISS 国际空间站 / 高度 " + latest.altitudeKm + " km / " + latest.velocityKmh + " km/h", 3400);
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
      var aqiPart = state.aqiInfo && typeof state.aqiInfo.aqi === "number" ? "  AQI " + state.aqiInfo.aqi : "";
      els.weatherMeta.textContent =
        "风 " + state.liveWeather.windSpeed + " km/h  湿度 " + state.liveWeather.humidity + "%" + aqiPart;
    }
    if (els.weatherSourceTag) {
      els.weatherSourceTag.textContent = isLive ? state.liveWeather.source : "预览 " + labelText;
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
     Ambient Spatial & Heritage Beacon Dots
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
    var heritageOut = [];
    var osmOut = [];
    var seen = {};

    // 1. Always inject curated regional heritage landmarks when within 25km of the active region
    var reg = state.activeRegion;
    if (reg && Array.isArray(reg.landmarks) && reg.landmarks.length) {
      var viewCenter = map ? map.getCenter() : { lng: centerLng, lat: centerLat };
      if (haversineMeters(viewCenter.lng, viewCenter.lat, reg.lng, reg.lat) < 28000) {
        reg.landmarks.forEach(function (lm) {
          if (seen[lm.name]) return;
          seen[lm.name] = true;
          heritageOut.push({
            key: lm.name + "@" + lm.lng.toFixed(4),
            name: lm.name,
            cat: lm.cat || "heritage",
            catLabel: lm.catLabel || "地方风物",
            story: lm.story || "",
            lng: lm.lng,
            lat: lm.lat,
            dist: haversineMeters(centerLng, centerLat, lm.lng, lm.lat),
            dir: compassDirection(centerLng, centerLat, lm.lng, lm.lat)
          });
        });
      }
    }

    // 2. Supplement with clean rendered OSM POIs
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
        osmOut.push({
          key: name + "@" + coords[0].toFixed(4),
          name: name,
          cat: cat,
          catLabel: catLabel,
          story: "",
          lng: coords[0],
          lat: coords[1],
          dist: haversineMeters(centerLng, centerLat, coords[0], coords[1]),
          dir: compassDirection(centerLng, centerLat, coords[0], coords[1])
        });
      });
    }

    heritageOut.sort(function (a, b) { return a.dist - b.dist; });
    osmOut.sort(function (a, b) { return a.dist - b.dist; });
    return heritageOut.concat(osmOut).slice(0, 16);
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
      btn.className =
        "spatial-dot" +
        (item.cat === "heritage" ? " is-heritage" : "") +
        (item.key === state.lockedDotKey ? " is-targeted" : "");
      btn.setAttribute("data-cat", item.cat);
      btn.title = item.story ? item.name + " / " + item.story : item.name;
      btn.setAttribute("aria-label", item.name);
      btn.innerHTML = '<span class="spatial-dot-core"></span>';
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeAllPopovers();
        map.flyTo({
          center: [item.lng, item.lat],
          zoom: Math.max(map.getZoom(), 15.8),
          pitch: state.is3D ? 52 : 0,
          duration: 850,
          essential: true
        });
        window.TopoSound.onPoiLock(item.cat === "heritage" ? "landmark" : item.cat);
        if (item.story) showToast(item.name + " / " + item.story, 3200);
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
        var subLine = item.story ? item.catLabel + " / " + item.story : item.catLabel + " / " + item.dir;
        return (
          '<button class="nearby-item' + active + '" type="button" data-cat="' + item.cat + '" data-dot-key="' + item.key.replace(/"/g, "&quot;") + '">' +
            '<span class="nearby-item-left">' +
              '<span class="nearby-dot-badge"></span>' +
              '<span style="min-width:0;">' +
                '<div class="nearby-name">' + item.name + "</div>" +
                '<div class="nearby-cat">' + subLine + "</div>" +
              "</span>" +
            "</span>" +
            '<span class="nearby-dist">' + formatDistance(item.dist) + "</span>" +
          "</button>"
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
          pitch: state.is3D ? 52 : 0,
          duration: 850,
          essential: true
        });
        window.TopoSound.onPoiLock(found.cat === "heritage" ? "landmark" : found.cat);
        if (found.story) showToast(found.name + " / " + found.story, 3200);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Center Crosshair Selector Inspection & Spatial Sound Linkage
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

  function setReticleThumb(url) {
    if (!els.reticleThumb) return;
    if (url) {
      if (els.reticleThumb.src !== url) els.reticleThumb.src = url;
      els.reticleThumb.hidden = false;
    } else {
      els.reticleThumb.hidden = true;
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

    // 1. Priority lock: nearest heritage or spatial beacon inside crosshair circle (~30px radius)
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
      if (state.lockedDotKey !== bestDot.key) {
        state.lockedDotKey = bestDot.key;
        window.TopoSound.onPoiLock(bestDot.cat === "heritage" ? "landmark" : bestDot.cat);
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
      setReticleStory(bestDot.story || "");
      var dotNature = (bestDot.cat === "park" && state.naturePhotos.length) ? state.naturePhotos[0] : null;
      setReticleThumb(dotNature ? dotNature.thumbUrl : "");
      if (window.TopoBiosphere) {
        window.TopoBiosphere.setParkAmbientBird(state.audioMode === "fm" && bestDot.cat === "park" && window.TopoSound.isEnabled());
      }
      if (state.audioMode === "harp" && window.TopoSound.playBuildingHarp) {
        state.harpDialPct = window.TopoSound.playBuildingHarp(bestDot.cat === "park" ? "park" : "heritage", 120);
        if (els.radioDialNeedle) els.radioDialNeedle.style.left = state.harpDialPct + "%";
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
    setReticleStory("");
    setReticleThumb("");

    // 2. Inspect rendered vector features directly beneath center crosshair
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
    var primaryText = state.anchorName + " 中心视区";
    var lockedFeature = false;
    var buildingHeight = 0;

    for (var i = 0; i < feats.length; i++) {
      var f = feats[i];
      var lid = f.layer && f.layer.id;
      var props = f.properties || {};
      var fname = props["name:zh"] || props["name:latin"] || props.name;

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
        primaryText = fname
          ? fname + (buildingHeight ? " " + buildingHeight + "m" : "")
          : (state.is3D ? "沙盘建筑体块" : "建筑平面体块") + (buildingHeight ? " " + buildingHeight + "m" : "");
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
      if (lid === "contours-major" && props.ele !== undefined) {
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

    // Subtle real local wildlife thumbnail & ambient birdsong when resting on parks/waterways
    var isGreenZone = zone === "park" || zone === "water";
    if (isGreenZone && state.naturePhotos.length) {
      var pick = state.naturePhotos[0];
      setReticleThumb(pick.thumbUrl);
      setReticleStory("当地实拍风物 / " + pick.name);
    }
    if (window.TopoBiosphere) {
      window.TopoBiosphere.setParkAmbientBird(state.audioMode === "fm" && isGreenZone && window.TopoSound.isEnabled());
    }
    if (state.audioMode === "harp" && window.TopoSound.playBuildingHarp) {
      state.harpDialPct = window.TopoSound.playBuildingHarp(zone, buildingHeight || (zone === "building" ? 24 : 10));
      if (els.radioDialNeedle) els.radioDialNeedle.style.left = state.harpDialPct + "%";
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
     User Radar Marker, Geolocation, Radio Beacons & Reverse Geocoding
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
        var placePayload = {
          city: addr.city || addr.town || addr.municipality || "",
          state: addr.state || "",
          countryCode: (addr.country_code || "").toUpperCase(),
          label: label || fallbackTitle
        };
        if (label) {
          state.anchorName = label;
          if (els.placeName) els.placeName.textContent = label;
        }
        syncCultureAndSolar(lat, lng, placePayload);
        refreshSpatialDots();
        inspectCenterCrosshair();
        if (alsoTuneRadio) {
          syncRadioForCoords(lat, lng, placePayload, true);
        }
      })
      .catch(function () {});
  }

  function requestGeolocation(isManualReset) {
    if (!navigator.geolocation) {
      if (isManualReset) {
        flyToPreset(state.activePresetId === "gps" ? "zz" : state.activePresetId);
        showToast("浏览器不支持定位，已复位默认城市");
      }
      return;
    }

    if (isManualReset) showToast("正在读取当前位置并同步本地气象与广播...", 2200);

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
        syncCultureAndSolar(lat, lng, { label: "我的位置" });
        reverseGeocode(lng, lat, "我的位置", true);
        syncWeatherForCoords(lat, lng, true);
        syncBiosphereForCoords(lat, lng, true);
        syncRadioForCoords(lat, lng, { label: "我的位置" }, true);

        if (map) {
          map.flyTo({
            center: [lng, lat],
            zoom: 15.4,
            pitch: state.is3D ? 52 : 0,
            bearing: state.is3D ? -20 : 0,
            duration: 1300,
            essential: true
          });
        }
        window.TopoSound.radarPing();
        showToast("已定位并同步当地风物、天气与本地广播");
      },
      function () {
        if (isManualReset && state.userLocation) {
          map.flyTo({
            center: [state.userLocation.lng, state.userLocation.lat],
            zoom: 15.4,
            pitch: state.is3D ? 52 : 0,
            bearing: state.is3D ? -20 : 0,
            duration: 1000
          });
          window.TopoSound.radarPing();
          return;
        }
        if (isManualReset) {
          var preset = PRESETS[state.activePresetId] || PRESETS.zz || PRESETS.hk;
          flyToPreset(preset.id);
          showToast("未授予位置权限，已复位至「" + preset.name + "」");
        }
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  }

  /* ------------------------------------------------------------------------
     Presets, 60fps Sculptural 2.5D Toggle, Smart Terrain & Theme Polarity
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

    var placePayload = {
      city: p.city || "",
      state: p.state || "",
      countryCode: p.countryCode || "",
      label: p.name
    };
    syncCultureAndSolar(p.lat, p.lng, placePayload);
    syncWeatherForCoords(p.lat, p.lng, true);
    syncBiosphereForCoords(p.lat, p.lng, true);
    syncRadioForCoords(p.lat, p.lng, placePayload, true);

    map.flyTo({
      center: [p.lng, p.lat],
      zoom: state.is3D ? Math.max(p.zoom, 15.3) : p.zoom,
      pitch: state.is3D ? 52 : 0,
      bearing: state.is3D ? -20 : 0,
      duration: 1250,
      essential: true
    });
    window.TopoSound.radarPing();
  }

  function shouldEnableTerrain() {
    if (!state.is3D) return false;
    if (state.terrainMode === "on") return true;
    if (state.terrainMode === "off") return false;
    return Boolean(state.activeRegion && state.activeRegion.isMountainous);
  }

  function syncTerrainForState() {
    if (!map) return;
    if (shouldEnableTerrain()) {
      map.setTerrain({ source: "terrain-dem", exaggeration: 1.18 });
    } else {
      map.setTerrain(null);
    }
  }

  function updateTerrainBtnUI() {
    if (!els.terrainToggleBtn) return;
    var labels = { auto: "起伏: 智能", on: "起伏: 开启", off: "起伏: 关闭" };
    els.terrainToggleBtn.textContent = labels[state.terrainMode] || "起伏: 智能";
    els.terrainToggleBtn.classList.toggle("is-on", state.terrainMode === "on");
  }

  function syncBuildingModeLayers() {
    if (!map) return;
    if (map.getLayer("building-3d")) {
      map.setLayoutProperty("building-3d", "visibility", state.is3D ? "visible" : "none");
    }
    if (map.getLayer("building-shadow")) {
      map.setLayoutProperty("building-shadow", "visibility", state.is3D ? "none" : "visible");
    }
    if (map.getLayer("building-outline-line")) {
      map.setLayoutProperty("building-outline-line", "visibility", state.is3D ? "none" : "visible");
    }
    if (map.getLayer("building-footprint")) {
      map.setPaintProperty("building-footprint", "fill-opacity", state.is3D ? 0.32 : 1);
    }
  }

  function toggle3DMode() {
    if (!map) return;
    state.is3D = !state.is3D;
    document.documentElement.classList.toggle("is-3d", state.is3D);
    els.toggle3DBtn.classList.toggle("is-active", state.is3D);
    els.toggle3DBtn.setAttribute("aria-pressed", String(state.is3D));
    if (els.label3DBtn) els.label3DBtn.textContent = state.is3D ? "2.5D 雕塑" : "2D 俯视";

    syncBuildingModeLayers();
    syncTerrainForState();
    applySolarLighting();

    map.easeTo({
      pitch: state.is3D ? 52 : 0,
      bearing: state.is3D ? -20 : 0,
      zoom: state.is3D ? Math.max(map.getZoom(), 15.3) : map.getZoom(),
      duration: 780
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
  }

  function toggleTheme() {
    if (!map) return;
    state.theme = state.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    if (weatherCanvasCtrl) weatherCanvasCtrl.setTheme(state.theme);
    window.TopoSound.themeSwitch(state.theme === "dark");

    applyRegionalAccentCSS();
    var hadTerrain = Boolean(map.getTerrain());
    if (hadTerrain) map.setTerrain(null);
    applyThemeToMap();
    applySolarLighting();
    if (hadTerrain || shouldEnableTerrain()) {
      requestAnimationFrame(function () {
        syncTerrainForState();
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
      syncCultureAndSolar(lat, lng, { label: state.anchorName });
      syncWeatherForCoords(lat, lng, true);
      syncBiosphereForCoords(lat, lng, true);
      reverseGeocode(lng, lat, state.anchorName, true);
      map.flyTo({ center: [lng, lat], zoom: 15.2, pitch: state.is3D ? 52 : 0, duration: 1300 });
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
                '<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + item.display_name + "</span>" +
              "</button>"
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
            syncCultureAndSolar(lat, lng, { label: shortName });
            syncWeatherForCoords(lat, lng, true);
            syncBiosphereForCoords(lat, lng, true);
            syncRadioForCoords(lat, lng, { label: shortName }, true);
            reverseGeocode(lng, lat, shortName, true);
            map.flyTo({ center: [lng, lat], zoom: 15.2, pitch: state.is3D ? 52 : 0, duration: 1350 });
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
    var birdOn = state.audioMode === "birds" && window.TopoBiosphere && window.TopoBiosphere.getBirdState().active;
    var enabled = soundOn || radioOn || birdOn;
    var radioPlaying = window.TopoRadio ? window.TopoRadio.isPlaying() : false;
    var birdPlaying = window.TopoBiosphere ? window.TopoBiosphere.getBirdState().playing : false;
    var live = (soundOn && window.TopoSound.isRunning()) || radioPlaying || birdPlaying;
    els.soundBtn.classList.toggle("is-active", enabled);
    els.soundBtn.setAttribute("aria-pressed", String(enabled));
    els.soundEq.classList.toggle("is-live", live);
  }

  function setAudioMode(nextMode) {
    state.audioMode = nextMode;
    if (nextMode === "fm") {
      if (window.TopoBiosphere) window.TopoBiosphere.setBirdModeActive(false);
      if (window.TopoSound && window.TopoSound.setHarpMode) window.TopoSound.setHarpMode(false);
      if (window.TopoRadio) window.TopoRadio.setEnabled(true);
    } else if (nextMode === "birds") {
      if (window.TopoRadio) window.TopoRadio.setEnabled(false);
      if (window.TopoSound && window.TopoSound.setHarpMode) window.TopoSound.setHarpMode(false);
      if (window.TopoBiosphere) window.TopoBiosphere.setBirdModeActive(true);
    } else if (nextMode === "harp") {
      if (window.TopoRadio) window.TopoRadio.setEnabled(false);
      if (window.TopoBiosphere) {
        window.TopoBiosphere.setParkAmbientBird(false);
        window.TopoBiosphere.setBirdModeActive(false);
      }
      window.TopoSound.setEnabled(true);
      if (window.TopoSound.setHarpMode) window.TopoSound.setHarpMode(true);
      if (window.TopoSound.playBuildingHarp) {
        state.harpDialPct = window.TopoSound.playBuildingHarp("building", 120);
      }
    }
    refreshAudioBarUI();
  }

  function refreshAudioBarUI() {
    var mode = state.audioMode;

    if (mode === "birds" && window.TopoBiosphere) {
      var bs = window.TopoBiosphere.getBirdState();
      var cur = bs.current;
      if (els.audioModeBtn) {
        els.audioModeBtn.textContent = "鸟鸣";
        els.audioModeBtn.setAttribute("data-mode", "birds");
        els.audioModeBtn.removeAttribute("data-scope");
      }
      if (els.radioSignalDot) {
        els.radioSignalDot.classList.toggle("is-tuning", bs.loading);
        els.radioSignalDot.classList.toggle("is-playing", bs.playing);
      }
      if (els.radioStationName) {
        els.radioStationName.textContent = cur ? cur.name : "搜寻当地野生鸟鸣...";
      }
      if (els.radioStatusTag) {
        els.radioStatusTag.textContent = bs.playing ? "实录中" : bs.loading ? "加载中" : cur ? "点击聆听" : "搜寻中";
      }
      if (els.radioNextLabel) els.radioNextLabel.textContent = "换声";
      if (els.radioDialMin) els.radioDialMin.textContent = "0km";
      if (els.radioFreqTag) els.radioFreqTag.textContent = cur ? cur.distKm + " km" : "-- km";
      if (els.radioDialNeedle) {
        var pct = cur ? Math.max(8, Math.min(94, (cur.distKm / 140) * 100)) : 35;
        els.radioDialNeedle.style.left = pct.toFixed(1) + "%";
      }
      updateSoundUI();
      return;
    }

    if (mode === "harp") {
      var active = window.TopoSound.isEnabled();
      if (els.audioModeBtn) {
        els.audioModeBtn.textContent = "琴弦";
        els.audioModeBtn.setAttribute("data-mode", "harp");
        els.audioModeBtn.removeAttribute("data-scope");
      }
      if (els.radioSignalDot) {
        els.radioSignalDot.classList.remove("is-tuning");
        els.radioSignalDot.classList.toggle("is-playing", active);
      }
      if (els.radioStationName) els.radioStationName.textContent = "建筑天际线琴弦";
      if (els.radioStatusTag) els.radioStatusTag.textContent = active ? "滑动演奏" : "已静音";
      if (els.radioNextLabel) els.radioNextLabel.textContent = "拨弦";
      if (els.radioDialMin) els.radioDialMin.textContent = "低音";
      if (els.radioFreqTag) els.radioFreqTag.textContent = "五声音阶";
      if (els.radioDialNeedle) els.radioDialNeedle.style.left = state.harpDialPct + "%";
      updateSoundUI();
      return;
    }

    var rs = window.TopoRadio ? window.TopoRadio.getState() : null;
    if (rs) updateRadioUI(rs);
  }

  function updateRadioUI(rs) {
    if (!rs) return;
    var activeUrl = rs.station ? rs.station.url : "";
    radioMarkers.forEach(function (entry) {
      entry.el.classList.toggle("is-tuned", entry.url === activeUrl);
    });
    if (state.audioMode !== "fm") {
      updateSoundUI();
      return;
    }
    if (els.radioSignalDot) {
      els.radioSignalDot.classList.toggle("is-tuning", rs.status === "tuning");
      els.radioSignalDot.classList.toggle("is-playing", rs.status === "playing");
    }
    if (els.audioModeBtn) {
      var scope = rs.scope || "同城";
      els.audioModeBtn.textContent = scope;
      els.audioModeBtn.setAttribute("data-mode", "fm");
      els.audioModeBtn.setAttribute("data-scope", scope);
    }
    if (els.radioStationName) {
      var stName = rs.station ? rs.station.name : "正在搜寻当地频段...";
      els.radioStationName.textContent = stName;
    }
    if (els.radioNextLabel) els.radioNextLabel.textContent = "换台";
    if (els.radioDialMin) els.radioDialMin.textContent = "88";
    if (els.radioFreqTag) {
      els.radioFreqTag.textContent = rs.freq ? "FM " + rs.freq : "FM --.-";
    }
    if (els.radioDialNeedle) {
      els.radioDialNeedle.style.left = (typeof rs.dialPct === "number" ? rs.dialPct : 50).toFixed(1) + "%";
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
      regionCultureTag: $("regionCultureTag"),
      solarBadge: $("solarBadge"),
      heritageCardTag: $("heritageCardTag"),
      greetSpeakBtn: $("greetSpeakBtn"),
      paletteNameText: $("paletteNameText"),
      heritageEpithet: $("heritageEpithet"),
      heritageChips: $("heritageChips"),
      antipodeBtn: $("antipodeBtn"),
      sameLatChips: $("sameLatChips"),
      terrainToggleBtn: $("terrainToggleBtn"),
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
      reticleThumb: $("reticleThumb"),
      reticlePrimary: $("reticlePrimary"),
      reticleSecondary: $("reticleSecondary"),
      reticleStory: $("reticleStory"),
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
      audioModeBtn: $("audioModeBtn"),
      radioStationBtn: $("radioStationBtn"),
      radioNextBtn: $("radioNextBtn"),
      radioNextLabel: $("radioNextLabel"),
      radioDialMin: $("radioDialMin"),
      radioSignalDot: $("radioSignalDot"),
      radioStationName: $("radioStationName"),
      radioFreqTag: $("radioFreqTag"),
      radioDialNeedle: $("radioDialNeedle"),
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

    if (els.terrainToggleBtn) {
      els.terrainToggleBtn.addEventListener("click", function () {
        var order = ["auto", "on", "off"];
        state.terrainMode = order[(order.indexOf(state.terrainMode) + 1) % order.length];
        updateTerrainBtnUI();
        syncTerrainForState();
        window.TopoSound.tick();
        var msg =
          state.terrainMode === "auto"
            ? "2.5D 地形起伏：智能（山地开启，平原 60fps 锐利）"
            : state.terrainMode === "on"
              ? "2.5D 地形起伏：已强制开启"
              : "2.5D 地形起伏：已关闭（极致流畅）";
        showToast(msg, 2200);
      });
    }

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
      var anyOn =
        window.TopoSound.isEnabled() ||
        (window.TopoRadio && window.TopoRadio.isEnabled()) ||
        (state.audioMode === "birds" && window.TopoBiosphere && window.TopoBiosphere.getBirdState().active);
      var next = !anyOn;
      window.TopoSound.setEnabled(next);
      if (state.audioMode === "fm" && window.TopoRadio) {
        if (next) window.TopoRadio.unlockAndPlay();
        else window.TopoRadio.setEnabled(false);
      } else if (state.audioMode === "birds" && window.TopoBiosphere) {
        window.TopoBiosphere.setBirdModeActive(next);
      } else if (state.audioMode === "harp" && window.TopoSound.setHarpMode) {
        window.TopoSound.setHarpMode(next);
      }
      if (!next && window.TopoBiosphere) {
        window.TopoBiosphere.setParkAmbientBird(false);
        window.TopoBiosphere.setBirdModeActive(false);
      }
      if (next) window.TopoSound.tick();
      refreshAudioBarUI();
      showToast(next ? "空间声景与当地音频已开启" : "全部音频已静音", 1800);
    });

    if (els.audioModeBtn) {
      els.audioModeBtn.addEventListener("click", function () {
        var order = ["fm", "birds", "harp"];
        var next = order[(order.indexOf(state.audioMode) + 1) % order.length];
        setAudioMode(next);
        window.TopoSound.tick();
        var modeTip = {
          fm: "已切换：本地实时 FM 广播",
          birds: "已切换：当地真实野生鸟鸣实录",
          harp: "已切换：建筑天际线五声琴弦（拖动建筑即可演奏）"
        };
        showToast(modeTip[next], 2300);
      });
    }

    if (els.radioStationBtn) {
      els.radioStationBtn.addEventListener("click", function () {
        if (state.audioMode === "birds" && window.TopoBiosphere) {
          var bs = window.TopoBiosphere.getBirdState();
          window.TopoBiosphere.setBirdModeActive(!(bs.active && bs.playing));
          refreshAudioBarUI();
          return;
        }
        if (state.audioMode === "harp") {
          window.TopoSound.setEnabled(!window.TopoSound.isEnabled());
          refreshAudioBarUI();
          return;
        }
        if (!window.TopoRadio) return;
        window.TopoRadio.toggle();
      });
    }

    if (els.radioNextBtn) {
      els.radioNextBtn.addEventListener("click", function () {
        if (state.audioMode === "birds" && window.TopoBiosphere) {
          window.TopoBiosphere.nextBird();
          return;
        }
        if (state.audioMode === "harp" && window.TopoSound.playBuildingHarp) {
          var heights = [18, 42, 95, 180, 260];
          state.harpDialPct = window.TopoSound.playBuildingHarp("building", heights[Math.floor(Math.random() * heights.length)]);
          refreshAudioBarUI();
          return;
        }
        if (!window.TopoRadio) return;
        window.TopoRadio.nextStation();
      });
    }

    if (els.greetSpeakBtn) {
      els.greetSpeakBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (!window.TopoBiosphere) return;
        var reg = state.activeRegion || { id: "generic", name: state.anchorName };
        window.TopoBiosphere.speakGreeting(reg.id, reg.name);
        showToast("正在轻声播报「" + (reg.regionTag || reg.name) + "」风物问候", 2200);
      });
    }

    if (els.antipodeBtn) {
      els.antipodeBtn.addEventListener("click", function () {
        if (!map || !window.TopoBiosphere) return;
        var c = map.getCenter();
        var anti = window.TopoBiosphere.getAntipode(c.lat, c.lng);
        closeAllPopovers();
        state.activePresetId = "antipode";
        state.anchorName = "地球背面 " + formatCoords(anti.lng, anti.lat);
        if (els.placeName) els.placeName.textContent = "地球背面";
        updatePresetActiveUI();
        syncCultureAndSolar(anti.lat, anti.lng, { label: "地球背面" });
        syncWeatherForCoords(anti.lat, anti.lng, true);
        syncBiosphereForCoords(anti.lat, anti.lng, true);
        reverseGeocode(anti.lng, anti.lat, "地球背面", true);
        map.flyTo({ center: [anti.lng, anti.lat], zoom: 6.2, pitch: 0, bearing: 0, duration: 1800, essential: true });
        window.TopoSound.radarPing();
        showToast("已穿过地心飞往地球背面（拉远视角可看全球地震脉动与 ISS）", 3200);
      });
    }

    if (window.TopoRadio) {
      window.TopoRadio.onStateChange(updateRadioUI);
    }

    if (window.TopoBiosphere) {
      window.TopoBiosphere.onBirdState(function () {
        if (state.audioMode === "birds") refreshAudioBarUI();
      });
    }

    window.addEventListener("toposound:state", updateSoundUI);

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".hud-weather-location")) {
        closeAllPopovers();
      }
    });

    updateTerrainBtnUI();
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
        ? distCenter <= 68 || (Math.abs(dx) <= 155 && dy >= -48 && dy <= 125)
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
      var start = PRESETS.hk || { id: "hk", name: "香港 中环", city: "香港", state: "香港", countryCode: "HK", lng: 114.1588, lat: 22.2819, zoom: 15.2 };
      map = new maplibregl.Map({
        container: "map",
        style: buildCartoStyle(),
        center: [start.lng, start.lat],
        zoom: start.zoom,
        pitch: 0, // Default top-down planar angle
        bearing: 0,
        maxPitch: 62,
        antialias: true,
        attributionControl: false
      });

      map.on("load", function () {
        updateTelemetry();
        var startPlace = {
          city: start.city || "",
          state: start.state || "",
          countryCode: start.countryCode || "",
          label: start.name
        };
        syncCultureAndSolar(start.lat, start.lng, startPlace);
        syncWeatherForCoords(start.lat, start.lng, true);
        syncBiosphereForCoords(start.lat, start.lng, true);
        syncRadioForCoords(start.lat, start.lng, startPlace, true);
        startPlanetaryFeeds();
        requestGeolocation(false);
        setTimeout(function () {
          refreshSpatialDots();
          inspectCenterCrosshair();
        }, 450);
      });

      map.on("zoomend", syncScaleDrivenLayers);

      // Zero-lag move handler: never run heavy queryRenderedFeatures on drag frames
      map.on("move", function () {
        updateTelemetry();

        if (els.centerReticle) els.centerReticle.classList.add("is-panning");
        clearTimeout(panIdleTimer);
        panIdleTimer = setTimeout(function () {
          if (els.centerReticle) els.centerReticle.classList.remove("is-panning");
        }, 140);

        var now = performance.now();
        var centerPx = map.project(map.getCenter());
        if (lastMovePos && now - lastMoveTime > 18) {
          var distPx = Math.hypot(centerPx.x - lastMovePos.x, centerPx.y - lastMovePos.y);
          var speed = (distPx / (now - lastMoveTime)) * 1000;
          window.TopoSound.onPanSpeed(speed);
        }
        lastMovePos = centerPx;
        lastMoveTime = now;
      });

      map.on("moveend", function () {
        if (els.centerReticle) els.centerReticle.classList.remove("is-panning");
        inspectCenterCrosshair();
        syncScaleDrivenLayers();
        var curCenter = map.getCenter();
        if (
          !state.lastRadioCoords ||
          haversineMeters(state.lastRadioCoords.lng, state.lastRadioCoords.lat, curCenter.lng, curCenter.lat) >= 22000
        ) {
          reverseGeocode(curCenter.lng, curCenter.lat, state.anchorName, true);
          syncWeatherForCoords(curCenter.lat, curCenter.lng, true);
          syncBiosphereForCoords(curCenter.lat, curCenter.lng, true);
        }
        clearTimeout(dotRefreshTimer);
        dotRefreshTimer = setTimeout(function () {
          refreshSpatialDots();
          inspectCenterCrosshair();
        }, 180);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
