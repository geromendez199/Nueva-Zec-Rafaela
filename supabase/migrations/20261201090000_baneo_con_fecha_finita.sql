-- Corrección: deshabilitar una verificadora usaba banned_until = 'infinity'. El servicio de auth
-- (GoTrue) no puede leer ese valor (Scan error en *time.Time) y el login respondía 500.
-- Se usa una fecha finita lejana: el bloqueo es el mismo y el login responde un 400 limpio.

create or replace function public.admin_set_verifier_active(p_user_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  perform public._assert_admin();
  perform public._assert_verifier(p_user_id);
  update public.profiles set disabled_at = case when p_active then null else now() end where id = p_user_id;
  update auth.users set banned_until = case when p_active then null else now() + interval '100 years' end, updated_at = now()
   where id = p_user_id;
  perform public._audit(case when p_active then 'verifier.enabled' else 'verifier.disabled' end,
                        'profile', p_user_id::text, null);
end $$;
revoke all on function public.admin_set_verifier_active(uuid, boolean) from public, anon;
grant execute on function public.admin_set_verifier_active(uuid, boolean) to authenticated;

-- Repara cuentas que hubieran quedado con 'infinity'.
update auth.users set banned_until = now() + interval '100 years' where banned_until = 'infinity';
