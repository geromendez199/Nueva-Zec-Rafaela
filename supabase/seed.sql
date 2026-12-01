-- SOLO PARA DESARROLLO: boxes de prueba 0001–0200.
-- En producción, la Municipalidad carga el padrón real de boxes/zonas.
insert into public.parking_boxes (code, zone)
select lpad(g::text, 4, '0'), 'Centro'
from generate_series(1, 200) g
on conflict do nothing;

-- Para convertir a un usuario en inspector:
--   update public.profiles set role = 'inspector' where id = '<uuid del usuario>';
