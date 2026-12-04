import {
  json,
  randomId,
  getSessionUser,
  getClientGeo,
  getIpHash,
  checkRateLimit
} from "../_lib/utils.js";

const MAX_PHOTO_BYTES = 1024 * 1024; // 1 MB
const ALLOWED_MIME = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png"
};

function serializeFeedback(row) {
  return {
    id: row.id,
    authorName: row.author_name || null,
    ipDisplay: row.ip_display,
    body: row.body || "",
    photoUrl: row.photo_key ? `/api/media/${encodeURIComponent(row.photo_key)}` : null,
    createdAt: Number(row.created_at)
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const user = await getSessionUser(request, env);
  const geo = getClientGeo(request);

  const res = await env.DB.prepare(
    `SELECT id, user_id, author_name, ip_display, body, photo_key, created_at
     FROM feedback
     ORDER BY created_at DESC
     LIMIT 50`
  ).all();

  // Reverse so oldest is at top and newest is at bottom (Minecraft chat order)
  const rows = (res.results || []).reverse();

  return json({
    user: user ? { id: user.id, username: user.username } : null,
    ipDisplay: geo.ipDisplay,
    messages: rows.map(serializeFeedback)
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const user = await getSessionUser(request, env);
  const geo = getClientGeo(request);
  const ipHash = await getIpHash(geo.ipRaw, env);

  // Strict rate limit: max 2 feedback messages per minute per IP
  const rl = await checkRateLimit(env.DB, `fb:${ipHash}`, 2, 60 * 1000);
  if (!rl.ok) {
    return json(
      {
        error: `发送太频繁，每分钟最多 2 条意见（约 ${rl.retryAfterSec || 10} 秒后可继续）`,
        retryAfterSec: rl.retryAfterSec || 10
      },
      429
    );
  }

  let bodyText = "";
  let photoFile = null;
  const contentType = String(request.headers.get("Content-Type") || "").toLowerCase();

  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      bodyText = String(form.get("body") || "").trim();
      const maybePhoto = form.get("photo");
      if (maybePhoto && typeof maybePhoto === "object" && typeof maybePhoto.arrayBuffer === "function" && maybePhoto.size > 0) {
        photoFile = maybePhoto;
      }
    } else {
      const payload = await request.json();
      bodyText = String(payload && payload.body ? payload.body : "").trim();
    }
  } catch {
    return json({ error: "提交数据格式无效" }, 400);
  }

  if (bodyText.length > 500) {
    return json({ error: "单条意见请控制在 500 字以内" }, 400);
  }
  if (!bodyText && !photoFile) {
    return json({ error: "请输入意见内容或附带修改截图" }, 400);
  }

  let photoKey = "";
  let photoSize = 0;

  if (photoFile) {
    if (!user) {
      return json({ error: "请先登录账号后再附带图片意见" }, 401);
    }
    const mime = String(photoFile.type || "").toLowerCase();
    const ext = ALLOWED_MIME[mime];
    if (!ext) {
      return json({ error: "仅支持 WebP / JPG / PNG 格式图片" }, 400);
    }
    if (photoFile.size > MAX_PHOTO_BYTES) {
      return json({ error: "图片大小超过 1 MB 上限，请重新选择" }, 413);
    }

    const buf = await photoFile.arrayBuffer();
    photoKey = `f_${randomId(10)}.${ext}`;
    photoSize = buf.byteLength;
    await env.PHOTOS.put(photoKey, buf, {
      httpMetadata: {
        contentType: mime,
        cacheControl: "public, max-age=86400, immutable"
      }
    });
  }

  const id = randomId(10);
  const now = Date.now();

  await env.DB.prepare(
    `INSERT INTO feedback (id, user_id, author_name, ip_raw, ip_display, body, photo_key, photo_size, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      user ? user.id : null,
      user ? user.username : null,
      geo.ipRaw,
      geo.ipDisplay,
      bodyText,
      photoKey,
      photoSize,
      now
    )
    .run();

  return json(
    {
      ok: true,
      message: serializeFeedback({
        id,
        author_name: user ? user.username : null,
        ip_display: geo.ipDisplay,
        body: bodyText,
        photo_key: photoKey,
        created_at: now
      })
    },
    201
  );
}
