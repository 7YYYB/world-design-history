import { json, buildCookie } from "../_lib/utils.js";

export async function onRequestPost(context) {
  const cookie = buildCookie("topo_uid", "", 0, context.request);
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
