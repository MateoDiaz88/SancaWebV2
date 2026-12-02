-- Historia v2: correr una vez en Supabase > SQL Editor (después de historia.sql).
--   1. Encuadre de la foto (marco cuadrado): posición 0 a 100 (50 = centro) y zoom 100 a 300.
--   2. Permiso para que los admin editen hitos ya cargados.

alter table public.historia
  add column if not exists foto_pos_x smallint not null default 50 check (foto_pos_x between 0 and 100),
  add column if not exists foto_pos_y smallint not null default 50 check (foto_pos_y between 0 and 100),
  add column if not exists foto_zoom smallint not null default 100 check (foto_zoom between 100 and 300);

drop policy if exists "historia_admin_editar" on public.historia;
create policy "historia_admin_editar"
  on public.historia for update to authenticated
  using (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'))
  with check (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

grant update on public.historia to authenticated;
