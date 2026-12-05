# Changelog — Absolut 360

## [Unreleased] — 2026-12-01

### Seguridad
- Eliminados usuarios demo y hashes de contraseñas de `config.js` (archivo público). Solo se siembran en SQLite vía `db-init.js`.
- `POST /api/orders` valida precios en el servidor: recalcula el total desde la tabla `products` y rechaza (400) si el total del cliente no coincide (tolerancia 0,05).
- Nuevo endpoint `POST /api/quotes/accept` que solo marca una cotización como `aceptada` si el `token` existe en la base. El front llama a este endpoint cuando la API está activa.

### Datos de empresa
- Nueva tabla `settings` en SQLite.
- Endpoints `GET /api/settings` y `PUT /api/settings` (PUT requiere token de admin).
- Logo, RUC, Yape/Plin y resto de datos de empresa se persisten en el servidor (con fallback a `localStorage`).

### Textos y contacto
- Pie de inicio y encabezados de Categorías/Ofertas: ya no dicen “S/ y USD”; solo “soles (S/)”.
- Título de la pestaña del panel admin: corregido (ya no muestra un `<span>` literal).
- Cliente demo: teléfono y dirección de relleno actualizados.
- Página Contacto: eliminados “Av. Principal 123” y “(01) 456-7890”; se usa el WhatsApp real (+51 901 345 791).

### Notas de migración
1. Regenerar o migrar la DB para crear la tabla `settings`:
   ```bash
   npm run init-db
   # o borrar data/absolut360.db y volver a sembrar
   ```
2. Definir `A360_ADMIN_TOKEN` (obligatorio en producción).
3. En producción, configurar `A360_CORS_ORIGIN` al dominio real (no `*`).
