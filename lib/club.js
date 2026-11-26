// Club Loica en el servidor: genera y valida los códigos QR de caja.
// El secreto de los QR se deriva de ADMIN_PASSWORD (o de CLUB_SECRET si existe),
// así nunca viaja al navegador ni queda en el repositorio.

// Huella SHA-256 de la clave del personal (la clave en texto no está en el código).
// Para cambiar la clave: node -e "console.log(require('crypto').createHash('sha256').update('NUEVA-CLAVE').digest('hex'))"
export const STAFF_KEY_HASH = "673fd1feca1be16c0e95ab724c40eea895c8c2c67cb9a732f220d19b0f35d668";
export const WINDOW_SEC = 60;   // el QR cambia cada minuto
export const VALID_WINDOWS = 3; // cada QR sirve unos 3 minutos

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256(text) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(String(text))));
}

async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

export const currentWindow = () => Math.floor(Date.now() / 1000 / WINDOW_SEC);

export async function qrToken(env, w = currentWindow()) {
  const secret = env.CLUB_SECRET || "club-qr:" + (env.ADMIN_PASSWORD || "");
  return w.toString(36) + "-" + (await hmacHex(secret, "qr:" + w)).slice(0, 12);
}

export async function qrIsValid(env, token) {
  if (!token || (!env.CLUB_SECRET && !env.ADMIN_PASSWORD)) return false;
  const now = currentWindow();
  for (let i = 0; i < VALID_WINDOWS; i++) if ((await qrToken(env, now - i)) === token) return true;
  return false;
}
