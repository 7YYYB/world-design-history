import {
  json,
  isAdminSession,
  evaluatePinList
} from "../_lib/utils.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  const isAdmin = await isAdminSession(request, env);
  if (!isAdmin) {
    return json({ error: "需要管理员权限 (/op)" }, 401);
  }

  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim().toLowerCase();
  const status = String(url.searchParams.get("status") || "all");
  const sort = String(url.searchParams.get("sort") || "newest");

  // Load recent pins & evaluate live expirations
  const pinsRes = await env.DB.prepare("SELECT * FROM pins ORDER BY created_at DESC LIMIT 300").all();
  const allPins = pinsRes.results || [];
  await evaluatePinList(env, context, allPins);

  const commentsRes = await env.DB.prepare(
    `SELECT c.*, p.place_label, p.caption AS pin_caption, p.photo_status AS pin_photo_status
     FROM comments c
     LEFT JOIN pins p ON p.id = c.pin_id
     ORDER BY c.created_at DESC
     LIMIT 400`
  ).all();
  const allComments = commentsRes.results || [];

  const feedbackRes = await env.DB.prepare(
    `SELECT * FROM feedback ORDER BY created_at DESC LIMIT 300`
  ).all();
  const allFeedback = feedbackRes.results || [];

  const usersCountRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM users").first();
  const activeCount = allPins.filter((p) => p.photo_status === "active").length;
  const expiredCount = allPins.length - activeCount;
  const pinBytes = allPins.reduce((acc, p) => acc + Number(p.photo_size || 0), 0);
  const fbBytes = allFeedback.reduce((acc, f) => acc + Number(f.photo_size || 0), 0);
  const totalBytes = pinBytes + fbBytes;

  let filteredPins = allPins.filter((p) => {
    if (status === "active" && p.photo_status !== "active") return false;
    if (status === "expired" && p.photo_status === "active") return false;
    if (status === "flagged" && Number(p.dislikes_count || 0) < 1) return false;
    if (q) {
      const hay = [
        p.id,
        p.author_name,
        p.author_ip_raw,
        p.author_ip_display,
        p.place_label,
        p.caption
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sort === "dislikes") {
    filteredPins.sort((a, b) => Number(b.dislikes_count) - Number(a.dislikes_count));
  } else if (sort === "likes") {
    filteredPins.sort((a, b) => Number(b.likes_count) - Number(a.likes_count));
  } else if (sort === "comments") {
    filteredPins.sort((a, b) => Number(b.comments_count) - Number(a.comments_count));
  }

  const filteredComments = allComments.filter((c) => {
    if (!q) return true;
    const hay = [
      c.id,
      c.pin_id,
      c.author_name || "",
      c.ip_raw,
      c.ip_display,
      c.body,
      c.place_label || ""
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  const filteredFeedback = allFeedback.filter((f) => {
    if (!q) return true;
    const hay = [
      f.id,
      f.author_name || "",
      f.ip_raw,
      f.ip_display,
      f.body || ""
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  return json({
    stats: {
      totalPins: allPins.length,
      activePhotos: activeCount,
      expiredPhotos: expiredCount,
      totalComments: allComments.length,
      totalFeedback: allFeedback.length,
      totalUsers: Number((usersCountRow && usersCountRow.cnt) || 0),
      totalBytes
    },
    pins: filteredPins.map((p) => ({
      id: p.id,
      authorName: p.author_name,
      authorIpRaw: p.author_ip_raw,
      authorIpDisplay: p.author_ip_display,
      lng: Number(p.lng),
      lat: Number(p.lat),
      placeLabel: p.place_label || "",
      caption: p.caption || "",
      photoStatus: p.photo_status,
      photoUrl: p.photo_status === "active" && p.photo_key ? `/api/media/${encodeURIComponent(p.photo_key)}` : null,
      thumbUrl: p.photo_status === "active" && (p.thumb_key || p.photo_key)
        ? `/api/media/${encodeURIComponent(p.thumb_key || p.photo_key)}`
        : null,
      photoSize: Number(p.photo_size || 0),
      retentionMode: p.retention_mode,
      expiresAt: p.expires_at ? Number(p.expires_at) : null,
      likesCount: Number(p.likes_count || 0),
      dislikesCount: Number(p.dislikes_count || 0),
      bookmarksCount: Number(p.bookmarks_count || 0),
      commentsCount: Number(p.comments_count || 0),
      createdAt: Number(p.created_at)
    })),
    comments: filteredComments.map((c) => ({
      id: c.id,
      pinId: c.pin_id,
      placeLabel: c.place_label || "",
      pinCaption: c.pin_caption || "",
      authorName: c.author_name || null,
      ipRaw: c.ip_raw,
      ipDisplay: c.ip_display,
      body: c.body,
      createdAt: Number(c.created_at)
    })),
    feedback: filteredFeedback.map((f) => ({
      id: f.id,
      authorName: f.author_name || null,
      ipRaw: f.ip_raw,
      ipDisplay: f.ip_display,
      body: f.body || "",
      photoUrl: f.photo_key ? `/api/media/${encodeURIComponent(f.photo_key)}` : null,
      photoSize: Number(f.photo_size || 0),
      createdAt: Number(f.created_at)
    }))
  });
}
