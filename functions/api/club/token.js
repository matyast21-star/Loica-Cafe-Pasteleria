import { json, safeEqual, sameOrigin } from "../../../lib/auth.js";
import { STAFF_KEY_HASH, WINDOW_SEC, currentWindow, qrToken, sha256 } from "../../../lib/club.js";

// La pantalla de caja pide aquí el código QR vigente (requiere la clave del personal).
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Origen no permitido." }, 403);
  let body = {};
  try { body = await request.json(); } catch (e) {}
  if (!safeEqual(await sha256(body.key || ""), STAFF_KEY_HASH)) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "Clave incorrecta." }, 401);
  }
  const w = currentWindow();
  const msLeft = (w + 1) * WINDOW_SEC * 1000 - Date.now();
  return json({ token: await qrToken(env, w), msLeft, windowSec: WINDOW_SEC });
}
