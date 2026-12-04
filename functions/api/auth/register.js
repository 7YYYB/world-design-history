import {
  json,
  randomId,
  hashPassword,
  createSignedToken,
  buildCookie,
  getClientGeo,
  getIpHash,
  checkRateLimit
} from "../_lib/utils.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  const geo = getClientGeo(request);
  const ipHash = await getIpHash(geo.ipRaw, env);

  // Anti-burst rate limit
  const rl = await checkRateLimit(env.DB, `reg:${ipHash}`, 8, 15 * 60 * 1000);
  if (!rl.ok) {
    return json({ error: "操作过于频繁，请稍后再试" }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求格式错误" }, 400);
  }

  const username = String(body.username || "").trim();
  const password = String(body.password || "");

  if (username.length < 2 || username.length > 20) {
    return json({ error: "用户名长度需为 2 到 20 个字符" }, 400);
  }
  if (!/^[\u4e00-\u9fa5A-Za-z0-9_\-.]+$/.test(username)) {
    return json({ error: "用户名仅支持中英文、数字及下划线" }, 400);
  }
  if (password.length < 6 || password.length > 64) {
    return json({ error: "密码长度需为 6 到 64 位" }, 400);
  }

  // Strictly enforce max 2 accounts per IP
  const ipCountRow = await env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM users WHERE register_ip_hash = ?"
  )
    .bind(ipHash)
    .first();
  if (ipCountRow && Number(ipCountRow.cnt) >= 2) {
    return json({ error: "当前网络最多仅可注册 2 个账号，请直接登录已有账号" }, 403);
  }

  const usernameLower = username.toLowerCase();
  const exists = await env.DB.prepare("SELECT id FROM users WHERE username_lower = ?")
    .bind(usernameLower)
    .first();
  if (exists) {
    return json({ error: "该用户名已被占用，请换一个" }, 409);
  }

  const { hash, salt } = await hashPassword(password);
  const id = randomId(12);
  const now = Date.now();

  await env.DB.prepare(
    "INSERT INTO users (id, username, username_lower, password_hash, password_salt, register_ip_hash, register_ip_raw, register_region, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(id, username, usernameLower, hash, salt, ipHash, geo.ipRaw, geo.region, now)
    .run();

  const token = await createSignedToken(env.SESSION_SECRET, { uid: id, uname: username }, 30 * 86400);
  const cookie = buildCookie("topo_uid", token, 30 * 86400, request);

  return json(
    { user: { id, username }, ipDisplay: geo.ipDisplay },
    201,
    { "Set-Cookie": cookie }
  );
}
