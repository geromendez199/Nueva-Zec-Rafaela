-- Opciones para inspectores: verificación enriquecida, consulta por box,
-- reglas de integridad al registrar infracciones y anulación de errores propios.

-- Guarda común: inspector o admin.
create or replace function public._assert_inspector()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('inspector','admin')) then
    raise exception 'Sin permisos' using errcode = '42501';
  end if;
end $$;
revoke all on function public._assert_inspector() from public, anon, authenticated;

-- Verificación: además de si paga, muestra si cortó hace poco (últimos 15 min)
-- y si ya tiene infracciones recientes (últimas 24 h) para no duplicar.
drop function if exists public.check_plate(text);
create or replace function public.check_plate(p_plate text)
returns table (plate text, active boolean, box_code text, started_at timestamptz, auto_end_at timestamptz,
               last_ended_at timestamptz, last_end_reason text, recent_infractions int, last_infraction_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare v_plate text := upper(regexp_replace(coalesce(p_plate,''), '[^A-Za-z0-9]', '', 'g'));
begin
  perform public._assert_inspector();
  return query
    select v_plate,
           (a.id is not null), a.box_code, a.started_at, a.auto_end_at,
           f.ended_at, f.end_reason,
           (select count(*)::int from public.infractions i
             where i.plate = v_plate and i.status <> 'anulada' and i.created_at > now() - interval '24 hours'),
           (select max(i.created_at) from public.infractions i where i.plate = v_plate and i.status <> 'anulada')
    from (select 1) x
    left join lateral (select ps.* from public.parking_sessions ps where ps.plate = v_plate and ps.status = 'active' limit 1) a on true
    left join lateral (select ps.ended_at, ps.end_reason from public.parking_sessions ps
                        where ps.plate = v_plate and ps.status = 'finished' and ps.ended_at > now() - interval '15 minutes'
                        order by ps.ended_at desc limit 1) f on true;
end $$;
revoke all on function public.check_plate(text) from public, anon;
grant execute on function public.check_plate(text) to authenticated;

-- Consulta por box: ¿quién lo ocupa? (sólo patente y horarios, ningún dato personal)
create or replace function public.check_box(p_box text)
returns table (box_code text, zone text, exists_box boolean, occupied boolean, plate text, started_at timestamptz, auto_end_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare b public.parking_boxes; v_code text := trim(coalesce(p_box,''));
begin
  perform public._assert_inspector();
  if v_code !~ '^[0-9]{1,4}$' then raise exception 'Box inválido'; end if;
  select * into b from public.parking_boxes where code = lpad(v_code, 4, '0') and active;
  if not found then select * into b from public.parking_boxes where code = v_code and active; end if;
  if not found then
    return query select v_code, null::text, false, false, null::text, null::timestamptz, null::timestamptz;
    return;
  end if;
  return query
    select b.code, b.zone, true, (ps.id is not null), ps.plate, ps.started_at, ps.auto_end_at
    from (select 1) x
    left join public.parking_sessions ps on ps.box_code = b.code and ps.status = 'active';
end $$;
revoke all on function public.check_box(text) from public, anon;
grant execute on function public.check_box(text) to authenticated;

-- Registrar infracción con reglas de integridad:
--  · patente válida; · no se multa a quien está pagando; · sin duplicados (60 min);
--  · box (si se informa) debe existir; · observaciones hasta 500 caracteres.
create or replace function public.report_infraction(
  p_plate text,
  p_box_code text default null,
  p_observations text default null,
  p_lat double precision default null,
  p_lng double precision default null
) returns public.infractions language plpgsql security definer set search_path = public as $$
declare
  v_plate text := upper(regexp_replace(coalesce(p_plate,''), '[^A-Za-z0-9]', '', 'g'));
  v_box text := nullif(trim(coalesce(p_box_code,'')), '');
  v_obs text := nullif(trim(coalesce(p_observations,'')), '');
  v_last timestamptz;
  rec public.infractions;
begin
  perform public._assert_inspector();
  if v_plate !~ '^([A-Z]{3}[0-9]{3}|[A-Z]{2}[0-9]{3}[A-Z]{2}|[0-9]{3}[A-Z]{3}|[A-Z][0-9]{3}[A-Z]{3})$' then
    raise exception 'Patente inválida';
  end if;
  if v_obs is not null and length(v_obs) > 500 then raise exception 'Las observaciones admiten hasta 500 caracteres'; end if;
  if exists (select 1 from public.parking_sessions where plate = v_plate and status = 'active') then
    raise exception 'La patente % está pagando: no corresponde infracción', v_plate;
  end if;
  select max(created_at) into v_last from public.infractions
   where plate = v_plate and status <> 'anulada' and created_at > now() - interval '60 minutes';
  if v_last is not null then
    raise exception 'Esa patente ya tiene una infracción registrada hace % min', greatest(1, floor(extract(epoch from now() - v_last) / 60))::int;
  end if;
  if v_box is not null and not exists (select 1 from public.parking_boxes where code in (v_box, lpad(v_box, 4, '0'))) then
    raise exception 'El box % no existe', v_box;
  end if;
  insert into public.infractions (plate, box_code, inspector_id, observations, had_active_session, lat, lng)
  values (v_plate, case when v_box is null then null else lpad(v_box, 4, '0') end, auth.uid(), v_obs, false, p_lat, p_lng)
  returning * into rec;
  return rec;
end $$;
revoke all on function public.report_infraction(text, text, text, double precision, double precision) from public, anon;
grant execute on function public.report_infraction(text, text, text, double precision, double precision) to authenticated;

-- Anular un error propio: sólo infracciones PENDIENTES del propio inspector, dentro de 15 minutos.
create or replace function public.inspector_cancel_infraction(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare i public.infractions;
begin
  perform public._assert_inspector();
  select * into i from public.infractions where id = p_id and inspector_id = auth.uid();
  if not found then raise exception 'Infracción no encontrada'; end if;
  if i.status <> 'pendiente' then raise exception 'Sólo se pueden anular infracciones pendientes'; end if;
  if i.created_at < now() - interval '15 minutes' then raise exception 'Pasaron más de 15 minutos: pedile la anulación al administrador'; end if;
  update public.infractions set status = 'anulada' where id = p_id;
end $$;
revoke all on function public.inspector_cancel_infraction(uuid) from public, anon;
grant execute on function public.inspector_cancel_infraction(uuid) to authenticated;
