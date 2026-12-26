-- Parche para el proyecto ya creado.
-- 1) El catálogo público fallaba porque anon no puede ejecutar is_admin()
-- 2) Falta el bucket product-images
-- 3) Autoriza el correo administrador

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

insert into public.admin_users (email)
values ('mrlegnaoficial@gmail.com')
on conflict (email) do nothing;

alter table public.store_settings
  add column if not exists instagram_username text not null default '';
