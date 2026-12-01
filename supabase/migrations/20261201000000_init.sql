-- Nueva ZEC Rafaela — esquema inicial
-- Dinero siempre en CENTAVOS (bigint). Toda escritura sensible pasa por funciones
-- SECURITY DEFINER; las tablas sólo se pueden LEER (o editar datos propios no financieros).

create extension if not exists pgcrypto;

-- ───────────────────────── Configuración de tarifa ─────────────────────────
create table public.app_config (
  id                    int primary key default 1 check (id = 1),
  price_per_hour_cents  int  not null default 100000,   -- PLACEHOLDER: $1000/h. Cargar la tarifa real de la ordenanza.
  min_balance_to_start_cents int not null default 5000, -- saldo mínimo para empezar a estacionar
  max_session_minutes   int  not null default 720,      -- corte de seguridad (12 h)
  min_topup_cents       int  not null default 50000,    -- $500
  max_topup_cents       int  not null default 5000000,  -- $50.000
  auto_end_minutes      int  not null default 60,       -- duración de la opción "cortar en 1 hora"
  updated_at            timestamptz not null default now()
);
insert into public.app_config default values;

-- ───────────────────────── Perfiles ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  dni         text,
  phone       text,
  role        text not null default 'user' check (role in ('user','inspector','admin')),
  onboarded   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ───────────────────────── Vehículos ─────────────────────────
create table public.vehicles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  plate      text not null,
  alias      text,
  created_at timestamptz not null default now(),
  -- Formatos AR: ABC123, AB123CD (Mercosur), 123ABC / A123BCD (motos)
  constraint vehicles_plate_format check (
    plate ~ '^([A-Z]{3}[0-9]{3}|[A-Z]{2}[0-9]{3}[A-Z]{2}|[0-9]{3}[A-Z]{3}|[A-Z][0-9]{3}[A-Z]{3})$'
  ),
  unique (user_id, plate)
);
create index vehicles_user_idx on public.vehicles(user_id);

-- ───────────────────────── Cajones (boxes) ─────────────────────────
create table public.parking_boxes (
  code    text primary key check (code ~ '^[0-9]{1,4}$'),
  zone    text,
  active  boolean not null default true
);

-- ───────────────────────── Billetera ─────────────────────────
create table public.wallets (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  balance_cents  bigint not null default 0 check (balance_cents >= 0),
  updated_at     timestamptz not null default now()
);

create table public.wallet_transactions (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  type                text not null check (type in ('topup','parking','refund','adjustment')),
  amount_cents        bigint not null,           -- + ingreso / − egreso
  balance_after_cents bigint not null,
  description         text,
  session_id          uuid,
  mp_payment_id       text unique,               -- idempotencia de pagos de Mercado Pago
  created_at          timestamptz not null default now()
);
create index wallet_tx_user_idx on public.wallet_transactions(user_id, created_at desc);

-- ───────────────────────── Estacionamientos ─────────────────────────
create table public.parking_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  vehicle_id         uuid references public.vehicles(id) on delete set null,
  plate              text not null,
  box_code           text not null references public.parking_boxes(code),
  started_at         timestamptz not null default now(),
  auto_end_at        timestamptz,               -- null = corte manual
  ended_at           timestamptz,
  status             text not null default 'active' check (status in ('active','finished')),
  end_reason         text check (end_reason in ('manual','auto_timer','no_balance','max_time')),
  price_per_hour_cents int not null,
  charged_cents      bigint not null default 0
);
create index parking_sessions_user_idx on public.parking_sessions(user_id, started_at desc);
-- Un vehículo y un cajón sólo pueden tener UNA sesión activa
create unique index parking_one_active_per_plate on public.parking_sessions(plate) where status = 'active';
create unique index parking_one_active_per_box   on public.parking_sessions(box_code) where status = 'active';

-- ───────────────────────── Alta automática de perfil + billetera ─────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'));
  insert into public.wallets (user_id) values (new.id);
  return new;
end $$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── Helpers ─────────────────────────
-- Costo de N minutos a la tarifa dada (redondeo al centavo)
create or replace function public._cost_cents(p_minutes int, p_price_per_hour int)
returns bigint language sql immutable set search_path = public as $$
  select round(p_minutes::numeric * p_price_per_hour / 60)::bigint
$$;

-- Minutos consumidos (fraccionado por minuto, mínimo 1)
create or replace function public._elapsed_minutes(p_started timestamptz, p_until timestamptz default now())
returns int language sql immutable set search_path = public as $$
  select greatest(1, ceil(extract(epoch from (p_until - p_started)) / 60.0))::int
$$;

-- Cierra una sesión y cobra. Uso interno (no expuesta a clientes).
create or replace function public._close_session(p_session_id uuid, p_reason text)
returns public.parking_sessions language plpgsql security definer set search_path = public as $$
declare
  s public.parking_sessions;
  w public.wallets;
  v_end timestamptz := now();
  v_minutes int;
  v_cost bigint;
begin
  select * into s from public.parking_sessions where id = p_session_id and status = 'active' for update;
  if not found then
    select * into s from public.parking_sessions where id = p_session_id;
    return s;
  end if;

  -- Si el corte automático ya pasó, se cobra sólo hasta ese momento
  if p_reason = 'auto_timer' and s.auto_end_at is not null and s.auto_end_at < v_end then
    v_end := s.auto_end_at;
  end if;

  v_minutes := public._elapsed_minutes(s.started_at, v_end);
  v_cost := public._cost_cents(v_minutes, s.price_per_hour_cents);

  select * into w from public.wallets where user_id = s.user_id for update;
  v_cost := least(v_cost, w.balance_cents);  -- nunca saldo negativo

  update public.wallets set balance_cents = balance_cents - v_cost, updated_at = now()
   where user_id = s.user_id returning * into w;

  insert into public.wallet_transactions (user_id, type, amount_cents, balance_after_cents, description, session_id)
  values (s.user_id, 'parking', -v_cost, w.balance_cents,
          'Estacionamiento ' || s.plate || ' · box ' || s.box_code || ' · ' || v_minutes || ' min', s.id);

  update public.parking_sessions
     set status = 'finished', ended_at = v_end, end_reason = p_reason, charged_cents = v_cost
   where id = s.id returning * into s;
  return s;
end $$;
revoke all on function public._close_session(uuid, text) from public, anon, authenticated;

-- ───────────────────────── API para la app ─────────────────────────
create or replace function public.start_parking(
  p_vehicle_id uuid,
  p_box_code text,
  p_auto_end boolean default false
) returns public.parking_sessions language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v public.vehicles;
  cfg public.app_config;
  w public.wallets;
  s public.parking_sessions;
  b public.parking_boxes;
begin
  if uid is null then raise exception 'No autenticado' using errcode = '28000'; end if;
  select * into cfg from public.app_config where id = 1;

  select * into v from public.vehicles where id = p_vehicle_id and user_id = uid;
  if not found then raise exception 'Vehículo no encontrado'; end if;

  select * into b from public.parking_boxes where code = lpad(trim(p_box_code), 4, '0') and active;
  if not found then
    select * into b from public.parking_boxes where code = trim(p_box_code) and active;
  end if;
  if not found then raise exception 'El box % no existe o no está habilitado', p_box_code; end if;

  select * into w from public.wallets where user_id = uid;
  if w.balance_cents < cfg.min_balance_to_start_cents then
    raise exception 'Saldo insuficiente. Cargá saldo para estacionar.' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.parking_sessions where plate = v.plate and status = 'active') then
    raise exception 'La patente % ya tiene un estacionamiento activo', v.plate;
  end if;
  if exists (select 1 from public.parking_sessions where box_code = b.code and status = 'active') then
    raise exception 'El box % ya está ocupado', b.code;
  end if;

  insert into public.parking_sessions (user_id, vehicle_id, plate, box_code, auto_end_at, price_per_hour_cents)
  values (uid, v.id, v.plate, b.code,
          case when p_auto_end then now() + make_interval(mins => cfg.auto_end_minutes) end,
          cfg.price_per_hour_cents)
  returning * into s;
  return s;
end $$;

create or replace function public.stop_parking(p_session_id uuid)
returns public.parking_sessions language plpgsql security definer set search_path = public as $$
declare s public.parking_sessions;
begin
  select * into s from public.parking_sessions where id = p_session_id and user_id = auth.uid();
  if not found then raise exception 'Estacionamiento no encontrado'; end if;
  return public._close_session(p_session_id, 'manual');
end $$;

-- Activar/desactivar el corte automático de una sesión en curso
create or replace function public.set_auto_end(p_session_id uuid, p_enabled boolean)
returns public.parking_sessions language plpgsql security definer set search_path = public as $$
declare s public.parking_sessions; cfg public.app_config;
begin
  select * into cfg from public.app_config where id = 1;
  update public.parking_sessions
     set auto_end_at = case when p_enabled then now() + make_interval(mins => cfg.auto_end_minutes) end
   where id = p_session_id and user_id = auth.uid() and status = 'active'
   returning * into s;
  if not found then raise exception 'Estacionamiento activo no encontrado'; end if;
  return s;
end $$;

-- Para inspectores: ¿esta patente tiene estacionamiento vigente?
create or replace function public.check_plate(p_plate text)
returns table (plate text, active boolean, box_code text, started_at timestamptz, auto_end_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare v_plate text := upper(regexp_replace(p_plate, '[^A-Za-z0-9]', '', 'g'));
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('inspector','admin')) then
    raise exception 'Sin permisos' using errcode = '42501';
  end if;
  return query
    select v_plate, (ps.id is not null), ps.box_code, ps.started_at, ps.auto_end_at
    from (select 1) x
    left join public.parking_sessions ps on ps.plate = v_plate and ps.status = 'active';
end $$;

-- Acredita saldo (webhook de Mercado Pago, con service_role). Idempotente por mp_payment_id.
create or replace function public.credit_wallet(p_user_id uuid, p_amount_cents bigint, p_mp_payment_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare w public.wallets;
begin
  if p_amount_cents <= 0 then raise exception 'Monto inválido'; end if;
  begin
    insert into public.wallet_transactions (user_id, type, amount_cents, balance_after_cents, description, mp_payment_id)
    values (p_user_id, 'topup', p_amount_cents, 0, 'Carga de saldo · Mercado Pago', p_mp_payment_id);
  exception when unique_violation then
    return false; -- ya procesado
  end;
  update public.wallets set balance_cents = balance_cents + p_amount_cents, updated_at = now()
   where user_id = p_user_id returning * into w;
  update public.wallet_transactions set balance_after_cents = w.balance_cents
   where mp_payment_id = p_mp_payment_id;
  return true;
end $$;
revoke all on function public.credit_wallet(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.credit_wallet(uuid, bigint, text) to service_role;

-- Cierre automático: se ejecuta cada minuto con pg_cron
create or replace function public.close_due_sessions()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; cfg public.app_config;
begin
  select * into cfg from public.app_config where id = 1;
  for r in
    select ps.id,
      case
        when ps.auto_end_at is not null and ps.auto_end_at <= now() then 'auto_timer'
        when ps.started_at + make_interval(mins => cfg.max_session_minutes) <= now() then 'max_time'
        else 'no_balance'
      end as reason
    from public.parking_sessions ps
    join public.wallets w on w.user_id = ps.user_id
    where ps.status = 'active'
      and (
        (ps.auto_end_at is not null and ps.auto_end_at <= now())
        or ps.started_at + make_interval(mins => cfg.max_session_minutes) <= now()
        or public._cost_cents(public._elapsed_minutes(ps.started_at), ps.price_per_hour_cents) >= w.balance_cents
      )
  loop
    perform public._close_session(r.id, r.reason);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.close_due_sessions() from public, anon, authenticated;

-- ───────────────────────── RLS ─────────────────────────
alter table public.app_config          enable row level security;
alter table public.profiles            enable row level security;
alter table public.vehicles            enable row level security;
alter table public.parking_boxes       enable row level security;
alter table public.wallets             enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.parking_sessions    enable row level security;

create policy "config legible"   on public.app_config    for select to authenticated using (true);
create policy "boxes legibles"   on public.parking_boxes for select to authenticated using (true);

create policy "perfil propio: leer"       on public.profiles for select to authenticated using (id = auth.uid());
create policy "perfil propio: actualizar" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "vehiculos propios: leer"      on public.vehicles for select to authenticated using (user_id = auth.uid());
create policy "vehiculos propios: crear"     on public.vehicles for insert to authenticated with check (user_id = auth.uid());
create policy "vehiculos propios: editar"    on public.vehicles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "vehiculos propios: borrar"    on public.vehicles for delete to authenticated using (user_id = auth.uid());

create policy "billetera propia"       on public.wallets             for select to authenticated using (user_id = auth.uid());
create policy "movimientos propios"    on public.wallet_transactions for select to authenticated using (user_id = auth.uid());
create policy "sesiones propias"       on public.parking_sessions    for select to authenticated using (user_id = auth.uid());

-- El usuario NO puede cambiarse el rol ni el flag de onboarding por fuera de la app: restringimos columnas editables
revoke update on public.profiles from authenticated;
grant  update (full_name, dni, phone, onboarded) on public.profiles to authenticated;

-- Funciones expuestas a la app
revoke all on function public.start_parking(uuid, text, boolean) from public, anon;
revoke all on function public.stop_parking(uuid)                 from public, anon;
revoke all on function public.set_auto_end(uuid, boolean)        from public, anon;
revoke all on function public.check_plate(text)                  from public, anon;
grant execute on function public.start_parking(uuid, text, boolean) to authenticated;
grant execute on function public.stop_parking(uuid)                 to authenticated;
grant execute on function public.set_auto_end(uuid, boolean)        to authenticated;
grant execute on function public.check_plate(text)                  to authenticated;

-- Realtime para que la app vea cambios de saldo / sesión al instante
alter publication supabase_realtime add table public.wallets, public.parking_sessions;

-- ───────────────────────── Cron (cada minuto) ─────────────────────────
-- Requiere pg_cron (Database > Extensions en Supabase).
create extension if not exists pg_cron;
select cron.schedule('close-due-sessions', '* * * * *', $$select public.close_due_sessions()$$);
