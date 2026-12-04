import {
  json,
  getSessionUser,
  getClientGeo,
  getIpHash,
  checkRateLimit,
  evaluatePinList,
  serializePublicPin
} from "../../_lib/utils.js";

export async function onRequestPost(context) {
  const { request, env, params } = context;
  const id = String(params.id || "").trim();
  if (!id) return json({ error: "缺少坐标编号" }, 400);

  const user = await getSessionUser(request, env);
  const geo = getClientGeo(request);
  const ipHash = await getIpHash(geo.ipRaw, env);
  const voterKey = user ? `u:${user.id}` : `ip:${ipHash}`;

  const rl = await checkRateLimit(env.DB, `vote:${ipHash}`, 45, 5 * 60 * 1000);
  if (!rl.ok) return json({ error: "操作过于频繁，请稍后再试" }, 429);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求格式错误" }, 400);
  }
  const action = String(body.action || "");
  if (!["like", "dislike", "bookmark"].includes(action)) {
    return json({ error: "无效的操作类型" }, 400);
  }

  const pin = await env.DB.prepare("SELECT * FROM pins WHERE id = ?").bind(id).first();
  if (!pin) return json({ error: "记录不存在" }, 404);

  const cur = await env.DB.prepare(
    "SELECT vote, bookmarked FROM pin_votes WHERE pin_id = ? AND voter_key = ?"
  )
    .bind(id, voterKey)
    .first();

  let nextVote = cur ? Number(cur.vote || 0) : 0;
  let nextBookmarked = cur ? Number(cur.bookmarked || 0) : 0;

  if (action === "like") {
    nextVote = nextVote === 1 ? 0 : 1;
  } else if (action === "dislike") {
    nextVote = nextVote === -1 ? 0 : -1;
  } else if (action === "bookmark") {
    nextBookmarked = nextBookmarked === 1 ? 0 : 1;
  }

  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO pin_votes (pin_id, voter_key, vote, bookmarked, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(pin_id, voter_key) DO UPDATE SET
       vote = excluded.vote,
       bookmarked = excluded.bookmarked,
       updated_at = excluded.updated_at`
  )
    .bind(id, voterKey, nextVote, nextBookmarked, now)
    .run();

  // Recompute exact totals from pin_votes so concurrent clicks stay 100% consistent
  const agg = await env.DB.prepare(
    `SELECT
       SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END) AS likes,
       SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END) AS dislikes,
       SUM(CASE WHEN bookmarked = 1 THEN 1 ELSE 0 END) AS bookmarks
     FROM pin_votes WHERE pin_id = ?`
  )
    .bind(id)
    .first();

  const likes = Number((agg && agg.likes) || 0);
  const dislikes = Number((agg && agg.dislikes) || 0);
  const bookmarks = Number((agg && agg.bookmarks) || 0);

  await env.DB.prepare(
    "UPDATE pins SET likes_count = ?, dislikes_count = ?, bookmarks_count = ? WHERE id = ?"
  )
    .bind(likes, dislikes, bookmarks, id)
    .run();

  pin.likes_count = likes;
  pin.dislikes_count = dislikes;
  pin.bookmarks_count = bookmarks;

  // Immediately evaluate community retention ratio after every vote
  await evaluatePinList(env, context, [pin]);

  return json({
    pin: serializePublicPin(pin, nextVote, Boolean(nextBookmarked))
  });
}
