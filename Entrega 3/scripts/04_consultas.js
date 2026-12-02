// 04_consultas.js  –  Wheels Alpes, Entrega 3
// Requerimientos de consulta y analítica: RFC1, RFC2, RFC3, RFA1, RFA2.

const VIGENTES = ["publicada", "destacada"];

// =====================================================================================
// RFC1 – Top 10 conductores por calificación promedio en un período (filtro opcional por zona)
// Colección: resenas
// Atributos: estado, fecha_creacion, zona_origen, conductor_id, nombre_conductor,
//            universidad, calificacion, recorrido_id
// Por qué: $match filtra período/zona/estado usando el índice; $group por conductor calcula
//          el promedio ($avg), el total de reseñas ($sum) y los viajes distintos ($addToSet de
//          recorrido_id); $sort + $limit entregan el top 10.
// Nota: "viajes completados" = recorridos distintos con al menos una reseña en el período.
//       El conteo total real de viajes está en Oracle.
// =====================================================================================
(function () {
  print("=== RFC1 – Top 10 conductores por calificación ===");
  const desde = new Date("2026-09-01T00:00:00Z");
  const hasta = new Date("2026-12-01T00:00:00Z");   // exclusivo
  const zona = null;                                 // null = todas; o por ejemplo "Chapinero"

  const filtro = { estado: { $in: VIGENTES }, fecha_creacion: { $gte: desde, $lt: hasta } };
  if (zona) filtro.zona_origen = zona;

  printjson(db.resenas.aggregate([
    { $match: filtro },
    { $group: {
        _id: "$conductor_id",
        nombre_conductor: { $first: "$nombre_conductor" },
        universidad: { $first: "$universidad" },
        promedio: { $avg: "$calificacion" },
        total_resenas: { $sum: 1 },
        viajes: { $addToSet: "$recorrido_id" }
    } },
    { $project: {
        _id: 0,
        conductor_id: "$_id",
        nombre_conductor: 1,
        universidad: 1,
        promedio: { $round: ["$promedio", 2] },
        total_resenas: 1,
        viajes_completados: { $size: "$viajes" }
    } },
    { $sort: { promedio: -1, total_resenas: -1 } },
    { $limit: 10 }
  ]).toArray());
})();

// =====================================================================================
// RFC2 – Evolución mensual de la calificación promedio de un conductor en un año
// Colección: resenas
// Atributos: conductor_id, estado, fecha_creacion, calificacion
// Por qué: $group por mes ($dateToString "%Y-%m") con $avg da la serie mensual; $sort la
//          ordena para ver la tendencia. Los meses sin reseñas no aparecen.
// =====================================================================================
(function () {
  print("=== RFC2 – Evolución mensual de un conductor ===");
  const conductorId = 224;
  const anio = 2026;

  printjson(db.resenas.aggregate([
    { $match: {
        conductor_id: conductorId,
        estado: { $in: VIGENTES },
        fecha_creacion: { $gte: new Date(anio + "-01-01T00:00:00Z"),
                          $lt:  new Date((anio + 1) + "-01-01T00:00:00Z") }
    } },
    { $group: {
        _id: { $dateToString: { format: "%Y-%m", date: "$fecha_creacion" } },
        promedio: { $avg: "$calificacion" },
        total_resenas: { $sum: 1 }
    } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, mes: "$_id", promedio: { $round: ["$promedio", 2] }, total_resenas: 1 } }
  ]).toArray());
})();

// =====================================================================================
// RFC3 – Perfil comparativo de conductores de una universidad
// Colección: resenas
// Atributos: estado, zona_origen, universidad, conductor_id, nombre_conductor,
//            calificacion, respuesta
// Por qué: el promedio de la zona se calcula con TODOS los conductores de esa zona, no solo
//          con los de la universidad pedida. Por eso hay dos $group:
//          1) por conductor y zona: suma de estrellas, total de reseñas y reseñas con respuesta;
//          2) por zona: suma y total de toda la zona, guardando los conductores con $push.
//          Luego $unwind vuelve a dejar una fila por conductor, $match deja la universidad
//          pedida y $project calcula el promedio, el % con respuesta y si está por debajo
//          del promedio de su zona.
// Nota: "activo" = conductor con reseñas vigentes. Si un conductor salió desde dos zonas,
//       aparece una fila por zona (se compara contra el promedio de esa zona).
// =====================================================================================
(function () {
  print("=== RFC3 – Comparativo por universidad ===");
  const universidad = "Universidad de los Andes";

  printjson(db.resenas.aggregate([
    { $match: { estado: { $in: VIGENTES } } },
    { $group: {
        _id: { conductor_id: "$conductor_id", zona: "$zona_origen" },
        nombre_conductor: { $first: "$nombre_conductor" },
        universidad: { $first: "$universidad" },
        suma: { $sum: "$calificacion" },
        total_resenas: { $sum: 1 },
        con_respuesta: { $sum: { $cond: [{ $ifNull: ["$respuesta", false] }, 1, 0] } }
    } },
    { $group: {
        _id: "$_id.zona",
        suma_zona: { $sum: "$suma" },
        total_zona: { $sum: "$total_resenas" },
        conductores: { $push: "$$ROOT" }
    } },
    { $unwind: "$conductores" },
    { $match: { "conductores.universidad": universidad } },
    { $project: {
        _id: 0,
        conductor_id: "$conductores._id.conductor_id",
        nombre_conductor: "$conductores.nombre_conductor",
        zona: "$_id",
        promedio: { $round: [{ $divide: ["$conductores.suma", "$conductores.total_resenas"] }, 2] },
        total_resenas: "$conductores.total_resenas",
        pct_con_respuesta: { $round: [{ $multiply: [
            { $divide: ["$conductores.con_respuesta", "$conductores.total_resenas"] }, 100] }, 1] },
        promedio_zonal: { $round: [{ $divide: ["$suma_zona", "$total_zona"] }, 2] },
        por_debajo_promedio_zonal: { $lt: [
            { $divide: ["$conductores.suma", "$conductores.total_resenas"] },
            { $divide: ["$suma_zona", "$total_zona"] }] }
    } },
    { $sort: { promedio: -1 } }
  ]).toArray());
})();

// =====================================================================================
// RFA1 – Tablero de reputación del conductor (con filtro por rango de fechas)
// Colección: resenas
// Atributos: conductor_id, fecha_creacion, estado, calificacion, respuesta
// Por qué: $facet permite calcular en una sola lectura dos resultados distintos sobre el
//          mismo conjunto: el resumen general (promedio, totales, % respondido, eliminadas)
//          y la evolución mensual para el gráfico de tendencia.
// =====================================================================================
(function () {
  print("=== RFA1 – Tablero del conductor ===");
  const conductorId = 224;
  const desde = new Date("2026-09-01T00:00:00Z");
  const hasta = new Date("2026-12-01T00:00:00Z");   // exclusivo

  printjson(db.resenas.aggregate([
    { $match: { conductor_id: conductorId, fecha_creacion: { $gte: desde, $lt: hasta } } },
    { $facet: {
        resumen: [
          { $group: {
              _id: null,
              total_recibidas: { $sum: 1 },
              eliminadas: { $sum: { $cond: [{ $eq: ["$estado", "eliminada"] }, 1, 0] } },
              vigentes: { $sum: { $cond: [{ $eq: ["$estado", "eliminada"] }, 0, 1] } },
              respondidas: { $sum: { $cond: [
                  { $and: [{ $ne: ["$estado", "eliminada"] },
                           { $ne: [{ $type: "$respuesta" }, "missing"] }] }, 1, 0] } },
              promedio: { $avg: { $cond: [{ $eq: ["$estado", "eliminada"] }, null, "$calificacion"] } }
          } },
          { $project: {
              _id: 0,
              promedio_general: { $round: ["$promedio", 2] },
              total_recibidas: 1,
              eliminadas: 1,
              pct_respondidas: { $cond: [{ $eq: ["$vigentes", 0] }, 0,
                  { $round: [{ $multiply: [{ $divide: ["$respondidas", "$vigentes"] }, 100] }, 1] }] }
          } }
        ],
        evolucion: [
          { $match: { estado: { $in: VIGENTES } } },
          { $group: {
              _id: { $dateToString: { format: "%Y-%m", date: "$fecha_creacion" } },
              promedio: { $avg: "$calificacion" },
              total_resenas: { $sum: 1 }
          } },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, mes: "$_id", promedio: { $round: ["$promedio", 2] }, total_resenas: 1 } }
        ]
    } }
  ]).toArray());
})();

// =====================================================================================
// RFA2 – Tablero de reputación del pasajero (con filtro por rango de fechas)
// Colecciones: resenas (lo que el pasajero escribió) y calificaciones_pasajero (lo que recibió)
// Atributos: resenas.pasajero_id, fecha_creacion, calificacion, respuesta
//            calificaciones_pasajero.pasajero_id, fecha, puntuacion
// Por qué: son dos colecciones distintas sin relación embebida, así que se hacen dos
//          agregaciones simples con $group y se combinan en un solo resultado.
// Nota: "reseñas escritas" cuenta todas las del pasajero, aunque el conductor luego las haya
//       eliminado, porque el pasajero sí las escribió.
// =====================================================================================
(function () {
  print("=== RFA2 – Tablero del pasajero ===");
  const pasajeroId = 243;
  const desde = new Date("2026-09-01T00:00:00Z");
  const hasta = new Date("2026-12-01T00:00:00Z");   // exclusivo

  const escritas = db.resenas.aggregate([
    { $match: { pasajero_id: pasajeroId, fecha_creacion: { $gte: desde, $lt: hasta } } },
    { $group: {
        _id: null,
        total_resenas_escritas: { $sum: 1 },
        promedio_otorgado: { $avg: "$calificacion" },
        con_respuesta: { $sum: { $cond: [{ $ne: [{ $type: "$respuesta" }, "missing"] }, 1, 0] } }
    } }
  ]).toArray()[0] || { total_resenas_escritas: 0, promedio_otorgado: null, con_respuesta: 0 };

  const recibidas = db.calificaciones_pasajero.aggregate([
    { $match: { pasajero_id: pasajeroId, fecha: { $gte: desde, $lt: hasta } } },
    { $group: { _id: null, promedio_recibido: { $avg: "$puntuacion" }, total_calificaciones_recibidas: { $sum: 1 } } }
  ]).toArray()[0] || { promedio_recibido: null, total_calificaciones_recibidas: 0 };

  const redondear = x => (x === null || x === undefined) ? null : Math.round(x * 100) / 100;

  printjson({
    pasajero_id: pasajeroId,
    total_resenas_escritas: escritas.total_resenas_escritas,
    promedio_otorgado_a_conductores: redondear(escritas.promedio_otorgado),
    resenas_con_respuesta: escritas.con_respuesta,
    promedio_recibido_de_conductores: redondear(recibidas.promedio_recibido),
    total_calificaciones_recibidas: recibidas.total_calificaciones_recibidas
  });
})();