-- Suite de reglas de negocio y acceso. Se ejecuta dentro de una transacción que se revierte:
-- no deja datos. Requiere el esquema de Supabase simulado (ver supabase/tests/local/).
\set ON_ERROR_STOP on
begin;

create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin
  if not p_ok then raise exception 'FALLO: %', p_name; end if;
  raise notice 'OK: %', p_name;
end $$;

create or replace function pg_temp.expect_error(p_name text, p_sql text, p_msg_like text default '%') returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FALLO: % (no lanzó error)', p_name;
exception when others then
  if sqlerrm like 'FALLO:%' then raise; end if;
  if sqlerrm not like p_msg_like then raise exception 'FALLO: % (error inesperado: %)', p_name, sqlerrm; end if;
  raise notice 'OK: %', p_name;
end $$;

-- ── Usuarios de prueba (creados como superusuario; el trigger crea perfil y billetera)
insert into auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'admin@test.local', '', '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'a@ciudadano.zec', '', '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'b@ciudadano.zec', '', '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'c@ciudadano.zec', '', '{}', '{}', now(), now());
update public.profiles set role = 'admin' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
insert into public.vehicles (id, user_id, plate) values
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 'AB123CD');
insert into public.parking_boxes (code, zone, active) values ('0001', 'Centro', true) on conflict do nothing;
update public.wallets set balance_cents = 100000 where user_id = 'aaaaaaaa-0000-0000-0000-000000000002';
update public.wallets set balance_cents = 1000   where user_id = 'aaaaaaaa-0000-0000-0000-000000000003';

-- 1. Tarifa por minuto
select pg_temp.check('30 min = $290,84', public._cost_cents(30, 58168) = 29084);
select pg_temp.check('60 min = $581,68', public._cost_cents(60, 58168) = 58168);

-- 2. Alta de ciudadano: válida, y rechazos de validación
set local role service_role;
select public.register_citizen('30111222', 'clave123', 'Ana Test', '3411234567', 'AB123CD');
reset role;
select pg_temp.check('alta ciudadano crea billetera',
  exists (select 1 from public.wallets w join auth.users u on u.id = w.user_id where u.email = 'dni30111222@ciudadano.zec'));
set local role service_role;
select pg_temp.expect_error('alta con DNI duplicado', $$select public.register_citizen('30111222','clave123','Otra','3411234567','AB123CD')$$, '%Ya existe%');
select pg_temp.expect_error('alta con DNI inválido', $$select public.register_citizen('12AB','clave123','X','3411','AB123CD')$$, '%DNI inválido%');
select pg_temp.expect_error('alta con contraseña corta', $$select public.register_citizen('30333444','123','X','3411','AB123CD')$$, '%al menos 6%');
select pg_temp.expect_error('alta con patente inválida', $$select public.register_citizen('30555666','clave123','X','3411','ZZ')$$, '%patente%');
reset role;

-- 3. Ráfaga de altas de otros vecinos no debe bloquear una alta legítima (regresión del throttle global)
set local role service_role;
do $$ begin
  for i in 1..70 loop
    perform public.register_citizen('31' || lpad(i::text, 6, '0'), 'clave123', 'Vecino ' || i, '3411234567', 'CD456EF');
  end loop;
end $$;
select public.register_citizen('30777888', 'clave123', 'Nuevo Vecino', '3411234567', 'CD456EF');
reset role;
select pg_temp.check('alta de otro vecino tras ráfaga queda creada',
  exists (select 1 from auth.users where email = 'dni30777888@ciudadano.zec'));

-- 4. Sólo el admin crea verificadoras
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
select pg_temp.expect_error('ciudadano no puede crear verificadora',
  $$select public.admin_create_verifier('Intruso')$$, '%Solo un administrador%');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select pg_temp.check('admin crea verificadora con código ZEC+10 hex',
  (select public.admin_create_verifier('Inspectora Prueba')) ~ '^ZEC[0-9A-F]{10}$');
reset role;
select pg_temp.check('la creación de verificadora queda auditada',
  exists (select 1 from public.audit_log where action = 'verifier.created'));

-- 5. Estacionar, fraccionar por minuto y cobrar
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
create temp table s1 as select * from public.start_parking('bbbbbbbb-0000-0000-0000-000000000002', '1', false);
reset role;
update public.parking_sessions set started_at = now() - interval '30 minutes' where id = (select id from s1);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
create temp table s1f as select * from public.stop_parking((select id from s1));
reset role;
select pg_temp.check('30 min cobra $290,84', (select charged_cents from s1f) = 29084);
select pg_temp.check('saldo descontado correctamente', (select balance_cents from public.wallets where user_id = 'aaaaaaaa-0000-0000-0000-000000000002') = 70916);

-- 6. Nunca saldo negativo: el cobro se acota al saldo disponible
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', true);
reset role;
insert into public.vehicles (id, user_id, plate) values ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003', 'CD456EF');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', true);
select pg_temp.expect_error('saldo menor al mínimo bloquea el inicio',
  $$select public.start_parking('bbbbbbbb-0000-0000-0000-000000000003', '1', false)$$, '%Saldo insuficiente%');
reset role;
update public.wallets set balance_cents = 10000 where user_id = 'aaaaaaaa-0000-0000-0000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', true);
create temp table s3 as select * from public.start_parking('bbbbbbbb-0000-0000-0000-000000000003', '1', false);
reset role;
update public.parking_sessions set started_at = now() - interval '2 hours' where id = (select id from s3);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', true);
create temp table s3f as select * from public.stop_parking((select id from s3));
reset role;
select pg_temp.check('cobro acotado al saldo, sin saldo negativo',
  (select balance_cents from public.wallets where user_id = 'aaaaaaaa-0000-0000-0000-000000000003') = 0);

-- 7. Aislamiento entre usuarios (RLS)
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', true);
select pg_temp.check('usuario B no ve sesiones de A',
  (select count(*) from public.parking_sessions where user_id = 'aaaaaaaa-0000-0000-0000-000000000002') = 0);
select pg_temp.check('usuario B no ve la billetera de A',
  (select count(*) from public.wallets where user_id = 'aaaaaaaa-0000-0000-0000-000000000002') = 0);
select pg_temp.expect_error('usuario B no puede iniciar con vehículo de A',
  $$select public.start_parking('bbbbbbbb-0000-0000-0000-000000000002', '1', false)$$, '%Vehículo no encontrado%');
select pg_temp.expect_error('ciudadano no puede consultar patentes',
  $$select * from public.check_plate('AB123CD')$$, '%Sin permisos%');
select pg_temp.check('ciudadano no puede leer la auditoría',
  (select count(*) from public.audit_log) = 0);
reset role;

-- 8. Acreditación de saldo: idempotente y sólo con service_role
select pg_temp.check('primera acreditación MP aplica', public.credit_wallet('aaaaaaaa-0000-0000-0000-000000000002', 50000, 'mp-test-1'));
select pg_temp.check('reintento de la misma acreditación no duplica', not public.credit_wallet('aaaaaaaa-0000-0000-0000-000000000002', 50000, 'mp-test-1'));
select pg_temp.check('saldo acreditado una sola vez (70916 + 50000)',
  (select balance_cents from public.wallets where user_id = 'aaaaaaaa-0000-0000-0000-000000000002') = 120916);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
select pg_temp.expect_error('ciudadano no puede acreditarse saldo', $$select public.credit_wallet('aaaaaaaa-0000-0000-0000-000000000002', 999999, 'mp-hack')$$, '%permission denied%');
reset role;
-- Billetera inexistente: no debe reportar éxito con el pago perdido
delete from public.wallets where user_id = 'aaaaaaaa-0000-0000-0000-000000000004';
select pg_temp.expect_error('acreditar a usuario sin billetera falla explícitamente',
  $$select public.credit_wallet('aaaaaaaa-0000-0000-0000-000000000004', 5000, 'mp-sin-billetera')$$, '%billetera%');

-- 9. Alta pública sólo vía Edge Function: anon no puede llamar al RPC directamente
set local role anon;
select pg_temp.expect_error('anon no puede llamar register_citizen directo (saltaría el límite por IP)',
  $$select public.register_citizen('30999000','clave123','Bypass','3411','AB123CD')$$, '%permission denied%');
select pg_temp.expect_error('anon no puede leer intentos de alta',
  $$select count(*) from public.signup_attempts$$, '%permission denied%');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
select pg_temp.expect_error('ciudadano autenticado no puede leer intentos de alta',
  $$select count(*) from public.signup_attempts$$, '%permission denied%');
reset role;

-- 10. Purga de intentos: borra los de más de 1 día, conserva los recientes
insert into public.signup_attempts (ip_hash, created_at) values
  (repeat('a', 64), now() - interval '2 days'),
  (repeat('b', 64), now() - interval '1 hour');
-- La purga va en su propia sentencia: dentro de una misma sentencia los EXISTS no ven sus efectos.
do $$ declare n int; begin n := public.purge_signup_attempts(); if n < 1 then raise exception 'FALLO: la purga no borró intentos viejos'; end if; end $$;
select pg_temp.check('purga conserva los recientes y borra los viejos',
  not exists (select 1 from public.signup_attempts where ip_hash = repeat('a', 64))
  and exists (select 1 from public.signup_attempts where ip_hash = repeat('b', 64)));

-- 11. Gestión de verificadoras: renombrar, deshabilitar/habilitar, eliminar
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select public.admin_create_verifier('Verificadora Gestion');
reset role;
-- El id se resuelve como superusuario: con rol authenticated el SELECT a profiles pasa por RLS.
select set_config('t.vid', (select id::text from public.profiles where full_name = 'Verificadora Gestion'), true);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
select pg_temp.expect_error('ciudadano no puede renombrar verificadora',
  $$select public.admin_update_verifier(current_setting('t.vid')::uuid, 'Hackeada')$$, '%Solo un administrador%');
select pg_temp.expect_error('ciudadano no puede deshabilitar verificadora',
  $$select public.admin_set_verifier_active(current_setting('t.vid')::uuid, false)$$, '%Solo un administrador%');
select pg_temp.expect_error('ciudadano no puede eliminar verificadora',
  $$select public.admin_delete_verifier(current_setting('t.vid')::uuid)$$, '%Solo un administrador%');
reset role;
set local role anon;
select pg_temp.expect_error('anon no puede eliminar verificadora',
  $$select public.admin_delete_verifier('aaaaaaaa-0000-0000-0000-000000000003')$$, '%permission denied%');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select public.admin_update_verifier(current_setting('t.vid')::uuid, '  Verificadora Renombrada ');
select pg_temp.expect_error('renombrar con nombre muy corto',
  $$select public.admin_update_verifier(current_setting('t.vid')::uuid, 'ab')$$, '%nombre%');
select pg_temp.expect_error('no se puede gestionar a un ciudadano como verificadora',
  $$select public.admin_set_verifier_active('aaaaaaaa-0000-0000-0000-000000000002', false)$$, '%no encontrada%');
select pg_temp.expect_error('no se puede eliminar a un admin como verificadora',
  $$select public.admin_delete_verifier('aaaaaaaa-0000-0000-0000-000000000001')$$, '%no encontrada%');
select public.admin_set_verifier_active(current_setting('t.vid')::uuid, false);
reset role;
select pg_temp.check('renombrar recorta y guarda el nombre', exists (select 1 from public.profiles where full_name = 'Verificadora Renombrada'));
select pg_temp.check('deshabilitar marca el perfil y bloquea el login',
  (select p.disabled_at is not null and u.banned_until is not null
     from public.profiles p join auth.users u on u.id = p.id where p.full_name = 'Verificadora Renombrada'));

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select pg_temp.check('el listado muestra el estado deshabilitada',
  (select disabled_at is not null from public.admin_list_verifiers() where full_name = 'Verificadora Renombrada'));
select public.admin_set_verifier_active(current_setting('t.vid')::uuid, true);
reset role;
select pg_temp.check('habilitar levanta el bloqueo y conserva la contraseña del código',
  (select p.disabled_at is null and u.banned_until is null and u.encrypted_password is not null
     from public.profiles p join auth.users u on u.id = p.id where p.full_name = 'Verificadora Renombrada'));

-- Los códigos de verificadora no se guardan en texto plano en la base.
select pg_temp.check('profiles no tiene columna access_code',
  not exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='access_code'));

-- Una infracción registrada por la verificadora debe sobrevivir a su baja.
insert into public.infractions (plate, box_code, inspector_id, observations, had_active_session)
values ('ZZ999ZZ', '0001', current_setting('t.vid')::uuid, 'prueba', false);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select public.admin_delete_verifier(current_setting('t.vid')::uuid);
reset role;
select pg_temp.check('eliminar borra perfil y usuario de acceso',
  not exists (select 1 from public.profiles where full_name = 'Verificadora Renombrada')
  and not exists (select 1 from auth.users where id = current_setting('t.vid')::uuid));
select pg_temp.check('eliminar conserva la infracción sin verificadora asignada',
  exists (select 1 from public.infractions where plate = 'ZZ999ZZ' and inspector_id is null));
select pg_temp.check('la gestión de verificadoras queda auditada',
  (select count(*) from public.audit_log where action in ('verifier.updated','verifier.disabled','verifier.enabled','verifier.deleted')) = 4);

-- 12. Opciones de inspectores: verificación, consulta por box, integridad y anulación
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select public.admin_create_verifier('Inspector Opciones');
select public.admin_create_verifier('Inspector Otro');
reset role;
select set_config('t.i1', (select id::text from public.profiles where full_name = 'Inspector Opciones'), true);
select set_config('t.i2', (select id::text from public.profiles where full_name = 'Inspector Otro'), true);

-- el ciudadano A estaciona AB123CD en el box 0001
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
select public.start_parking('bbbbbbbb-0000-0000-0000-000000000002', '0001', false);
select pg_temp.expect_error('ciudadano no consulta boxes', $$select * from public.check_box('1')$$, '%Sin permisos%');
reset role;

select set_config('request.jwt.claim.sub', current_setting('t.i1'), true);
set local role authenticated;
select pg_temp.check('check_plate: patente que paga figura activa con su box',
  (select active and box_code = '0001' and recent_infractions = 0 from public.check_plate('ab-123 cd')));
select pg_temp.check('check_plate: patente que no paga figura inactiva',
  (select not active and last_ended_at is null from public.check_plate('ZZ111ZZ')));
select pg_temp.check('check_box: box ocupado devuelve la patente',
  (select occupied and plate = 'AB123CD' from public.check_box('1')));
select pg_temp.check('check_box: box inexistente se informa sin error',
  (select not exists_box from public.check_box('9999')));
select pg_temp.expect_error('check_box rechaza texto', $$select * from public.check_box('abc')$$, '%Box inválido%');
select pg_temp.expect_error('no se multa a quien está pagando', $$select public.report_infraction('AB123CD')$$, '%está pagando%');
select pg_temp.expect_error('patente inválida', $$select public.report_infraction('XX')$$, '%Patente inválida%');
select pg_temp.expect_error('box inexistente', $$select public.report_infraction('ZZ111ZZ', '9999')$$, '%no existe%');
select pg_temp.expect_error('observaciones demasiado largas', $$select public.report_infraction('ZZ111ZZ', null, repeat('x', 501))$$, '%500%');
select public.report_infraction('zz-111-zz', '1', '  sin cartel ');
select pg_temp.expect_error('no se duplica la infracción en 60 minutos', $$select public.report_infraction('ZZ111ZZ')$$, '%ya tiene una infracción%');
select pg_temp.check('check_plate informa infracciones recientes',
  (select recent_infractions = 1 and last_infraction_at is not null from public.check_plate('ZZ111ZZ')));
select pg_temp.check('la infracción se guarda normalizada (box con ceros, observación recortada, sin pago)',
  (select box_code = '0001' and observations = 'sin cartel' and not had_active_session from public.infractions where plate = 'ZZ111ZZ'));
reset role;

-- anulación: sólo propias, pendientes y dentro de 15 minutos
select set_config('t.inf', (select id::text from public.infractions where plate = 'ZZ111ZZ'), true);
select set_config('request.jwt.claim.sub', current_setting('t.i2'), true);
set local role authenticated;
select pg_temp.expect_error('otro inspector no anula infracciones ajenas',
  $$select public.inspector_cancel_infraction(current_setting('t.inf')::uuid)$$, '%no encontrada%');
reset role;
select set_config('request.jwt.claim.sub', current_setting('t.i1'), true);
set local role authenticated;
select public.inspector_cancel_infraction(current_setting('t.inf')::uuid);
select pg_temp.expect_error('no se anula dos veces',
  $$select public.inspector_cancel_infraction(current_setting('t.inf')::uuid)$$, '%pendientes%');
reset role;
select pg_temp.check('anular deja la infracción en estado anulada',
  (select status = 'anulada' from public.infractions where id = current_setting('t.inf')::uuid));
update public.infractions set created_at = now() - interval '20 minutes', status = 'pendiente' where id = current_setting('t.inf')::uuid;
set local role authenticated;
select pg_temp.expect_error('pasados 15 minutos sólo el administrador anula',
  $$select public.inspector_cancel_infraction(current_setting('t.inf')::uuid)$$, '%15 minutos%');
reset role;


-- 13. Evidencia: ubicación validada y foto sólo dentro de la carpeta propia
select set_config('request.jwt.claim.sub', current_setting('t.i1'), true);
set local role authenticated;
select pg_temp.expect_error('ubicación incompleta', $$select public.report_infraction('ZZ222ZZ', null, null, -31.25, null)$$, '%latitud y longitud%');
select pg_temp.expect_error('ubicación fuera de rango', $$select public.report_infraction('ZZ222ZZ', null, null, 95, 10)$$, '%Ubicación inválida%');
select pg_temp.expect_error('foto fuera de la carpeta del inspector',
  $$select public.report_infraction('ZZ222ZZ', null, null, null, null, 'aaaaaaaa-0000-0000-0000-000000000002/abcdefgh12.jpg')$$, '%Foto inválida%');
select pg_temp.expect_error('foto con extensión no permitida',
  $$select public.report_infraction('ZZ222ZZ', null, null, null, null, current_setting('t.i1') || '/abcdefgh12.exe')$$, '%Foto inválida%');
select public.report_infraction('ZZ222ZZ', '1', null, -31.2519, -61.4867, current_setting('t.i1') || '/abcdefgh12.jpg');
reset role;
select pg_temp.check('la infracción guarda ubicación y foto',
  (select lat = -31.2519 and lng = -61.4867 and photo_path = current_setting('t.i1') || '/abcdefgh12.jpg' from public.infractions where plate = 'ZZ222ZZ'));
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select pg_temp.check('el admin ve foto y ubicación en su listado',
  (select photo_path is not null and lat is not null from public.admin_list_infractions() where plate = 'ZZ222ZZ'));
reset role;

rollback;
\echo 'SUITE 001: fin (rollback aplicado)'
