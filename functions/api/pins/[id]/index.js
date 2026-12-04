import {
  json,
  getSessionUser,
  getClientGeo,
  getIpHash,
  evaluatePinList,
  serializePublicPin
} from "../../_lib/utils.js";

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const id = String(params.id || "").trim();
  if (!id) return json({ error: "缺少坐标编号" }, 400);

  const pin = await env.DB.prepare("SELECT * FROM pins WHERE id = ?").bind(id).first();
  if (!pin) return json({ error: "该坐标记录不存在或已被彻底删除" }, 404);

  await evaluatePinList(env, context, [pin]);

  const user = await getSessionUser(request, env);
  const geo = getClientGeo(request);
  const ipHash = await getIpHash(geo.ipRaw, env);
  const voterKey = user ? `u:${user.id}` : `ip:${ipHash}`;

  const myVoteRow = await env.DB.prepare(
    "SELECT vote, bookmarked FROM pin_votes WHERE pin_id = ? AND voter_key = ?"
  )
    .bind(id, voterKey)
    .first();

  const commentsRes = await env.DB.prepare(
    "SELECT id, user_id, author_name, ip_display, body, created_at FROM comments WHERE pin_id = ? ORDER BY created_at ASC LIMIT 200"
  )
    .bind(id)
    .all();

  const comments = (commentsRes.results || []).map((c) => ({
    id: c.id,
    authorName: c.author_name || null,
    ipDisplay: c.ip_display,
    body: c.body,
    createdAt: Number(c.created_at)
  }));

  return json({
    pin: serializePublicPin(
      pin,
      myVoteRow ? myVoteRow.vote : 0,
      myVoteRow ? Boolean(myVoteRow.bookmarked) : false
    ),
    comments
  });
}
