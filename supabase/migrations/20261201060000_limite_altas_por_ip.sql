-- Límite de altas por origen (IP) para el registro de ciudadanos.
--
-- Flujo: la app llama a la Edge Function `register-citizen`, que aplica el límite por IP
-- (guardando sólo un hash de la IP) y recién después llama a register_citizen con service_role.
-- Por eso register_citizen deja de estar expuesto a anon/authenticated: si quedara abierto,
-- cualquiera podría saltear el límite llamando al RPC directamente desde la API.

create table if not exists public.signup_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null check (length(ip_hash) = 64),   -- SHA-256 hex de salt+IP; nunca la IP en claro
  created_at timestamptz not null default now()
);
create index if not exists signup_attempts_ip_time_idx on public.signup_attempts (ip_hash, created_at desc);
alter table public.signup_attempts enable row level security;  -- sin policies: sólo service_role
revoke all on public.signup_attempts from anon, authenticated;

create or replace function public.purge_signup_attempts()
returns int language sql security definer set search_path = public as $$
  with d as (delete from public.signup_attempts where created_at < now() - interval '1 day' returning 1)
  select count(*)::int from d
$$;
revoke all on function public.purge_signup_attempts() from public, anon, authenticated;
grant execute on function public.purge_signup_attempts() to service_role;

-- Retención: purga diaria (sólo si pg_cron está habilitado en el proyecto).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-signup-attempts', '17 3 * * *', $c$select public.purge_signup_attempts()$c$);
  end if;
end $$;

-- Cierre del bypass: sólo la Edge Function (service_role) puede dar de alta ciudadanos.
revoke execute on function public.register_citizen(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_citizen(text, text, text, text, text) to service_role;
