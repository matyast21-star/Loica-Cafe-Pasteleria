import { json, safeEqual } from "../../../lib/auth.js";
import { STAFF_KEY_HASH, qrIsValid, sha256 } from "../../../lib/club.js";

// La web del cliente consulta aquí si un código QR de caja o la clave del personal son válidos.
export async function onRequestPost({ request, env }) {
  let body = {};
  try { body = await request.json(); } catch (e) {}
  if (body.key !== undefined) {
    const ok = safeEqual(await sha256(body.key), STAFF_KEY_HASH);
    if (!ok) await new Promise((r) => setTimeout(r, 800));
    return json({ valid: ok });
  }
  return json({ valid: await qrIsValid(env, String(body.token || "").slice(0, 40)) });
}
