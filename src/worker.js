// Worker de Loica: sirve la web (public/) y la API del panel y del Club.
import * as login from "./handlers/login.js";
import * as logout from "./handlers/logout.js";
import * as session from "./handlers/session.js";
import * as content from "./handlers/content.js";
import * as upload from "./handlers/upload.js";
import * as media from "./handlers/media.js";
import * as clubToken from "./handlers/club/token.js";
import * as clubCheck from "./handlers/club/check.js";
import { json } from "./lib/auth.js";

const ROUTES = {
  "/api/login": login,
  "/api/logout": logout,
  "/api/session": session,
  "/api/content": content,
  "/api/upload": upload,
  "/api/club/token": clubToken,
  "/api/club/check": clubCheck,
};
const METHOD = { GET: "onRequestGet", HEAD: "onRequestGet", POST: "onRequestPost", PUT: "onRequestPut", DELETE: "onRequestDelete" };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    let mod = ROUTES[path], params = {};
    if (!mod && path.startsWith("/media/")) { mod = media; params.path = path.slice(7).split("/"); }
    if (!mod) {
      if (path.startsWith("/api/")) return json({ error: "No encontrado." }, 404);
      return env.ASSETS.fetch(request); // archivos de public/
    }
    const handler = mod[METHOD[request.method]];
    if (!handler) return json({ error: "Método no permitido." }, 405);
    try {
      return await handler({ request, env, ctx, params });
    } catch (err) {
      console.error(err);
      return json({ error: "Error del servidor. Inténtalo de nuevo." }, 500);
    }
  },
};
