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
| `src/worker.js` | Cloudflare Worker: sirve `public/` y la API |
| `src/handlers/` | Rutas de la API (`/api/...` y `/media/...`) |
| `src/lib/` | Código compartido (sesión y Club) |
| `wrangler.toml` | Configuración de Cloudflare (assets, KV `CONTENT`) |

## Cómo funciona

- **Panel `/admin`**: entra con la clave del panel. Permite editar la carta (categorías, productos, precios, etiquetas), subir, cambiar, ordenar y quitar fotos y videos de la vitrina, y cambiar el WhatsApp de pedidos y el % de descuento para ciclistas. Al guardar, el cambio se ve de inmediato en la web.
- **Datos**: el contenido se guarda en Cloudflare KV (clave `content`, con copia de la versión anterior en `content:backup`). Las fotos y videos subidos también van a KV (`media:uploads/...`) y se sirven en `/media/uploads/...`. Máximo 24 MB por archivo; el panel comprime las fotos antes de subirlas.
- **Club Loica**: los sellos se guardan en el celular de cada cliente. La caja muestra en `/caja` un QR que cambia cada minuto; el servidor lo genera y lo valida. La clave del personal se valida en el servidor (en el código sólo está su huella SHA-256, en `src/lib/club.js`).

## Secretos en Cloudflare

| Nombre | Para qué |
|---|---|
| `ADMIN_PASSWORD` | Clave del panel `/admin`. También firma los QR del Club. **Obligatorio.** |
| `CLUB_SECRET` | Opcional: secreto propio para los QR (si no está, se deriva de `ADMIN_PASSWORD`). |

Se configuran en Cloudflare → Workers y Pages → `loica-cafe-pasteleria` → Configuración → Variables y secretos (tipo *Secreto*), o con:

```
npx wrangler secret put ADMIN_PASSWORD
```

## Cambiar la clave del personal (sellos)

```
node -e "console.log(require('crypto').createHash('sha256').update('NUEVA-CLAVE').digest('hex'))"
```

Pega el resultado en `STAFF_KEY_HASH` de `src/lib/club.js` y sube el cambio.

## Trabajar en local

```
npm install
npm run dev
```

Crea un archivo `.dev.vars` (no se sube) con `ADMIN_PASSWORD="una-clave-de-prueba"`. La web queda en http://127.0.0.1:8781 y el panel en http://127.0.0.1:8781/admin. En local, KV es una copia simulada: no toca los datos publicados.

## Publicar

El Worker `loica-cafe-pasteleria` de Cloudflare está conectado a este repositorio (Workers Builds): cada `git push` a `main` ejecuta `npx wrangler deploy` y publica la web automáticamente.
