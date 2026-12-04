import {
  json,
  randomId,
  getSessionUser,
  getClientGeo,
  getIpHash,
  checkRateLimit,
  evaluatePinList,
  serializePublicPin
} from "../_lib/utils.js";

const RETENTION_MS = {
  "1h": 1 * 3600 * 1000,
  "6h": 6 * 3600 * 1000,
  "12h": 12 * 3600 * 1000,
  "24h": 24 * 3600 * 1000
};

const MAX_PHOTO_BYTES = 1048576; // 1 MB strict cap
const MAX_THUMB_BYTES = 204800; // 200 KB thumb cap
const ALLOWED_MIME = new Set(["image/webp", "image/jpeg", "image/png"]);

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const minLng = Number(url.searchParams.get("minLng"));
  const maxLng = Number(url.searchParams.get("maxLng"));
  const minLat = Number(url.searchParams.get("minLat"));
  const maxLat = Number(url.searchParams.get("maxLat"));
  const limit = Math.max(1, Math.min(80, Number(url.searchParams.get("limit")) || 50));

  let rows;
  if (
    Number.isFinite(minLng) &&
    Number.isFinite(maxLng) &&
    Number.isFinite(minLat) &&
    Number.isFinite(maxLat)
  ) {
    const res = await env.DB.prepare(
      "SELECT * FROM pins WHERE lat >= ? AND lat <= ? AND lng >= ? AND lng <= ? ORDER BY created_at DESC LIMIT ?"
    )
      .bind(minLat, maxLat, minLng, maxLng, limit)
      .all();
    rows = res.results || [];
  } else {
    const res = await env.DB.prepare("SELECT * FROM pins ORDER BY created_at DESC LIMIT ?")
      .bind(limit)
      .all();
    rows = res.results || [];
  }

  await evaluatePinList(env, context, rows);

  // Keep active photo pins, text-only coordinate notes, and expired pins that have comments
  const visible = rows.filter(
    (p) =>
      p.photo_status === "active" ||
      p.photo_status === "text_only" ||
      Number(p.comments_count || 0) > 0
  );

  return json({
    pins: visible.map((p) => serializePublicPin(p))
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const user = await getSessionUser(request, env);
  const geo = getClientGeo(request);
  const ipHash = await getIpHash(geo.ipRaw, env);

  const rlKey = user ? `pin:u:${user.id}` : `pin:ip:${ipHash}`;
  const rl = await checkRateLimit(env.DB, rlKey, 10, 10 * 60 * 1000);
  if (!rl.ok) {
    return json({ error: "发布过于频繁，请稍后再试" }, 429);
  }

  const ct = String(request.headers.get("Content-Type") || "").toLowerCase();
  let photoFile = null;
  let thumbFile = null;
  let lng = NaN;
  let lat = NaN;
  let placeLabel = "";
  let caption = "";
  let retentionRaw = "24h";

  if (ct.includes("application/json")) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "请求格式错误" }, 400);
    }
    lng = Number(body.lng);
    lat = Number(body.lat);
    placeLabel = String(body.placeLabel || "").trim().slice(0, 64);
    caption = String(body.caption || "").trim().slice(0, 260);
    retentionRaw = String(body.retentionMode || "24h").trim();
  } else {
    let form;
    try {
      form = await request.formData();
    } catch {
      return json({ error: "请求格式错误" }, 400);
    }
    const maybePhoto = form.get("photo");
    if (maybePhoto && typeof maybePhoto.arrayBuffer === "function" && maybePhoto.size > 0) {
      photoFile = maybePhoto;
    }
    const maybeThumb = form.get("thumb");
    if (maybeThumb && typeof maybeThumb.arrayBuffer === "function" && maybeThumb.size > 0) {
      thumbFile = maybeThumb;
    }
    lng = Number(form.get("lng"));
    lat = Number(form.get("lat"));
    placeLabel = String(form.get("placeLabel") || "").trim().slice(0, 64);
    caption = String(form.get("caption") || "").trim().slice(0, 260);
    retentionRaw = String(form.get("retentionMode") || "24h").trim();
  }

  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return json({ error: "无效的地理坐标" }, 400);
  }

  const hasPhoto = Boolean(photoFile);
  if (!hasPhoto && !caption) {
    return json({ error: "请输入留言内容，或添加一张照片" }, 400);
  }

  // Rule: attaching a photo requires login; text-only coordinate notes work both logged-in & guest (IP-only)!
  if (hasPhoto && !user) {
    return json({ error: "上传照片需要先登录账号" }, 401);
  }

  const id = randomId(8);
  let photoKey = "";
  let thumbKey = "";
  let photoSize = 0;
  let photoStatus = "text_only";
  let retentionMode = "permanent";
  let expiresAt = null;
  const now = Date.now();

  if (hasPhoto) {
    const mime = String(photoFile.type || "image/webp").toLowerCase();
    if (!ALLOWED_MIME.has(mime)) {
      return json({ error: "仅支持 WebP / JPEG / PNG 图片格式" }, 400);
    }
    const photoBuf = await photoFile.arrayBuffer();
    if (!photoBuf.byteLength || photoBuf.byteLength > MAX_PHOTO_BYTES) {
      return json({ error: "图片大小不可超过 1 MB" }, 413);
    }

    const ext = mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : "webp";
    photoKey = `p_${id}.${ext}`;
    photoSize = photoBuf.byteLength;
    await env.PHOTOS.put(photoKey, photoBuf, {
      httpMetadata: { contentType: mime }
    });

    if (thumbFile) {
      const thumbMime = String(thumbFile.type || "image/webp").toLowerCase();
      const thumbBuf = await thumbFile.arrayBuffer();
      if (ALLOWED_MIME.has(thumbMime) && thumbBuf.byteLength > 0 && thumbBuf.byteLength <= MAX_THUMB_BYTES) {
        thumbKey = `t_${id}.webp`;
        await env.PHOTOS.put(thumbKey, thumbBuf, {
          httpMetadata: { contentType: thumbMime }
        });
      }
    }

    photoStatus = "active";
    retentionMode =
      retentionRaw === "infinite" || RETENTION_MS[retentionRaw] ? retentionRaw : "24h";
    expiresAt = retentionMode === "infinite" ? null : now + RETENTION_MS[retentionMode];
  }

  await env.DB.prepare(
    `INSERT INTO pins (
      id, user_id, author_name, author_ip_raw, author_ip_display,
      lng, lat, place_label, caption, photo_key, thumb_key, photo_size,
      photo_status, retention_mode, expires_at,
      likes_count, dislikes_count, bookmarks_count, comments_count, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?)`
  )
    .bind(
      id,
      user ? user.id : "",
      user ? user.username : "",
      geo.ipRaw,
      geo.ipDisplay,
      lng,
      lat,
      placeLabel,
      caption,
      photoKey,
      thumbKey,
      photoSize,
      photoStatus,
      retentionMode,
      expiresAt,
      now
    )
    .run();

  const created = await env.DB.prepare("SELECT * FROM pins WHERE id = ?").bind(id).first();
  return json(
    {
      pin: serializePublicPin(created, 0, false),
      shareUrl: `https://qilulu.com/map/?pin=${id}`
    },
    201
  );
}
