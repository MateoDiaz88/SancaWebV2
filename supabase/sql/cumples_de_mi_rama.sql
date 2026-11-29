-- Cumpleaños de los integrantes de la rama del usuario logueado.
-- Correr una vez en Supabase: SQL Editor > New query > pegar todo > Run.
--
-- Por qué una función y no un select a perfiles desde Angular:
-- RLS filtra filas, no columnas. Para que un protagonista lea la fecha de sus compañeros
-- habría que dejarlo leer la fila entera (DNI, mail, fecha con año). Esta función corre con
-- permisos del dueño (security definer) y devuelve solo nombre, apellido, mes y día.

create or replace function public.cumples_de_mi_rama()
returns table (id uuid, nombre text, apellido text, mes int, dia int)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.nombre::text,
    p.apellido::text,
    extract(month from p.fecha_nacimiento)::int,
    extract(day from p.fecha_nacimiento)::int
  from perfiles p
  where p.activo
    and p.fecha_nacimiento is not null
    and p.rama is not null
    -- solo la rama del que pregunta (auth.uid() es el id del usuario logueado = perfiles.id)
    and p.rama = (select yo.rama from perfiles yo where yo.id = auth.uid());
$$;

-- solo usuarios logueados pueden llamarla
revoke all on function public.cumples_de_mi_rama() from public, anon;
grant execute on function public.cumples_de_mi_rama() to authenticated;
