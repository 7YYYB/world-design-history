import {
  json,
  randomId,
  getSessionUser,
  getClientGeo,
  getIpHash,
  checkRateLimit
} from "../../_lib/utils.js";

export async function onRequestPost(context) {
  const { request, env, params } = context;
  const pinId = String(params.id || "").trim();
  if (!pinId) return json({ error: "缺少坐标编号" }, 400);

  const pin = await env.DB.prepare("SELECT id FROM pins WHERE id = ?").bind(pinId).first();
  if (!pin) return json({ error: "该坐标记录不存在" }, 404);

  const user = await getSessionUser(request, env);
  const geo = getClientGeo(request);
  const ipHash = await getIpHash(geo.ipRaw, env);

  const rl = await checkRateLimit(env.DB, `cmt:${ipHash}`, 10, 5 * 60 * 1000);
  if (!rl.ok) return json({ error: "评论过于频繁，请稍后再试" }, 429);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求格式错误" }, 400);
  }

  const text = String(body.body || "").trim();
  if (!text) return json({ error: "评论内容不能为空" }, 400);
  if (text.length > 260) return json({ error: "单条评论不超过 260 字" }, 400);

  // Strict user rule: unregistered guests CANNOT supply custom nicknames; display IP + region ONLY!
  const userId = user ? user.id : null;
  const authorName = user ? user.username : null;
  const commentId = randomId(12);
  const now = Date.now();

  await env.DB.prepare(
    "INSERT INTO comments (id, pin_id, user_id, author_name, ip_raw, ip_display, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(commentId, pinId, userId, authorName, geo.ipRaw, geo.ipDisplay, text, now)
    .run();

  await env.DB.prepare(
    "UPDATE pins SET comments_count = (SELECT COUNT(*) FROM comments WHERE pin_id = ?) WHERE id = ?"
  )
    .bind(pinId, pinId)
    .run();

  return json(
    {
      comment: {
        id: commentId,
        authorName,
        ipDisplay: geo.ipDisplay,
        body: text,
        createdAt: now
      }
    },
    201
  );
}
