# SQLite + página Absolut 360 (servidor endurecido)

## Arranque

```bash
npm install
npm run init-db

# Recomendado: token de admin (obligatorio si NODE_ENV=production)
export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"
PORT=8787 npm start
```

Abre: **http://127.0.0.1:8787/app.html**  
(No uses `file://` si quieres que escriba en SQLite.)

## Seguridad del servidor

| Control | Detalle |
|---------|---------|
| Auth admin | Header `Authorization: Bearer <token>` o `X-Admin-Token` en rutas de escritura / listados sensibles |
| Rate limit | Login: 10 intentos / 15 min por IP. Cotizaciones y reclamos: límite por hora |
| Headers | CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy |
| Archivos bloqueados | `.db`, `.env`, `.git`, `node_modules`, `data/` → 403 |
| Path traversal | `path.normalize` + comprobación de raíz |
| Body | Máx. 256 KB |
| Contraseñas | Al arrancar se migran a `sha256$salt$hash` (compatible con el front) |
| CORS | Variable `A360_CORS_ORIGIN` (por defecto `*`; en prod pon tu dominio) |
| Bind | Escucha solo en `127.0.0.1` (pon un reverse proxy HTTPS delante en producción) |

### Rutas que requieren token de admin

- `POST/PUT/DELETE /api/products…`
- `GET /api/users`
- `GET /api/orders`
- `GET /api/quotes`
- `GET /api/claims` y `PATCH /api/claims/…`

Públicas (con rate limit donde aplica): `GET /api/products`, `POST /api/auth/login`, `POST /api/orders`, `POST /api/quotes`, `POST /api/claims`, `GET /api/health`.

### Ejemplo con curl

```bash
# Sin token → 401
curl -s http://127.0.0.1:8787/api/users

# Con token
curl -s -H "X-Admin-Token: $A360_ADMIN_TOKEN" http://127.0.0.1:8787/api/users
```

## Qué se guarda en la base

| Acción en la página | Tabla SQLite |
|---------------------|--------------|
| Catálogo | `products` |
| Cotización | `quotes` |
| Pedido | `orders` |
| Reclamación | `claims` |
| Login | `users` (password hasheada) |

## Sin servidor

La página sigue funcionando con `localStorage` (modo demo offline).
