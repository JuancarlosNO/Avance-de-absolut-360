# Absolut 360 — Tienda + Admin (estática)

Demo completa en HTML/CSS/JS con `localStorage` (sin backend).

## Contacto comercial
- **WhatsApp:** +51 901 345 791
- **Email:** comercial@absolut-360.com

## Cuentas demo
| Rol | Email | Contraseña |
|-----|--------|------------|
| Admin | admin@tutienda.com | admin123 |
| Cliente | cliente@demo.com | cliente123 |

## Abrir
Abre `app.html` en el navegador o sirve la carpeta:
```bash
npx serve .
```
Usa **Ctrl+F5** tras actualizar archivos.

## Flujos principales
1. **Compra:** producto → carrito → cupón `BIENVENIDO10` → pagar (Yape/Plin/tarjeta demo)
2. **Cotización:** solicitar → admin formaliza → link `?acceptQuote=TOKEN` → pedido
3. **LoyiCard:** puntos y niveles en el panel del cliente
4. **Reclamaciones:** `reclamaciones.html` → badge en admin
5. **WhatsApp:** botón flotante + 💬 por producto

## Arquitectura JS
```
security.js → js/crypto-demo.js → config.js → js/state.js
→ js/quotes-email.js → js/auth.js → js/cart-checkout.js → app.js
```
Admin: mismos scripts + `admin.js`

## Plan por días
| Días | Entrega |
|------|---------|
| 1–2 | Escape HTML + validaciones + WhatsApp/EmailJS |
| 3–4 | Módulos JS + config.js |
| 5 | Admin responsive + empty states |
| 6 | Tokens cotización + hash contraseñas |
| 7 | Reclamaciones admin + scripts |
| **8–10** | **UI premium (grid 3 col), imágenes, footer, trust chips, pruebas** |

Ver `docs/dias/DIA-1-2.md` … `DIA-8-10.md`.

**Plan ampliado:** `docs/planes/PLAN-MEJORADO.md` + imagen `plan-mejorado.png` (fases, entregables, roadmap post-MVP).

## EmailJS (opcional)
En `config.js` → `EMAILJS_CONFIG`: `enabled: true` + claves de emailjs.com.

## Base de datos SQLite

La tienda puede usar **SQLite** con un servidor local endurecido:

```bash
npm install
npm run init-db
export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"
PORT=8787 npm start
```

Abre http://127.0.0.1:8787/app.html

- Archivo DB: `data/absolut360.db` (no se sirve por HTTP → 403)
- Token admin: rutas de listado/escritura requieren `X-Admin-Token` o `Authorization: Bearer …`
- En el navegador del admin: `localStorage.setItem('A360_ADMIN_TOKEN', 'tu-token')` o `setA360AdminToken('tu-token')`
- Documentación: `docs/negocio/README-SQLITE.md` · mejoras: `docs/seguridad/SECURITY-MEJORAS.md`
- Si el servidor no está activo, la página sigue funcionando con `localStorage`.



## Estructura de carpetas

Ver **ESTRUCTURA.md** para el mapa completo del proyecto.
