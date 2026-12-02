-- 05_vista_oracle.sql  –  Wheels Alpes, Entrega 3
-- Vista en Oracle que usa APEX para llenar los formularios de RF1 (crear reseña) y RF6 (calificar pasajero).
-- Devuelve los viajes COMPLETADOS con solicitud ACEPTADA, con los datos que se copian en la reseña
-- (referencia extendida): nombre del conductor, nombre del pasajero, universidad del conductor y zona de origen.
create or replace view v_viajes_resenables as
select s.id_pasajero,
       v.id_viaje,
       v.fecha_hora_salida,
       ve.id_conductor,
       ec.nombre || ' ' || ec.apellidos as nombre_conductor,
       ep.nombre || ' ' || ep.apellidos as nombre_pasajero,
       (select min(u.nombre)
          from estudiante_programa x
          join programa pr on pr.id_programa = x.id_programa
          join universidad u on u.id_universidad = pr.id_universidad
         where x.id_estudiante = ve.id_conductor) as universidad,
       l.nombre as zona_origen
  from solicitud s
  join viaje v      on v.id_viaje = s.id_viaje
  join vehiculo ve  on ve.placa = v.placa
  join estudiante ec on ec.id_estudiante = ve.id_conductor
  join estudiante ep on ep.id_estudiante = s.id_pasajero
  join punto po     on po.id_punto = v.id_punto_origen
  join localidad l  on l.id_localidad = po.id_localidad
 where s.estado = 'ACEPTADA'
   and v.estado = 'COMPLETADO';
