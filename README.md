# Loica Pastelería & Cafetería

Web de Loica (Casablanca y Las Dichas) con carta y pedidos por WhatsApp, vitrina de fotos y videos, Club Loica con sellos por QR y un panel para editar el contenido.

Desarrollado por **FLUVA**.

## Estructura

| Carpeta / archivo | Qué es |
|---|---|
| `public/` | La web (se publica tal cual) |
| `public/admin/` | Panel de administrador (`/admin`) |
| `public/caja.html` | Pantalla de caja con el QR de sellos (`/caja`) |
| `public/data/content.json` | Carta, fotos y ajustes iniciales (se usan hasta el primer guardado del panel) |
| `functions/` | API en Cloudflare Pages Functions |
| `lib/` | Código compartido de la API (sesión y Club) |
| `wrangler.toml` | Configuración de Cloudflare (KV `CONTENT`) |

## Cómo funciona

- **Panel `/admin`**: entra con la clave del panel. Permite editar la carta (categorías, productos, precios, etiquetas), subir, cambiar, ordenar y quitar fotos y videos de la vitrina, y cambiar el WhatsApp de pedidos y el % de descuento para ciclistas. Al guardar, el cambio se ve de inmediato en la web.
- **Datos**: el contenido se guarda en Cloudflare KV (clave `content`, con copia de la versión anterior en `content:backup`). Las fotos y videos subidos también van a KV (`media:uploads/...`) y se sirven en `/media/uploads/...`. Máximo 24 MB por archivo; el panel comprime las fotos antes de subirlas.
- **Club Loica**: los sellos se guardan en el celular de cada cliente. La caja muestra en `/caja` un QR que cambia cada minuto; el servidor lo genera y lo valida. La clave del personal se valida en el servidor (en el código sólo está su huella SHA-256, en `lib/club.js`).

## Secretos en Cloudflare

| Nombre | Para qué |
|---|---|
| `ADMIN_PASSWORD` | Clave del panel `/admin`. También firma los QR del Club. **Obligatorio.** |
| `CLUB_SECRET` | Opcional: secreto propio para los QR (si no está, se deriva de `ADMIN_PASSWORD`). |

Se configuran en Cloudflare → Workers & Pages → `loica-cafe-pasteleria` → Settings → Variables and Secrets (tipo *Secret*), o con:

```
npx wrangler pages secret put ADMIN_PASSWORD --project-name loica-cafe-pasteleria
```

## Cambiar la clave del personal (sellos)

```
node -e "console.log(require('crypto').createHash('sha256').update('NUEVA-CLAVE').digest('hex'))"
```

Pega el resultado en `STAFF_KEY_HASH` de `lib/club.js` y sube el cambio.

## Trabajar en local

```
npm install
npm run dev
```

Crea un archivo `.dev.vars` (no se sube) con `ADMIN_PASSWORD="una-clave-de-prueba"`. La web queda en http://127.0.0.1:8781 y el panel en http://127.0.0.1:8781/admin. En local, KV es una copia simulada: no toca los datos publicados.

## Publicar

El proyecto de Cloudflare Pages está conectado a este repositorio: cada `git push` a `main` publica la web automáticamente.
Configuración del proyecto en Cloudflare: *Framework preset* None, *Build command* vacío, *Build output directory* `public`.
