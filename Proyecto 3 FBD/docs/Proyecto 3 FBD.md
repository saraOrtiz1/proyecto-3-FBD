# Borrador del modelo de datos 

Nombres: Sara Ortiz, Roxana Soto

1\. Colecciones  
1.1 reseñas  
Reseña que un pasajero escribe sobre un conductor al terminar un recorrido. La respuesta del conductor va embebida.

| Campo | Tipo | Obligatorio | Descripción |
| :---- | :---- | :---- | :---- |
| \_id | ObjectId | Sí | Identificador de la reseña |
| recorrido\_id | Número | Sí | ID del recorrido en Oracle |
| conductor\_id | Número | Sí | ID del conductor en Oracle |
| pasajero\_id | Número | Sí | ID del pasajero en Oracle |
| nombre\_pasajero | Texto | Sí | Copia del nombre, para no consultar Oracle en cada lectura |
| calificacion | Entero (1 a 5\) | Sí | Estrellas dadas al conductor |
| comentario | Texto | Sí | Comentario libre del viaje |
| fecha\_creacion | Fecha | Sí | Cuándo se creó |
| fecha\_edicion | Fecha | No | Última edición del pasajero |
| estado | Texto | Sí | publicada, eliminada o destacada |
| fecha\_eliminacion | Fecha | No | Cuándo la eliminó el conductor |
| votos\_utilidad | Entero | Sí | Para ordenar por utilidad (RF4) |
| respuesta | Objeto | No | { texto, fecha } |

Ejemplo:

```json
{
  "recorrido_id": 4521,
  "conductor_id": 120,
  "pasajero_id": 873,
  "nombre_pasajero": "Pepito Pérez",
  "calificacion": 5,
  "comentario": "Viaje tranquilo y puntual.",
  "fecha_creacion": "2026-11-20T14:30:00Z",
  "estado": "publicada",
  "votos_utilidad": 0,
  "respuesta": {
    "texto": "¡Gracias, Pepito!",
    "fecha": "2026-11-21T09:00:00Z"
  }
}
```

1.2 calificaciones\_pasajero  
Calificación que un conductor le da a un pasajero al terminar un recorrido.

| Campo | Tipo | Obligatorio | Descripción |
| :---- | :---- | :---- | :---- |
| \_id | ObjectId | Sí | Identificador |
| recorrido\_id | Número | Sí | ID del recorrido en Oracle |
| conductor\_id | Número | Sí | ID del conductor en Oracle |
| pasajero\_id | Número | Sí | ID del pasajero en Oracle |
| puntuacion | Entero (1 a 5\) | Sí | Estrellas dadas al pasajero |
| comentario | Texto | No | Comentario breve opcional |
| fecha | Fecha | Sí | Cuándo se registró |

Ejemplo:

```json
{
  "recorrido_id": 4521,
  "conductor_id": 120,
  "pasajero_id": 873,
  "puntuacion": 4,
  "comentario": "Puntual, buena actitud.",
  "fecha": "2026-11-20T15:00:00Z"
}
```

2\. Relaciones

| Relación | Cardinalidad | Esquema | Justificación |
| :---- | :---- | :---- | :---- |
| Reseña – Respuesta del conductor | 1 a 0..1 | Embebido | Se leen juntas, se actualizan juntas, no crece sin límite |
| Reseña – Conductor | Muchos a 1 | Referenciado (conductor\_id) | El conductor vive en Oracle y las reseñas crecen sin límite |
| Reseña – Pasajero | Muchos a 1 | Referenciado (pasajero\_id) | El pasajero vive en Oracle |
| Reseña – Recorrido | 1 a 1 por pasajero | Referenciado (recorrido\_id) | El recorrido vive en Oracle |
| Calificación – Pasajero / Conductor / Recorrido | Muchos a 1 | Referenciado | Igual que arriba |

Decisión sobre nombre\_pasajero: se duplica a propósito, porque el RF4 lo pide en cada lectura y lo más frecuente son las consultas del perfil del conductor.  
3\. Índices pensados

- reseñas: { conductor\_id: 1, estado: 1, fecha\_creacion: \-1 } (RF4 y RF9)  
- resenas: { recorrido\_id: 1, pasajero\_id: 1 } único (evita reseñar dos veces el mismo recorrido, RF1)  
- calificaciones\_pasajero: { recorrido\_id: 1, conductor\_id: 1, pasajero\_id: 1 } único (RF6)  
- calificaciones\_pasajero: { pasajero\_id: 1, fecha: \-1 } (perfil del pasajero)


