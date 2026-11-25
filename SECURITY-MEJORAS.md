# Mejoras de seguridad aplicadas — Absolut 360

Resumen de lo endurecido en esta iteración (servidor + configuración).

## Problemas que había

1. **Endpoints admin abiertos** — cualquiera podía listar usuarios, pedidos, cotizaciones o borrar productos.
2. **Contraseñas en texto plano** en SQLite (`admin123` / `cliente123`).
3. **Sin rate limiting** — brute force de login y spam de cotizaciones/reclamos.
4. **Sin headers de seguridad** (CSP, X-Frame-Options, nosniff…).
5. **CORS `*`** y posible exposición de `.db` / `.env` por path.
6. **Body sin límite de tamaño**.

## Qué se implementó (`server/server.js`)

| Mejora | Cómo |
|--------|------|
| Token de admin | `A360_ADMIN_TOKEN` + header `Authorization: Bearer …` o `X-Admin-Token` |
| Rate limit | Login 10/15 min; quotes/claims por IP y ventana de 1 h → 429 + Retry-After |
| Hash de passwords | Formato `sha256$<salt>$<hash>` al arrancar (compatible con `js/crypto-demo.js`) |
| Security headers | CSP, X-Frame-Options: SAMEORIGIN, X-Content-Type-Options: nosniff, Referrer-Policy, Permissions-Policy |
| Bloqueo de paths | `/data/`, `.db`, `.env`, `.git`, `node_modules` → 403 |
| Path traversal | Ya existía; se mantiene + bloqueo por nombre |
| Body limit | 256 KB |
| CORS | `A360_CORS_ORIGIN` (en prod no usar `*`) |
| Bind local | Solo `127.0.0.1` (proxy HTTPS delante en producción) |
| Honeypot | Campos `website` / `hp` / `_honey` en quotes y claims → respuesta falsa |
| Mensajes genéricos | Login no indica si el email existe |
| Truncado de inputs | Longitudes máximas en campos de escritura |

## Cómo arrancar de forma segura

```bash
cd server
export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"
export A360_CORS_ORIGIN="https://tudominio.com"   # en producción
export NODE_ENV=production                         # bloquea admin si no hay token
PORT=8787 node server.js
```

## Checklist manual (coincide con SECURITY-TESTING.md)

```bash
# DB no servible
curl -i http://127.0.0.1:8787/data/absolut360.db   # → 403

# Admin sin token
curl -i http://127.0.0.1:8787/api/users            # → 401 (si hay token configurado)
curl -i http://127.0.0.1:8787/api/quotes           # → 401

# Login brute-force
for i in $(seq 1 12); do
  curl -s -X POST http://127.0.0.1:8787/api/auth/login \
    -H 'Content-Type: application/json' \
    -d '{"email":"admin@tutienda.com","password":"wrong"}'
done
# → a partir del 11: 429

# Headers
curl -sI http://127.0.0.1:8787/app.html | grep -iE 'content-security|x-frame|x-content'
```

## Qué sigue (recomendado para producción real)

1. **Proxy HTTPS** (Caddy / Nginx / Cloudflare) delante del Node; no exponer el puerto 8787 a Internet.
2. **Supabase Auth + RLS** en lugar de (o además de) el login local, con roles y políticas por tabla.
3. Sustituir el hash demo por **bcrypt / argon2** en el servidor (Node `bcrypt` o `argon2`).
4. **Rotar** el token de admin y no loguearlo.
5. Escaneo **OWASP ZAP** (ver `tests/OWASP-ZAP-GUIA.md` y `SECURITY-TESTING.md`).
6. En el front: no confiar en precios del cliente para el total final; recalcular en servidor.
7. Cambiar las contraseñas demo antes de cualquier despliegue público.

## Front (ya existía y se mantiene)

- `security.js`: `escapeHtml`, validadores de email/nombre/teléfono/texto.
- `js/crypto-demo.js`: hash en localStorage + tokens de cotización con entropía.
- Validación de formularios y strip de tags en inputs de usuario.


## Remedación alertas OWASP ZAP

Tras el escaneo a la app local se aplicó:

| Alerta ZAP | Acción |
|------------|--------|
| CSP Wildcard / img-src amplio | `img-src` limitado a `'self' data: blob:` |
| CSP unpkg | Eliminado de `script-src` |
| CSP object | `object-src 'none'` + `upgrade-insecure-requests` |
| SRI faltante (EmailJS) | `integrity` + `crossorigin` en HTML |
| Content-Type perdido | 403/404 con `text/plain; charset=utf-8` |
| Credenciales en claro en fuente | Seeds con hash `sha256$salt$hash` |

### Residual (demo)

- `unsafe-inline` en script/style (onclick y style inline).
- Alerta informativa "Aplicación web moderna".
- EmailJS cross-origin mitigado con SRI.

```bash
export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"
PORT=8787 node server.js
# ZAP → http://127.0.0.1:8787
```
