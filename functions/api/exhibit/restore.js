// Cloudflare Pages Function: /api/exhibit/restore
// Semantic AI pigment restoration proxy for ancient murals & grotto reliefs.
// Supports OpenAI-compatible /images/edits (gpt-image-1 / chatgpt2api),
// Google Gemini native image editing (:generateContent), and OpenAI /chat/completions image bridges.

import { json, getClientGeo, getIpHash, checkRateLimit as d1RateLimit } from "../_lib/utils.js";

export const DEFAULT_PROMPTS = {
  paint: `你是一位精通中国古代壁画（唐、宋、元代寺观与石窟壁画）的文物数字化色彩复原专家。请对输入的古壁画照片进行「原真性色彩复原上色」，严格遵守以下规则：

1. 【绝对锁定原图结构】100% 保留原图画幅比例、构图边界、每个人物的面部五官、眼神、姿态、手势、衣纹墨线、头光、仪仗与背景建筑布局。严禁增删元素、严禁改变人物长相或重排构图。
2. 【按语义内容精准复原矿物颜料】不要做全图统一滤镜染色，必须先理解画面中不同区域的内容，再分别还原其历史原色：
   - 人物面部与手部：柔和温润的传统淡赭肉色，精准保留原有的墨线眉眼与胡须；
   - 服饰、冠冕、飘带、仪仗：根据残存色痕与主次层次，分别复原石青、石绿、朱砂、银朱、赭石、藤黄、铅白等中国传统矿物颜料；
   - 头光、宝冠、法器与祥云：还原典雅的泥金/贴金色泽与温润云气过渡；
   - 勾勒线条：清晰保留炭黑墨线轮廓，不被颜料糊掉。
3. 【去除年代褪色与灰雾，保留古画质感】有效去除年代氧化导致的发黄、发灰、褪色与雾蒙感，使色彩饱满通透、层次分明；但必须保留传统矿彩哑光颗粒感与壁画底质韵味，严禁变成现代数码插画、3D 渲染或塑料高光风格。
4. 【输出要求】直接输出完整无边框、无文字水印的复原后整幅壁画，构图与长宽比与输入图完全一致。`,

  relief: `你是一位精通中国北朝至唐宋石窟造像（如巩义石窟、敦煌、龙门、云冈）的文物数字化彩绘复原专家。请对输入的石窟浮雕/造像照片进行「历史彩绘原真复原」，严格遵守以下规则：

1. 【绝对锁定雕刻几何与光影】100% 保留原图石刻轮廓、造像面容、发髻、合掌手势、背光拱龛、莲花座瓣、枝叶雕刻以及原有的立体凹凸浮雕结构与自然阴影关系。严禁改动雕刻造型或磨平凿痕。
2. 【按造像部位复原历史矿物敷彩】根据石窟造像的真实部位语义与残存颜料痕迹分别上色：
   - 造像面庞与颈手：素雅温润的淡肉粉/象牙石彩，眉眼唇线清雅克制；
   - 莲瓣、莲叶与莲心：还原淡紫/粉红莲瓣、青绿/石绿莲叶以及温润贴金莲心；
   - 背光火焰纹、拱龛与服饰：按残存彩迹复原石青、石绿、朱砂、赭红与淡金点缀；
   - 石质基底与深凹龛壁：保留自然风化石材的深浅层次与雕刻立体阴影，避免平涂。
3. 【质感要求】呈现真实矿彩附着于石刻表面的哑光温润质感，既有色彩重焕生机的明丽，又保留千年石刻的立体肌理；严禁做成现代塑料模型、光滑陶瓷或过度艳俗的荧光色。
4. 【输出要求】直接输出完整无裁剪、无水印的复原后石窟图像，与输入图构图和长宽比完全一致。`
};

const ipRateBucket = new Map();
const MAX_PER_HOUR = 8;

function checkRateLimit(ipKey) {
  const now = Date.now();
  const windowMs = 3600_000;
  const list = (ipRateBucket.get(ipKey) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= MAX_PER_HOUR) return false;
  list.push(now);
  ipRateBucket.set(ipKey, list);
  if (ipRateBucket.size > 500) {
    for (const [k, v] of ipRateBucket.entries()) {
      if (!v.length || now - v[v.length - 1] > windowMs) ipRateBucket.delete(k);
    }
  }
  return true;
}

function isSafePublicHttpsUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "::1" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function detectProtocol(endpoint, model, explicit) {
  if (explicit && explicit !== "auto") return explicit;
  const lowUrl = String(endpoint || "").toLowerCase();
  const lowModel = String(model || "").toLowerCase();
  if (lowUrl.includes("generativelanguage.googleapis.com") || lowUrl.includes(":generatecontent")) {
    return "gemini";
  }
  if (lowUrl.endsWith("/chat/completions")) {
    return "chat";
  }
  if (lowUrl.endsWith("/images/edits")) {
    return "openai-edit";
  }
  if (lowModel.includes("gemini") && !lowUrl.includes("/v1")) {
    return "gemini";
  }
  return "openai-edit";
}

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function pickOpenAiSize(width, height) {
  if (!width || !height) return "auto";
  const r = width / height;
  if (r > 1.15) return "1536x1024";
  if (r < 0.87) return "1024x1536";
  return "1024x1024";
}

async function fetchImageAsDataUrl(url) {
  if (!isSafePublicHttpsUrl(url)) throw new Error("上游返回的图片地址不安全");
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`下载上游复原图失败 (HTTP ${resp.status})`);
  const ct = resp.headers.get("content-type") || "image/png";
  const buf = new Uint8Array(await resp.arrayBuffer());
  return `data:${ct.split(";")[0]};base64,${uint8ArrayToBase64(buf)}`;
}

async function callGeminiNative(baseUrl, apiKey, model, mimeType, imageBase64, prompt) {
  let url = baseUrl.replace(/\/+$/, "");
  if (!url.includes(":generateContent")) {
    if (!/\/v1(beta)?$/i.test(url)) url += "/v1beta";
    url += `/models/${encodeURIComponent(model || "gemini-2.5-flash-image")}:generateContent`;
  }
  const sep = url.includes("?") ? "&" : "?";
  const target = `${url}${sep}key=${encodeURIComponent(apiKey)}`;

  const resp = await fetch(target, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: imageBase64 } }
          ]
        }
      ],
      generationConfig: {
        responseModalities: ["IMAGE", "TEXT"]
      }
    })
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    const errMsg = data?.error?.message || `Gemini 接口返回 HTTP ${resp.status}`;
    throw new Error(errMsg);
  }

  const parts = data?.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    if (inline && inline.data) {
      const m = inline.mimeType || inline.mime_type || "image/png";
      return `data:${m};base64,${inline.data}`;
    }
  }
  throw new Error("Gemini 未返回复原图片，请确认所选模型支持图像输出");
}

async function callOpenAiImagesEdit(baseUrl, apiKey, model, mimeType, imageBase64, prompt, width, height) {
  let url = baseUrl.replace(/\/+$/, "");
  if (!url.endsWith("/images/edits")) {
    if (!/\/v1$/i.test(url)) url += "/v1";
    url += "/images/edits";
  }

  const bytes = base64ToUint8Array(imageBase64);
  const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  const fd = new FormData();
  fd.append("model", model || "gpt-image-1");
  fd.append("prompt", prompt);
  fd.append("n", "1");
  const size = pickOpenAiSize(width, height);
  if (size !== "auto") fd.append("size", size);
  fd.append("image", new Blob([bytes], { type: mimeType }), `mural.${ext}`);

  const resp = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: fd
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    const errMsg = data?.error?.message || data?.message || `生图接口返回 HTTP ${resp.status}`;
    throw new Error(errMsg);
  }

  const item = Array.isArray(data?.data) ? data.data[0] : null;
  if (item?.b64_json) {
    return `data:image/png;base64,${item.b64_json}`;
  }
  if (item?.url) {
    return await fetchImageAsDataUrl(item.url);
  }
  throw new Error("上游接口未返回有效图片数据");
}

async function callChatImageBridge(baseUrl, apiKey, model, mimeType, imageBase64, prompt) {
  let url = baseUrl.replace(/\/+$/, "");
  if (!url.endsWith("/chat/completions")) {
    if (!/\/v1$/i.test(url)) url += "/v1";
    url += "/chat/completions";
  }

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: model || "gemini-2.5-flash-image",
      stream: false,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBase64}` } }
          ]
        }
      ]
    })
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    const errMsg = data?.error?.message || `接口返回 HTTP ${resp.status}`;
    throw new Error(errMsg);
  }

  const content = data?.choices?.[0]?.message?.content;
  const text = typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content.map((c) => c?.image_url?.url || c?.text || "").join("\n")
      : "";

  const b64Match = text.match(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/);
  if (b64Match) return b64Match[0];

  const mdUrlMatch = text.match(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/) || text.match(/(https:\/\/[^\s)"']+\.(?:png|jpg|jpeg|webp)(?:\?[^\s)"']*)?)/i);
  if (mdUrlMatch && mdUrlMatch[1]) {
    return await fetchImageAsDataUrl(mdUrlMatch[1]);
  }
  throw new Error("对话模型未返回可识别的图像数据");
}

export async function onRequestGet(context) {
  const { env } = context;
  const configured = Boolean(env.EXHIBIT_AI_URL && env.EXHIBIT_AI_KEY);
  return json({
    ok: true,
    serverConfigured: configured,
    modelHint: configured ? String(env.EXHIBIT_AI_MODEL || "已配置默认模型") : "",
    defaultPrompts: DEFAULT_PROMPTS
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "请求体须为 JSON 格式" }, 400);
  }

  const imageDataUrl = String(body?.imageDataUrl || "");
  const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return json({ ok: false, error: "图片数据无效，请上传 JPG / PNG / WebP 图片" }, 400);
  }

  const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  const imageBase64 = match[2].replace(/\s+/g, "");
  if (imageBase64.length > 8_400_000) {
    return json({ ok: false, error: "图片过大，请上传 6 MB 以内的图片" }, 413);
  }

  const mode = body?.mode === "relief" ? "relief" : "paint";
  const userPrompt = typeof body?.prompt === "string" && body.prompt.trim()
    ? body.prompt.trim().slice(0, 4000)
    : DEFAULT_PROMPTS[mode];

  const usingCustom = Boolean(body?.customEndpoint && body?.customApiKey);
  const endpoint = usingCustom ? String(body.customEndpoint).trim() : String(env.EXHIBIT_AI_URL || "").trim();
  const apiKey = usingCustom ? String(body.customApiKey).trim() : String(env.EXHIBIT_AI_KEY || "").trim();
  const model = usingCustom
    ? String(body.customModel || "").trim()
    : String(body?.model || env.EXHIBIT_AI_MODEL || "").trim();
  const protocol = detectProtocol(
    endpoint,
    model,
    usingCustom ? String(body.customProtocol || "auto") : String(env.EXHIBIT_AI_PROTOCOL || "auto")
  );

  if (!endpoint || !apiKey) {
    return json(
      {
        ok: false,
        code: "NOT_CONFIGURED",
        error: "站点暂未绑定全站 AI 生图密钥。你可以在右侧「调参 → AI 语义复原」中填入自定义 API 地址与 Key 立即体验，或通过 Cloudflare Pages Secrets 配置 EXHIBIT_AI_URL / EXHIBIT_AI_KEY / EXHIBIT_AI_MODEL。"
      },
      503
    );
  }

  if (!isSafePublicHttpsUrl(endpoint)) {
    return json({ ok: false, error: "AI 接口地址必须为公网 HTTPS 链接" }, 400);
  }

  if (!usingCustom) {
    const { ipRaw } = getClientGeo(request);
    const ipHash = await getIpHash(ipRaw, env);
    let allowed = true;
    if (env.DB) {
      try {
        const lim = await d1RateLimit(env.DB, `exhibit_restore:${ipHash}`, MAX_PER_HOUR, 3600_000);
        allowed = Boolean(lim && lim.ok);
      } catch {
        allowed = checkRateLimit(ipHash);
      }
    } else {
      allowed = checkRateLimit(ipHash);
    }
    if (!allowed) {
      return json({ ok: false, error: `为防止滥用，每小时最多进行 ${MAX_PER_HOUR} 次 AI 复原，请稍后再试` }, 429);
    }
  }

  try {
    const w = Number(body?.width) || 0;
    const h = Number(body?.height) || 0;
    let restoredDataUrl = "";
    if (protocol === "gemini") {
      restoredDataUrl = await callGeminiNative(endpoint, apiKey, model, mimeType, imageBase64, userPrompt);
    } else if (protocol === "chat") {
      restoredDataUrl = await callChatImageBridge(endpoint, apiKey, model, mimeType, imageBase64, userPrompt);
    } else {
      restoredDataUrl = await callOpenAiImagesEdit(endpoint, apiKey, model, mimeType, imageBase64, userPrompt, w, h);
    }
    return json({
      ok: true,
      restoredDataUrl,
      protocol,
      promptUsed: userPrompt
    });
  } catch (err) {
    return json(
      {
        ok: false,
        error: err && err.message ? err.message : "AI 复原请求失败，请检查模型与接口状态"
      },
      502
    );
  }
}
