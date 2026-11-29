-- Equipo del protagonista, solo lectura.
-- Correr una vez en Supabase: SQL Editor > New query > pegar todo > Run.
--
-- Igual que cumples_de_mi_rama: RLS filtra filas, no columnas. Esta función corre con
-- permisos del dueño (security definer) y devuelve solo nombre, apellido y rol de equipo.
-- Nunca devuelve DNI, correo ni fecha de nacimiento de los compañeros.

create or replace function public.mi_equipo()
returns table (
  equipo_id     uuid,
  equipo_nombre text,
  equipo_color  text,
  perfil_id     uuid,
  nombre        text,
  apellido      text,
  rol_equipo    text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    e.id,
    e.nombre::text,
    e.color::text,
    p.id,
    p.nombre::text,
    p.apellido::text,
    coalesce(p.rol_equipo, 'integrante')::text
  from perfiles yo
  join equipos e on e.id = yo.equipo_id
  left join perfiles p
    on p.equipo_id = e.id
   and p.activo
   and p.rol = 'protagonista'
  where yo.id = auth.uid()
    and yo.activo
    and yo.rol = 'protagonista';
$$;

-- solo usuarios logueados pueden llamarla
revoke all on function public.mi_equipo() from public, anon;
grant execute on function public.mi_equipo() to authenticated;
