# Plan mejorado Absolut 360 · 7–10 días (+ roadmap)

> Versión ampliada del plan original: más clara, con entregables, criterios de “listo” y siguiente fase.

---

## Resumen ejecutivo

| Fase | Días | Objetivo | Resultado |
|------|------|----------|-----------|
| 1. Fundación | 1–2 | Seguridad básica + contacto real | Formularios seguros, WA y correo listos |
| 2. Arquitectura | 3–4 | Código mantenible | Módulos JS + `config.js` central |
| 3. Admin UX | 5 | Panel usable en móvil | Admin responsive + empty states |
| 4. Seguridad demo | 6 | Tokens y contraseñas | Hash demo + tokens de cotización |
| 5. Operación | 7 | Reclamaciones + docs | Flujo reclamos + guía de prueba |
| 6. Entrega | 8–10 | UI premium y QA | Tienda lista para demo comercial |

**Contacto comercial:** WhatsApp +51 901 345 791 · comercial@absolut-360.com

---

## Fase 1 — Fundación (Días 1–2)

| Ítem | Detalle |
|------|---------|
| **Tareas** | Escape HTML (`escapeHtml`) · Validadores de formularios · WhatsApp real · EmailJS o mailto |
| **Archivos** | `security.js`, `config.js` → `STORE_CONTACT`, handlers de formularios |
| **Listo cuando** | No hay XSS básico en textos de usuario · WA abre al número comercial · Cotización/pedido avisan por mail o WA |
| **Hecho** | Sí |

---

## Fase 2 — Arquitectura (Días 3–4)

| Ítem | Detalle |
|------|---------|
| **Tareas** | Dividir `app.js` en módulos · `config.js` con productos, usuarios, cupones, tasas |
| **Módulos** | `state.js` · `auth.js` · `cart-checkout.js` · `quotes-email.js` · `crypto-demo.js` |
| **Orden de carga** | security → crypto → config → state → quotes → auth → cart → app |
| **Listo cuando** | Login no se rompe · Carrito y cotización siguen funcionando |
| **Hecho** | Sí |

---

## Fase 3 — Admin UX (Día 5)

| Ítem | Detalle |
|------|---------|
| **Tareas** | Admin responsive · Empty states · Listas unificadas · Admin puede ver la tienda |
| **Listo cuando** | Menú usable en móvil · Secciones vacías con mensaje claro · Sin redirect forzado fuera de la tienda |
| **Hecho** | Sí |

---

## Fase 4 — Seguridad demo (Día 6)

| Ítem | Detalle |
|------|---------|
| **Tareas** | Tokens de cotización con WebCrypto · Hash de contraseñas (demo, no bcrypt de servidor) |
| **Archivos** | `js/crypto-demo.js` |
| **Listo cuando** | Link `?acceptQuote=TOKEN` no es predecible · Passwords no van en texto plano en storage nuevo |
| **Hecho** | Sí · *Nota: en producción hace falta backend real* |

---

## Fase 5 — Operación (Día 7)

| Ítem | Detalle |
|------|---------|
| **Tareas** | Reclamaciones en admin · Badges · Scripts de seguridad en todas las páginas · README de prueba |
| **Listo cuando** | Reclamo desde `reclamaciones.html` aparece en admin · Badge de nuevos · Guía de prueba documentada |
| **Hecho** | Sí |

---

## Fase 6 — Entrega comercial (Días 8–10)

| Ítem | Detalle |
|------|---------|
| **Tareas** | Grid 3 col PC · Tarjetas premium · Imágenes web · Trust bar · Footer · Skeletons · SEO básico · QA flujo completo |
| **Listo cuando** | Catálogo atractivo · Carrito / WA / cotización / login / checkout demo OK · Checklist de prueba pasado |
| **Hecho** | Sí |

---

## Checklist QA (flujo completo)

1. Catálogo: 12 productos, precios S/ + USD, badges  
2. Agregar al carrito → modal → pagar (Yape/Plin/tarjeta demo)  
3. WhatsApp flotante y 💬 por producto → +51 901 345 791  
4. Solicitar cotización → admin formaliza → cliente acepta con token  
5. Login admin y cliente (sin mostrar demos en el formulario)  
6. Panel admin: pedidos, cotizaciones, clientes, reclamaciones  
7. LoyiCard: puntos visibles en panel cliente  
8. Responsive: móvil, tablet, PC  

---

## Roadmap opcional (después del día 10)

| Prioridad | Mejora | Por qué |
|-----------|--------|---------|
| Alta | Backend (API + base de datos) | localStorage no escala ni es multi-dispositivo |
| Alta | Pagos reales (Yape/Plin/tarjeta vía pasarela) | Hoy el checkout es demo |
| Alta | EmailJS o SMTP con claves de producción | Correos automáticos fiables |
| Media | Panel admin con roles y equipo | Varios operadores |
| Media | PDF de cotización profesional | Cierre comercial más rápido |
| Media | Analytics (eventos de carrito y cotización) | Medir conversión |
| Baja | PWA / app instalable | Acceso rápido en móvil |
| Baja | Multi-idioma (ES/EN) | Clientes internacionales |

---

## Cuentas demo (solo uso interno)

| Rol | Email | Clave |
|-----|--------|------|
| Admin | admin@tutienda.com | admin123 |
| Cliente | cliente@demo.com | cliente123 |

---

## Cómo presentar la demo

1. Abrir `app.html` (o `npx serve .`)  
2. Ctrl+F5 tras cada actualización  
3. Recorrer: catálogo → carrito → cotización → admin → reclamaciones  
4. Mostrar WhatsApp y correo comercial reales  

**Estado actual:** plan de 7–10 días **completado**. La tienda está lista para demo comercial estática.
