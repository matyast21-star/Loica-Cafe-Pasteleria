import { isAdmin, json, sameOrigin } from "../../lib/auth.js";

// Contenido editable (carta, vitrina, ajustes) guardado en KV bajo la clave "content".
// Si todavía no se ha guardado nada, se sirve el archivo inicial public/data/content.json.

export async function onRequestGet({ request, env }) {
  const saved = await env.CONTENT.get("content");
  if (saved) return new Response(saved, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  const fallback = await env.ASSETS.fetch(new URL("/data/content.json", request.url));
  return new Response(fallback.body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

const str = (v, max = 300) => String(v ?? "").trim().slice(0, max);
const isMedia = (v) => /^(\/media\/uploads\/|assets\/media\/)[\w.\/-]+$/.test(v);
const isHttp = (v) => v === "" || /^https:\/\/[^\s"'<>]+$/.test(v);

function clean(c) {
  const out = { settings: {}, menu: [], gallery: [] };
  const st = c.settings || {};
  out.settings.whatsapp = str(st.whatsapp, 20).replace(/\D/g, "");
  out.settings.bikeDiscount = Math.max(0, Math.min(100, Math.round(Number(st.bikeDiscount) || 0)));

  const ids = new Set();
  for (const cat of (Array.isArray(c.menu) ? c.menu : []).slice(0, 30)) {
    const items = [];
    for (const it of (Array.isArray(cat.items) ? cat.items : []).slice(0, 120)) {
      let id = str(it.id, 60).toLowerCase().replace(/[^a-z0-9-]/g, "") || "p" + Math.random().toString(36).slice(2, 8);
      while (ids.has(id)) id += "-2";
      ids.add(id);
      const name = str(it.name, 80);
      if (!name) continue;
      items.push({ id, name, desc: str(it.desc, 220), price: Math.max(0, Math.round(Number(it.price) || 0)), ...(str(it.tag, 20) ? { tag: str(it.tag, 20) } : {}) });
    }
    if (str(cat.cat, 60)) out.menu.push({ cat: str(cat.cat, 60), note: str(cat.note, 60), items });
  }

  for (const g of (Array.isArray(c.gallery) ? c.gallery : []).slice(0, 60)) {
    const src = str(g.src, 300), poster = str(g.poster, 300), url = str(g.url, 300);
    if (!isMedia(src) || (poster && !isMedia(poster)) || !isHttp(url)) continue;
    out.gallery.push({ id: str(g.id, 40) || "g" + Math.random().toString(36).slice(2, 8), type: g.type === "video" ? "video" : "photo", src, ...(poster ? { poster } : {}), cap: str(g.cap, 120), sub: str(g.sub, 120), ...(url ? { url } : {}) });
  }
  return out;
}

export async function onRequestPut({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "Tu sesión expiró. Vuelve a entrar." }, 401);
  if (!sameOrigin(request)) return json({ error: "Origen no permitido." }, 403);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Datos inválidos." }, 400); }
  const data = clean(body);
  const prev = await env.CONTENT.get("content");
  if (prev) await env.CONTENT.put("content:backup", prev); // copia de la versión anterior
  await env.CONTENT.put("content", JSON.stringify(data));
  return json({ ok: true, content: data });
}
