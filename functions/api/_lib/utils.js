// Shared utilities for TOPOGRAPHICA II Cloudflare Pages Functions

const enc = new TextEncoder();

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

export function randomId(len = 10) {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function toHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(str));
  return toHex(digest);
}

export function timingSafeEqual(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPassword(password, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return { hash: toHex(bits), salt: toHex(salt) };
}

async function signPayload(secret, payloadStr) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret || "fallback-dev-secret"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payloadStr));
  return toHex(sig);
}

export async function createSignedToken(secret, obj, ttlSec) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const data = { ...obj, exp };
  const body = btoa(unescape(encodeURIComponent(JSON.stringify(data))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = await signPayload(secret, body);
  return `${body}.${sig}`;
}

export async function verifySignedToken(secret, token) {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = await signPayload(secret, body);
  if (!timingSafeEqual(sig, expected)) return null;
  try {
    const padded = body.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((body.length + 3) % 4);
    const data = JSON.parse(decodeURIComponent(escape(atob(padded))));
    if (!data || typeof data.exp !== "number" || data.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function parseCookies(request) {
  const raw = request.headers.get("Cookie") || "";
  const map = {};
  raw.split(";").forEach((part) => {
    const eq = part.indexOf("=");
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      map[k] = v;
    }
  });
  return map;
}

export function buildCookie(name, value, maxAgeSec, request) {
  const isHttps = new URL(request.url).protocol === "https:";
  const parts = [
    `${name}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export async function getSessionUser(request, env) {
  const cookies = parseCookies(request);
  const token = cookies.topo_uid;
  if (!token) return null;
  const payload = await verifySignedToken(env.SESSION_SECRET, token);
  if (!payload || !payload.uid || !payload.uname) return null;
  return { id: payload.uid, username: payload.uname };
}

export async function isAdminSession(request, env) {
  const cookies = parseCookies(request);
  const token = cookies.topo_op;
  if (!token) return false;
  const payload = await verifySignedToken(env.SESSION_SECRET, token);
  return Boolean(payload && payload.op === true);
}

/* --------------------------------------------------------------------------
   IP Extraction, Masking & Chinese-Friendly Region Formatting
   -------------------------------------------------------------------------- */
const REGION_ZH = {
  "Henan": "河南", "Beijing": "北京", "Shanghai": "上海", "Guangdong": "广东",
  "Zhejiang": "浙江", "Jiangsu": "江苏", "Sichuan": "四川", "Chongqing": "重庆",
  "Shaanxi": "陕西", "Hubei": "湖北", "Hunan": "湖南", "Shandong": "山东",
  "Fujian": "福建", "Hebei": "河北", "Anhui": "安徽", "Jiangxi": "江西",
  "Liaoning": "辽宁", "Jilin": "吉林", "Heilongjiang": "黑龙江", "Shanxi": "山西",
  "Yunnan": "云南", "Guizhou": "贵州", "Guangxi": "广西", "Hainan": "海南",
  "Tianjin": "天津", "Gansu": "甘肃", "Qinghai": "青海", "Xinjiang": "新疆",
  "Tibet": "西藏", "Inner Mongolia": "内蒙古", "Ningxia": "宁夏",
  "Hong Kong": "香港", "Taiwan": "台湾", "Macao": "澳门"
};

const CITY_ZH = {
  "Zhengzhou": "郑州", "Beijing": "北京", "Shanghai": "上海", "Guangzhou": "广州",
  "Shenzhen": "深圳", "Hangzhou": "杭州", "Nanjing": "南京", "Suzhou": "苏州",
  "Chengdu": "成都", "Chongqing": "重庆", "Wuhan": "武汉", "Xi'an": "西安",
  "Changsha": "长沙", "Tianjin": "天津", "Qingdao": "青岛", "Xiamen": "厦门",
  "Ningbo": "宁波", "Luoyang": "洛阳", "Kaifeng": "开封", "Tokyo": "东京",
  "Osaka": "大阪", "Seoul": "首尔", "Singapore": "新加坡", "London": "伦敦",
  "Paris": "巴黎", "New York": "纽约", "San Francisco": "旧金山", "Los Angeles": "洛杉矶",
  "Sydney": "悉尼", "Zurich": "苏黎世"
};

const COUNTRY_ZH = {
  CN: "中国", HK: "香港", TW: "台湾", MO: "澳门", JP: "日本", KR: "韩国",
  SG: "新加坡", US: "美国", GB: "英国", FR: "法国", DE: "德国", IT: "意大利",
  ES: "西班牙", CH: "瑞士", AU: "澳大利亚", CA: "加拿大", BR: "巴西", AR: "阿根廷"
};

export function maskIp(ip) {
  const raw = String(ip || "0.0.0.0").trim();
  if (raw.includes(".")) {
    const segs = raw.split(".");
    if (segs.length === 4) return `${segs[0]}.${segs[1]}.*.*`;
  }
  if (raw.includes(":")) {
    const segs = raw.split(":").filter(Boolean);
    if (segs.length >= 2) return `${segs[0]}:${segs[1]}:*:*`;
  }
  return "*.*.*.*";
}

export function getClientGeo(request) {
  const ipRaw =
    request.headers.get("CF-Connecting-IP") ||
    (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
    "127.0.0.1";
  const masked = maskIp(ipRaw);
  const cf = request.cf || {};
  const countryCode = String(cf.country || "").toUpperCase();
  const regionRaw = String(cf.region || "").trim();
  const cityRaw = String(cf.city || "").trim();

  const regionZh = REGION_ZH[regionRaw] || regionRaw;
  const cityZh = CITY_ZH[cityRaw] || cityRaw;
  const countryZh = COUNTRY_ZH[countryCode] || countryCode;

  let locLabel = "";
  if (countryCode === "CN") {
    if (regionZh && cityZh && regionZh !== cityZh) locLabel = `${regionZh}${cityZh}`;
    else locLabel = cityZh || regionZh || "中国";
  } else if (countryCode === "HK" || countryCode === "MO" || countryCode === "TW") {
    locLabel = countryZh;
  } else {
    const parts = [countryZh, cityZh].filter(Boolean);
    locLabel = parts.join(" ") || "未知地区";
  }

  return {
    ipRaw,
    ipMasked: masked,
    region: locLabel,
    ipDisplay: `${locLabel} ${masked}`.trim()
  };
}

export async function getIpHash(ipRaw, env) {
  return sha256Hex(`${ipRaw}|${env.SESSION_SECRET || "topo"}`);
}

/* --------------------------------------------------------------------------
   Lightweight D1 Rate Limiter
   -------------------------------------------------------------------------- */
export async function checkRateLimit(db, bucketKey, maxHits, windowMs) {
  const now = Date.now();
  const row = await db
    .prepare("SELECT hits, window_start FROM rate_limits WHERE bucket_key = ?")
    .bind(bucketKey)
    .first();

  if (!row || now - row.window_start > windowMs) {
    await db
      .prepare("INSERT INTO rate_limits (bucket_key, hits, window_start) VALUES (?, 1, ?) ON CONFLICT(bucket_key) DO UPDATE SET hits = 1, window_start = excluded.window_start")
      .bind(bucketKey, now)
      .run();
    return { ok: true, remaining: maxHits - 1 };
  }

  if (row.hits >= maxHits) {
    return { ok: false, retryAfterSec: Math.ceil((row.window_start + windowMs - now) / 1000) };
  }

  await db
    .prepare("UPDATE rate_limits SET hits = hits + 1 WHERE bucket_key = ?")
    .bind(bucketKey)
    .run();
  return { ok: true, remaining: maxHits - row.hits - 1 };
}

/* --------------------------------------------------------------------------
   Photo Retention & Community Governance Engine
   - Timed pins (1h / 6h / 12h / 24h): expire strictly at expires_at
   - Infinite pins ("infinite"):
       * If age >= 12h and likes == 0 -> expired_no_likes
       * If dislikes >= 3 and likes / (likes + dislikes) < 0.45 -> expired_votes
       * If age >= 12h and total >= 2 and likes / total < 0.55 -> expired_votes
   - CRITICAL: Deleting/expiring photo purges R2 binary ONLY; pin & comments stay!
   -------------------------------------------------------------------------- */
const TWELVE_HOURS_MS = 12 * 3600 * 1000;

export function computeDesiredPhotoStatus(pin, now = Date.now()) {
  if (!pin || pin.photo_status !== "active") return pin ? pin.photo_status : "expired_time";

  if (pin.retention_mode !== "infinite") {
    if (pin.expires_at && now >= Number(pin.expires_at)) {
      return "expired_time";
    }
    return "active";
  }

  // Infinite community-governed retention
  const age = now - Number(pin.created_at || 0);
  const likes = Number(pin.likes_count || 0);
  const dislikes = Number(pin.dislikes_count || 0);
  const total = likes + dislikes;

  if (dislikes >= 3 && total >= 3 && likes / total < 0.45) {
    return "expired_votes";
  }
  if (age >= TWELVE_HOURS_MS) {
    if (likes <= 0) return "expired_no_likes";
    if (total >= 2 && likes / total < 0.55) return "expired_votes";
  }
  return "active";
}

export async function purgePinPhotoMedia(env, pin, nextStatus) {
  const keys = [pin.photo_key, pin.thumb_key].filter(Boolean);
  await env.DB.prepare(
    "UPDATE pins SET photo_status = ?, photo_key = '', thumb_key = '', photo_size = 0 WHERE id = ?"
  )
    .bind(nextStatus, pin.id)
    .run();

  for (const k of keys) {
    try {
      await env.PHOTOS.delete(k);
    } catch {
      // Ignore already-deleted objects
    }
  }
  pin.photo_status = nextStatus;
  pin.photo_key = "";
  pin.thumb_key = "";
  pin.photo_size = 0;
}

export async function evaluatePinList(env, ctx, pins) {
  const now = Date.now();
  const tasks = [];
  for (const p of pins) {
    const nextStatus = computeDesiredPhotoStatus(p, now);
    if (nextStatus !== p.photo_status) {
      const oldPhotoKey = p.photo_key;
      const oldThumbKey = p.thumb_key;
      p.photo_status = nextStatus;
      p.photo_key = "";
      p.thumb_key = "";
      p.photo_size = 0;
      tasks.push(
        purgePinPhotoMedia(
          env,
          { id: p.id, photo_key: oldPhotoKey, thumb_key: oldThumbKey },
          nextStatus
        )
      );
    }
  }
  if (tasks.length) {
    const all = Promise.allSettled(tasks);
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(all);
    } else {
      await all;
    }
  }
  return pins;
}

export function serializePublicPin(p, myVote = 0, myBookmarked = false) {
  const active = p.photo_status === "active" && Boolean(p.photo_key);
  const likes = Number(p.likes_count || 0);
  const dislikes = Number(p.dislikes_count || 0);
  const total = likes + dislikes;
  return {
    id: p.id,
    authorName: p.author_name || null,
    authorIpDisplay: p.author_ip_display,
    lng: Number(p.lng),
    lat: Number(p.lat),
    placeLabel: p.place_label || "",
    caption: p.caption || "",
    photoStatus: p.photo_status,
    isTextOnly: p.photo_status === "text_only",
    photoUrl: active ? `/api/media/${encodeURIComponent(p.photo_key)}` : null,
    thumbUrl: active
      ? `/api/media/${encodeURIComponent(p.thumb_key || p.photo_key)}`
      : null,
    retentionMode: p.retention_mode,
    expiresAt: p.expires_at ? Number(p.expires_at) : null,
    likesCount: likes,
    dislikesCount: dislikes,
    approvalRatio: total > 0 ? Math.round((likes / total) * 100) : null,
    bookmarksCount: Number(p.bookmarks_count || 0),
    commentsCount: Number(p.comments_count || 0),
    createdAt: Number(p.created_at),
    myVote: Number(myVote || 0),
    myBookmarked: Boolean(myBookmarked)
  };
}
