/* ==========================================================
   Loica — lógica del sitio
   La carta, las fotos y los ajustes se editan en /admin.
   ========================================================== */
const CONFIG = {
  // WhatsApp y % ciclistas se editan desde el panel /admin (Ajustes)
  whatsapp: "",
  bikeDiscount: 10,
  googlePlaceId: "",         // para el botón "Déjanos tu reseña" (opcional)
};

const BRANCHES = {
  casablanca: {
    name: "Casablanca",
    // 0 = domingo ... 6 = sábado. [abre, cierra] en minutos
    hours: { 0:[900,1290], 1:[780,1290], 2:[780,1290], 3:[780,1290], 4:[780,1290], 5:[780,1290], 6:[900,1290] },
  },
  dichas: {
    name: "Las Dichas",
    hours: { 0:[540,1290], 4:[810,1290], 5:[810,1290], 6:[540,1290] },
  },
};

/* Carta, vitrina y ajustes: vienen de /api/content (editable en /admin).
   Si la API no responde (por ejemplo en local sin wrangler) se usa data/content.json */
let MENU = [], GALLERY = [];

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clp = n => "$" + Math.round(n).toLocaleString("es-CL");
const store = {
  get(k, d){ try { const v = localStorage.getItem("loica:" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem("loica:" + k, JSON.stringify(v)); } catch {} },
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduced) document.documentElement.classList.add("reduced");
let toastT;
function toast(msg){
  const t = $("[data-toast]"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2400);
}
let ALL_ITEMS = {};
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- local elegido + abierto ahora ---------- */
let branch = store.get("branch", "casablanca");
const fmt = m => `${Math.floor(m/60)}:${String(m%60).padStart(2,"0")}`;
const DAYS = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
function status(key){
  const now = new Date(), d = now.getDay(), m = now.getHours()*60 + now.getMinutes();
  const h = BRANCHES[key].hours[d];
  if (h && m >= h[0] && m < h[1]) return { open:true, text:`Abierto hasta las ${fmt(h[1])}` };
  if (h && m < h[0]) return { open:false, text:`Abre hoy a las ${fmt(h[0])}` };
  for (let i = 1; i <= 7; i++){
    const nd = (d + i) % 7, nh = BRANCHES[key].hours[nd];
    if (nh) return { open:false, text:`Abre ${i === 1 ? "mañana" : "el " + DAYS[nd]} a las ${fmt(nh[0])}` };
  }
  return { open:false, text:"Cerrado" };
}
function renderStatus(){
  Object.keys(BRANCHES).forEach(k => {
    const s = status(k);
    const html = `<i class="dot ${s.open ? "" : "dot--off"}"></i>${s.text}`;
    $$(`[data-status="${k}"], [data-live="${k}"]`).forEach(el => el.innerHTML = html);
  });
}
function setBranch(k, announce){
  branch = k; store.set("branch", k);
  $$(".branch-opt").forEach(b => b.setAttribute("aria-checked", b.dataset.branch === k));
  $$("[data-branch-name]").forEach(el => el.textContent = BRANCHES[k].name);
  $$(".loc").forEach(l => l.classList.toggle("is-selected", l.dataset.loc === k));
  $$('input[name="branch"]').forEach(r => r.checked = r.value === k);
  updateWaLinks();
  if (announce) toast(`Listo, pides para Loica ${BRANCHES[k].name}`);
}
$$(".branch-opt").forEach(b => b.addEventListener("click", () => setBranch(b.dataset.branch, true)));
$("[data-switch-branch]").addEventListener("click", () => setBranch(branch === "casablanca" ? "dichas" : "casablanca", true));
$$("[data-order-at]").forEach(b => b.addEventListener("click", () => { setBranch(b.dataset.orderAt, true); $("#carta").scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); }));

function waNumber(){ return CONFIG.whatsapp; }
function updateWaLinks(){
  const n = waNumber();
  $$("[data-wa-link]").forEach(a => a.href = n ? `https://wa.me/${n}?text=${encodeURIComponent("¡Hola Loica! Quería consultar…")}` : "https://www.instagram.com/loicapasteleria/");
}
const review = $("[data-review]");
if (CONFIG.googlePlaceId) review.href += CONFIG.googlePlaceId;
else review.href = "https://www.google.com/maps/search/?api=1&query=Pasteler%C3%ADa+y+cafeter%C3%ADa+LOICA+Casablanca";

$$("[data-stamps-goal]").forEach(el => el.textContent = LOICA_CLUB.goal);

/* ---------- carta (sin fotos, como una carta impresa) ---------- */
const menuEl = $("[data-menu]"), menuNav = $("[data-menu-nav]");
const plus = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const slug = t => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-");
function renderMenu(){
  ALL_ITEMS = Object.fromEntries(MENU.flatMap(c => c.items).map(i => [i.id, i]));
  menuNav.innerHTML = MENU.map(c => `<a href="#cat-${slug(c.cat)}">${esc(c.cat)}</a>`).join("");
  menuEl.innerHTML = MENU.map(c => `
    <section class="cat" id="cat-${slug(c.cat)}" aria-labelledby="h-${slug(c.cat)}">
      <header class="cat__head">
        <h3 id="h-${slug(c.cat)}">${esc(c.cat)}</h3>
        <p class="script">${esc(c.note)}</p>
      </header>
      <ul class="dishes">
        ${c.items.map(it => `
        <li class="dish">
          <div class="dish__row">
            <span class="dish__name">${esc(it.name)}${it.tag ? ` <span class="tag">${esc(it.tag)}</span>` : ""}</span>
            <span class="dish__dots" aria-hidden="true"></span>
            <span class="dish__price">${clp(it.price)}</span>
            <button class="add" type="button" data-add="${esc(it.id)}" aria-label="Agregar ${esc(it.name)}">${plus}</button>
          </div>
          <p class="dish__desc">${esc(it.desc)}</p>
        </li>`).join("")}
      </ul>
    </section>`).join("");
}


/* ---------- carrito ---------- */
let cart = store.get("cart", {});
function saveCart(){ store.set("cart", cart); renderCart(); }
function add(id){
  if (!ALL_ITEMS[id]) return;
  cart[id] = (cart[id] || 0) + 1; saveCart();
  $$("[data-cart-count]").forEach(c => { c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump"); });
  toast(`${ALL_ITEMS[id].name} agregado a tu pedido`);
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-add]"); if (a) add(a.dataset.add);
  const q = e.target.closest("[data-qty]");
  if (q){ const [id, d] = q.dataset.qty.split(":"); cart[id] = (cart[id] || 0) + +d; if (cart[id] <= 0) delete cart[id]; saveCart(); }
  if (e.target.closest("[data-open-cart]")) openCart();
  if (e.target.closest("[data-close-cart]")) closeCart();
});
function totals(){
  const sub = Object.entries(cart).reduce((s, [id, q]) => s + (ALL_ITEMS[id]?.price || 0) * q, 0);
  const bike = $('[name="bike"]')?.checked ? Math.round(sub * CONFIG.bikeDiscount / 100) : 0;
  return { sub, bike, total: sub - bike };
}
function renderCart(){
  Object.keys(cart).forEach(id => { if (!ALL_ITEMS[id]) delete cart[id]; });
  const n = Object.values(cart).reduce((a, b) => a + b, 0);
  $$("[data-cart-count]").forEach(c => c.textContent = n);
  $$(".cart-btn").forEach(b => b.classList.toggle("has-items", n > 0));
  $$("[data-cart-total]").forEach(t => t.textContent = n ? clp(totals().sub) : "");
  const list = $("[data-cart-items]");
  list.innerHTML = n ? Object.entries(cart).map(([id, q]) => `
    <div class="line"><b>${ALL_ITEMS[id].name}</b><span class="line__price">${clp(ALL_ITEMS[id].price * q)}</span>
      <div class="qty"><button type="button" data-qty="${id}:-1" aria-label="Quitar uno">−</button><span>${q}</span><button type="button" data-qty="${id}:1" aria-label="Agregar uno">+</button></div></div>`).join("")
    : `<p class="empty">Tu pedido está vacío. Agrega algo rico desde la carta.</p>`;
  const t = totals();
  $("[data-totals]").innerHTML = `<span>Subtotal</span><span>${clp(t.sub)}</span>` +
    (t.bike ? `<span>Descuento ciclista</span><span>−${clp(t.bike)}</span>` : "") +
    `<span class="t">Total</span><span class="t">${clp(t.total)}</span>`;
}
$('[name="bike"]').addEventListener("change", renderCart);
$$('input[name="branch"]').forEach(r => r.addEventListener("change", () => setBranch(r.value)));
let lastFocus;
function openCart(){ lastFocus = document.activeElement; $("[data-drawer]").hidden = false; document.body.style.overflow = "hidden"; $(".drawer__head button").focus(); }
function closeCart(){ $("[data-drawer]").hidden = true; document.body.style.overflow = ""; lastFocus?.focus(); }
document.addEventListener("keydown", e => { if (e.key === "Escape"){ if (!$("[data-drawer]").hidden) closeCart(); if (!$("[data-lightbox]").hidden) closeLightbox(); } });

$("[data-order-form]").addEventListener("submit", e => {
  e.preventDefault();
  if (!Object.keys(cart).length){ toast("Agrega algo de la carta antes de enviar"); return; }
  const f = new FormData(e.target), t = totals();
  const lines = Object.entries(cart).map(([id, q]) => `• ${q} x ${ALL_ITEMS[id].name} — ${clp(ALL_ITEMS[id].price * q)}`);
  const msg = [
    `¡Hola Loica! 🧁 Quiero hacer un pedido para retirar en *${BRANCHES[branch].name}*:`, "", ...lines, "",
    t.bike ? `Subtotal: ${clp(t.sub)}\nDescuento ciclista (${CONFIG.bikeDiscount}%): −${clp(t.bike)}` : null,
    `*Total: ${clp(t.total)}*`, "",
    `Nombre: ${f.get("name")}`, `Retiro: ${f.get("when")}`, f.get("notes") ? `Notas: ${f.get("notes")}` : null,
  ].filter(l => l !== null).join("\n");
  const n = waNumber();
  if (!n){ toast("Falta configurar el WhatsApp de Loica"); console.warn("CONFIG.whatsapp vacío. Mensaje:\n" + msg); return; }
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  toast("Abrimos WhatsApp con tu pedido");
});

/* ---------- vitrina / carrusel ---------- */
const car = $("[data-carousel]");
const playIcon = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5v14l11-7z" fill="#fff"/></svg>';
// los videos sólo se reproducen cuando se ven
const vio = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target; if (reduced) return;
  if (e.isIntersecting){ v.preload = "auto"; v.play().catch(() => {}); } else v.pause();
}), { threshold: .5 });
function renderGallery(){
  car.innerHTML = GALLERY.map((g, i) => `
    <button type="button" class="slide ${g.type === "photo" ? "slide--photo" : ""}" data-slide="${i}" aria-label="Ver: ${esc(g.cap)}">
      ${g.type === "video"
        ? `<video src="${esc(g.src)}" poster="${esc(g.poster || "")}" muted loop playsinline preload="none"></video><span class="slide__play">${playIcon}</span>`
        : `<img src="${esc(g.src)}" alt="" loading="lazy">`}
      <span class="slide__cap">${esc(g.cap)}<small>${esc(g.sub)}</small></span>
    </button>`).join("");
  $$("video", car).forEach(v => vio.observe(v));
  renderIG();
}
$$("[data-car]").forEach(b => b.addEventListener("click", () => car.scrollBy({ left: +b.dataset.car * car.clientWidth * .8, behavior: "smooth" })));
// arrastrar con el mouse
let down = false, sx = 0, sl = 0, moved = false;
car.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; down = true; moved = false; sx = e.clientX; sl = car.scrollLeft; });
addEventListener("pointermove", e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 5){ moved = true; car.classList.add("dragging"); } car.scrollLeft = sl - dx; });
addEventListener("pointerup", () => { if (!down) return; down = false; car.classList.remove("dragging"); });
car.addEventListener("click", e => { if (moved){ e.preventDefault(); e.stopPropagation(); moved = false; return; }
  const s = e.target.closest("[data-slide]"); if (s) openLightbox(+s.dataset.slide); }, true);

function openLightbox(i){
  const g = GALLERY[i], lb = $("[data-lightbox]");
  $("[data-lightbox-media]").innerHTML = g.type === "video"
    ? `<video src="${esc(g.src)}" poster="${esc(g.poster || "")}" autoplay muted loop playsinline controls></video>`
    : `<img src="${esc(g.src)}" alt="${esc(g.cap)}">`;
  $("[data-lightbox-cap]").innerHTML = esc(g.cap) + (g.url ? `. <a href="${esc(g.url)}" target="_blank" rel="noopener">Ver en Instagram</a>` : "");
  lb.hidden = false; $("[data-close-lightbox]").focus();
}
function closeLightbox(){ $("[data-lightbox]").hidden = true; $("[data-lightbox-media]").innerHTML = ""; }
$("[data-close-lightbox]").addEventListener("click", closeLightbox);
$("[data-lightbox]").addEventListener("click", e => { if (e.target === e.currentTarget) closeLightbox(); });

/* ---------- grilla Instagram ---------- */
function renderIG(){
  $("[data-ig]").innerHTML = GALLERY.slice(0, 12).map(g =>
    `<a href="${esc(g.url || "https://www.instagram.com/loicapasteleria/")}" target="_blank" rel="noopener" aria-label="${esc(g.cap)} en Instagram"><img src="${esc(g.type === "video" ? (g.poster || "") : g.src)}" alt="" loading="lazy"></a>`).join("");
}

/* ---------- Club Loica ---------- */
const CLUB = window.LOICA_CLUB;
const club = Object.assign({ name: "", stamps: 0, no: "", used: [], lastQr: 0 }, store.get("club", {}));
if (!club.no) { club.no = String(Math.floor(1000 + Math.random() * 9000)); store.set("club", club); }
const saveClub = () => store.set("club", club);
const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="currentColor"/></svg>';
const gift = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10 3 6 4 8 7M12 7c2-4 6-3 4 0" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
function stampsHTML(popIndex){
  return Array.from({ length: CLUB.goal + 1 }, (_, i) =>
    i === CLUB.goal ? `<span class="stamp stamp--gift ${club.stamps >= CLUB.goal ? "ready" : ""}" title="Premio">${gift}</span>`
    : `<span class="stamp ${i < club.stamps ? "on" : ""} ${i === popIndex ? "pop" : ""}" aria-label="Sello ${i + 1}${i < club.stamps ? ", listo" : ""}">${i < club.stamps ? heart : i + 1}</span>`).join("");
}
function renderClub(popIndex){
  $$("[data-member-no]").forEach(e => e.textContent = club.no);
  $("[data-member-name]").textContent = club.name ? club.name : "Tu tarjeta";
  $$("[data-loyalty-name]").forEach(e => { if (document.activeElement !== e) e.value = club.name; });
  $("[data-stamps]").innerHTML = stampsHTML(popIndex);
  $("[data-stamps-mini]").innerHTML = stampsHTML();
  const left = CLUB.goal - club.stamps;
  const msg = left <= 0 ? "¡Completaste tu tarjeta! Tu café con torta va por nosotros. Muéstrala en caja para canjear."
    : `${club.stamps ? `Llevas ${club.stamps} de ${CLUB.goal}. ` : ""}Te faltan ${left} para tu café con torta.`;
  $$("[data-loyalty-msg]").forEach(e => e.textContent = msg);
  mcard.dataset.complete = String(left <= 0);
  $("[data-stamp-count]").textContent = `${club.stamps} de ${CLUB.goal} sellos`;
  const progress = left <= 0 ? "¡Premio listo! Canjéalo en caja."
    : left === 1 ? "Te falta 1 sello para tu premio."
    : `Te faltan ${left} sellos para tu premio.`;
  const progressLabel = $("[data-card-progress]");
  if (progressLabel.textContent !== progress) progressLabel.textContent = progress;
  $("[data-card-key-label]").textContent = left <= 0 ? "Canjear en caja" : "Sellar con clave";
  $("[data-key-submit]").textContent = left <= 0 ? "Canjear premio" : "Sellar";
}
$$("[data-loyalty-name]").forEach(i => i.addEventListener("input", e => { club.name = e.target.value; saveClub(); renderClub(); }));

function addStamp(source){
  if (club.stamps >= CLUB.goal){ club.stamps = 0; saveClub(); renderClub(); toast("Premio canjeado. ¡Disfrútalo!"); return; }
  club.stamps++; if (source === "qr") club.lastQr = Date.now(); saveClub();
  renderClub(club.stamps - 1);
  toast(club.stamps >= CLUB.goal ? "¡Tarjeta completa! Canjea tu premio en caja" : "¡Sello agregado!");
}
// valida un código QR de caja; devuelve "" si sumó el sello o el motivo si no
async function redeemQr(raw){
  const t = CLUB.parse(raw);
  if (!(await CLUB.isValid(t))) return "Ese código ya venció o no es de Loica. Pide en caja que te muestren el QR de nuevo.";
  if (club.used.includes(t)) return "Ese código ya se usó en esta tarjeta.";
  const wait = club.lastQr + CLUB.cooldownMin * 60000 - Date.now();
  if (wait > 0) return `Ya sumaste un sello en esta visita. Podrás volver a escanear en ${Math.ceil(wait / 60000)} min.`;
  if (club.stamps >= CLUB.goal) return "Tu tarjeta está completa. Pide en caja que canjeen tu premio con la clave.";
  club.used = [t, ...club.used].slice(0, 30);
  addStamp("qr");
  return "";
}

/* tarjeta ampliada */
const modal = $("[data-card-modal]"), mcard = $("[data-mcard]"), preview = $("[data-card-open]");
function setMode(m){
  $(".mcard__actions").hidden = m !== "menu";
  $$("[data-panel]").forEach(p => p.hidden = p.dataset.panel !== m);
  if (m === "scan") startScan(); else stopScan();
  if (m === "key"){ $("[data-key-input]").value = ""; $("[data-key-err]").textContent = ""; setTimeout(() => $("[data-key-input]").focus(), 50); }
}
$$("[data-mode-go]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.modeGo)));
function openCard(){
  renderClub(); setMode("menu");
  modal.hidden = false; document.body.style.overflow = "hidden";
  if (window.gsap && !reduced){
    // la tarjeta crece desde donde estaba (FLIP)
    const a = preview.getBoundingClientRect(), b = mcard.getBoundingClientRect();
    gsap.fromTo(mcard, { x: (a.left + a.width / 2) - (b.left + b.width / 2), y: (a.top + a.height / 2) - (b.top + b.height / 2), scale: a.width / b.width, rotation: -2 },
      { x: 0, y: 0, scale: 1, rotation: 0, duration: .65, ease: "expo.out" });
    gsap.fromTo(".card-modal__scrim", { opacity: 0 }, { opacity: 1, duration: .4 });
    gsap.from(".mcard__actions, .mcard__name", { opacity: 0, y: 12, duration: .4, delay: .35, stagger: .08 });
  }
  setTimeout(() => $(".mcard__close").focus(), 60);
}
function closeCard(){
  stopScan();
  const done = () => { modal.hidden = true; document.body.style.overflow = ""; preview.focus(); };
  if (window.gsap && !reduced){
    const a = preview.getBoundingClientRect(), b = mcard.getBoundingClientRect();
    gsap.to(mcard, { x: (a.left + a.width / 2) - (b.left + b.width / 2), y: (a.top + a.height / 2) - (b.top + b.height / 2), scale: a.width / b.width, rotation: -2, duration: .45, ease: "power3.in", onComplete(){ gsap.set(mcard, { clearProps: "all" }); done(); } });
    gsap.to(".card-modal__scrim", { opacity: 0, duration: .4 });
  } else done();
}
preview.addEventListener("click", openCard);
$$("[data-card-close]").forEach(b => b.addEventListener("click", closeCard));
document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) closeCard(); });

/* sello con clave del personal */
$("[data-key-form]").addEventListener("submit", async e => {
  e.preventDefault();
  const btn = $("[data-key-submit]"), err = $("[data-key-err]");
  btn.disabled = true; err.textContent = "Revisando…";
  const ok = await CLUB.checkKey($("[data-key-input]").value);
  btn.disabled = false; err.textContent = "";
  if (!ok){ err.textContent = "Clave incorrecta o sin conexión. Inténtalo otra vez."; return; }
  addStamp("key"); setMode("menu");
});

/* escáner de QR con la cámara del cliente */
let stream = null, scanRAF = 0, detector = null;
const loadJsQR = () => window.jsQR ? Promise.resolve() : new Promise((ok, ko) => {
  const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s);
});
async function startScan(){
  const msg = $("[data-scan-msg]"), video = $("[data-scan-video]");
  msg.textContent = "Apunta la cámara al código QR de la caja.";
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
  } catch (err) {
    msg.textContent = "No pudimos abrir la cámara. Escanea el QR con la cámara del celular o pide el sello con clave.";
    return;
  }
  video.srcObject = stream; await video.play().catch(() => {});
  if ("BarcodeDetector" in window){ try { detector = new BarcodeDetector({ formats: ["qr_code"] }); } catch { detector = null; } }
  if (!detector){ try { await loadJsQR(); } catch { msg.textContent = "No pudimos cargar el lector. Usa la cámara del celular o la clave."; return; } }
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  const tick = async () => {
    if (!stream) return;
    let text = null;
    if (video.readyState >= 2){
      if (detector){ const r = await detector.detect(video).catch(() => []); if (r[0]) text = r[0].rawValue; }
      else {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0); const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const r = window.jsQR(img.data, img.width, img.height); if (r) text = r.data;
      }
    }
    if (text){
      const err = await redeemQr(text);
      if (!err){ setMode("menu"); return; }
      msg.textContent = err;
    }
    scanRAF = requestAnimationFrame(tick);
  };
  tick();
}
function stopScan(){
  cancelAnimationFrame(scanRAF);
  if (stream){ stream.getTracks().forEach(t => t.stop()); stream = null; }
  const v = $("[data-scan-video]"); if (v) v.srcObject = null;
}

/* si el cliente escaneó el QR con la cámara del teléfono, llega con ?sello=... */
(function handleQrLink(){
  const params = new URLSearchParams(location.search);
  if (!params.has("sello")) return;
  const t = params.get("sello");
  params.delete("sello");
  history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params : "") + "#club");
  setTimeout(() => {
    $("#club").scrollIntoView();
    openCard();
    redeemQr(t).then(err => { if (err) toast(err); });
  }, 900);
})();

/* ---------- selector de paletas (sólo para revisar con el cliente: ?paletas) ---------- */
const PALETTES = [
  { id: "", name: "Original Loica", c: ["#0B0D15", "#E10600"] },
  { id: "vinedo", name: "Viñedo de Casablanca", c: ["#1A0F14", "#C8102E"] },
  { id: "bosque", name: "Bosque nativo", c: ["#0F1D17", "#E0301E"] },
  { id: "frutilla", name: "Chocolate y frutilla", c: ["#2B1A17", "#D7263D"] },
];
function applyPalette(id){
  if (id) document.documentElement.dataset.palette = id; else delete document.documentElement.dataset.palette;
  store.set("palette", id);
  $$(".palette-pick button").forEach(b => b.setAttribute("aria-pressed", b.dataset.pal === id));
}
if (new URLSearchParams(location.search).has("paletas")){
  const box = document.createElement("div");
  box.className = "palette-pick"; box.setAttribute("aria-label", "Probar paletas");
  box.innerHTML = "Paleta" + PALETTES.map(p => `<button type="button" data-pal="${p.id}" title="${p.name}" aria-label="${p.name}"><i style="background:${p.c[0]}"></i><i style="background:${p.c[1]}"></i></button>`).join("");
  document.body.appendChild(box);
  box.addEventListener("click", e => { const b = e.target.closest("[data-pal]"); if (b){ applyPalette(b.dataset.pal); toast(PALETTES.find(p => p.id === b.dataset.pal).name); } });
  applyPalette(store.get("palette", ""));
}

/* ---------- arranque ---------- */
function applyContent(c){
  MENU = Array.isArray(c.menu) ? c.menu : [];
  GALLERY = Array.isArray(c.gallery) ? c.gallery : [];
  const st = c.settings || {};
  CONFIG.whatsapp = String(st.whatsapp || "").replace(/\D/g, "");
  CONFIG.bikeDiscount = Number(st.bikeDiscount) || 0;
  $$("[data-bike-pct]").forEach(el => el.textContent = CONFIG.bikeDiscount);
  renderMenu(); renderGallery(); renderCart(); updateWaLinks();
}
async function loadContent(){
  for (const url of ["/api/content", "data/content.json"]){
    try { const r = await fetch(url, { cache: "no-store" }); if (r.ok) return await r.json(); } catch (e) {}
  }
  return { menu: [], gallery: [], settings: {} };
}
setBranch(branch);
renderStatus(); setInterval(renderStatus, 60000);
renderClub();
loadContent().then(applyContent);

/* ---------- animación: una sola entrada orquestada ---------- */
if (!window.gsap) $(".intro").style.display = "none";
if (window.gsap && !reduced){
  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0); // la intro dura lo mismo aunque el equipo sea lento
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
  tl.to(".intro__dot", { scale: 1, duration: .5, ease: "back.out(2)" })
    .to(".intro__word", { opacity: 1, duration: .35 }, "-=.15")
    .to(".intro__dot", { scale: 30, duration: .7, ease: "power3.in" }, "+=.25")
    .to(".intro__word", { opacity: 0, duration: .2 }, "-=.45")
    .to(".intro", { opacity: 0, duration: .35 })
    .set(".intro", { display: "none" })
    .from(".hero__word", { yPercent: 60, opacity: 0, duration: .9 }, "-=.2")
    .from(".hero__sub", { y: 20, opacity: 0, duration: .6 }, "-=.6")
    .from(".hero__tag", { y: 20, opacity: 0, duration: .6 }, "-=.45")
    .fromTo(".swoosh path", { strokeDashoffset: 420 }, { strokeDashoffset: 0, duration: .9, ease: "power2.inOut" }, "-=.3")
    .from(".hero__video", { clipPath: "circle(0% at 50% 50%)", duration: 1.1, ease: "expo.out" }, "-=1.2")
    .from(".hero__media", { scale: .85, opacity: 0, duration: .9, ease: "back.out(1.6)" }, "<")
    .from(".hero__ring", { opacity: 0, rotation: -40, duration: 1, ease: "power2.out" }, "-=.5")
    .from(".branch-pick, .hero__ctas", { y: 16, opacity: 0, stagger: .1, duration: .5 }, "-=.5");

  // la loica llega volando y se posa sobre el arco
  const bird = $(".hero__bird"), birdImg = $(".hero__bird img");
  if (bird){
    const startBird = () => {
      gsap.timeline({ delay: Math.max(0, tl.duration() - tl.time() - .6) })
        .fromTo(bird, { x: 420, y: -260, rotation: -28, scale: .55, opacity: 0 },
          { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: 1.3, ease: "power2.out" })
        .to(birdImg, { scaleY: .88, scaleX: 1.06, duration: .12, ease: "power1.out" })   // aterriza
        .to(birdImg, { scaleY: 1, scaleX: 1, duration: .5, ease: "elastic.out(1.2,.4)" })
        .add(() => {
          gsap.to(birdImg, { scaleY: 1.025, duration: 1.7, ease: "sine.inOut", yoyo: true, repeat: -1 }); // respira
          gsap.timeline({ repeat: -1, repeatDelay: 3.5 })                                                // mira a los lados
            .to(bird, { rotation: -5, duration: .18, ease: "power2.out" })
            .to(bird, { rotation: 3, duration: .22, ease: "power2.inOut" }, "+=.5")
            .to(bird, { rotation: 0, duration: .3, ease: "power2.out" }, "+=.4");
        });
    };
    if (birdImg.complete && birdImg.naturalWidth) startBird(); else birdImg.addEventListener("load", startBird, { once: true });
    bird.addEventListener("click", () => gsap.timeline()                                            // saltito al tocarla
      .to(bird, { y: -22, duration: .18, ease: "power2.out" })
      .to(bird, { y: 0, duration: .45, ease: "bounce.out" }));
  }

  // el video del hero se aleja suavemente al hacer scroll
  gsap.to(".hero__video", { scale: .92, yPercent: 6, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  // el número del descuento ciclista "pedalea" al entrar
  gsap.from(".bike__big", { xPercent: -30, opacity: 0, duration: 1, ease: "power3.out",
    scrollTrigger: { trigger: ".bike", start: "top 70%" } });
}
