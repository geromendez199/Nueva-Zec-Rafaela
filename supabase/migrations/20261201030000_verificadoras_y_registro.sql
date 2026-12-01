-- Ciudadanos por DNI + contraseña, y personas verificadoras por código generado por el admin.
-- (pgcrypto vive en el schema `extensions` en Supabase: se incluye en search_path.)
alter table public.profiles add column if not exists access_code text;

-- Registro de ciudadano (self-service). Email sintético por DNI, sin confirmación por correo.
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
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Ya existe una cuenta con ese DNI';
  end if;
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
revoke all on function public.register_citizen(text, text, text, text, text) from public;
grant execute on function public.register_citizen(text, text, text, text, text) to anon, authenticated;

-- Alta de persona verificadora: genera un código largo; email sintético = code@verificador.zec, password = código.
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
  return v_code;
end $$;
revoke all on function public.admin_create_verifier(text) from public, anon;
grant execute on function public.admin_create_verifier(text) to authenticated;

create or replace function public.admin_regen_code(p_user_id uuid)
returns text language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_code text; v_email text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador' using errcode = '42501';
  end if;
  v_code := 'ZEC' || upper(encode(gen_random_bytes(5), 'hex'));
  v_email := lower(v_code) || '@verificador.zec';
  update auth.users set email = v_email, encrypted_password = crypt(v_code, gen_salt('bf')), updated_at = now()
   where id = p_user_id;
  if not found then raise exception 'Verificadora no encontrada'; end if;
  update auth.identities set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(v_email)), updated_at = now()
   where user_id = p_user_id and provider = 'email';
  update public.profiles set access_code = v_code where id = p_user_id;
  return v_code;
end $$;
revoke all on function public.admin_regen_code(uuid) from public, anon;
grant execute on function public.admin_regen_code(uuid) to authenticated;

create or replace function public.admin_list_verifiers()
returns table (id uuid, full_name text, access_code text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador' using errcode = '42501';
  end if;
  return query select p.id, p.full_name, p.access_code, p.created_at
    from public.profiles p where p.role = 'inspector' order by p.created_at desc;
end $$;
revoke all on function public.admin_list_verifiers() from public, anon;
grant execute on function public.admin_list_verifiers() to authenticated;

-- Limpieza de la versión anterior (DNI+PIN), reemplazada por el código.
drop function if exists public.admin_create_verifier(text, text, text);
drop function if exists public.admin_reset_verifier_pin(text, text);
