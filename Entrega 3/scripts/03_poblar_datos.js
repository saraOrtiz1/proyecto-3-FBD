// 03_poblar_datos.js
// Puebla las colecciones de Mongo con datos de prueba basados en los viajes COMPLETADOS de Oracle.
// ADVERTENCIA: elimina y recrea `resenas`, y vacía `calificaciones_pasajero`, antes de insertar.
// Los IDs (viaje, conductor, pasajero) son reales; los comentarios, estrellas y fechas de reseña son simulados.
use("wheels_alpes");

// ---------- 0. Recrear `resenas` con universidad, zona_origen y nombre_conductor en el validador ----------
// (Se duplican desde Oracle para que RFC1 y RFC3 no tengan que cruzar bases de datos.)
// Se usa drop + createCollection porque el usuario de Atlas no tiene permiso de collMod.
db.resenas.drop();
db.createCollection("resenas", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["recorrido_id", "conductor_id", "pasajero_id", "nombre_pasajero",
                 "nombre_conductor", "universidad", "zona_origen",
                 "calificacion", "comentario", "fecha_creacion", "estado", "votos_utilidad"],
      properties: {
        recorrido_id:    { bsonType: ["int", "long", "double"] },
        conductor_id:    { bsonType: ["int", "long", "double"] },
        pasajero_id:     { bsonType: ["int", "long", "double"] },
        nombre_pasajero: { bsonType: "string", minLength: 1 },
        nombre_conductor: { bsonType: "string", minLength: 1 },
        universidad:     { bsonType: "string", minLength: 1 },
        zona_origen:     { bsonType: "string", minLength: 1 },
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
db.resenas.createIndex({ conductor_id: 1, estado: 1, fecha_creacion: -1 });
db.resenas.createIndex({ recorrido_id: 1, pasajero_id: 1 }, { unique: true });
db.resenas.createIndex({ universidad: 1, conductor_id: 1 });

// ---------- 1. Datos base de Oracle ----------
// [id_viaje, fecha_salida, id_conductor, nombre_conductor, universidad_conductor, localidad_origen, id_pasajero, nombre_pasajero]
// Un renglón por cada pasajero de cada viaje COMPLETADO (240 renglones, 60 viajes, 20 conductores).
const BASE = [
  [221, "2026-09-01", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 241, "Camilo Romero Torres"],
  [221, "2026-09-01", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 242, "Valentina Garcia Vargas"],
  [221, "2026-09-01", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 243, "Andres Ramirez Ortiz"],
  [221, "2026-09-01", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 244, "Sofia Ortiz Medina"],
  [222, "2026-09-08", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 245, "Daniel Rodriguez Garcia"],
  [222, "2026-09-08", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 246, "Isabella Torres Lopez"],
  [222, "2026-09-08", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 247, "Mateo Moreno Sanchez"],
  [222, "2026-09-08", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Usaquen", 248, "Camila Martinez Flores"],
  [223, "2026-09-15", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Suba", 249, "Santiago Flores Castro"],
  [223, "2026-09-15", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Suba", 250, "Mariana Herrera Moreno"],
  [223, "2026-09-15", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Suba", 251, "Sebastian Lopez Rojas"],
  [223, "2026-09-15", 221, "Camilo Diaz Torres", "Universidad de los Andes", "Suba", 252, "Juliana Diaz Rodriguez"],
  [227, "2026-09-02", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 249, "Santiago Flores Castro"],
  [227, "2026-09-02", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 250, "Mariana Herrera Moreno"],
  [227, "2026-09-02", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 251, "Sebastian Lopez Rojas"],
  [227, "2026-09-02", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 252, "Juliana Diaz Rodriguez"],
  [228, "2026-09-09", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 253, "Nicolas Medina Gonzalez"],
  [228, "2026-09-09", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 254, "Paula Gonzalez Ramirez"],
  [228, "2026-09-09", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 255, "Felipe Vargas Diaz"],
  [228, "2026-09-09", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Suba", 256, "Daniela Rojas Romero"],
  [229, "2026-09-16", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Teusaquillo", 257, "David Perez Herrera"],
  [229, "2026-09-16", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Teusaquillo", 258, "Natalia Castro Silva"],
  [229, "2026-09-16", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Teusaquillo", 259, "Julian Silva Martinez"],
  [229, "2026-09-16", 222, "Valentina Medina Vargas", "Universidad de los Andes", "Teusaquillo", 260, "Laura Flores Perez"],
  [233, "2026-09-03", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 257, "David Perez Herrera"],
  [233, "2026-09-03", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 258, "Natalia Castro Silva"],
  [233, "2026-09-03", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 259, "Julian Silva Martinez"],
  [233, "2026-09-03", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 260, "Laura Flores Perez"],
  [234, "2026-09-10", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 261, "Camilo Herrera Torres"],
  [234, "2026-09-10", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 262, "Valentina Lopez Vargas"],
  [234, "2026-09-10", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 263, "Andres Diaz Ortiz"],
  [234, "2026-09-10", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Teusaquillo", 264, "Sofia Medina Medina"],
  [235, "2026-09-17", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Kennedy", 265, "Daniel Gonzalez Garcia"],
  [235, "2026-09-17", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Kennedy", 266, "Isabella Vargas Lopez"],
  [235, "2026-09-17", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Kennedy", 267, "Mateo Rojas Sanchez"],
  [235, "2026-09-17", 223, "Andres Gonzalez Ortiz", "Universidad de los Andes", "Kennedy", 268, "Camila Perez Flores"],
  [239, "2026-09-04", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 265, "Daniel Gonzalez Garcia"],
  [239, "2026-09-04", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 266, "Isabella Vargas Lopez"],
  [239, "2026-09-04", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 267, "Mateo Rojas Sanchez"],
  [239, "2026-09-04", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 268, "Camila Perez Flores"],
  [240, "2026-09-11", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 269, "Santiago Castro Castro"],
  [240, "2026-09-11", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 270, "Mariana Silva Moreno"],
  [240, "2026-09-11", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 271, "Sebastian Sanchez Rojas"],
  [240, "2026-09-11", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Kennedy", 272, "Juliana Romero Rodriguez"],
  [241, "2026-09-18", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Fontibon", 273, "Nicolas Garcia Gonzalez"],
  [241, "2026-09-18", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Fontibon", 274, "Paula Ramirez Ramirez"],
  [241, "2026-09-18", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Fontibon", 275, "Felipe Ortiz Diaz"],
  [241, "2026-09-18", 224, "Sofia Vargas Medina", "Universidad de los Andes", "Fontibon", 276, "Daniela Rodriguez Romero"],
  [245, "2026-09-05", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 273, "Nicolas Garcia Gonzalez"],
  [245, "2026-09-05", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 274, "Paula Ramirez Ramirez"],
  [245, "2026-09-05", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 275, "Felipe Ortiz Diaz"],
  [245, "2026-09-05", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 276, "Daniela Rodriguez Romero"],
  [246, "2026-09-12", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 277, "David Torres Herrera"],
  [246, "2026-09-12", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 278, "Natalia Moreno Silva"],
  [246, "2026-09-12", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 279, "Julian Martinez Martinez"],
  [246, "2026-09-12", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Fontibon", 280, "Laura Castro Perez"],
  [247, "2026-09-19", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Engativa", 281, "Camilo Silva Torres"],
  [247, "2026-09-19", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Engativa", 282, "Valentina Sanchez Vargas"],
  [247, "2026-09-19", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Engativa", 283, "Andres Romero Ortiz"],
  [247, "2026-09-19", 225, "Daniel Rojas Garcia", "Universidad Nacional", "Engativa", 284, "Sofia Garcia Medina"],
  [251, "2026-09-06", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 281, "Camilo Silva Torres"],
  [251, "2026-09-06", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 282, "Valentina Sanchez Vargas"],
  [251, "2026-09-06", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 283, "Andres Romero Ortiz"],
  [251, "2026-09-06", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 284, "Sofia Garcia Medina"],
  [252, "2026-09-13", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 285, "Daniel Ramirez Garcia"],
  [252, "2026-09-13", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 286, "Isabella Ortiz Lopez"],
  [252, "2026-09-13", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 287, "Mateo Rodriguez Sanchez"],
  [252, "2026-09-13", 226, "Isabella Perez Lopez", "Universidad Nacional", "Engativa", 288, "Camila Torres Flores"],
  [253, "2026-09-20", 226, "Isabella Perez Lopez", "Universidad Nacional", "Santa Fe", 289, "Santiago Moreno Castro"],
  [253, "2026-09-20", 226, "Isabella Perez Lopez", "Universidad Nacional", "Santa Fe", 290, "Mariana Martinez Moreno"],
  [253, "2026-09-20", 226, "Isabella Perez Lopez", "Universidad Nacional", "Santa Fe", 291, "Sebastian Flores Rojas"],
  [253, "2026-09-20", 226, "Isabella Perez Lopez", "Universidad Nacional", "Santa Fe", 292, "Juliana Herrera Rodriguez"],
  [257, "2026-09-07", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 289, "Santiago Moreno Castro"],
  [257, "2026-09-07", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 290, "Mariana Martinez Moreno"],
  [257, "2026-09-07", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 291, "Sebastian Flores Rojas"],
  [257, "2026-09-07", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 292, "Juliana Herrera Rodriguez"],
  [258, "2026-09-14", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 293, "Nicolas Lopez Gonzalez"],
  [258, "2026-09-14", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 294, "Paula Diaz Ramirez"],
  [258, "2026-09-14", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 295, "Felipe Medina Diaz"],
  [258, "2026-09-14", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Santa Fe", 296, "Daniela Gonzalez Romero"],
  [259, "2026-09-21", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Candelaria", 297, "David Vargas Herrera"],
  [259, "2026-09-21", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Candelaria", 298, "Natalia Rojas Silva"],
  [259, "2026-09-21", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Candelaria", 299, "Julian Perez Martinez"],
  [259, "2026-09-21", 227, "Mateo Castro Sanchez", "Universidad Nacional", "Candelaria", 300, "Laura Moreno Perez"],
  [263, "2026-09-08", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 297, "David Vargas Herrera"],
  [263, "2026-09-08", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 298, "Natalia Rojas Silva"],
  [263, "2026-09-08", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 299, "Julian Perez Martinez"],
  [263, "2026-09-08", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 300, "Laura Moreno Perez"],
  [264, "2026-09-15", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 301, "Camilo Martinez Torres"],
  [264, "2026-09-15", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 302, "Valentina Flores Vargas"],
  [264, "2026-09-15", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 303, "Andres Herrera Ortiz"],
  [264, "2026-09-15", 228, "Camila Silva Flores", "Universidad Nacional", "Candelaria", 304, "Sofia Lopez Medina"],
  [265, "2026-09-22", 228, "Camila Silva Flores", "Universidad Nacional", "Barrios Unidos", 305, "Daniel Diaz Garcia"],
  [265, "2026-09-22", 228, "Camila Silva Flores", "Universidad Nacional", "Barrios Unidos", 306, "Isabella Medina Lopez"],
  [265, "2026-09-22", 228, "Camila Silva Flores", "Universidad Nacional", "Barrios Unidos", 307, "Mateo Gonzalez Sanchez"],
  [265, "2026-09-22", 228, "Camila Silva Flores", "Universidad Nacional", "Barrios Unidos", 308, "Camila Vargas Flores"],
  [269, "2026-09-09", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 305, "Daniel Diaz Garcia"],
  [269, "2026-09-09", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 306, "Isabella Medina Lopez"],
  [269, "2026-09-09", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 307, "Mateo Gonzalez Sanchez"],
  [269, "2026-09-09", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 308, "Camila Vargas Flores"],
  [270, "2026-09-16", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 309, "Santiago Rojas Castro"],
  [270, "2026-09-16", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 310, "Mariana Perez Moreno"],
  [270, "2026-09-16", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 311, "Sebastian Castro Rojas"],
  [270, "2026-09-16", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Barrios Unidos", 312, "Juliana Silva Rodriguez"],
  [271, "2026-09-23", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Chapinero", 313, "Nicolas Sanchez Gonzalez"],
  [271, "2026-09-23", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Chapinero", 314, "Paula Romero Ramirez"],
  [271, "2026-09-23", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Chapinero", 315, "Felipe Garcia Diaz"],
  [271, "2026-09-23", 229, "Santiago Sanchez Castro", "Pontificia Universidad Javeriana", "Chapinero", 316, "Daniela Ramirez Romero"],
  [275, "2026-09-10", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 313, "Nicolas Sanchez Gonzalez"],
  [275, "2026-09-10", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 314, "Paula Romero Ramirez"],
  [275, "2026-09-10", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 315, "Felipe Garcia Diaz"],
  [275, "2026-09-10", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 316, "Daniela Ramirez Romero"],
  [276, "2026-09-17", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 317, "David Ortiz Herrera"],
  [276, "2026-09-17", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 318, "Natalia Rodriguez Silva"],
  [276, "2026-09-17", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 319, "Julian Torres Martinez"],
  [276, "2026-09-17", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Chapinero", 320, "Laura Rojas Perez"],
  [277, "2026-09-24", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Usaquen", 321, "Camilo Perez Torres"],
  [277, "2026-09-24", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Usaquen", 322, "Valentina Castro Vargas"],
  [277, "2026-09-24", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Usaquen", 323, "Andres Silva Ortiz"],
  [277, "2026-09-24", 230, "Mariana Romero Moreno", "Pontificia Universidad Javeriana", "Usaquen", 324, "Sofia Sanchez Medina"],
  [281, "2026-09-11", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 321, "Camilo Perez Torres"],
  [281, "2026-09-11", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 322, "Valentina Castro Vargas"],
  [281, "2026-09-11", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 323, "Andres Silva Ortiz"],
  [281, "2026-09-11", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 324, "Sofia Sanchez Medina"],
  [282, "2026-09-18", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 327, "Mateo Ramirez Sanchez"],
  [282, "2026-09-18", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 326, "Isabella Garcia Lopez"],
  [282, "2026-09-18", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 325, "Daniel Romero Garcia"],
  [282, "2026-09-18", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Usaquen", 328, "Camila Ortiz Flores"],
  [283, "2026-09-25", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Suba", 331, "Sebastian Moreno Rojas"],
  [283, "2026-09-25", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Suba", 330, "Mariana Torres Moreno"],
  [283, "2026-09-25", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Suba", 329, "Santiago Rodriguez Castro"],
  [283, "2026-09-25", 231, "Sebastian Garcia Rojas", "Pontificia Universidad Javeriana", "Suba", 332, "Juliana Martinez Rodriguez"],
  [287, "2026-09-12", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 329, "Santiago Rodriguez Castro"],
  [287, "2026-09-12", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 330, "Mariana Torres Moreno"],
  [287, "2026-09-12", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 331, "Sebastian Moreno Rojas"],
  [287, "2026-09-12", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 332, "Juliana Martinez Rodriguez"],
  [288, "2026-09-19", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 333, "Nicolas Flores Gonzalez"],
  [288, "2026-09-19", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 334, "Paula Herrera Ramirez"],
  [288, "2026-09-19", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 335, "Felipe Lopez Diaz"],
  [288, "2026-09-19", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Suba", 336, "Daniela Diaz Romero"],
  [289, "2026-09-26", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Teusaquillo", 337, "David Medina Herrera"],
  [289, "2026-09-26", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Teusaquillo", 338, "Natalia Gonzalez Silva"],
  [289, "2026-09-26", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Teusaquillo", 340, "Laura Rodriguez Perez"],
  [289, "2026-09-26", 232, "Juliana Ramirez Rodriguez", "Pontificia Universidad Javeriana", "Teusaquillo", 339, "Julian Vargas Martinez"],
  [293, "2026-09-13", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 339, "Julian Vargas Martinez"],
  [293, "2026-09-13", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 338, "Natalia Gonzalez Silva"],
  [293, "2026-09-13", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 337, "David Medina Herrera"],
  [293, "2026-09-13", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 340, "Laura Rodriguez Perez"],
  [294, "2026-09-20", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 343, "Andres Martinez Ortiz"],
  [294, "2026-09-20", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 342, "Valentina Moreno Vargas"],
  [294, "2026-09-20", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 341, "Camilo Torres Torres"],
  [294, "2026-09-20", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Teusaquillo", 344, "Sofia Flores Medina"],
  [295, "2026-09-27", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Kennedy", 345, "Daniel Herrera Garcia"],
  [295, "2026-09-27", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Kennedy", 346, "Isabella Lopez Lopez"],
  [295, "2026-09-27", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Kennedy", 347, "Mateo Diaz Sanchez"],
  [295, "2026-09-27", 233, "Nicolas Ortiz Gonzalez", "Universidad del Rosario", "Kennedy", 348, "Camila Medina Flores"],
  [299, "2026-09-14", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 345, "Daniel Herrera Garcia"],
  [299, "2026-09-14", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 347, "Mateo Diaz Sanchez"],
  [299, "2026-09-14", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 346, "Isabella Lopez Lopez"],
  [299, "2026-09-14", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 348, "Camila Medina Flores"],
  [300, "2026-09-21", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 349, "Santiago Gonzalez Castro"],
  [300, "2026-09-21", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 350, "Mariana Vargas Moreno"],
  [300, "2026-09-21", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 351, "Sebastian Rojas Rojas"],
  [300, "2026-09-21", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Kennedy", 352, "Juliana Perez Rodriguez"],
  [301, "2026-09-28", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Fontibon", 353, "Nicolas Castro Gonzalez"],
  [301, "2026-09-28", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Fontibon", 354, "Paula Silva Ramirez"],
  [301, "2026-09-28", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Fontibon", 355, "Felipe Sanchez Diaz"],
  [301, "2026-09-28", 234, "Paula Rodriguez Ramirez", "Universidad del Rosario", "Fontibon", 356, "Daniela Romero Romero"],
  [305, "2026-09-15", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 353, "Nicolas Castro Gonzalez"],
  [305, "2026-09-15", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 354, "Paula Silva Ramirez"],
  [305, "2026-09-15", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 356, "Daniela Romero Romero"],
  [305, "2026-09-15", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 355, "Felipe Sanchez Diaz"],
  [306, "2026-09-22", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 357, "David Garcia Herrera"],
  [306, "2026-09-22", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 359, "Julian Ortiz Martinez"],
  [306, "2026-09-22", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 358, "Natalia Ramirez Silva"],
  [306, "2026-09-22", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Fontibon", 360, "Laura Gonzalez Perez"],
  [307, "2026-09-29", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Engativa", 361, "Camilo Vargas Torres"],
  [307, "2026-09-29", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Engativa", 362, "Valentina Rojas Vargas"],
  [307, "2026-09-29", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Engativa", 364, "Sofia Castro Medina"],
  [307, "2026-09-29", 235, "Felipe Torres Diaz", "Universidad del Rosario", "Engativa", 363, "Andres Perez Ortiz"],
  [311, "2026-09-16", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 361, "Camilo Vargas Torres"],
  [311, "2026-09-16", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 362, "Valentina Rojas Vargas"],
  [311, "2026-09-16", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 363, "Andres Perez Ortiz"],
  [311, "2026-09-16", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 364, "Sofia Castro Medina"],
  [312, "2026-09-23", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 365, "Daniel Silva Garcia"],
  [312, "2026-09-23", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 366, "Isabella Sanchez Lopez"],
  [312, "2026-09-23", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 368, "Camila Garcia Flores"],
  [312, "2026-09-23", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Engativa", 367, "Mateo Romero Sanchez"],
  [313, "2026-09-30", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Santa Fe", 369, "Santiago Ramirez Castro"],
  [313, "2026-09-30", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Santa Fe", 370, "Mariana Ortiz Moreno"],
  [313, "2026-09-30", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Santa Fe", 371, "Sebastian Rodriguez Rojas"],
  [313, "2026-09-30", 236, "Daniela Moreno Romero", "Universidad del Rosario", "Santa Fe", 372, "Juliana Torres Rodriguez"],
  [317, "2026-09-17", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 369, "Santiago Ramirez Castro"],
  [317, "2026-09-17", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 370, "Mariana Ortiz Moreno"],
  [317, "2026-09-17", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 372, "Juliana Torres Rodriguez"],
  [317, "2026-09-17", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 371, "Sebastian Rodriguez Rojas"],
  [318, "2026-09-24", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 373, "Nicolas Moreno Gonzalez"],
  [318, "2026-09-24", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 374, "Paula Martinez Ramirez"],
  [318, "2026-09-24", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 375, "Felipe Flores Diaz"],
  [318, "2026-09-24", 237, "David Martinez Herrera", "Universidad Externado", "Santa Fe", 376, "Daniela Herrera Romero"],
  [319, "2026-10-01", 237, "David Martinez Herrera", "Universidad Externado", "Candelaria", 377, "David Lopez Herrera"],
  [319, "2026-10-01", 237, "David Martinez Herrera", "Universidad Externado", "Candelaria", 378, "Natalia Diaz Silva"],
  [319, "2026-10-01", 237, "David Martinez Herrera", "Universidad Externado", "Candelaria", 380, "Laura Ramirez Perez"],
  [319, "2026-10-01", 237, "David Martinez Herrera", "Universidad Externado", "Candelaria", 379, "Julian Medina Martinez"],
  [323, "2026-09-18", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 377, "David Lopez Herrera"],
  [323, "2026-09-18", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 379, "Julian Medina Martinez"],
  [323, "2026-09-18", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 378, "Natalia Diaz Silva"],
  [323, "2026-09-18", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 380, "Laura Ramirez Perez"],
  [324, "2026-09-25", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 381, "Camilo Ortiz Torres"],
  [324, "2026-09-25", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 382, "Valentina Rodriguez Vargas"],
  [324, "2026-09-25", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 384, "Sofia Moreno Medina"],
  [324, "2026-09-25", 238, "Natalia Flores Silva", "Universidad Externado", "Candelaria", 383, "Andres Torres Ortiz"],
  [325, "2026-10-02", 238, "Natalia Flores Silva", "Universidad Externado", "Barrios Unidos", 385, "Daniel Martinez Garcia"],
  [325, "2026-10-02", 238, "Natalia Flores Silva", "Universidad Externado", "Barrios Unidos", 386, "Isabella Flores Lopez"],
  [325, "2026-10-02", 238, "Natalia Flores Silva", "Universidad Externado", "Barrios Unidos", 387, "Mateo Herrera Sanchez"],
  [325, "2026-10-02", 238, "Natalia Flores Silva", "Universidad Externado", "Barrios Unidos", 388, "Camila Lopez Flores"],
  [329, "2026-09-19", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 385, "Daniel Martinez Garcia"],
  [329, "2026-09-19", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 386, "Isabella Flores Lopez"],
  [329, "2026-09-19", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 388, "Camila Lopez Flores"],
  [329, "2026-09-19", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 387, "Mateo Herrera Sanchez"],
  [330, "2026-09-26", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 389, "Santiago Diaz Castro"],
  [330, "2026-09-26", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 241, "Camilo Romero Torres"],
  [330, "2026-09-26", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 390, "Mariana Medina Moreno"],
  [330, "2026-09-26", 239, "Julian Herrera Martinez", "Universidad Externado", "Barrios Unidos", 242, "Valentina Garcia Vargas"],
  [331, "2026-10-03", 239, "Julian Herrera Martinez", "Universidad Externado", "Chapinero", 243, "Andres Ramirez Ortiz"],
  [331, "2026-10-03", 239, "Julian Herrera Martinez", "Universidad Externado", "Chapinero", 244, "Sofia Ortiz Medina"],
  [331, "2026-10-03", 239, "Julian Herrera Martinez", "Universidad Externado", "Chapinero", 245, "Daniel Rodriguez Garcia"],
  [331, "2026-10-03", 239, "Julian Herrera Martinez", "Universidad Externado", "Chapinero", 246, "Isabella Torres Lopez"],
  [335, "2026-09-20", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 244, "Sofia Ortiz Medina"],
  [335, "2026-09-20", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 243, "Andres Ramirez Ortiz"],
  [335, "2026-09-20", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 245, "Daniel Rodriguez Garcia"],
  [335, "2026-09-20", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 246, "Isabella Torres Lopez"],
  [336, "2026-09-27", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 248, "Camila Martinez Flores"],
  [336, "2026-09-27", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 247, "Mateo Moreno Sanchez"],
  [336, "2026-09-27", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 250, "Mariana Herrera Moreno"],
  [336, "2026-09-27", 240, "Laura Sanchez Perez", "Universidad Externado", "Chapinero", 249, "Santiago Flores Castro"],
  [337, "2026-10-04", 240, "Laura Sanchez Perez", "Universidad Externado", "Usaquen", 251, "Sebastian Lopez Rojas"],
  [337, "2026-10-04", 240, "Laura Sanchez Perez", "Universidad Externado", "Usaquen", 252, "Juliana Diaz Rodriguez"],
  [337, "2026-10-04", 240, "Laura Sanchez Perez", "Universidad Externado", "Usaquen", 254, "Paula Gonzalez Ramirez"],
  [337, "2026-10-04", 240, "Laura Sanchez Perez", "Universidad Externado", "Usaquen", 253, "Nicolas Medina Gonzalez"]
];

// ---------- 2. Generador pseudoaleatorio con semilla (resultados repetibles) ----------
let seed = 20261129;
function rnd() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const DIA = 24 * 3600 * 1000;
const LIMITE = new Date("2026-11-28T20:00:00Z").getTime(); // ninguna fecha después de hoy
const sumaDias = (ms, dias) => Math.min(LIMITE, ms + dias * DIA + randInt(0, 12) * 3600 * 1000);

// ---------- 3. Textos ----------
const COMENTARIOS = {
  5: ["Viaje tranquilo y puntual.", "Excelente conductor, muy amable.", "Muy buena conducción, me sentí seguro.",
      "Llegamos antes de lo esperado, súper recomendado.", "Carro limpio y buena música.", "Siempre puntual, el mejor."],
  4: ["Buen viaje, solo se demoró un poco en recogerme.", "Conduce bien y es respetuoso.",
      "Todo bien, el carro cómodo.", "Viaje agradable, lo repetiría."],
  3: ["Viaje normal, nada especial.", "Llegó unos minutos tarde pero fue amable.",
      "Conducción algo brusca en la autopista.", "Cumplió, aunque la ruta no fue la más rápida."],
  2: ["Se demoró bastante en llegar al punto de encuentro.", "Frenaba muy fuerte, viaje incómodo.",
      "No respetó la ruta acordada."],
  1: ["Mala experiencia, llegó muy tarde.", "Conducción peligrosa, no lo recomiendo."]
};
const RESPUESTAS = ["¡Gracias por tu comentario!", "Gracias por viajar conmigo, quedo atento.",
  "Lamento la demora, voy a mejorar.", "Con gusto, nos vemos en el próximo viaje.",
  "Gracias por la calificación, buen semestre."];
const COM_PAS = ["Puntual y buena actitud.", "Muy respetuoso durante el viaje.", "Llegó a tiempo al punto de encuentro.",
  "Se demoró un poco en llegar.", "Todo bien, sin novedades.", "Amable y colaborador."];

// ---------- 4. Generar documentos ----------
const resenas = [];
const calificaciones = [];

for (const [viaje, salida, cond, nomCond, uni, loc, pas, nomPas] of BASE) {
  const t0 = new Date(salida + "T12:00:00Z").getTime();

  // Reseña pasajero -> conductor (~85% de los pasajeros reseñan)
  if (rnd() < 0.85) {
    const baseCond = 3.2 + ((cond * 7) % 10) / 6;                 // cada conductor tiene una tendencia (3.2 a 4.8)
    const cal = clamp(Math.round(baseCond + (rnd() - 0.5) * 2.2), 1, 5);
    const creada = sumaDias(t0, randInt(0, 70));                  // reseñan entre 0 y 70 días después del viaje
    const r = rnd();
    let estado = "publicada";
    if (r < 0.06) estado = "eliminada";
    else if (r < 0.14 && cal >= 4) estado = "destacada";

    const doc = {
      recorrido_id: viaje, conductor_id: cond, pasajero_id: pas,
      nombre_pasajero: nomPas, nombre_conductor: nomCond, universidad: uni, zona_origen: loc,
      calificacion: cal, comentario: pick(COMENTARIOS[cal]),
      fecha_creacion: new Date(creada),
      estado: estado, votos_utilidad: randInt(0, 15)
    };
    if (rnd() < 0.10) doc.fecha_edicion = new Date(sumaDias(creada, randInt(1, 5)));
    if (estado === "eliminada") doc.fecha_eliminacion = new Date(sumaDias(creada, randInt(1, 5)));
    if (rnd() < 0.55) doc.respuesta = { texto: pick(RESPUESTAS), fecha: new Date(sumaDias(creada, randInt(0, 3))) };
    resenas.push(doc);
  }

  // Calificación conductor -> pasajero (~80% de los recorridos)
  if (rnd() < 0.80) {
    const basePas = 3.4 + ((pas * 3) % 10) / 8;
    const doc = {
      recorrido_id: viaje, conductor_id: cond, pasajero_id: pas,
      puntuacion: clamp(Math.round(basePas + (rnd() - 0.5) * 1.8), 1, 5),
      fecha: new Date(sumaDias(t0, randInt(0, 3)))
    };
    if (rnd() < 0.5) doc.comentario = pick(COM_PAS);
    calificaciones.push(doc);
  }
}

// ---------- 5. Insertar ----------
db.resenas.deleteMany({});
db.calificaciones_pasajero.deleteMany({});
db.resenas.insertMany(resenas);
db.calificaciones_pasajero.insertMany(calificaciones);

print("Reseñas insertadas: " + db.resenas.countDocuments());
print("Calificaciones a pasajero insertadas: " + db.calificaciones_pasajero.countDocuments());
print("Por estado:");
printjson(db.resenas.aggregate([{ $group: { _id: "$estado", total: { $sum: 1 } } }]).toArray());