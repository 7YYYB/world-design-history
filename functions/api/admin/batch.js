import {
  json,
  isAdminSession,
  computeDesiredPhotoStatus,
  purgePinPhotoMedia
} from "../_lib/utils.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  const isAdmin = await isAdminSession(request, env);
  if (!isAdmin) {
    return json({ error: "需要管理员权限 (/op)" }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求格式错误" }, 400);
  }

  const action = String(body.action || "");
  const ids = Array.isArray(body.ids)
    ? body.ids.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 100)
    : [];

  if (action === "delete_photos_keep_comments") {
    let affected = 0;
    for (const id of ids) {
      const pin = await env.DB.prepare("SELECT * FROM pins WHERE id = ?").bind(id).first();
      if (!pin) continue;
      await purgePinPhotoMedia(env, pin, "removed_admin");
      affected += 1;
    }
    return json({ ok: true, affected });
  }

  if (action === "delete_pins_hard") {
    let affected = 0;
    for (const id of ids) {
      const pin = await env.DB.prepare("SELECT * FROM pins WHERE id = ?").bind(id).first();
      if (!pin) continue;
      const keys = [pin.photo_key, pin.thumb_key].filter(Boolean);
      for (const k of keys) {
        try { await env.PHOTOS.delete(k); } catch {}
      }
      await env.DB.prepare("DELETE FROM comments WHERE pin_id = ?").bind(id).run();
      await env.DB.prepare("DELETE FROM pin_votes WHERE pin_id = ?").bind(id).run();
      await env.DB.prepare("DELETE FROM pins WHERE id = ?").bind(id).run();
      affected += 1;
    }
    return json({ ok: true, affected });
  }

  if (action === "delete_comments") {
    let affected = 0;
    const touchedPins = new Set();
    for (const cid of ids) {
      const c = await env.DB.prepare("SELECT pin_id FROM comments WHERE id = ?").bind(cid).first();
      if (!c) continue;
      await env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(cid).run();
      touchedPins.add(c.pin_id);
      affected += 1;
    }
    for (const pid of touchedPins) {
      await env.DB.prepare(
        "UPDATE pins SET comments_count = (SELECT COUNT(*) FROM comments WHERE pin_id = ?) WHERE id = ?"
      )
        .bind(pid, pid)
        .run();
    }
    return json({ ok: true, affected });
  }

  if (action === "delete_feedback") {
    let affected = 0;
    for (const fid of ids) {
      const fb = await env.DB.prepare("SELECT photo_key FROM feedback WHERE id = ?").bind(fid).first();
      if (!fb) continue;
      if (fb.photo_key) {
        try { await env.PHOTOS.delete(fb.photo_key); } catch {}
      }
      await env.DB.prepare("DELETE FROM feedback WHERE id = ?").bind(fid).run();
      affected += 1;
    }
    return json({ ok: true, affected });
  }

  if (action === "purge_expired_r2") {
    const res = await env.DB.prepare("SELECT * FROM pins WHERE photo_status = 'active'").all();
    const rows = res.results || [];
    const now = Date.now();
    let purged = 0;
    for (const p of rows) {
      const next = computeDesiredPhotoStatus(p, now);
      if (next !== "active") {
        await purgePinPhotoMedia(env, p, next);
        purged += 1;
      }
    }
    return json({ ok: true, purged });
  }

  return json({ error: "不支持的批量操作" }, 400);
}
