/* ==========================================================================
   TOPOGRAPHICA II — Real-Time Geo Photography, Air Quality & Planetary Feeds
   - iNaturalist high-res field photography + exact observation source links
   - Open-Meteo real-time Air Quality (AQI / PM2.5) & elevation
   - WhereTheISS live International Space Station orbital tracker
   - USGS real-time 24h global seismic pulse feed (scale-gated z <= 7.5)
   - Antipode calculation
   ========================================================================== */

window.TopoBiosphere = (function () {
  "use strict";

  var naturePhotoCache = {};
  var aqiCache = {};
  var quakesCache = { ts: 0, items: [] };
  var issData = null;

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

  /* ------------------------------------------------------------------------
     1. Real Local Nature & Wildlife Photography (iNaturalist CORS:* API)
        Returns thumbUrl, largeUrl (1024px), name, observer, observedOn, sourceUrl
     ------------------------------------------------------------------------ */
  function fetchLocalNaturePhoto(lat, lng) {
    var key = lat.toFixed(1) + "," + lng.toFixed(1);
    if (naturePhotoCache[key]) return Promise.resolve(naturePhotoCache[key]);

    var url =
      "https://api.inaturalist.org/v1/observations?lat=" +
      encodeURIComponent(lat.toFixed(4)) +
      "&lng=" +
      encodeURIComponent(lng.toFixed(4)) +
      "&radius=35&photos=true&quality_grade=research&per_page=24&order_by=votes&locale=zh-CN";

    return fetchJsonTimeout(url, 4200)
      .then(function (data) {
        var list = [];
        var seenTaxon = {};
        ((data && data.results) || []).forEach(function (obs) {
          var tax = obs.taxon || {};
          // Deduplicate by species and avoid domestic pets dominating city wildlife feeds
          var tid = tax.id || tax.name;
          if (tid && seenTaxon[tid]) return;
          if (tax.name === "Felis catus" || tax.name === "Canis familiaris") return;
          var photo = obs.observation_photos && obs.observation_photos[0] && obs.observation_photos[0].photo;
          var rawUrl = (photo && photo.url) || (tax.default_photo && tax.default_photo.square_url) || "";
          if (!rawUrl || rawUrl.indexOf("https://") !== 0) return;
          var name = tax.preferred_common_name || tax.name;
          if (!name) return;

          if (tid) seenTaxon[tid] = true;
          var sourceUrl = obs.uri || (obs.id ? "https://www.inaturalist.org/observations/" + obs.id : "https://www.inaturalist.org/");
          var observer = (obs.user && (obs.user.name || obs.user.login)) || "iNaturalist";
          var coords = obs.geojson && obs.geojson.coordinates;

          list.push({
            id: "inat-" + obs.id,
            isExternalNature: true,
            name: name,
            latin: tax.name || "",
            thumbUrl: rawUrl.replace("square.", "small."),
            largeUrl: rawUrl.replace("square.", "large."),
            sourceUrl: sourceUrl,
            sourceLabel: "iNaturalist",
            observer: observer,
            observedOn: obs.observed_on || "",
            placeGuess: obs.place_guess || "",
            lng: coords ? coords[0] : lng,
            lat: coords ? coords[1] : lat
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
     2. Open-Meteo Real-Time Air Quality (AQI / PM2.5) & Elevation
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
     3. Real-Time International Space Station (WhereTheISS CORS:* API)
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
     4. Real-Time Global 24h Earthquakes (USGS CORS:* API)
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
     5. Antipode Portal Math
     ------------------------------------------------------------------------ */
  function getAntipode(lat, lng) {
    var aLat = -lat;
    var aLng = lng >= 0 ? lng - 180 : lng + 180;
    return { lat: aLat, lng: aLng };
  }

  return {
    fetchLocalNaturePhoto: fetchLocalNaturePhoto,
    fetchAirQuality: fetchAirQuality,
    fetchISS: fetchISS,
    getCachedISS: function () { return issData; },
    fetchGlobalQuakes: fetchGlobalQuakes,
    getAntipode: getAntipode
  };
})();
