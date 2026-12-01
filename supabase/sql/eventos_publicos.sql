-- Eventos públicos de la portada (kermesse, fogón abierto, etc.): correr una vez en Supabase > SQL Editor > New query > Run.
-- Son aparte de "eventos" (los internos de cada rama), así no hay que abrir esa tabla a cualquiera.
-- Cualquiera los puede ver; solo los admin los crean y los borran.

create table if not exists public.eventos_publicos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(trim(titulo)) between 3 and 80),
  descripcion text not null check (char_length(trim(descripcion)) between 10 and 600),
  fecha date not null,
  foto_url text not null,
  foto_path text,   -- ruta dentro del bucket, para borrar la foto junto con el evento (null en el evento de prueba)
  creado_en timestamptz not null default now()
);

alter table public.eventos_publicos enable row level security;

create policy "eventos_publicos_leer"
  on public.eventos_publicos for select to anon, authenticated
  using (true);

create policy "eventos_publicos_admin_crear"
  on public.eventos_publicos for insert to authenticated
  with check (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

create policy "eventos_publicos_admin_borrar"
  on public.eventos_publicos for delete to authenticated
  using (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

grant select on public.eventos_publicos to anon;
grant select, insert, delete on public.eventos_publicos to authenticated;


-- Bucket de fotos: público para leer, hasta 5 MB y solo imágenes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eventos-publicos', 'eventos-publicos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "eventos_publicos_fotos_admin_subir"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'eventos-publicos'
    and exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin')
  );

create policy "eventos_publicos_fotos_admin_borrar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'eventos-publicos'
    and exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin')
  );


-- Evento de prueba con una foto de un fogón que ya pasó (está en src/assets). Borrarlo desde el panel cuando haya uno real.
insert into public.eventos_publicos (titulo, descripcion, fecha, foto_url)
values (
  'Fogón abierto a la comunidad',
  'Te invitamos a compartir una noche de fogón con todo el grupo: canciones, juegos y chocolate caliente. Pueden venir familias y amigos.',
  current_date + 14,
  '/assets/img/eventos/fogon-demo.jpg'
);
