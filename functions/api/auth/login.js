import {
  json,
  hashPassword,
  timingSafeEqual,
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

  const rl = await checkRateLimit(env.DB, `login:${ipHash}`, 16, 15 * 60 * 1000);
  if (!rl.ok) {
    return json({ error: "尝试次数过多，请稍后再试" }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求格式错误" }, 400);
  }

  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!username || !password) {
    return json({ error: "请输入用户名和密码" }, 400);
  }

  const row = await env.DB.prepare(
    "SELECT id, username, password_hash, password_salt FROM users WHERE username_lower = ?"
  )
    .bind(username.toLowerCase())
    .first();

  if (!row) {
    return json({ error: "用户名或密码错误" }, 401);
  }

  const check = await hashPassword(password, row.password_salt);
  if (!timingSafeEqual(check.hash, row.password_hash)) {
    return json({ error: "用户名或密码错误" }, 401);
  }

  const token = await createSignedToken(
    env.SESSION_SECRET,
    { uid: row.id, uname: row.username },
    30 * 86400
  );
  const cookie = buildCookie("topo_uid", token, 30 * 86400, request);

  return json(
    { user: { id: row.id, username: row.username }, ipDisplay: geo.ipDisplay },
    200,
    { "Set-Cookie": cookie }
  );
}
