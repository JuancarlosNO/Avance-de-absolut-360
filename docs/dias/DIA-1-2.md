# Día 1–2 · Seguridad + formularios + WhatsApp/EmailJS

## Qué se implementó

### 1. Escape HTML (anti-XSS)
Archivo nuevo: `security.js`
- `escapeHtml()` / `escapeAttr()` / `stripTags()`
- Se usa al mostrar opiniones y en validación de entradas
- Incluido en todas las páginas **antes** de `app.js`

### 2. Validaciones de formularios
Objeto `Validators` con:
- email, password (mín. 6), name, phonePE (+51), text, qty, rating
- Errores visibles bajo el campo (`.field-error` / `.input-error`)

Aplica en:
- Registro / login
- Cotización
- Opiniones de producto
- Contacto
- Libro de reclamaciones

### 3. WhatsApp real
En `app.js` → `STORE_CONTACT.whatsapp`:
```js
whatsapp: '51901345791', // país + número SIN + ni espacios
```
El botón flotante y todos los `wa.me` usan ese número.

### 4. EmailJS real
1. Crea cuenta en https://www.emailjs.com
2. Service (Gmail/Outlook) + Template con variables:
   `to_email, subject, message, order_id, client_name, customer_name, customer_email, total, items, payment_method`
3. En **Admin → Respaldo / ajustes EmailJS** pega:
   - Public Key
   - Service ID
   - Template ID
4. Guarda y prueba envío

También puedes poner las claves en `app.js` → `EMAILJS_CONFIG`.

Si EmailJS no está listo, el sistema usa **mailto** + **WhatsApp** (como antes).

## Cómo probar
1. Abre `app.html` (Ctrl+F5)
2. Registro con email inválido → debe mostrar error
3. Cotización con teléfono `123` → error
4. Contacto con mensaje corto → error
5. Admin → pega claves EmailJS → Probar envío
6. Cambia `STORE_CONTACT.whatsapp` a tu número y prueba el botón verde

## Siguiente: Día 3–4
Dividir `app.js` en módulos + `config.js`
