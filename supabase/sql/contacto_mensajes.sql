-- Mensajes del formulario de contacto de la portada: correr una vez en Supabase > SQL Editor > New query > Run.
-- Cualquiera (con o sin sesión) puede escribir; solo los admin pueden leer y borrar.

create table if not exists public.contacto_mensajes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(trim(nombre)) between 2 and 80),
  contacto text not null check (char_length(trim(contacto)) between 5 and 120),   -- mail o teléfono
  mensaje text not null check (char_length(trim(mensaje)) between 10 and 1000),
  creado_en timestamptz not null default now()
);

alter table public.contacto_mensajes enable row level security;

create policy "contacto_mensajes_insertar"
  on public.contacto_mensajes for insert to anon, authenticated
  with check (true);

create policy "contacto_mensajes_admin_leer"
  on public.contacto_mensajes for select to authenticated
  using (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

create policy "contacto_mensajes_admin_borrar"
  on public.contacto_mensajes for delete to authenticated
  using (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

-- anon solo inserta: no puede leer los mensajes de los demás
grant insert on public.contacto_mensajes to anon;
grant insert, select, delete on public.contacto_mensajes to authenticated;
