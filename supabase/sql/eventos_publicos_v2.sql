-- Eventos públicos v2: correr una vez en Supabase > SQL Editor (después de eventos_publicos.sql).
--   1. Encuadre de la foto: la tarjeta de la portada es cuadrada; los porcentajes dicen qué parte se ve (50/50 = centro)
--      y foto_zoom cuánto se agranda (100 = la foto justo llena el cuadrado, 300 = el triple).
--   2. Horario y fecha de fin: el evento deja de mostrarse en la portada cuando termina (termina_en).
--   3. Permiso para que los admin editen eventos ya publicados.

alter table public.eventos_publicos
  add column if not exists foto_pos_x smallint not null default 50 check (foto_pos_x between 0 and 100),
  add column if not exists foto_pos_y smallint not null default 50 check (foto_pos_y between 0 and 100),
  add column if not exists foto_zoom smallint not null default 100 check (foto_zoom between 100 and 300),
  add column if not exists hora_inicio time,
  add column if not exists fecha_fin date,
  add column if not exists hora_fin time,
  add column if not exists termina_en timestamptz;

-- los eventos que ya estaban (sin horario) terminan a la medianoche de su día, hora de Argentina
update public.eventos_publicos
set fecha_fin = coalesce(fecha_fin, fecha),
    termina_en = coalesce(termina_en, (fecha + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires');

alter table public.eventos_publicos
  alter column fecha_fin set not null,
  alter column termina_en set not null;

alter table public.eventos_publicos drop constraint if exists eventos_publicos_fin_despues_de_inicio;
alter table public.eventos_publicos
  add constraint eventos_publicos_fin_despues_de_inicio check (fecha_fin >= fecha);

drop policy if exists "eventos_publicos_admin_editar" on public.eventos_publicos;
create policy "eventos_publicos_admin_editar"
  on public.eventos_publicos for update to authenticated
  using (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'))
  with check (exists (select 1 from public.perfiles p where p.id = auth.uid() and p.rol = 'admin'));

grant update on public.eventos_publicos to authenticated;
