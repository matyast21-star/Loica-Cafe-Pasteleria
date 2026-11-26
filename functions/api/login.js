import { makeSessionCookie, safeEqual, json, sameOrigin } from "../../lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ error: "Falta configurar la clave del panel (ADMIN_PASSWORD) en Cloudflare." }, 500);
  if (!sameOrigin(request)) return json({ error: "Origen no permitido." }, 403);
  let body = {};
  try { body = await request.json(); } catch (e) {}
  if (!safeEqual(body.password || "", env.ADMIN_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800)); // frena intentos repetidos
    return json({ error: "Clave incorrecta." }, 401);
  }
  return json({ ok: true }, 200, { "Set-Cookie": await makeSessionCookie(env) });
}
