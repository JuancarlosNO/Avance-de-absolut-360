# Absolut 360 — Tienda & Panel Admin

Moneda: **Soles (S/)**. Panel responsive. Cotizaciones avanzadas. Exportación Excel.

## Cómo actualizar en GitHub

```bash
# 1. Clonar o entrar al repo
git clone https://github.com/TU_USUARIO/absolut-360.git
cd absolut-360

# 2. Copiar estos archivos encima del proyecto (o pull de este avance)

# 3. Subir cambios
git add -A
git commit -m "feat: soles, excel admin, preview producto, cotización empresa, logo editable"
git push origin main
```

Si es la primera vez:

```bash
git init
git remote add origin https://github.com/TU_USUARIO/absolut-360.git
git branch -M main
git add -A
git commit -m "feat: Absolut 360 tienda completa"
git push -u origin main
```

> Sustituye `TU_USUARIO/absolut-360` por tu repositorio real.

## Novedades de este avance

| Área | Mejora |
|------|--------|
| Moneda | Todo en **S/** (soles peruanos) |
| Detalle producto | Responsive PC (2 columnas) + móvil |
| Admin productos | **Vista previa en vivo** al editar/crear |
| Productos nuevos | Aparecen **al frente** del catálogo |
| Excel | Exportar productos, pedidos, clientes y cotizaciones (CSV compatible Excel) |
| Cotizaciones | Tipo persona/empresa, DNI/RUC, descuento %, IGV, notas internas |
| Clientes | Registro de clientes demo + acceso al catálogo |
| Empresa | Sección **Empresa**: logo editable, RUC, Yape/Plin/transferencia, reclamaciones |
| Responsive | Optimizado admin y tienda |

## Credenciales demo

- Admin: `admin@tutienda.com` (ver hash en config; usa el flujo de login del proyecto)
- Cliente: `cliente@demo.com`

## Estructura útil

- `app.html` / `catalogo.html` — tienda
- `admin.html` — panel
- `js/admin-enhancements.js` — Excel, logo, preview, cotización avanzada
- `css/styles.css` — ficha producto responsive
- `config.js` — productos, cupones, contacto

## Desarrollo local

```bash
npm install
npm start
# o abrir app.html con Live Server
```
