import { json, buildCookie } from "../_lib/utils.js";

export async function onRequestPost(context) {
  const cookie = buildCookie("topo_op", "", 0, context.request);
  return json({ ok: true, isAdmin: false }, 200, { "Set-Cookie": cookie });
}
