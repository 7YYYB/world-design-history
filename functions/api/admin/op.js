import {
  json,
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

  // Strict brute-force rate limit for /op authentication
  const rl = await checkRateLimit(env.DB, `op:${ipHash}`, 8, 15 * 60 * 1000);
  if (!rl.ok) {
    return json({ error: "口令尝试次数过多，请 15 分钟后再试" }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求格式错误" }, 400);
  }

  const code = String(body.code || "").trim();
  const expected = String(env.ADMIN_OP_CODE || "");
  if (!expected || !code || !timingSafeEqual(code, expected)) {
    return json({ error: "管理员口令错误" }, 401);
  }

  const token = await createSignedToken(env.SESSION_SECRET, { op: true }, 12 * 3600);
  const cookie = buildCookie("topo_op", token, 12 * 3600, request);

  return json({ ok: true, isAdmin: true }, 200, { "Set-Cookie": cookie });
}
