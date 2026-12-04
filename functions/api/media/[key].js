export async function onRequestGet(context) {
  const { env, params } = context;
  const key = decodeURIComponent(String(params.key || "")).trim();
  // Strict filename whitelist to prevent arbitrary R2 key probing
  if (!/^[ptf]_[a-z0-9]{6,16}\.(webp|jpg|png)$/.test(key)) {
    return new Response("Not Found", { status: 404 });
  }

  const obj = await env.PHOTOS.get(key);
  if (!obj) {
    return new Response("Gone", { status: 404 });
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "image/webp");
  headers.set("Cache-Control", "public, max-age=86400, immutable");
  headers.set("ETag", obj.httpEtag);

  return new Response(obj.body, { status: 200, headers });
}
