-- Correcciones de la auditoría de hardening (ver AUDIT.md, pasada 2).
--
-- 1. Se quita el throttle global de altas. Contaba las altas de TODO el sistema, por lo que
--    un script podía bloquear el registro de todos los vecinos. Un límite real por origen
--    (IP) no es posible en SQL: se implementa en el borde (Edge Function o WAF), no aquí.
-- 2. La tabla signup_log sólo existía para ese throttle. Guarda sólo marcas de tiempo, sin
--    datos personales, por lo que se elimina.
-- 3. credit_wallet: si el usuario no tiene billetera, falla explícitamente en vez de
--    devolver éxito con el pago sin acreditar.

drop table if exists public.signup_log;

create or replace function public.register_citizen(
  p_dni text, p_password text, p_full_name text, p_phone text, p_plate text
) returns void language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  v_dni text := regexp_replace(coalesce(p_dni,''), '\D', '', 'g');
  v_plate text := upper(regexp_replace(coalesce(p_plate,''), '[^A-Za-z0-9]', '', 'g'));
  v_email text; v_id uuid;
begin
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
end $$;

create or replace function public.credit_wallet(p_user_id uuid, p_amount_cents bigint, p_mp_payment_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare w public.wallets;
begin
  if p_amount_cents <= 0 then raise exception 'Monto inválido'; end if;
  perform 1 from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'El usuario no tiene billetera; no se acreditó el pago %', p_mp_payment_id; end if;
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
