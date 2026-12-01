-- Panel admin + verificación de infracciones

-- ───────────── Infracciones (autos que no pagan) ─────────────
create table public.infractions (
  id                  uuid primary key default gen_random_uuid(),
  plate               text not null,
  box_code            text,
  inspector_id        uuid references auth.users(id) on delete set null,
  observations        text,
  had_active_session  boolean not null default false,  -- ¿estaba pagando al momento de controlar?
  lat                 double precision,
  lng                 double precision,
  status              text not null default 'pendiente' check (status in ('pendiente','enviada','anulada')),
  created_at          timestamptz not null default now()
);
create index infractions_created_idx on public.infractions(created_at desc);
create index infractions_plate_idx on public.infractions(plate);

alter table public.infractions enable row level security;

-- Inspector ve/gestiona lo suyo; admin ve/gestiona todo.
create policy "infracciones: inspector ve las propias" on public.infractions
  for select to authenticated
  using (
    inspector_id = auth.uid()
    or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );
create policy "infracciones: admin actualiza" on public.infractions
  for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

-- ───────────── Registrar una infracción (inspector/admin) ─────────────
create or replace function public.report_infraction(
  p_plate text,
  p_box_code text default null,
  p_observations text default null,
  p_lat double precision default null,
  p_lng double precision default null
) returns public.infractions language plpgsql security definer set search_path = public as $$
declare
  v_plate text := upper(regexp_replace(p_plate, '[^A-Za-z0-9]', '', 'g'));
  v_active boolean;
  rec public.infractions;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('inspector','admin')) then
    raise exception 'Sin permisos para registrar infracciones' using errcode = '42501';
  end if;
  select exists (select 1 from public.parking_sessions where plate = v_plate and status = 'active') into v_active;

  insert into public.infractions (plate, box_code, inspector_id, observations, had_active_session, lat, lng)
  values (v_plate, nullif(trim(coalesce(p_box_code,'')),''), auth.uid(), p_observations, v_active, p_lat, p_lng)
  returning * into rec;
  return rec;
end $$;
revoke all on function public.report_infraction(text, text, text, double precision, double precision) from public, anon;
grant execute on function public.report_infraction(text, text, text, double precision, double precision) to authenticated;

-- ───────────── Admin: gestionar roles (habilitar verificadores) ─────────────
create or replace function public.admin_set_role(p_email text, p_role text)
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador puede cambiar roles' using errcode = '42501';
  end if;
  if p_role not in ('user','inspector','admin') then
    raise exception 'Rol inválido';
  end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then raise exception 'No existe un usuario con ese email'; end if;
  update public.profiles set role = p_role where id = v_id;
end $$;
revoke all on function public.admin_set_role(text, text) from public, anon;
grant execute on function public.admin_set_role(text, text) to authenticated;

-- ───────────── Admin: listar usuarios (con email y rol) ─────────────
create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, role text, created_at timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.full_name, p.role, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end $$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- Admin puede ver nombre del inspector en cada infracción
create or replace function public.admin_list_infractions(p_status text default null)
returns table (id uuid, plate text, box_code text, observations text, had_active_session boolean,
               status text, created_at timestamptz, inspector_name text)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo un administrador' using errcode = '42501';
  end if;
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
