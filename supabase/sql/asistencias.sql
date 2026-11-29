-- Confirmación de asistencia a eventos (protagonistas) y lista de asistencia (educadores y admin).
-- Correr una vez en Supabase: SQL Editor > New query > pegar todo > Run.
--
-- La tabla tiene RLS activado y SIN políticas: desde el navegador no se puede leer ni escribir directo.
-- Todo pasa por las tres funciones de abajo, que validan quién llama (auth.uid()) y qué puede hacer.

create table if not exists public.asistencias (
  evento_id   uuid not null references public.eventos(id) on delete cascade,
  perfil_id   uuid not null references public.perfiles(id) on delete cascade,
  respuesta   text not null check (respuesta in ('voy', 'no_voy')),
  actualizado timestamptz not null default now(),
  primary key (evento_id, perfil_id)   -- una respuesta por persona y evento
);

alter table public.asistencias enable row level security;


-- 1) El protagonista responde "voy" / "no voy" (si ya había respondido, se pisa)
create or replace function public.responder_asistencia(p_evento uuid, p_respuesta text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  yo perfiles%rowtype;
  ev eventos%rowtype;
begin
  select * into yo from perfiles where id = auth.uid() and activo;
  if yo.id is null or yo.rol <> 'protagonista' then
    raise exception 'Solo los protagonistas pueden confirmar asistencia.';
  end if;

  if p_respuesta not in ('voy', 'no_voy') then
    raise exception 'Respuesta inválida.';
  end if;

  select * into ev from eventos where id = p_evento;
  if ev.id is null then
    raise exception 'El evento no existe.';
  end if;
  if ev.rama is not null and ev.rama <> yo.rama then
    raise exception 'El evento no es de tu rama.';
  end if;
  if ev.fecha_fin < current_date then
    raise exception 'El evento ya terminó.';
  end if;

  insert into asistencias (evento_id, perfil_id, respuesta)
  values (p_evento, yo.id, p_respuesta)
  on conflict (evento_id, perfil_id)
  do update set respuesta = excluded.respuesta, actualizado = now();
end;
$$;


-- 2) El protagonista ve sus propias respuestas
create or replace function public.mis_asistencias()
returns table (evento_id uuid, respuesta text)
language sql
stable
security definer
set search_path = public
as $$
  select a.evento_id, a.respuesta
  from asistencias a
  where a.perfil_id = auth.uid();
$$;


-- 3) Lista de asistencia de un evento: todos los protagonistas que corresponden, hayan respondido o no.
--    Educador: solo los de su rama (y el evento tiene que ser de su rama o general).
--    Admin: los de la rama del evento, o todos si el evento es general.
create or replace function public.asistencia_evento(p_evento uuid)
returns table (perfil_id uuid, nombre text, apellido text, rama text, respuesta text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  yo perfiles%rowtype;
  ev eventos%rowtype;
  rama_filtro text;
begin
  select * into yo from perfiles where id = auth.uid() and activo;
  if yo.id is null or yo.rol not in ('educador', 'admin') then
    raise exception 'No tenés permisos para ver la asistencia.';
  end if;

  select * into ev from eventos where id = p_evento;
  if ev.id is null then
    raise exception 'El evento no existe.';
  end if;

  if yo.rol = 'educador' then
    if ev.rama is not null and ev.rama <> yo.rama then
      raise exception 'El evento no es de tu rama.';
    end if;
    rama_filtro := yo.rama;
  else
    rama_filtro := ev.rama;   -- null = evento general: todas las ramas
  end if;

  return query
    select p.id, p.nombre::text, p.apellido::text, p.rama::text, a.respuesta
    from perfiles p
    left join asistencias a on a.perfil_id = p.id and a.evento_id = p_evento
    where p.activo
      and p.rol = 'protagonista'
      and (rama_filtro is null or p.rama = rama_filtro)
    order by p.apellido, p.nombre;
end;
$$;


-- solo usuarios logueados pueden llamarlas
revoke all on function public.responder_asistencia(uuid, text) from public, anon;
revoke all on function public.mis_asistencias() from public, anon;
revoke all on function public.asistencia_evento(uuid) from public, anon;
grant execute on function public.responder_asistencia(uuid, text) to authenticated;
grant execute on function public.mis_asistencias() to authenticated;
grant execute on function public.asistencia_evento(uuid) to authenticated;
