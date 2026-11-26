import { isAdmin, json, sameOrigin } from "../../lib/auth.js";

// Sube una foto o video al KV "CONTENT" con la clave media:uploads/<archivo>.
// KV acepta hasta 25 MB por archivo; el panel comprime las fotos antes de subirlas.
const TYPES = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov",
};
const MAX = 24 * 1024 * 1024;

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "Tu sesión expiró. Vuelve a entrar." }, 401);
  if (!sameOrigin(request)) return json({ error: "Origen no permitido." }, 403);
  const form = await request.formData();
  const file = form.get("file");
  if (!file || typeof file === "string") return json({ error: "No llegó ningún archivo." }, 400);
  const ext = TYPES[file.type];
  if (!ext) return json({ error: "Formato no permitido. Usa JPG, PNG, WEBP, GIF, MP4 o MOV." }, 415);
  if (file.size > MAX) return json({ error: "El archivo pesa más de 24 MB. Usa un video más corto." }, 413);
  const name = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await env.CONTENT.put("media:uploads/" + name, await file.arrayBuffer(), { metadata: { type: file.type, size: file.size } });
  return json({ ok: true, src: "/media/uploads/" + name, type: file.type.startsWith("video/") ? "video" : "photo" });
}

// Borra un archivo subido (sólo los de /media/uploads/)
export async function onRequestDelete({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "Tu sesión expiró. Vuelve a entrar." }, 401);
  if (!sameOrigin(request)) return json({ error: "Origen no permitido." }, 403);
  const src = new URL(request.url).searchParams.get("src") || "";
  const m = src.match(/^\/media\/(uploads\/[\w.-]+)$/);
  if (!m) return json({ error: "Archivo no válido." }, 400);
  await env.CONTENT.delete("media:" + m[1]);
  return json({ ok: true });
}
