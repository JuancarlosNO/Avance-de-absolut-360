# Día 7 · Reclamaciones en admin + cierre de scripts

## Cambios

1. **Reclamaciones en el panel admin**
   - Nueva sección 📕 Reclamaciones (mismo estilo que Clientes / Pedidos)
   - Lista reclamaciones guardadas desde `reclamaciones.html`
   - Filtros: todas / sin ver / reclamo / queja + búsqueda
   - Badge de nuevas en el menú
   - Acciones: WhatsApp, email, marcar vista, eliminar

2. **Scripts de seguridad en todas las páginas**
   - `js/crypto-demo.js` (Día 6) cargado en: app, admin, catálogo, ofertas, contacto, reclamaciones
   - Login con hash de contraseñas y tokens de cotización seguros

3. **Logo Absolut 360** actualizado en `images/logo-absolut360.png`

## Cómo probar

1. Ctrl+F5 en `app.html`
2. Login admin: `admin@tutienda.com` / `admin123`
3. Abre `reclamaciones.html` (puedes en otra pestaña sin login o como cliente)
4. Envía una reclamación de prueba
5. En **Admin → Reclamaciones** debe aparecer con badge **NUEVA**
6. Responde por WA o email; marca como vista

## Cuentas demo (siguen igual)

| Rol | Email | Contraseña |
|-----|--------|------------|
| Admin | admin@tutienda.com | admin123 |
| Cliente | cliente@demo.com | cliente123 |
