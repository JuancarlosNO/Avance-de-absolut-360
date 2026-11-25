# Cómo usar Supabase con Absolut 360

Supabase es la base de datos en la nube (PostgreSQL + Auth).  
Así **no se filtran** cotizaciones, pedidos ni usuarios en el navegador de cada cliente: todo queda en tu proyecto de Supabase con reglas de seguridad (RLS).

---

## 1. Crear el proyecto (5 minutos)

1. Entra a **https://supabase.com** y crea una cuenta (gratis).
2. **New project** → elige nombre, contraseña de base de datos y región cercana (ej. South America).
3. Espera a que el proyecto esté **Ready**.

---

## 2. Crear las tablas

1. En el menú izquierdo: **SQL Editor** → **New query**.
2. Abre el archivo del proyecto: `supabase/schema.sql`
3. Copia **todo** el contenido y pégalo en el editor.
4. Pulsa **Run** (o Ctrl+Enter).

Debe decir *Success*. Eso crea:

- `products` (catálogo)
- `quotes` (cotizaciones)
- `orders` (pedidos)
- `claims` (reclamaciones)
- `profiles` (perfiles de usuario)
- Políticas RLS (quién puede leer/escribir)
- Función para aceptar cotización por token
- Productos de ejemplo

---

## 3. Copiar las claves (solo las públicas)

1. **Project Settings** (engranaje) → **API**
2. Copia:
   - **Project URL** → algo como `https://abcdefgh.supabase.co`
   - **anon public** key → empieza por `eyJ...`

⚠️ **NUNCA** uses ni pegues la clave `service_role` en el frontend. Esa es solo para servidor y da acceso total.

---

## 4. Activar Supabase en la tienda

### Opción A — En `config.js` (recomendado)

Abre `config.js` y deja así:

```js
const SUPABASE_CONFIG = {
  enabled: true,
  url: 'https://TU_PROYECTO.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
};
```

Guarda el archivo y recarga la tienda con **Ctrl+F5**.

### Opción B — Desde la consola del navegador (sin editar archivos)

Abre la tienda → F12 → Console y pega:

```js
SbApi.saveConfig('https://TU_PROYECTO.supabase.co', 'eyJ...tu_anon_key...')
location.reload()
```

---

## 5. Comprobar que funciona

1. Abre `app.html` (o sírvela con cualquier servidor estático).
2. Debe aparecer un badge azul **Supabase** abajo a la izquierda.
3. En la consola (F12):

```js
await SbApi.ready()        // true
await SbApi.getProducts()  // lista de productos
```

4. Solicita una **cotización** desde un producto.
5. En Supabase → **Table Editor** → tabla `quotes` → debe aparecer la fila nueva.

---

## 6. Crear un usuario admin (Auth)

1. Supabase → **Authentication** → **Users** → **Add user**
   - Email: `admin@tutienda.com`
   - Password: (elige una segura)
2. Luego en **SQL Editor**:

```sql
-- Poner rol admin al perfil (cambia el email)
update public.profiles
set role = 'admin', name = 'Administrador'
where email = 'admin@tutienda.com';
```

Si el perfil aún no existe (usuario recién creado):

```sql
insert into public.profiles (id, name, email, role)
select id, 'Administrador', email, 'admin'
from auth.users
where email = 'admin@tutienda.com'
on conflict (id) do update set role = 'admin';
```

---

## 7. Qué hace cada cosa

| Acción en la tienda | Tabla Supabase | Quién puede |
|---------------------|----------------|-------------|
| Ver catálogo | `products` | Todo el mundo (lectura) |
| Solicitar cotización | `quotes` | Insert público; listar solo admin |
| Completar pedido | `orders` | Insert público; listar propio/admin |
| Reclamación | `claims` | Insert público; listar admin |
| Login / registro | Auth + `profiles` | Supabase Auth |

Las reglas **RLS** impiden que un visitante lea las cotizaciones o pedidos de otros.

---

## 8. Prioridad de datos

1. **Supabase** (si `enabled: true` y hay conexión)
2. SQLite local (`server/` en el puerto 8787) si lo tienes arrancado
3. `localStorage` del navegador (modo offline / demo)

---

## 9. Seguridad práctica

- Solo la clave **anon** en el frontend.
- No subas `config.js` con claves a un repo público (usa variables o la opción B).
- En Supabase → **Authentication** → **URL Configuration** pon la URL de tu sitio en Redirect URLs.
- Cambia las contraseñas demo.
- Plan free de Supabase basta para empezar; mira los límites de uso.

---

## 10. Problemas frecuentes

| Problema | Solución |
|----------|----------|
| Badge no aparece | `enabled: true` + URL/key correctas + Ctrl+F5 |
| Error “relation does not exist” | Ejecuta de nuevo `schema.sql` |
| Cotización no se guarda | Mira Network (F12) → petición a `supabase.co` → mensaje de error |
| RLS policy violation | Revisa que corriste el SQL completo (incluye policies) |
| CORS | Supabase permite el origen del navegador por defecto en proyectos nuevos |

---

## Archivos del proyecto relacionados

```
config.js              → SUPABASE_CONFIG
js/supabase-api.js     → cliente SbApi
js/db-sync.js          → envía cotizaciones/pedidos/reclamos a Supabase
supabase/schema.sql    → tablas + RLS + seed
USO-SUPABASE.md        → esta guía
```

Con esto la cotización y los datos sensibles viven en **tu base Supabase**, no solo en el PC del cliente.
