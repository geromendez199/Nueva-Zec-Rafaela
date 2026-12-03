-- Gestión completa de personas verificadoras desde el panel admin:
-- listar (con estado), renombrar, habilitar/deshabilitar y eliminar.

alter table public.profiles add column if not exists disabled_at timestamptz;

-- Guarda común: sólo admin. Sólo se invoca desde otras funciones security definer.
create or replace function public._assert_admin()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador' using errcode = '42501';
  end if;
end $$;
revoke all on function public._assert_admin() from public, anon, authenticated;

-- Guarda común: el id debe pertenecer a una verificadora (no a ciudadanos ni admins).
create or replace function public._assert_verifier(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = p_user_id and role = 'inspector') then
    raise exception 'Verificadora no encontrada';
  end if;
end $$;
revoke all on function public._assert_verifier(uuid) from public, anon, authenticated;

-- Listado con estado. Cambia la firma de retorno: se recrea.
drop function if exists public.admin_list_verifiers();
create or replace function public.admin_list_verifiers()
returns table (id uuid, full_name text, access_code text, created_at timestamptz, disabled_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform public._assert_admin();
  return query select p.id, p.full_name, p.access_code, p.created_at, p.disabled_at
    from public.profiles p where p.role = 'inspector' order by p.created_at desc;
end $$;
revoke all on function public.admin_list_verifiers() from public, anon;
grant execute on function public.admin_list_verifiers() to authenticated;

-- Renombrar.
create or replace function public.admin_update_verifier(p_user_id uuid, p_full_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._assert_admin();
  perform public._assert_verifier(p_user_id);
  if length(trim(coalesce(p_full_name, ''))) < 3 then raise exception 'Ingresá el nombre de la persona'; end if;
  update public.profiles set full_name = trim(p_full_name) where id = p_user_id;
  perform public._audit('verifier.updated', 'profile', p_user_id::text, jsonb_build_object('full_name', trim(p_full_name)));
end $$;
revoke all on function public.admin_update_verifier(uuid, text) from public, anon;
grant execute on function public.admin_update_verifier(uuid, text) to authenticated;

-- Habilitar / deshabilitar. Deshabilitar bloquea el login (banned_until) sin borrar la cuenta
-- ni el historial de infracciones. Reactivar levanta el bloqueo; el código no cambia.
create or replace function public.admin_set_verifier_active(p_user_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  perform public._assert_admin();
  perform public._assert_verifier(p_user_id);
  update public.profiles set disabled_at = case when p_active then null else now() end where id = p_user_id;
  update auth.users set banned_until = case when p_active then null else 'infinity'::timestamptz end, updated_at = now()
   where id = p_user_id;
  perform public._audit(case when p_active then 'verifier.enabled' else 'verifier.disabled' end,
                        'profile', p_user_id::text, null);
end $$;
revoke all on function public.admin_set_verifier_active(uuid, boolean) from public, anon;
grant execute on function public.admin_set_verifier_active(uuid, boolean) to authenticated;

-- Eliminar. Borra auth.users; en cascada caen profiles y wallets. Las infracciones
-- conservan su registro con inspector_id en null.
create or replace function public.admin_delete_verifier(p_user_id uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_name text;
begin
  perform public._assert_admin();
  perform public._assert_verifier(p_user_id);
  select full_name into v_name from public.profiles where id = p_user_id;
  perform public._audit('verifier.deleted', 'profile', p_user_id::text, jsonb_build_object('full_name', v_name));
  delete from auth.users where id = p_user_id;
end $$;
revoke all on function public.admin_delete_verifier(uuid) from public, anon;
grant execute on function public.admin_delete_verifier(uuid) to authenticated;
