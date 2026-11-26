// Sirve las fotos y videos subidos desde el panel (guardados en KV).
// Responde a pedidos por rango para que los videos se puedan adelantar en Safari/iPhone.

export async function onRequestGet({ request, env, params }) {
  const path = (params.path || []).join("/");
  if (!/^uploads\/[\w.-]+$/.test(path)) return new Response("No encontrado", { status: 404 });
  const { value, metadata } = await env.CONTENT.getWithMetadata("media:" + path, { type: "arrayBuffer", cacheTtl: 3600 });
  if (!value) return new Response("No encontrado", { status: 404 });

  const type = (metadata && metadata.type) || "application/octet-stream";
  const size = value.byteLength;
  const headers = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable", // cada archivo subido tiene nombre único
    "X-Content-Type-Options": "nosniff",
  };
  const range = request.headers.get("Range");
  const m = range && range.match(/bytes=(\d*)-(\d*)/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start); end = Math.min(size - 1, end);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new Response(value.slice(start, end + 1), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(value, { headers: { ...headers, "Content-Length": String(size) } });
}
