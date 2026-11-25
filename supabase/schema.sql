-- ============================================================
-- Absolut 360 — esquema Supabase (PostgreSQL)
-- Ejecutar en: Supabase → SQL Editor → New query → Run
-- ============================================================

-- Extensiones
create extension if not exists "pgcrypto";

-- Perfiles (ligado a auth.users de Supabase)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text,
  role text not null default 'client' check (role in ('client', 'admin')),
  phone text default '',
  address text default '',
  points int not null default 0,
  level text not null default 'Bronce',
  created_at timestamptz not null default now()
);

-- Productos (catálogo público de lectura)
create table if not exists public.products (
  id bigserial primary key,
  name text not null,
  category text,
  price numeric(12,2) not null default 0,
  old_price numeric(12,2),
  stock int not null default 0,
  rating numeric(3,2) default 0,
  reviews int default 0,
  image text,
  in_stock boolean not null default true,
  offer boolean not null default false,
  is_new boolean not null default false,
  description text,
  features jsonb default '[]'::jsonb,
  sku text,
  tag text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Cotizaciones
create table if not exists public.quotes (
  id text primary key,
  product_id bigint references public.products(id) on delete set null,
  product_name text,
  client_name text not null,
  client_email text not null,
  client_phone text,
  qty int not null default 1,
  message text,
  status text not null default 'nueva',
  token text unique,
  amount numeric(12,2),
  unit_price numeric(12,2),
  notes text,
  seen_by_admin boolean not null default false,
  accepted_at timestamptz,
  order_id text,
  created_at timestamptz not null default now()
);

-- Pedidos
create table if not exists public.orders (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  client_name text,
  client_email text,
  client_phone text,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) default 0,
  total numeric(12,2) not null default 0,
  discount numeric(12,2) default 0,
  status text not null default 'pendiente',
  payment_status text not null default 'pendiente',
  payment_method text,
  from_quote_id text,
  notes text,
  seen_by_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Reclamaciones
create table if not exists public.claims (
  id text primary key,
  type text default 'reclamo',
  name text not null,
  doc text,
  email text,
  phone text,
  order_ref text,
  detail text,
  request text,
  status text not null default 'recibida',
  seen_by_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Índices
create index if not exists idx_quotes_created on public.quotes (created_at desc);
create index if not exists idx_quotes_token on public.quotes (token);
create index if not exists idx_orders_created on public.orders (created_at desc);
create index if not exists idx_claims_created on public.claims (created_at desc);
create index if not exists idx_products_category on public.products (category);

-- ============================================================
-- Row Level Security (RLS) — sin esto, cualquiera con la anon key
-- podría leer/escribir si dejas políticas abiertas. Aquí se cierra.
-- ============================================================
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.quotes enable row level security;
alter table public.orders enable row level security;
alter table public.claims enable row level security;

-- Helper: ¿es admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- Profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "profiles_admin_all" on public.profiles;
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin());

-- Products: lectura pública, escritura solo admin
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (true);

drop policy if exists "products_admin_write" on public.products;
create policy "products_admin_write" on public.products
  for all using (public.is_admin());

-- Quotes: cualquiera puede INSERT (solicitud), solo admin lee/actualiza
drop policy if exists "quotes_insert_public" on public.quotes;
create policy "quotes_insert_public" on public.quotes
  for insert with check (true);

drop policy if exists "quotes_select_by_token_or_admin" on public.quotes;
create policy "quotes_select_by_token_or_admin" on public.quotes
  for select using (
    public.is_admin()
    or token = current_setting('request.headers', true)::json->>'x-quote-token'
  );

-- Nota: para aceptar por token desde el cliente anónimo, usamos RPC abajo.
drop policy if exists "quotes_admin_update" on public.quotes;
create policy "quotes_admin_update" on public.quotes
  for update using (public.is_admin());

-- Orders: insert público (checkout demo), lectura propia o admin
drop policy if exists "orders_insert_public" on public.orders;
create policy "orders_insert_public" on public.orders
  for insert with check (true);

drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders
  for select using (
    public.is_admin()
    or (user_id is not null and user_id = auth.uid())
  );

drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update" on public.orders
  for update using (public.is_admin());

-- Claims: insert público, lectura/update admin
drop policy if exists "claims_insert_public" on public.claims;
create policy "claims_insert_public" on public.claims
  for insert with check (true);

drop policy if exists "claims_admin_all" on public.claims;
create policy "claims_admin_all" on public.claims
  for all using (public.is_admin());

-- ============================================================
-- RPC: obtener cotización por token (sin filtrar otras)
-- ============================================================
create or replace function public.get_quote_by_token(p_token text)
returns setof public.quotes
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_token is null or length(trim(p_token)) < 8 then
    return;
  end if;
  return query
    select * from public.quotes q
    where q.token = p_token
    limit 1;
end;
$$;

revoke all on function public.get_quote_by_token(text) from public;
grant execute on function public.get_quote_by_token(text) to anon, authenticated;

-- RPC: aceptar cotización por token → crea pedido
create or replace function public.accept_quote_by_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  q public.quotes%rowtype;
  new_order_id text;
begin
  if p_token is null or length(trim(p_token)) < 8 then
    return jsonb_build_object('ok', false, 'msg', 'Token inválido');
  end if;

  select * into q from public.quotes where token = p_token limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'msg', 'Cotización no encontrada');
  end if;
  if q.status = 'aceptada' and q.order_id is not null then
    return jsonb_build_object('ok', true, 'already', true, 'order_id', q.order_id, 'quote_id', q.id);
  end if;
  if q.amount is null or q.amount <= 0 then
    return jsonb_build_object('ok', false, 'msg', 'La cotización aún no tiene monto formal');
  end if;
  if q.status in ('cerrada', 'rechazada') then
    return jsonb_build_object('ok', false, 'msg', 'Cotización no disponible');
  end if;

  new_order_id := 'ORD-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10));

  insert into public.orders (
    id, client_name, client_email, client_phone, items, total, subtotal,
    status, payment_status, payment_method, from_quote_id, notes, seen_by_admin
  ) values (
    new_order_id,
    q.client_name,
    q.client_email,
    q.client_phone,
    jsonb_build_array(jsonb_build_object(
      'name', coalesce(q.product_name, 'Ítem cotizado'),
      'qty', coalesce(q.qty, 1),
      'price', coalesce(q.unit_price, q.amount)
    )),
    q.amount,
    q.amount,
    'pagado',
    'prepagado',
    'cotizacion',
    q.id,
    q.notes,
    false
  );

  update public.quotes set
    status = 'aceptada',
    accepted_at = now(),
    order_id = new_order_id,
    seen_by_admin = false
  where id = q.id;

  return jsonb_build_object('ok', true, 'order_id', new_order_id, 'quote_id', q.id);
end;
$$;

revoke all on function public.accept_quote_by_token(text) from public;
grant execute on function public.accept_quote_by_token(text) to anon, authenticated;

-- Trigger: crear profile al registrarse en Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'client')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Seed de productos (opcional)
-- ============================================================
insert into public.products (id, name, category, price, old_price, stock, rating, reviews, image, in_stock, offer, is_new, description, features, sku, tag)
values
  (1, 'PACK NETWORKING NFC', 'Productos NFC', 109, null, 40, 4.8, 32, 'images/products/nfc-pack.jpg', true, false, true, 'Pack completo de networking con tarjetas NFC.', '["Tarjetas NFC","Personalización"]'::jsonb, 'NFC-PACK-001', 'PACK'),
  (2, 'TARJETA DE PRESENTACIÓN DIGITAL NFC', 'Tecnología NFC', 90, null, 99, 4.9, 58, 'images/products/nfc-card.jpg', true, false, true, 'Tarjeta de presentación digital NFC Absolut 360.', '["NFC","Personalizable"]'::jsonb, 'NFC-TAR-002', null),
  (3, 'WOWCARD NFC - TARJETA INTELIGENTE', 'Productos NFC', 49, null, 120, 4.7, 41, 'images/products/wowcard.jpg', true, true, false, 'Tarjeta NFC inteligente Wowcard.', '["Chip NFC","Resistente"]'::jsonb, 'NFC-WOW-003', null),
  (4, 'WOWRING NFC - ANILLO INTELIGENTE', 'Productos NFC', 250, null, 25, 4.6, 18, 'images/products/wowring.jpg', true, false, true, 'Anillo inteligente con tecnología NFC.', '["Anillo NFC","Acero"]'::jsonb, 'NFC-RING-004', null),
  (9, 'LANYARDS CORPORATIVOS PERSONALIZADOS', 'Lanyards', 3.50, null, 500, 4.3, 22, 'images/products/lanyard.jpg', true, false, false, 'Lanyards personalizados con tu logo.', '["Full color","Gancho metálico"]'::jsonb, 'LAN-001', null),
  (10, 'TOMATODO PUBLICITARIO 750ML', 'Tomatodos', 18.90, 22, 80, 4.5, 35, 'images/products/bottle.jpg', true, true, false, 'Tomatodo publicitario 750ml.', '["750ml","BPA free"]'::jsonb, 'TOM-750', null),
  (11, 'TAZA CERÁMICA PUBLICITARIA', 'Tazas', 12.50, null, 150, 4.4, 28, 'images/products/mug.jpg', true, false, false, 'Taza de cerámica publicitaria.', '["Cerámica","Sublimable"]'::jsonb, 'TAZ-001', null),
  (12, 'KIT LAPICEROS CORPORATIVOS X50', 'Lapiceros', 89, null, 60, 4.2, 19, 'images/products/pens.jpg', true, false, false, 'Kit de 50 lapiceros corporativos.', '["x50","Personalizable"]'::jsonb, 'LAP-050', null)
on conflict (id) do nothing;

-- Ajustar secuencia del serial
select setval(pg_get_serial_sequence('public.products', 'id'), (select coalesce(max(id), 1) from public.products));

-- ============================================================
-- IMPORTANTE: crear el primer admin
-- 1) Authentication → Users → Add user (email + password)
-- 2) Luego ejecuta (cambia el email):
--
-- update public.profiles set role = 'admin'
-- where email = 'tu-admin@absolut360.com';
-- ============================================================
