-- Línea de tiempo pública con la historia del grupo: correr una vez en Supabase > SQL Editor > New query > Run.
-- Cualquiera la puede ver; solo los admin agregan y borran hitos.
-- Los hitos se muestran del más antiguo al más nuevo en /historia.

create table if not exists public.historia (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(trim(titulo)) between 3 and 80),
  descripcion text not null check (char_length(trim(descripcion)) between 10 and 600),
  fecha date not null,
  foto_url text,      -- la foto es opcional
  foto_path text,     -- ruta dentro del bucket, para borrar la foto junto con el hito
  creado_en timestamptz not null default now()
);

alter table public.historia enable row level security;

create policy "historia_leer"
  on public.historia for select to anon, authenticated
  using (true);

create policy "historia_admin_crear"
  on public.historia for insert to authenticated
  with check (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

create policy "historia_admin_borrar"
  on public.historia for delete to authenticated
  using (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

grant select on public.historia to anon;
grant select, insert, delete on public.historia to authenticated;


-- Bucket de fotos: público para leer, hasta 5 MB y solo imágenes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('historia', 'historia', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "historia_fotos_admin_subir"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'historia'
    and exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin')
  );

create policy "historia_fotos_admin_borrar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'historia'
    and exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin')
  );


-- Primer hito: la fundación del grupo, el 4 de junio de 2000 (mismo dato que la portada).
-- Se evita duplicarlo si el script se corre dos veces.
insert into public.historia (titulo, descripcion, fecha)
select
  'Fundación del grupo',
  'Nace el Grupo Scout San Cayetano N°741 en Lomas de Zamora, con la idea de acompañar a niños, niñas y jóvenes a crecer a través del método scout.',
  '2000-06-04'
where not exists (
  select 1 from public.historia where titulo = 'Fundación del grupo'
);
