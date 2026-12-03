-- Evidencia en infracciones: foto (Storage privado) y ubicación GPS validada.

alter table public.infractions add column if not exists photo_path text;

-- Bucket privado de evidencia. Sólo se crea donde existe Storage (en la base de pruebas local no).
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('infraction-evidence', 'infraction-evidence', false, 5242880, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do update set public = false, file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

    execute 'drop policy if exists "evidencia: personal sube en su carpeta" on storage.objects';
    execute $p$create policy "evidencia: personal sube en su carpeta" on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'infraction-evidence'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('inspector','admin'))
      )$p$;

    execute 'drop policy if exists "evidencia: lee el autor o el admin" on storage.objects';
    execute $p$create policy "evidencia: lee el autor o el admin" on storage.objects
      for select to authenticated
      using (
        bucket_id = 'infraction-evidence'
        and (
          (storage.foldername(name))[1] = (select auth.uid())::text
          or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
        )
      )$p$;
  end if;
end $$;

-- Nueva firma (con foto): se elimina la anterior para no dejar sobrecargas ambiguas.
drop function if exists public.report_infraction(text, text, text, double precision, double precision);
create or replace function public.report_infraction(
  p_plate text,
  p_box_code text default null,
  p_observations text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_photo_path text default null
) returns public.infractions language plpgsql security definer set search_path = public as $$
declare
  v_plate text := upper(regexp_replace(coalesce(p_plate,''), '[^A-Za-z0-9]', '', 'g'));
  v_box text := nullif(trim(coalesce(p_box_code,'')), '');
  v_obs text := nullif(trim(coalesce(p_observations,'')), '');
  v_photo text := nullif(trim(coalesce(p_photo_path,'')), '');
  v_last timestamptz;
  rec public.infractions;
begin
  perform public._assert_inspector();
  if v_plate !~ '^([A-Z]{3}[0-9]{3}|[A-Z]{2}[0-9]{3}[A-Z]{2}|[0-9]{3}[A-Z]{3}|[A-Z][0-9]{3}[A-Z]{3})$' then
    raise exception 'Patente inválida';
  end if;
  if v_obs is not null and length(v_obs) > 500 then raise exception 'Las observaciones admiten hasta 500 caracteres'; end if;
  if (p_lat is null) <> (p_lng is null) then raise exception 'La ubicación debe tener latitud y longitud'; end if;
  if p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180) then
    raise exception 'Ubicación inválida';
  end if;
  if v_photo is not null then
    if v_photo !~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{8,80}\.(jpg|jpeg|png|webp)$') then
      raise exception 'Foto inválida';
    end if;
    if to_regclass('storage.objects') is not null then
      declare v_ok boolean;
      begin
        execute 'select exists (select 1 from storage.objects where bucket_id = ''infraction-evidence'' and name = $1)' into v_ok using v_photo;
        if not v_ok then raise exception 'La foto no se subió correctamente'; end if;
      end;
    end if;
  end if;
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
  insert into public.infractions (plate, box_code, inspector_id, observations, had_active_session, lat, lng, photo_path)
  values (v_plate, case when v_box is null then null else lpad(v_box, 4, '0') end, auth.uid(), v_obs, false, p_lat, p_lng, v_photo)
  returning * into rec;
  return rec;
end $$;
revoke all on function public.report_infraction(text, text, text, double precision, double precision, text) from public, anon;
grant execute on function public.report_infraction(text, text, text, double precision, double precision, text) to authenticated;

-- El listado del admin ahora incluye foto y ubicación.
drop function if exists public.admin_list_infractions(text);
create or replace function public.admin_list_infractions(p_status text default null)
returns table (id uuid, plate text, box_code text, observations text, had_active_session boolean,
               status text, created_at timestamptz, inspector_name text,
               photo_path text, lat double precision, lng double precision)
language plpgsql security definer set search_path = public, auth as $$
begin
  perform public._assert_admin();
  return query
    select i.id, i.plate, i.box_code, i.observations, i.had_active_session, i.status, i.created_at,
           coalesce(pr.full_name, 'Inspector'), i.photo_path, i.lat, i.lng
    from public.infractions i
    left join public.profiles pr on pr.id = i.inspector_id
    where p_status is null or i.status = p_status
    order by i.created_at desc;
end $$;
revoke all on function public.admin_list_infractions(text) from public, anon;
grant execute on function public.admin_list_infractions(text) to authenticated;
