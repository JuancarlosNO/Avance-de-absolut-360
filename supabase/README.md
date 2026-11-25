# Absolut 360 + Supabase

Usa **Supabase** (PostgreSQL en la nube) para que cotizaciones, pedidos y reclamos **no se queden en el navegador** ni en un archivo `.db` local.

## Por qué Supabase aquí

| Antes | Con Supabase |
|-------|----------------|
| Datos en `localStorage` (se pueden leer en el PC) | Datos en servidor con **Row Level Security** |
| SQLite en disco del PC | Base gestionada + backups |
| Cualquiera con el archivo ve todo | Solo anon key pública + políticas RLS |
| Login demo local | Auth real de Supabase (email/password) |

**Nunca** pongas la clave `service_role` en el frontend. Solo la **anon public key**.

## Pasos (10–15 min)

### 1. Crear proyecto
1. Entra a https://supabase.com → New project  
2. Anota la contraseña de la base  
3. Espera a que el proyecto esté listo  

### 2. Crear tablas + RLS
1. Menú **SQL Editor** → New query  
2. Pega todo el contenido de `schema.sql` de esta carpeta  
3. **Run**  

### 3. Crear admin
1. **Authentication → Users → Add user**  
   - Email + password del administrador  
2. En SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'tu-admin@absolut360.com';
```

### 4. Copiar claves al frontend
1. **Project Settings → API**  
2. Copia:
   - Project URL  
   - `anon` `public` key  

En `config.js`:

```js
const SUPABASE_CONFIG = {
  enabled: true,
  url: 'https://xxxxx.supabase.co',
  anonKey: 'eyJhbGciOi...'
};
```

O en la consola del navegador (una vez):

```js
SbApi.saveConfig('https://xxxxx.supabase.co', 'eyJhbGciOi...');
location.reload();
```

### 5. Probar
1. Abre `app.html` (o sírvela con cualquier static server)  
2. Debe aparecer badge azul **Supabase**  
3. Solicita una cotización → debe verse en **Table Editor → quotes**  
4. Login admin (usuario de Auth) → listados admin leen desde la nube  

## Qué se guarda dónde

| Acción | Tabla |
|--------|--------|
| Catálogo | `products` |
| Solicitar cotización | `quotes` |
| Aceptar cotización (RPC) | `accept_quote_by_token` → `orders` |
| Checkout | `orders` |
| Reclamación | `claims` |
| Usuarios Auth | `auth.users` + `profiles` |

## Seguridad incluida en el schema

- RLS activado en todas las tablas  
- Productos: lectura pública, escritura solo `role = admin`  
- Quotes/claims: insert público (formulario), lectura/update solo admin  
- Aceptar cotización solo por **RPC** con token (no se listan todas las cotizaciones al anónimo)  
- Profiles: cada usuario ve el suyo; admin ve todos  

## Fallback

Si `enabled: false` o no hay red, la tienda sigue con **localStorage** y, si levantas el server Node, con **SQLite**.

## Producción

1. Dominio propio + HTTPS  
2. Cambiar políticas si quieres que solo usuarios logueados envíen cotizaciones  
3. Activar captcha / rate limit en Supabase (Dashboard → Auth / API)  
4. No subir `service_role` a Git ni al navegador  
