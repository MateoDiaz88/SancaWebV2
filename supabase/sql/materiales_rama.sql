-- Materiales por rama: los educadores suben PDFs/imágenes y eligen si los ven
-- solo los educadores o también los protagonistas de su rama.
-- Correr una vez en Supabase: SQL Editor > New query > pegar todo > Run.
--
-- El bucket es PRIVADO: la app descarga con storage.download() y RLS decide quién puede.

create table if not exists public.materiales_rama (
  id uuid primary key default gen_random_uuid(),
  rama text not null check (rama in ('manada', 'unidad', 'caminantes', 'rover')),
  titulo text not null check (char_length(trim(titulo)) between 3 and 100),
  descripcion text check (char_length(trim(descripcion)) <= 500),
  archivo_path text not null unique,
  archivo_nombre text not null check (char_length(trim(archivo_nombre)) between 1 and 200),
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  bytes integer not null check (bytes > 0 and bytes <= 10485760),
  visible_protagonistas boolean not null default false,
  creado_por uuid not null references public.perfiles(id) on delete cascade,
  creado_en timestamptz not null default now()
);

create index if not exists materiales_rama_rama_creado_idx
  on public.materiales_rama (rama, creado_en desc);

alter table public.materiales_rama enable row level security;

drop policy if exists "materiales_rama_leer" on public.materiales_rama;
drop policy if exists "materiales_rama_crear" on public.materiales_rama;
drop policy if exists "materiales_rama_borrar" on public.materiales_rama;

-- Admin ve todo; educador ve su rama; protagonista solo lo marcado para protagonistas.
create policy "materiales_rama_leer"
  on public.materiales_rama for select to authenticated
  using (
    exists (select 1 from public.perfiles p where p.id = auth.uid() and p.activo and p.rol = 'admin')
    or exists (
      select 1 from public.perfiles p
      where p.id = auth.uid()
        and p.activo
        and p.rol = 'educador'
        and p.rama = materiales_rama.rama
    )
    or exists (
      select 1 from public.perfiles p
      where p.id = auth.uid()
        and p.activo
        and p.rol = 'protagonista'
        and p.rama = materiales_rama.rama
        and materiales_rama.visible_protagonistas
    )
  );

create policy "materiales_rama_crear"
  on public.materiales_rama for insert to authenticated
  with check (
    creado_por = auth.uid()
    and exists (
      select 1 from public.perfiles p
      where p.id = auth.uid()
        and p.activo
        and p.rol = 'educador'
        and p.rama = materiales_rama.rama
    )
  );

-- Puede borrar quien lo subió (si sigue siendo educador de esa rama) o un admin.
create policy "materiales_rama_borrar"
  on public.materiales_rama for delete to authenticated
  using (
    exists (select 1 from public.perfiles p where p.id = auth.uid() and p.activo and p.rol = 'admin')
    or (
      creado_por = auth.uid()
      and exists (
        select 1 from public.perfiles p
        where p.id = auth.uid()
          and p.activo
          and p.rol = 'educador'
          and p.rama = materiales_rama.rama
      )
    )
  );

grant select, insert, delete on public.materiales_rama to authenticated;


-- Bucket privado, hasta 10 MB y solo PDF/JPG/PNG/WEBP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materiales-rama',
  'materiales-rama',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "materiales_rama_archivos_subir" on storage.objects;
drop policy if exists "materiales_rama_archivos_leer" on storage.objects;
drop policy if exists "materiales_rama_archivos_borrar" on storage.objects;

-- Ruta: <rama>/<uuid>.<ext>. Solo educadores pueden escribir en su carpeta.
create policy "materiales_rama_archivos_subir"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'materiales-rama'
    and array_length(storage.foldername(name), 1) = 1
    and (storage.foldername(name))[1] = (
      select p.rama from public.perfiles p
      where p.id = auth.uid() and p.activo and p.rol = 'educador'
      limit 1
    )
  );

-- La lectura replica la regla de la tabla: admin, educador de la rama, o
-- protagonista de la rama cuando el material está marcado como visible.
create policy "materiales_rama_archivos_leer"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'materiales-rama'
    and (
      exists (select 1 from public.perfiles p where p.id = auth.uid() and p.activo and p.rol = 'admin')
      or exists (
        select 1
        from public.materiales_rama m
        join public.perfiles p on p.rama = m.rama
        where m.archivo_path = name
          and p.id = auth.uid()
          and p.activo
          and p.rol = 'educador'
      )
      or exists (
        select 1
        from public.materiales_rama m
        join public.perfiles p on p.rama = m.rama
        where m.archivo_path = name
          and m.visible_protagonistas
          and p.id = auth.uid()
          and p.activo
          and p.rol = 'protagonista'
      )
    )
  );

create policy "materiales_rama_archivos_borrar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'materiales-rama'
    and (
      exists (select 1 from public.perfiles p where p.id = auth.uid() and p.activo and p.rol = 'admin')
      or exists (
        select 1 from public.materiales_rama m
        where m.archivo_path = name and m.creado_por = auth.uid()
      )
      -- huérfanos: si el insert en la tabla falló, el educador puede limpiar su carpeta
      or (
        array_length(storage.foldername(name), 1) = 1
        and (storage.foldername(name))[1] = (
          select p.rama from public.perfiles p
          where p.id = auth.uid() and p.activo and p.rol = 'educador'
          limit 1
        )
        and not exists (select 1 from public.materiales_rama m where m.archivo_path = name)
      )
    )
  );
