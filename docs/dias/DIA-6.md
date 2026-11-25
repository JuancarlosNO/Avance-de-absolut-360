# Día 6 · Seguridad: tokens de cotización + hash de contraseñas (demo)

## Cambios

1. **Nuevo módulo `js/crypto-demo.js`** (se carga después de `security.js` y antes de `config.js`).
   - SHA-256 síncrono (sin dependencias, probado con vectores oficiales).
   - `genSecureToken(prefix)` → token inadivinable de 128 bits usando `crypto.getRandomValues`.
   - `hashPassword` / `verifyPassword` / `hashPlainUsers` para guardar contraseñas como hash.

2. **Tokens de cotización seguros**
   - Antes: `'T' + Math.random()...` (corto y predecible).
   - Ahora: `COT-<128 bits aleatorios>` generado con WebCrypto.
   - Aplicado en `createQuoteRequest`, `formalizeQuote` (quotes-email.js) y en el panel admin (admin.js).
   - Si un navegador muy antiguo no soporta WebCrypto, se usa el método anterior como respaldo.

3. **Hash de contraseñas (demo)**
   - Las contraseñas ya **no se guardan en texto plano** en `localStorage`.
   - Formato almacenado: `sha256$<salt>$<hash>` (salt único por usuario).
   - `login` compara con `verifyPassword` (acepta hash y, por compatibilidad, texto plano antiguo).
   - `register`, edición de perfil y alta de usuarios desde admin guardan el hash.
   - Al cargar la app se migran automáticamente las cuentas demo existentes a hash.

   > ⚠️ Es una demo: el hash se hace en el navegador para no exponer las claves.
   > NO reemplaza a un backend real con bcrypt / scrypt / argon2.

## Cómo probar

1. Abre `app.html`. Las cuentas demo siguen funcionando:
   - Admin: `admin@tutienda.com` / `admin123`
   - Cliente: `cliente@demo.com` / `cliente123`
2. En DevTools → Application → Local Storage → clave `users`:
   verás `password: "sha256$..."` en lugar del texto plano.
3. Registra un usuario nuevo o cámbiale la contraseña: también se guarda como hash.
4. Flujo de cotización: el token del enlace `app.html?acceptQuote=COT-...` ahora es largo y aleatorio.
