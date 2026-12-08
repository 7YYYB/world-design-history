import { json } from "./_lib/utils.js";

const TRAD_RE = /[國蘭倫臺廣東區灣島點館鐵塔門亞馬歐蘇紐華萬際學機場聖羅薩維漢萊邁爾]/g;

function hasCJK(str) {
  return /[\u3400-\u9fff]/.test(String(str || ""));
}

function cleanPlaceText(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const parts = s
    .split(/\s*[/;｜|]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return "";
  if (parts.length === 1) return parts[0];

  const cjkParts = parts.filter((p) => hasCJK(p));
  if (cjkParts.length >= 2) {
    let best = cjkParts[0];
    let bestScore = (best.match(TRAD_RE) || []).length;
    for (let i = 1; i < cjkParts.length; i++) {
      const score = (cjkParts[i].match(TRAD_RE) || []).length;
      if (score < bestScore) {
        best = cjkParts[i];
        bestScore = score;
      }
    }
    return best;
  }
  return parts[0];
}

function uniqueNonEmpty(arr, excludeValue) {
  const ex = String(excludeValue || "").trim().toLowerCase();
  const seen = new Set();
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const v = String(arr[i] || "").trim();
    if (!v) continue;
    const low = v.toLowerCase();
    if (ex && low === ex) continue;
    if (seen.has(low)) continue;
    seen.add(low);
    out.push(v);
  }
  return out;
}

function exactNameBonus(name, query, bonus) {
  const n = String(name || "").trim().toLowerCase();
  const q = String(query || "").trim().toLowerCase();
  if (!n || !q) return 0;
  if (n === q) return bonus;
  if (n.startsWith(q) || q.startsWith(n)) return bonus * 0.45;
  return 0;
}

function pickZoom(kind, rawType, placeRank) {
  const k = String(kind || "").toLowerCase();
  const t = String(rawType || "").toLowerCase();
  const rank = Number(placeRank || 0);

  if (k === "country" || t === "country" || k.startsWith("pcl") || t.startsWith("pcl")) {
    return 5.8;
  }
  if (
    k === "state" || k === "province" || k === "region" ||
    t === "state" || t === "province" || t === "region" || t === "adm1" ||
    (t === "administrative" && rank > 0 && rank <= 10)
  ) {
    return 8.2;
  }
  if (
    k === "city" || k === "municipality" || k === "metropolis" ||
    t === "city" || t === "municipality" || t === "ppl" || t === "pplc" || t.startsWith("ppla")
  ) {
    return 12.4;
  }
  if (
    k === "town" || k === "county" || k === "district" || k === "suburb" ||
    k === "borough" || k === "quarter" || k === "village" ||
    t === "town" || t === "county" || t === "district" || t === "suburb" || t === "village"
  ) {
    return 13.8;
  }
  if (
    /^(museum|attraction|monument|tower|castle|palace|building|memorial|artwork|university|station|airport|stadium|park|zoo|bridge|hotel|historic|tourism|amenity|leisure)$/.test(k) ||
    /^(museum|attraction|monument|tower|castle|palace|building|memorial|artwork|university|station|airport|stadium|park|zoo|bridge|hotel|historic|tourism|amenity|leisure)$/.test(t)
  ) {
    return 16.0;
  }
  return 15.0;
}

async function fetchWithTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { ...(opts || {}), signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function queryNominatim(q, queryIsCJK) {
  const url =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}` +
    "&accept-language=zh-CN,zh,en&addressdetails=1&namedetails=1&limit=6";
  const rows = await fetchWithTimeout(
    url,
    {
      headers: {
        "User-Agent": "TopographicaMap/2.0 (https://qilulu.com)",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"
      }
    },
    3200
  );
  if (!Array.isArray(rows)) return [];

  return rows
    .map((item) => {
      const lat = parseFloat(item.lat);
      const lng = parseFloat(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const nd = item.namedetails || {};
      const addr = item.address || {};
      const firstDisplayPart = String(item.display_name || "").split(",")[0] || q;
      const rawName = queryIsCJK
        ? (nd["name:zh-Hans"] || nd["name:zh-CN"] || nd["name:zh"] || item.name || firstDisplayPart)
        : (nd["name:zh-Hans"] || nd["name:zh"] || item.name || nd["name:en"] || firstDisplayPart);
      const name = cleanPlaceText(rawName) || cleanPlaceText(firstDisplayPart) || q;

      const countryStr = cleanPlaceText(addr.country);
      const areaStr = cleanPlaceText(addr.state || addr.province || addr.city || addr.town);
      let sub = uniqueNonEmpty([countryStr, areaStr], name).join(" ");
      if (!sub && nd["name:en"]) {
        const enName = cleanPlaceText(nd["name:en"]);
        if (enName && enName.toLowerCase() !== name.toLowerCase()) sub = enName;
      }

      const kind = item.addresstype || item.type || item.class || "";
      const zoom = pickZoom(kind, item.class || item.type, item.place_rank);
      const score =
        0.60 +
        Math.min(0.65, Number(item.importance || 0.25)) +
        exactNameBonus(name, q, 0.35) +
        (item.addresstype === "country" ? 0.18 : 0);

      return {
        name,
        sub,
        lng,
        lat,
        zoom,
        admin: {
          country: countryStr,
          countryCode: String(addr.country_code || "").toUpperCase(),
          state: cleanPlaceText(addr.state || addr.province || ""),
          city: cleanPlaceText(addr.city || addr.town || addr.county || ""),
          label: uniqueNonEmpty([areaStr || countryStr, name]).join(" ") || name
        },
        score
      };
    })
    .filter(Boolean);
}

async function queryOpenMeteo(q) {
  const url =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=zh&format=json`;
  const data = await fetchWithTimeout(url, null, 2200);
  const rows = (data && Array.isArray(data.results)) ? data.results : [];

  return rows
    .map((r) => {
      const lat = Number(r.latitude);
      const lng = Number(r.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const name = cleanPlaceText(r.name || q) || q;
      const countryStr = cleanPlaceText(r.country || "");
      const admin1Str = cleanPlaceText(r.admin1 || "");
      const sub = uniqueNonEmpty([countryStr, admin1Str], name).join(" ");
      const fc = String(r.feature_code || "").toUpperCase();
      const base = fc.startsWith("PCL")
        ? 1.15
        : fc === "PPLC"
          ? 0.95
          : fc.startsWith("PPLA")
            ? 0.82
            : 0.62;
      const popBonus = Math.min(0.18, Math.log10((Number(r.population) || 1) + 1) * 0.025);
      const score = base + popBonus + exactNameBonus(name, q, 0.35);

      return {
        name,
        sub,
        lng,
        lat,
        zoom: pickZoom(fc, fc, 0),
        admin: {
          country: countryStr,
          countryCode: String(r.country_code || "").toUpperCase(),
          state: admin1Str,
          city: fc.startsWith("PPL") ? name : "",
          label: uniqueNonEmpty([admin1Str || countryStr, name]).join(" ") || name
        },
        score
      };
    })
    .filter(Boolean);
}

async function queryPhoton(q, queryIsCJK) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6`;
  const fc = await fetchWithTimeout(url, null, 2200);
  const feats = (fc && Array.isArray(fc.features)) ? fc.features : [];

  return feats
    .filter((f) => f && f.geometry && Array.isArray(f.geometry.coordinates) && f.properties)
    .map((f) => {
      const p = f.properties;
      const lng = Number(f.geometry.coordinates[0]);
      const lat = Number(f.geometry.coordinates[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const name = cleanPlaceText(p.name || p.city || p.state || p.country || q) || q;
      const countryStr = cleanPlaceText(p.country || "");
      const areaStr = cleanPlaceText(p.state || p.city || "");
      const sub = uniqueNonEmpty([countryStr, areaStr], name).join(" ");
      const base = queryIsCJK
        ? (0.32 + exactNameBonus(name, q, 0.28))
        : (0.72 + exactNameBonus(name, q, 0.35));

      return {
        name,
        sub,
        lng,
        lat,
        zoom: pickZoom(p.type, p.osm_value || p.osm_key, 0),
        admin: {
          country: countryStr,
          countryCode: String(p.countrycode || "").toUpperCase(),
          state: cleanPlaceText(p.state || ""),
          city: cleanPlaceText(p.city || p.county || ""),
          label: uniqueNonEmpty([areaStr || countryStr, name]).join(" ") || name
        },
        score: base
      };
    })
    .filter(Boolean);
}

function mergeAndDedupe(allItems, limit) {
  const sorted = allItems.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
  const kept = [];

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    const threshold = item.zoom <= 6.5 ? 0.6 : item.zoom <= 13 ? 0.15 : 0.015;
    let duplicateOf = null;

    for (let j = 0; j < kept.length; j++) {
      const existing = kept[j];
      const dist = Math.hypot(item.lng - existing.lng, item.lat - existing.lat);
      const sameNameNear =
        item.name.toLowerCase() === existing.name.toLowerCase() && dist <= 0.35;
      if (dist <= threshold || sameNameNear) {
        duplicateOf = existing;
        break;
      }
    }

    if (duplicateOf) {
      if (!duplicateOf.sub && item.sub) duplicateOf.sub = item.sub;
      continue;
    }

    kept.push({ ...item });
    if (kept.length >= limit) break;
  }

  return kept.map(({ score, ...rest }) => rest);
}

export async function onRequestGet(context) {
  const { request } = context;
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
  const limit = Math.min(10, Math.max(1, parseInt(url.searchParams.get("limit") || "6", 10) || 6));

  if (!q) {
    return json({ results: [], query: "" }, 200);
  }

  const cacheReq = new Request(
    `https://geocode-cache.qilulu.internal/v1?q=${encodeURIComponent(q.toLowerCase())}&limit=${limit}`
  );
  let cache = null;
  try {
    cache = caches.default;
    const hit = await cache.match(cacheReq);
    if (hit) return hit;
  } catch {
    cache = null;
  }

  const queryIsCJK = hasCJK(q);
  const settled = await Promise.allSettled([
    queryNominatim(q, queryIsCJK),
    queryOpenMeteo(q),
    queryPhoton(q, queryIsCJK)
  ]);

  const combined = [];
  for (let i = 0; i < settled.length; i++) {
    if (settled[i].status === "fulfilled" && Array.isArray(settled[i].value)) {
      combined.push(...settled[i].value);
    }
  }

  const results = mergeAndDedupe(combined, limit);
  const res = json(
    { results, query: q },
    200,
    results.length ? { "Cache-Control": "public, max-age=86400" } : { "Cache-Control": "no-store" }
  );

  if (cache && results.length > 0 && typeof context.waitUntil === "function") {
    try {
      context.waitUntil(cache.put(cacheReq, res.clone()));
    } catch {
      // Ignore cache write errors
    }
  }

  return res;
}
