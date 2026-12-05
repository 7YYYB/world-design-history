import { json, getSessionUser, isAdminSession, getClientGeo } from "../_lib/utils.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  const user = await getSessionUser(request, env);
  const isAdmin = await isAdminSession(request, env);
  const geo = getClientGeo(request);
  const cf = request.cf || {};
  const lat = parseFloat(cf.latitude);
  const lng = parseFloat(cf.longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (Math.abs(lat) > 0.01 || Math.abs(lng) > 0.01);
  return json({
    user,
    isAdmin,
    ipDisplay: geo.ipDisplay,
    geo: hasCoords ? { lat, lng, region: geo.region || "" } : { lat: null, lng: null, region: geo.region || "" }
  });
}
