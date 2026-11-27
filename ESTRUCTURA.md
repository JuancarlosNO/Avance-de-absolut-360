# Estructura del proyecto Absolut 360

```
Avance-de-absolut-360/
├── README.md                 # Inicio rápido
├── package.json              # Dependencias del servidor (sql.js)
├── .env.example
├── .gitignore
│
├── app.html                  # Tienda (inicio)
├── admin.html                # Panel de administración
├── catalogo.html
├── ofertas.html
├── contacto.html
├── reclamaciones.html
│
├── config.js                 # Productos demo, STORE_CONTACT, EmailJS
├── security.js               # Validaciones y escape HTML
├── app.js / admin.js         # Lógica tienda y admin
├── loyicard-client.js
│
├── server.js                 # API + estáticos (Node)
├── db-init.js                # SQLite seed
│
├── css/                      # Hojas de estilo
│   ├── styles.css
│   ├── redesign.css
│   ├── admin.css
│   └── ...
├── js/                       # Módulos front
│   ├── auth.js, cart-checkout.js, sales-analytics.js
│   ├── ui-actions.js, quotes-email.js, db-api.js
│   └── vendor/               # email.min.js, jspdf
├── images/                   # Logo y productos
├── supabase/                 # Schema opcional nube
├── tests/                    # Pruebas y guía ZAP
├── docs/                     # Documentación ordenada
│   ├── dias/                 # DIA-1 … DIA-8-10
│   ├── seguridad/
│   ├── negocio/
│   └── planes/
└── pages-extra/              # admin-preview, etc.
```

## Arranque

```bash
npm install
npm run init-db
export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"
PORT=8787 node server.js
```

Abre: http://127.0.0.1:8787/app.html · Admin: /admin.html

## Contacto comercial

- WhatsApp: +51 901 345 791
- Email: comercial@absolut-360.com
