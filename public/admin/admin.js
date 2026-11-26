/* ==========================================================
   Panel Loica — edita la carta, la vitrina y los ajustes.
   Guarda en /api/content; las fotos se suben a /api/upload.
   ========================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// las rutas de la web ("assets/...") son relativas a la portada; desde /admin/ hay que anteponer "/"
const abs = v => (v && !/^(\/|https?:)/.test(v) ? "/" + v : v || "");
const TAGS = ["", "Favorita", "Nuevo", "Temporada", "Encargo", "Sin azúcar", "Vegano"];

let state = { settings: {}, menu: [], gallery: [] };
let dirty = false;
let removedUploads = new Set(); // archivos a borrar después de guardar

let toastT;
function toast(msg){ const t = $("[data-toast]"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); }
function setDirty(v = true){
  dirty = v;
  $("[data-savebar]").classList.toggle("dirty", v);
  $("[data-state]").textContent = v ? "Cambios sin guardar" : "Todo guardado";
  $("[data-save]").disabled = !v;
}
addEventListener("beforeunload", e => { if (dirty){ e.preventDefault(); e.returnValue = ""; } });

async function api(url, opts = {}){
  const r = await fetch(url, { credentials: "same-origin", ...opts });
  let data = {}; try { data = await r.json(); } catch (e) {}
  if (r.status === 401 && url !== "/api/login"){ show("login"); throw new Error(data.error || "Tu sesión expiró."); }
  if (!r.ok) throw new Error(data.error || "No se pudo completar. Revisa tu conexión.");
  return data;
}
function show(view){ $$("[data-view]").forEach(v => v.hidden = v.dataset.view !== view); }

/* ---------- ingreso ---------- */
$("[data-login]").addEventListener("submit", async e => {
  e.preventDefault();
  const err = $("[data-login-err]"); err.textContent = "";
  const btn = e.target.querySelector("button"); btn.disabled = true;
  try {
    await api("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: e.target.password.value }) });
    e.target.reset(); await start();
  } catch (x){ err.textContent = x.message; }
  btn.disabled = false;
});
$("[data-logout]").addEventListener("click", async () => {
  if (dirty && !confirm("Tienes cambios sin guardar. ¿Salir igual?")) return;
  await api("/api/logout", { method: "POST" }).catch(() => {});
  setDirty(false); show("login");
});

async function start(){
  const c = await api("/api/content");
  state = { settings: c.settings || {}, menu: c.menu || [], gallery: c.gallery || [] };
  removedUploads = new Set();
  renderAll(); setDirty(false); show("app");
}

/* ---------- pestañas ---------- */
$$("[data-tab]").forEach(t => t.addEventListener("click", () => {
  $$("[data-tab]").forEach(x => x.setAttribute("aria-selected", x === t));
  $$("[data-pane]").forEach(p => p.hidden = p.dataset.pane !== t.dataset.tab);
  scrollTo(0, 0);
}));

/* ---------- util de listas ---------- */
function move(arr, i, d){ const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
const slug = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const newId = name => (slug(name) || "producto") + "-" + Math.random().toString(36).slice(2, 6);
const arrows = (kind, i, n, extra = "") => `
  <div class="row-actions">
    <button class="icon" type="button" data-act="${kind}-up" data-i="${i}" ${extra} ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
    <button class="icon" type="button" data-act="${kind}-down" data-i="${i}" ${extra} ${i === n - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>
    <button class="icon icon--danger" type="button" data-act="${kind}-del" data-i="${i}" ${extra} aria-label="Eliminar">✕</button>
  </div>`;

/* ---------- carta ---------- */
function renderMenu(){
  const box = $("[data-cats]");
  box.innerHTML = state.menu.map((c, ci) => `
    <article class="card cat" data-ci="${ci}">
      <div class="cat__head">
        <label class="field"><span>Categoría</span><input data-f="cat" value="${esc(c.cat)}" maxlength="60"></label>
        <label class="field"><span>Frase manuscrita</span><input data-f="note" value="${esc(c.note)}" maxlength="60" placeholder="Ej: Hechas cada mañana"></label>
        ${arrows("cat", ci, state.menu.length)}
      </div>
      ${c.items.map((it, ii) => `
        <div class="item" data-ii="${ii}">
          <input data-f="name" value="${esc(it.name)}" placeholder="Nombre del producto" aria-label="Nombre" maxlength="80">
          <label class="price"><input data-f="price" type="number" min="0" step="100" inputmode="numeric" value="${esc(it.price)}" aria-label="Precio"></label>
          <select data-f="tag" aria-label="Etiqueta">${[...new Set([...TAGS, it.tag || ""])].map(t => `<option value="${esc(t)}" ${t === (it.tag || "") ? "selected" : ""}>${t ? esc(t) : "Sin etiqueta"}</option>`).join("")}</select>
          <textarea data-f="desc" rows="2" placeholder="Descripción corta" aria-label="Descripción" maxlength="220">${esc(it.desc)}</textarea>
          ${arrows("item", ii, c.items.length, `data-ci="${ci}"`)}
        </div>`).join("")}
      <button class="btn btn--ghost add-item" type="button" data-act="item-add" data-ci="${ci}">+ Agregar producto</button>
    </article>`).join("") || `<p class="empty">La carta está vacía. Agrega una categoría para empezar.</p>`;
}
$("[data-cats]").addEventListener("input", e => {
  const f = e.target.dataset.f; if (!f) return;
  const cat = state.menu[+e.target.closest("[data-ci]").dataset.ci];
  const row = e.target.closest("[data-ii]");
  if (row){ const it = cat.items[+row.dataset.ii]; it[f] = f === "price" ? Math.max(0, Math.round(+e.target.value || 0)) : e.target.value; if (f === "tag" && !e.target.value) delete it.tag; }
  else cat[f] = e.target.value;
  setDirty();
});
$("[data-cats]").addEventListener("change", e => { if (e.target.dataset.f === "tag") e.target.dispatchEvent(new Event("input", { bubbles: true })); });
$("[data-cats]").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const i = +b.dataset.i, ci = +b.dataset.ci;
  switch (b.dataset.act){
    case "cat-up": move(state.menu, i, -1); break;
    case "cat-down": move(state.menu, i, 1); break;
    case "cat-del":
      if (!confirm(`¿Eliminar la categoría "${state.menu[i].cat}" con todos sus productos?`)) return;
      state.menu.splice(i, 1); break;
    case "item-up": move(state.menu[ci].items, i, -1); break;
    case "item-down": move(state.menu[ci].items, i, 1); break;
    case "item-del":
      if (!confirm(`¿Eliminar "${state.menu[ci].items[i].name || "este producto"}"?`)) return;
      state.menu[ci].items.splice(i, 1); break;
    case "item-add":
      state.menu[ci].items.push({ id: newId("producto"), name: "", desc: "", price: 0 });
      renderMenu(); setDirty();
      $$(`[data-ci="${ci}"] .item`).pop().querySelector("input").focus();
      return;
  }
  renderMenu(); setDirty();
});
$("[data-add-cat]").addEventListener("click", () => {
  state.menu.push({ cat: "Nueva categoría", note: "", items: [] });
  renderMenu(); setDirty();
  const inp = $$(".cat").pop().querySelector('[data-f="cat"]'); inp.focus(); inp.select();
});

/* ---------- vitrina ---------- */
function renderGallery(){
  const box = $("[data-gallery]");
  box.innerHTML = state.gallery.map((g, i) => `
    <article class="gcard" data-gi="${i}">
      <div class="gcard__media">
        ${g.type === "video"
          ? `<video src="${esc(abs(g.src))}" poster="${esc(abs(g.poster))}" muted playsinline preload="metadata"></video><span class="gcard__badge">Video</span>`
          : `<img src="${esc(abs(g.src))}" alt="" loading="lazy">`}
      </div>
      <div class="gcard__body">
        <input data-f="cap" value="${esc(g.cap)}" placeholder="Título (ej: Hoy lúcuma manjar)" aria-label="Título" maxlength="120">
        <input data-f="sub" value="${esc(g.sub)}" placeholder="Detalle (ej: 14 de octubre)" aria-label="Detalle" maxlength="120">
        <input data-f="url" value="${esc(g.url || "")}" placeholder="Enlace a Instagram (opcional)" aria-label="Enlace a Instagram" inputmode="url">
        <div class="gcard__actions">
          <div class="row-actions">
            <button class="icon" type="button" data-act="g-up" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Mover antes">←</button>
            <button class="icon" type="button" data-act="g-down" data-i="${i}" ${i === state.gallery.length - 1 ? "disabled" : ""} aria-label="Mover después">→</button>
          </div>
          <div class="row-actions">
            <button class="btn btn--ghost" type="button" data-act="g-replace" data-i="${i}">Cambiar</button>
            <button class="icon icon--danger" type="button" data-act="g-del" data-i="${i}" aria-label="Quitar">✕</button>
          </div>
        </div>
      </div>
    </article>`).join("") || `<p class="empty">No hay fotos. Sube la primera con el botón de arriba.</p>`;
}
const markRemoved = g => [g.src, g.poster].forEach(s => { if (s && s.startsWith("/media/uploads/")) removedUploads.add(s); });
$("[data-gallery]").addEventListener("input", e => {
  const f = e.target.dataset.f; if (!f) return;
  state.gallery[+e.target.closest("[data-gi]").dataset.gi][f] = e.target.value.trim() ? e.target.value : "";
  setDirty();
});
$("[data-gallery]").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const i = +b.dataset.i;
  if (b.dataset.act === "g-up") move(state.gallery, i, -1);
  if (b.dataset.act === "g-down") move(state.gallery, i, 1);
  if (b.dataset.act === "g-del"){
    if (!confirm("¿Quitar esta foto de la web?")) return;
    markRemoved(state.gallery[i]); state.gallery.splice(i, 1);
  }
  if (b.dataset.act === "g-replace"){
    const input = $("[data-tpl-replace]").content.firstElementChild.cloneNode();
    input.addEventListener("change", async () => {
      const f = input.files[0]; if (!f) return;
      const up = await uploadMedia(f); if (!up) return;
      markRemoved(state.gallery[i]);
      Object.assign(state.gallery[i], up);
      if (up.type === "photo") delete state.gallery[i].poster;
      renderGallery(); setDirty();
    });
    input.click(); return;
  }
  renderGallery(); setDirty();
});
$("[data-upload]").addEventListener("change", async e => {
  const files = [...e.target.files]; e.target.value = "";
  for (const f of files){
    const up = await uploadMedia(f, files.length > 1 ? `${files.indexOf(f) + 1} de ${files.length}` : "");
    if (!up) continue;
    state.gallery.unshift({ id: "g" + Date.now().toString(36), ...up, cap: "", sub: "" });
    renderGallery(); setDirty();
  }
  if (files.length) toast("Listo. Escribe un título y guarda para publicar.");
});

/* comprime fotos y saca la portada de los videos antes de subir */
function resizeImage(file, max = 1600, quality = .85){
  if (file.type === "image/gif") return Promise.resolve(file);
  return new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? ok(new File([b], "foto.jpg", { type: "image/jpeg" })) : ko(new Error("No se pudo procesar la foto.")), "image/jpeg", quality);
    };
    img.onerror = () => ko(new Error("Ese archivo no parece una foto."));
    img.src = url;
  });
}
function videoPoster(file){
  return new Promise(ok => {
    const v = document.createElement("video"), url = URL.createObjectURL(file);
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); };
    v.onseeked = () => {
      const s = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement("canvas"); c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => ok(b ? new File([b], "portada.jpg", { type: "image/jpeg" }) : null), "image/jpeg", .82);
    };
    v.onerror = () => ok(null);
    setTimeout(() => ok(null), 8000);
  });
}
async function sendFile(file){
  const fd = new FormData(); fd.append("file", file);
  return api("/api/upload", { method: "POST", body: fd });
}
async function uploadMedia(file, label = ""){
  const note = $("[data-uploading]");
  note.hidden = false; note.textContent = `Subiendo ${label || file.name}…`;
  try {
    if (file.type.startsWith("video/")){
      if (file.size > 24 * 1024 * 1024) throw new Error("Ese video pesa más de 24 MB. Recórtalo o envíalo por WhatsApp para comprimirlo.");
      const poster = await videoPoster(file);
      const v = await sendFile(file);
      const p = poster ? await sendFile(poster) : null;
      return { type: "video", src: v.src, ...(p ? { poster: p.src } : {}) };
    }
    if (!file.type.startsWith("image/")) throw new Error("Sólo se pueden subir fotos o videos.");
    const r = await sendFile(await resizeImage(file));
    return { type: "photo", src: r.src };
  } catch (x){ toast(x.message); return null; }
  finally { note.hidden = true; }
}

/* ---------- ajustes ---------- */
function renderSettings(){ $$("[data-set]").forEach(i => i.value = state.settings[i.dataset.set] ?? ""); }
$$("[data-set]").forEach(i => i.addEventListener("input", () => {
  state.settings[i.dataset.set] = i.type === "number" ? Number(i.value) : i.value.replace(/\D/g, "");
  setDirty();
}));

/* ---------- guardar ---------- */
$("[data-save]").addEventListener("click", async () => {
  const empty = state.menu.flatMap(c => c.items).filter(i => !i.name.trim()).length;
  if (empty && !confirm(`Hay ${empty} producto(s) sin nombre; no se publicarán. ¿Guardar igual?`)) return;
  const btn = $("[data-save]"); btn.disabled = true; $("[data-state]").textContent = "Guardando…";
  try {
    const r = await api("/api/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state) });
    state = r.content;
    // borra los archivos que ya no usa ninguna foto
    const used = new Set(state.gallery.flatMap(g => [g.src, g.poster]));
    await Promise.all([...removedUploads].filter(s => !used.has(s)).map(s => api("/api/upload?src=" + encodeURIComponent(s), { method: "DELETE" }).catch(() => {})));
    removedUploads = new Set();
    renderAll(); setDirty(false); toast("Cambios publicados en la web");
  } catch (x){ toast(x.message); setDirty(true); }
});

function renderAll(){ renderMenu(); renderGallery(); renderSettings(); }

/* ---------- arranque ---------- */
api("/api/session").then(s => s.admin ? start() : show("login")).catch(() => show("login"));
