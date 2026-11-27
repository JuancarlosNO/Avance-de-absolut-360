# Día 3–4 · Módulos JS + config.js

## Estructura (orden de carga — NO cambiar)

```
1. emailjs CDN
2. security.js      → escapeHtml, Validators
3. config.js        → productos, usuarios demo, STORE_CONTACT, EmailJS, tasas
4. js/state.js      → products, users, currentUser, cart, favorites, orders…
5. js/quotes-email.js → cotizaciones, EmailJS, WhatsApp, correos sistema
6. js/auth.js       → login, register, logout, updateAuthUI, sesión
7. js/cart-checkout.js → carrito, checkout, pago
8. loyicard-client.js
9. app.js           → UI tienda, filtros, dashboard cliente, init
10. admin.js        → solo en admin.html
```

## Inicio de sesión (protegido)

Cuentas demo (en `config.js` → `defaultUsers`):

| Rol | Email | Contraseña |
|-----|--------|------------|
| Admin | admin@tutienda.com | admin123 |
| Cliente | cliente@demo.com | cliente123 |

Flujo seguro:
1. `state.js` carga `currentUser` desde localStorage
2. `restoreSession()` revalida que el usuario exista y sincroniza puntos/rol
3. `ensureDemoUsers()` garantiza que admin/cliente demo no desaparezcan
4. `login()` valida, guarda sesión y llama `updateAuthUI()`
5. Admin → redirige a `admin.html` · Cliente → dashboard

## Qué NO tocar para no romper login

- No borrar `defaultUsers` de **config.js**
- No redeclarar `const defaultUsers` / `let users` / `let currentUser` en app.js
- No cambiar el orden de los `<script>`
- No quitar `saveCurrentUser()` / `saveUsers()` de state.js

## Cómo probar login

1. Ctrl+F5 en app.html
2. Iniciar sesión → cliente@demo.com / cliente123
3. Debe aparecer el menú de usuario y “Mi Dashboard”
4. Cerrar sesión y entrar admin@tutienda.com / admin123 → va a admin.html
5. Recargar admin: la sesión se mantiene
