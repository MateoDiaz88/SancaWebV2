-- Suscripciones web push: correr una vez en Supabase > SQL Editor > New query > Run.
-- RLS activado: el navegador solo puede ver sus propias filas y no puede escribir.
-- El alta, la baja y el envío pasan por las Edge Functions con service_role.

create table if not exists public.push_subscriptions (
  user_id uuid not null references public.perfiles(id) on delete cascade,
  endpoint text not null,
  keys jsonb not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, endpoint)   -- una suscripción por dispositivo y usuario
);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions_propias"
  on public.push_subscriptions for select to authenticated
  using (auth.uid() = user_id);

grant select on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;
