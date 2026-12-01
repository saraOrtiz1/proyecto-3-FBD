use("wheels_alpes");

// Documento válido temporal, solo para poder probar la edición
db.resenas.insertOne({
  recorrido_id: 999999, conductor_id: 1, pasajero_id: 1,
  nombre_pasajero: "Pepito Pérez",
  calificacion: 5, comentario: "Reseña temporal de prueba",
  fecha_creacion: new Date(), estado: "publicada", votos_utilidad: 0
});

// RF1: calificación fuera de rango (7) y sin comentario
try {
  db.resenas.insertOne({
    recorrido_id: 1, conductor_id: 1, pasajero_id: 1,
    nombre_pasajero: "Pepito Pérez",
    calificacion: 7,
    fecha_creacion: new Date(), estado: "publicada", votos_utilidad: 0
  });
  print("ERROR: RF1 no debió aceptarse");
} catch (e) { print("RF1 rechazado correctamente: " + e.message); }

// RF2: editar la reseña con una calificación inválida (0)
try {
  db.resenas.updateOne({ recorrido_id: 999999 }, { $set: { calificacion: 0 } });
  print("ERROR: RF2 no debió aceptarse");
} catch (e) { print("RF2 rechazado correctamente: " + e.message); }

// Limpiar el documento temporal
db.resenas.deleteOne({ recorrido_id: 999999 });