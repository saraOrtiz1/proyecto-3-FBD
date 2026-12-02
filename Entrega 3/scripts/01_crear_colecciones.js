// 01_crear_colecciones.js
// Crea las colecciones de Wheels Alpes con sus esquemas de validación e índices.
// Si las colecciones ya existen, las elimina y las vuelve a crear (quedan vacías).
// Después de correr este script, correr 03_poblar_datos.js para llenarlas.
use("wheels_alpes");

db.resenas.drop();
db.calificaciones_pasajero.drop();

// ---------- Colección: resenas (pasajero -> conductor) ----------
// La respuesta del conductor va embebida. nombre_conductor, universidad y zona_origen se duplican desde Oracle.
db.createCollection("resenas", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["recorrido_id", "conductor_id", "pasajero_id", "nombre_pasajero",
                 "nombre_conductor", "universidad", "zona_origen",
                 "calificacion", "comentario", "fecha_creacion", "estado", "votos_utilidad"],
      properties: {
        recorrido_id:    { bsonType: ["int", "long", "double"], description: "ID del viaje en Oracle" },
        conductor_id:    { bsonType: ["int", "long", "double"], description: "ID_ESTUDIANTE del conductor en Oracle" },
        pasajero_id:     { bsonType: ["int", "long", "double"], description: "ID_ESTUDIANTE del pasajero en Oracle" },
        nombre_pasajero: { bsonType: "string", minLength: 1 },
        nombre_conductor: { bsonType: "string", minLength: 1 },
        universidad:     { bsonType: "string", minLength: 1, description: "Universidad del conductor" },
        zona_origen:     { bsonType: "string", minLength: 1, description: "Localidad de origen del viaje" },
        calificacion:    { bsonType: ["int", "long", "double"], minimum: 1, maximum: 5 },
        comentario:      { bsonType: "string", minLength: 1, maxLength: 1000 },
        fecha_creacion:  { bsonType: "date" },
        fecha_edicion:   { bsonType: "date" },
        estado:          { enum: ["publicada", "eliminada", "destacada"] },
        fecha_eliminacion: { bsonType: "date" },
        votos_utilidad:  { bsonType: ["int", "long", "double"], minimum: 0 },
        respuesta: {
          bsonType: "object",
          required: ["texto", "fecha"],
          properties: {
            texto: { bsonType: "string", minLength: 1, maxLength: 1000 },
            fecha: { bsonType: "date" }
          }
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

// ---------- Colección: calificaciones_pasajero (conductor -> pasajero) ----------
db.createCollection("calificaciones_pasajero", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["recorrido_id", "conductor_id", "pasajero_id", "puntuacion", "fecha"],
      properties: {
        recorrido_id: { bsonType: ["int", "long", "double"] },
        conductor_id: { bsonType: ["int", "long", "double"] },
        pasajero_id:  { bsonType: ["int", "long", "double"] },
        puntuacion:   { bsonType: ["int", "long", "double"], minimum: 1, maximum: 5 },
        comentario:   { bsonType: "string", maxLength: 300 },
        fecha:        { bsonType: "date" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

// ---------- Índices ----------
db.resenas.createIndex({ conductor_id: 1, estado: 1, fecha_creacion: -1 });          // RF4, RF9
db.resenas.createIndex({ recorrido_id: 1, pasajero_id: 1 }, { unique: true });       // RF1: una reseña por recorrido
db.resenas.createIndex({ universidad: 1, conductor_id: 1 });                         // RFC3
db.calificaciones_pasajero.createIndex(
  { recorrido_id: 1, conductor_id: 1, pasajero_id: 1 }, { unique: true });           // RF6
db.calificaciones_pasajero.createIndex({ pasajero_id: 1, fecha: -1 });               // RFA2

print("Colecciones creadas: " + db.getCollectionNames().join(", "));