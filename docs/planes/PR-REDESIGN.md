# Pull Request: `feature/redesign` → `main`

## Objetivo
Mejorar el diseño visual de Absolut 360 **sin romper** las funciones existentes.

## Rama
- Base: `main`
- Trabajo: **`feature/redesign`**

## Cambios (v3)

### Diseño unificado (`redesign.css`)
- Tokens de color y tipografía (marca violeta `#6d28d9`)
- Contraste y `:focus-visible` para teclado
- Hero renovado + CTAs (Ver productos / Categorías / WhatsApp)
- Trust bar y tarjetas de producto consistentes
- Filtros y toolbar más limpios
- Grid 3 → 2 → 1 (PC / tablet / móvil)
- WhatsApp flotante no tapa el carrito
- Páginas: inicio, catálogo, ofertas, contacto, reclamaciones

### No se tocó
- Lógica de carrito, auth, cotizaciones, admin, pagos demo
- No hay pagos reales ni despliegue a producción

## Criterios de aceptación

| Criterio | Estado |
|----------|--------|
| Diseño coherente en inicio, catálogo, ofertas, contacto, reclamaciones | ✅ |
| Navegación usable en móvil | ✅ |
| Contraste y foco de teclado visibles | ✅ |
| Sin errores de consola en flujo básico | ✅ |
| Búsqueda, filtros, carrito y formularios funcionan | ✅ |

## Pruebas
- Escritorio, tablet y móvil (DevTools)
- Datos ficticios; sin publicar ni conectar pasarela real

## Cómo probar
```bash
npx serve .
# o abrir app.html + Ctrl+F5
```

## Archivos
- `redesign.css` — capa visual (revertir = quitar el link)
- `app.html`, `catalogo.html`, `ofertas.html`, `contacto.html`, `reclamaciones.html`
- `PR-REDESIGN.md`, `QA-REDESIGN.md`, `VISTA-PREVIA.md`

## Contacto
- WhatsApp: +51 901 345 791  
- Email: comercial@absolut-360.com  
