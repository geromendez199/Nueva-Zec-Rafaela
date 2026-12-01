-- Hardening: índices de FKs, RLS optimizada (menos reevaluación), auditoría funcional y throttle de registro.

-- 1. Índices de claves foráneas
create index if not exists infractions_inspector_idx on public.infractions(inspector_id);
create index if not exists parking_sessions_vehicle_idx on public.parking_sessions(vehicle_id);

-- 2. RLS optimizada: auth.uid() envuelto en (select ...) para evaluarse una sola vez por consulta.
drop policy if exists "perfil propio: leer" on public.profiles;
create policy "perfil propio: leer" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "perfil propio: actualizar" on public.profiles;
create policy "perfil propio: actualizar" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists "vehiculos propios: leer" on public.vehicles;
create policy "vehiculos propios: leer" on public.vehicles for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "vehiculos propios: crear" on public.vehicles;
create policy "vehiculos propios: crear" on public.vehicles for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "vehiculos propios: editar" on public.vehicles;
create policy "vehiculos propios: editar" on public.vehicles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "vehiculos propios: borrar" on public.vehicles;
create policy "vehiculos propios: borrar" on public.vehicles for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists "billetera propia" on public.wallets;
create policy "billetera propia" on public.wallets for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "movimientos propios" on public.wallet_transactions;
create policy "movimientos propios" on public.wallet_transactions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "sesiones propias" on public.parking_sessions;
create policy "sesiones propias" on public.parking_sessions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "infracciones: inspector ve las propias" on public.infractions;
create policy "infracciones: inspector ve las propias" on public.infractions for select to authenticated
  using (inspector_id = (select auth.uid())
         or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'));
drop policy if exists "infracciones: admin actualiza" on public.infractions;
create policy "infracciones: admin actualiza" on public.infractions for update to authenticated
  using (exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'))
  with check (exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'));

-- 3. Auditoría funcional
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null, entity text not null, entity_id text, detail jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log(created_at desc);
create index if not exists audit_log_entity_idx on public.audit_log(entity, entity_id);
create index if not exists audit_log_actor_idx on public.audit_log(actor_id);
alter table public.audit_log enable row level security;
drop policy if exists "auditoría: solo admin lee" on public.audit_log;
create policy "auditoría: solo admin lee" on public.audit_log for select to authenticated
  using (exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'));

create or replace function public._audit(p_action text, p_entity text, p_entity_id text, p_detail jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, detail)
  values (auth.uid(), p_action, p_entity, p_entity_id, p_detail);
end $$;
revoke all on function public._audit(text, text, text, jsonb) from public, anon, authenticated;

create or replace function public._audit_infraction() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public._audit('infraction.created', 'infraction', new.id::text,
      jsonb_build_object('plate', new.plate, 'box', new.box_code, 'had_active_session', new.had_active_session));
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    perform public._audit('infraction.status', 'infraction', new.id::text,
      jsonb_build_object('from', old.status, 'to', new.status, 'plate', new.plate));
  end if;
  return new;
end $$;
drop trigger if exists audit_infractions on public.infractions;
create trigger audit_infractions after insert or update on public.infractions
  for each row execute function public._audit_infraction();

create or replace function public._audit_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    perform public._audit('role.changed', 'profile', new.id::text, jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  return new;
end $$;
drop trigger if exists audit_role on public.profiles;
create trigger audit_role after update on public.profiles
  for each row execute function public._audit_role();

-- 4. Throttle de registro (defensa en profundidad)
create table if not exists public.signup_log (id bigint generated always as identity primary key, created_at timestamptz not null default now());
create index if not exists signup_log_created_idx on public.signup_log(created_at desc);
alter table public.signup_log enable row level security; -- sin policies: inaccesible desde la API

-- register_citizen con throttle; admin_create_verifier/admin_regen_code con auditoría.
create or replace function public.register_citizen(
  p_dni text, p_password text, p_full_name text, p_phone text, p_plate text
) returns void language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  v_dni text := regexp_replace(coalesce(p_dni,''), '\D', '', 'g');
  v_plate text := upper(regexp_replace(coalesce(p_plate,''), '[^A-Za-z0-9]', '', 'g'));
  v_email text; v_id uuid; v_recent int;
begin
  select count(*) into v_recent from public.signup_log where created_at > now() - interval '1 minute';
  if v_recent >= 60 then raise exception 'Hay muchas altas en este momento. Probá de nuevo en un minuto.' using errcode = '53400'; end if;
  if v_dni !~ '^\d{7,8}$' then raise exception 'DNI inválido (7 u 8 dígitos)'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'La contraseña debe tener al menos 6 caracteres'; end if;
  if coalesce(trim(p_full_name),'') = '' then raise exception 'Ingresá tu nombre'; end if;
  if v_plate !~ '^([A-Z]{3}[0-9]{3}|[A-Z]{2}[0-9]{3}[A-Z]{2}|[0-9]{3}[A-Z]{3}|[A-Z][0-9]{3}[A-Z]{3})$' then
    raise exception 'La patente no es válida';
  end if;
  v_email := 'dni' || v_dni || '@ciudadano.zec';
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'Ya existe una cuenta con ese DNI'; end if;
  v_id := gen_random_uuid();
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    v_email, crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('full_name', trim(p_full_name)), now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', v_id::text, now(), now(), now());
  insert into public.profiles (id, full_name, dni, phone, role, onboarded)
  values (v_id, trim(p_full_name), v_dni, regexp_replace(coalesce(p_phone,''),'\D','','g'), 'user', true)
  on conflict (id) do update set full_name = excluded.full_name, dni = excluded.dni, phone = excluded.phone, onboarded = true;
  insert into public.wallets (user_id) values (v_id) on conflict (user_id) do nothing;
  insert into public.vehicles (user_id, plate) values (v_id, v_plate) on conflict do nothing;
  insert into public.signup_log default values;
end $$;

create or replace function public.admin_create_verifier(p_full_name text)
returns text language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_id uuid; v_code text; v_email text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador' using errcode = '42501';
  end if;
  if coalesce(trim(p_full_name),'') = '' then raise exception 'Ingresá el nombre'; end if;
  v_code := 'ZEC' || upper(encode(gen_random_bytes(5), 'hex'));
  v_email := lower(v_code) || '@verificador.zec';
  v_id := gen_random_uuid();
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    v_email, crypt(v_code, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('full_name', trim(p_full_name)), now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', v_id::text, now(), now(), now());
  insert into public.profiles (id, full_name, role, onboarded, access_code)
  values (v_id, trim(p_full_name), 'inspector', true, v_code)
  on conflict (id) do update set role = 'inspector', full_name = excluded.full_name, onboarded = true, access_code = excluded.access_code;
  insert into public.wallets (user_id) values (v_id) on conflict (user_id) do nothing;
  perform public._audit('verifier.created', 'profile', v_id::text, jsonb_build_object('full_name', trim(p_full_name)));
  return v_code;
end $$;

create or replace function public.admin_regen_code(p_user_id uuid)
returns text language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_code text; v_email text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador' using errcode = '42501';
  end if;
  v_code := 'ZEC' || upper(encode(gen_random_bytes(5), 'hex'));
  v_email := lower(v_code) || '@verificador.zec';
  update auth.users set email = v_email, encrypted_password = crypt(v_code, gen_salt('bf')), updated_at = now() where id = p_user_id;
  if not found then raise exception 'Verificadora no encontrada'; end if;
  update auth.identities set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(v_email)), updated_at = now()
   where user_id = p_user_id and provider = 'email';
  update public.profiles set access_code = v_code where id = p_user_id;
  perform public._audit('verifier.code_regen', 'profile', p_user_id::text, null);
  return v_code;
end $$;
