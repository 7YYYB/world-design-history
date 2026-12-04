import { json, getSessionUser, isAdminSession, getClientGeo } from "../_lib/utils.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  const user = await getSessionUser(request, env);
  const isAdmin = await isAdminSession(request, env);
  const geo = getClientGeo(request);
  return json({
    user,
    isAdmin,
    ipDisplay: geo.ipDisplay
  });
}
