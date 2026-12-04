-- Cuotas: lectura controlada y escrituras solo por funciones de servidor.
-- Correr una vez en Supabase: SQL Editor > New query > pegar todo > Run.
--
-- Modelo de seguridad (igual que asistencias.sql):
-- - RLS activado en ambas tablas.
-- - SELECT acotado por rol/propiedad.
-- - Sin políticas de INSERT/UPDATE/DELETE: el navegador no puede escribir directo.
-- - Las escrituras pasan por funciones security definer que validan auth.uid() y rol.
--   Así el importe y la fecha de pago los decide el servidor, no el cliente.

-- ---------------------------------------------------------------------------
-- 1) Columnas de auditoría (quién cobró / cuándo se tocó la fila)
-- ---------------------------------------------------------------------------
alter table public.cuotas
  add column if not exists cobrado_por uuid references public.perfiles(id),
  add column if not exists created_at  timestamptz not null default now(),
  add column if not exists updated_at  timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- 2) RLS
-- ---------------------------------------------------------------------------
alter table public.cuotas enable row level security;
alter table public.cuotas_config enable row level security;

-- Limpiar políticas por si se crearon a mano antes (los nombres son los de este script).
drop policy if exists "cuotas_select_propias" on public.cuotas;
drop policy if exists "cuotas_select_admin"   on public.cuotas;
drop policy if exists "cuotas_config_select"   on public.cuotas_config;

-- Un protagonista solo ve sus propias cuotas. Admin ve todas.
create policy "cuotas_select_propias"
  on public.cuotas for select
  to authenticated
  using (user_id = auth.uid());

create policy "cuotas_select_admin"
  on public.cuotas for select
  to authenticated
  using (
    exists (
      select 1 from public.perfiles p
      where p.id = auth.uid() and p.rol = 'admin' and p.activo
    )
  );

-- La configuración del importe la pueden leer los usuarios autenticados
-- (la pantalla "Mis cuotas" / inicio necesita mostrar el valor).
create policy "cuotas_config_select"
  on public.cuotas_config for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- 3) Marcar cuota como paga (solo admin)
--    - El importe sale de cuotas_config en el servidor (nunca del cliente).
--    - La fecha de pago la pone el servidor.
--    - Upsert por (user_id, year, month): crea la fila o la actualiza.
-- ---------------------------------------------------------------------------
create or replace function public.marcar_cuota_paga(
  p_user  uuid,
  p_year  integer,
  p_month integer
)
returns public.cuotas
language plpgsql
security definer
set search_path = public
as $$
declare
  yo    perfiles%rowtype;
  monto numeric;
  fila  cuotas%rowtype;
begin
  select * into yo from perfiles where id = auth.uid() and activo;
  if yo.id is null or yo.rol <> 'admin' then
    raise exception 'Solo un admin puede registrar pagos.';
  end if;

  if p_month < 3 or p_month > 12 then
    raise exception 'Mes inválido.';
  end if;

  if not exists (
    select 1 from perfiles
    where id = p_user and rol = 'protagonista' and activo
  ) then
    raise exception 'El protagonista no existe o está inactivo.';
  end if;

  select c.amount into monto
  from cuotas_config c
  where c.year = p_year and c.vigente_desde <= current_date
  order by c.vigente_desde desc
  limit 1;

  if monto is null then
    raise exception 'No hay un importe configurado para ese año.';
  end if;

  insert into cuotas (user_id, year, month, paid, paid_at, amount, cobrado_por, updated_at)
  values (p_user, p_year, p_month, true, current_date, monto, auth.uid(), now())
  on conflict (user_id, year, month) do update
    set paid       = true,
        paid_at    = current_date,
        amount     = excluded.amount,
        cobrado_por = auth.uid(),
        updated_at = now()
  returning * into fila;

  return fila;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Marcar cuota como impaga (solo admin)
--    Se conserva la fila (y su auditoría) pero se limpia el pago.
-- ---------------------------------------------------------------------------
create or replace function public.marcar_cuota_impaga(
  p_user  uuid,
  p_year  integer,
  p_month integer
)
returns public.cuotas
language plpgsql
security definer
set search_path = public
as $$
declare
  yo   perfiles%rowtype;
  fila cuotas%rowtype;
begin
  select * into yo from perfiles where id = auth.uid() and activo;
  if yo.id is null or yo.rol <> 'admin' then
    raise exception 'Solo un admin puede modificar pagos.';
  end if;

  if p_month < 3 or p_month > 12 then
    raise exception 'Mes inválido.';
  end if;

  update cuotas
     set paid       = false,
         paid_at    = null,
         amount     = null,
         cobrado_por = auth.uid(),
         updated_at = now()
   where user_id = p_user and year = p_year and month = p_month
  returning * into fila;

  if fila.id is null then
    raise exception 'La cuota no existe.';
  end if;

  return fila;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5) Configurar importe de cuotas (solo admin)
--    Inserta una nueva fila con la fecha desde la que rige.
--    Las cuotas ya cobradas conservan su propio monto.
-- ---------------------------------------------------------------------------
create or replace function public.configurar_cuota(
  p_year   integer,
  p_amount numeric
)
returns public.cuotas_config
language plpgsql
security definer
set search_path = public
as $$
declare
  yo   perfiles%rowtype;
  fila cuotas_config%rowtype;
begin
  select * into yo from perfiles where id = auth.uid() and activo;
  if yo.id is null or yo.rol <> 'admin' then
    raise exception 'Solo un admin puede configurar el importe.';
  end if;

  if p_amount is null or p_amount <= 0 or p_amount > 1000000 then
    raise exception 'El importe debe ser mayor a 0 y menor o igual a 1.000.000.';
  end if;

  insert into cuotas_config (year, amount, vigente_desde)
  values (p_year, p_amount, current_date)
  returning * into fila;

  return fila;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6) Permisos: solo usuarios autenticados pueden llamar a las funciones
-- ---------------------------------------------------------------------------
revoke all on function public.marcar_cuota_paga(uuid, integer, integer) from public, anon;
revoke all on function public.marcar_cuota_impaga(uuid, integer, integer) from public, anon;
revoke all on function public.configurar_cuota(integer, numeric) from public, anon;

grant execute on function public.marcar_cuota_paga(uuid, integer, integer) to authenticated;
grant execute on function public.marcar_cuota_impaga(uuid, integer, integer) to authenticated;
grant execute on function public.configurar_cuota(integer, numeric) to authenticated;
