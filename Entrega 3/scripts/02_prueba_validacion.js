// 02_prueba_validacion.js  –  Wheels Alpes, Entrega 3
// Escenario de prueba 1: probar los esquemas de validación desde mongosh.
// Se prueban casos que SÍ deben pasar y casos que NO deben pasar,
// para los dos roles: pasajero (resenas) y conductor (calificaciones_pasajero).
// Correr DESPUÉS de 01_crear_colecciones.js (o de 03_poblar_datos.js).
use("wheels_alpes");

// Ids altos para no chocar con los datos de prueba reales
const RECORRIDO_PRUEBA = 999999;

// ---------- Pasajero (colección resenas) ----------

// Caso exitoso RF1: reseña válida (lleva todos los campos obligatorios)
try {
  db.resenas.insertOne({
    recorrido_id: RECORRIDO_PRUEBA, conductor_id: 1, pasajero_id: 1,
    nombre_pasajero: "Pepito Pérez", nombre_conductor: "Juana Gómez",
    universidad: "Universidad de los Andes", zona_origen: "Chapinero",
    calificacion: 5, comentario: "Reseña temporal de prueba",
    fecha_creacion: new Date(), estado: "publicada", votos_utilidad: 0
  });
  print("OK RF1: reseña válida insertada");
} catch (e) { print("ERROR: la reseña válida no debió rechazarse: " + e.message); }

// Caso de error RF1: calificación fuera de rango (7) y sin comentario
try {
  db.resenas.insertOne({
    recorrido_id: 1, conductor_id: 1, pasajero_id: 1,
    nombre_pasajero: "Pepito Pérez", nombre_conductor: "Juana Gómez",
    universidad: "Universidad de los Andes", zona_origen: "Chapinero",
    calificacion: 7,
    fecha_creacion: new Date(), estado: "publicada", votos_utilidad: 0
  });
  print("ERROR: RF1 no debió aceptarse");
} catch (e) { print("RF1 rechazado correctamente: " + e.message); }

// Caso de error RF1: reseñar dos veces el mismo recorrido (índice único)
try {
  db.resenas.insertOne({
    recorrido_id: RECORRIDO_PRUEBA, conductor_id: 1, pasajero_id: 1,
    nombre_pasajero: "Pepito Pérez", nombre_conductor: "Juana Gómez",
    universidad: "Universidad de los Andes", zona_origen: "Chapinero",
    calificacion: 4, comentario: "Segunda reseña del mismo viaje",
    fecha_creacion: new Date(), estado: "publicada", votos_utilidad: 0
  });
  print("ERROR: la reseña duplicada no debió aceptarse");
} catch (e) { print("Reseña duplicada rechazada correctamente: " + e.message); }

// Caso exitoso RF2: editar con una calificación válida
try {
  const r = db.resenas.updateOne(
    { recorrido_id: RECORRIDO_PRUEBA, pasajero_id: 1 },
    { $set: { calificacion: 4, comentario: "Reseña editada", fecha_edicion: new Date() } });
  print("OK RF2: reseña editada, modificados = " + r.modifiedCount);
} catch (e) { print("ERROR: la edición válida no debió rechazarse: " + e.message); }

// Caso de error RF2: editar con una calificación inválida (0)
try {
  db.resenas.updateOne({ recorrido_id: RECORRIDO_PRUEBA, pasajero_id: 1 },
                       { $set: { calificacion: 0 } });
  print("ERROR: RF2 no debió aceptarse");
} catch (e) { print("RF2 rechazado correctamente: " + e.message); }

// Caso de error RF2: estado que no existe
try {
  db.resenas.updateOne({ recorrido_id: RECORRIDO_PRUEBA, pasajero_id: 1 },
                       { $set: { estado: "borrada" } });
  print("ERROR: el estado inválido no debió aceptarse");
} catch (e) { print("Estado inválido rechazado correctamente: " + e.message); }

// ---------- Conductor (colección calificaciones_pasajero) ----------

// Caso exitoso RF6: calificación válida al pasajero
try {
  db.calificaciones_pasajero.insertOne({
    recorrido_id: RECORRIDO_PRUEBA, conductor_id: 1, pasajero_id: 1,
    puntuacion: 4, comentario: "Puntual", fecha: new Date()
  });
  print("OK RF6: calificación válida insertada");
} catch (e) { print("ERROR: la calificación válida no debió rechazarse: " + e.message); }

// Caso de error RF6: puntuación fuera de rango y sin fecha
try {
  db.calificaciones_pasajero.insertOne({
    recorrido_id: 1, conductor_id: 1, pasajero_id: 1, puntuacion: 9
  });
  print("ERROR: RF6 no debió aceptarse");
} catch (e) { print("RF6 rechazado correctamente: " + e.message); }

// Caso de error RF6: calificar dos veces al mismo pasajero en el mismo recorrido
try {
  db.calificaciones_pasajero.insertOne({
    recorrido_id: RECORRIDO_PRUEBA, conductor_id: 1, pasajero_id: 1,
    puntuacion: 5, fecha: new Date()
  });
  print("ERROR: la calificación duplicada no debió aceptarse");
} catch (e) { print("Calificación duplicada rechazada correctamente: " + e.message); }

// ---------- Limpiar los documentos temporales ----------
db.resenas.deleteMany({ recorrido_id: RECORRIDO_PRUEBA });
db.calificaciones_pasajero.deleteMany({ recorrido_id: RECORRIDO_PRUEBA });
print("Documentos de prueba eliminados");
