/* ==========================================================
   Club Loica — reglas que usa la web del cliente.
   La clave del personal y los códigos QR se validan en el servidor
   (functions/api/club/*), así no quedan visibles en el navegador.
   ========================================================== */
(function () {
  const CLUB = {
    goal: 7,          // sellos para el premio
    cooldownMin: 30,  // máximo un sello por QR cada 30 minutos por cliente
  };

  async function ask(body) {
    try {
      const r = await fetch("/api/club/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return r.ok ? !!(await r.json()).valid : false;
    } catch (e) { return false; }
  }
  CLUB.isValid = (token) => token ? ask({ token }) : Promise.resolve(false);
  CLUB.checkKey = (key) => ask({ key });

  // saca el código desde una URL completa o desde el código suelto
  CLUB.parse = (text) => {
    try { const u = new URL(text, location.href); const s = u.searchParams.get("sello"); if (s) return s; } catch (e) {}
    return String(text || "").trim();
  };

  window.LOICA_CLUB = CLUB;
})();
