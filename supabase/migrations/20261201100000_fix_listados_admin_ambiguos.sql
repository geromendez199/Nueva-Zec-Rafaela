-- Corrección: admin_list_infractions y admin_list_users fallaban siempre con
-- "column reference "id" is ambiguous" (42702). Declaran RETURNS TABLE(id ...) y el chequeo de admin
-- usaba `where id = auth.uid()` sin calificar, que choca con la columna de salida `id`.
-- Se reemplaza por _assert_admin() (que no tiene ese conflicto). El panel de Infracciones no cargaba.

create or replace function public.admin_list_infractions(p_status text default null)
returns table (id uuid, plate text, box_code text, observations text, had_active_session boolean,
               status text, created_at timestamptz, inspector_name text)
language plpgsql security definer set search_path = public, auth as $$
begin
  perform public._assert_admin();
  return query
    select i.id, i.plate, i.box_code, i.observations, i.had_active_session, i.status, i.created_at,
           coalesce(pr.full_name, 'Inspector')
    from public.infractions i
    left join public.profiles pr on pr.id = i.inspector_id
    where p_status is null or i.status = p_status
    order by i.created_at desc;
end $$;
revoke all on function public.admin_list_infractions(text) from public, anon;
grant execute on function public.admin_list_infractions(text) to authenticated;

create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, role text, created_at timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  perform public._assert_admin();
  return query
    select p.id, u.email::text, p.full_name, p.role, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end $$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;
