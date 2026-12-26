-- =====================================================================
-- MUNDO CD CHILE - Schema SQL para Supabase
-- Ejecuta este script completo en el SQL Editor de tu proyecto Supabase
-- Incluye GRANTs explícitos (requeridos en proyectos nuevos desde 2026)
-- =====================================================================

-- 1. Configuración general de la tienda
create table if not exists public.store_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'Mundo CD Chile',
  whatsapp_number text not null default '56900000000',
  instagram_username text not null default '',
  currency text not null default 'CLP',
  updated_at timestamptz default now()
);

insert into public.store_settings (id, store_name, whatsapp_number)
values (1, 'Mundo CD Chile', '56900000000')
on conflict (id) do nothing;

-- 2. Lista blanca de correos administradores
create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz default now()
);

-- 3. Catálogo de CDs coleccionables
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null,
  edition text not null default 'Estándar', -- Ej: Estándar, Deluxe, Importado, Japonés OBI, Box Set
  description text not null default '',
  price_clp integer not null check (price_clp >= 0),
  discount_percent integer not null default 0 check (discount_percent between 0 and 90),
  image_url text,
  stock integer not null default 1 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz default now()
);

create index if not exists products_active_created_at_idx
  on public.products (active, created_at desc);

-- Habilitar Row Level Security (RLS)
alter table public.store_settings enable row level security;
alter table public.admin_users enable row level security;
alter table public.products enable row level security;

-- Helper: verifica si el usuario autenticado está en admin_users
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where lower(email) = lower(auth.jwt() ->> 'email')
      and (select auth.uid()) is not null
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- GRANTs explícitos para la Data API
grant usage on schema public to anon, authenticated, service_role;

revoke all on table public.store_settings from anon, authenticated;
grant select on table public.store_settings to anon, authenticated;
grant update on table public.store_settings to authenticated;
grant select, insert, update, delete on table public.store_settings to service_role;

revoke all on table public.admin_users from anon, authenticated;
grant select, insert, update, delete on table public.admin_users to service_role;

revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.products to service_role;

-- Políticas para store_settings
drop policy if exists "Public read settings" on public.store_settings;
create policy "Public read settings" on public.store_settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin manage settings" on public.store_settings;
create policy "Admin manage settings" on public.store_settings
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Políticas para products
-- anon no puede ejecutar is_admin(); el catálogo público solo ve active = true
drop policy if exists "Public read active products" on public.products;
create policy "Public read active products" on public.products
  for select
  to anon
  using (active = true);

drop policy if exists "Authenticated read products" on public.products;
create policy "Authenticated read products" on public.products
  for select
  to authenticated
  using (active = true or (select public.is_admin()));

drop policy if exists "Admin manage products" on public.products;
create policy "Admin manage products" on public.products
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- admin_users no se expone por la Data API; solo la lee is_admin()
drop policy if exists "Admin read admin_users" on public.admin_users;

-- 4. Bucket de Storage para portadas de CDs
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images" on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Admin insert product images" on storage.objects;
create policy "Admin insert product images" on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "Admin update product images" on storage.objects;
create policy "Admin update product images" on storage.objects
  for update
  to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()))
  with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "Admin delete product images" on storage.objects;
create policy "Admin delete product images" on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
