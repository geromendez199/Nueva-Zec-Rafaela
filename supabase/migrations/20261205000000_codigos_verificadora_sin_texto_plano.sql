-- Códigos de verificadora fuera de la base: dejan de guardarse en texto plano.
-- La contraseña real queda hasheada en auth.users; el login por código no lee profiles.access_code.
-- El código se devuelve una sola vez al crear o regenerar, y el panel admin no lo vuelve a mostrar.
-- Consecuencia: las verificadoras existentes pierden la vista del código; para entregarlo de nuevo hay que regenerarlo.

create or replace function public.admin_create_verifier(p_full_name text)
returns text
language plpgsql
security definer
set search_path to 'public', 'auth', 'extensions'
as $function$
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
  insert into public.profiles (id, full_name, role, onboarded)
  values (v_id, trim(p_full_name), 'inspector', true)
  on conflict (id) do update set role = 'inspector', full_name = excluded.full_name, onboarded = true;
  insert into public.wallets (user_id) values (v_id) on conflict (user_id) do nothing;
  perform public._audit('verifier.created', 'profile', v_id::text, jsonb_build_object('full_name', trim(p_full_name)));
  return v_code;
end $function$;

create or replace function public.admin_regen_code(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path to 'public', 'auth', 'extensions'
as $function$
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
  perform public._audit('verifier.code_regen', 'profile', p_user_id::text, null);
  return v_code;
end $function$;

-- El tipo de retorno cambia (sin access_code): hay que soltar la función y volver a otorgar permisos.
drop function if exists public.admin_list_verifiers();
create function public.admin_list_verifiers()
returns table (id uuid, full_name text, created_at timestamptz, disabled_at timestamptz)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public._assert_admin();
  return query select p.id, p.full_name, p.created_at, p.disabled_at
    from public.profiles p where p.role = 'inspector' order by p.created_at desc;
end $function$;
revoke all on function public.admin_list_verifiers() from public, anon;
grant execute on function public.admin_list_verifiers() to authenticated;

alter table public.profiles drop column if exists access_code;
