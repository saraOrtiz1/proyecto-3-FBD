"""
API REST de reseñas y calificaciones – Wheels Alpes (Entrega 3)
FastAPI + PyMongo. APEX la consume con fetch() desde el navegador.

Variables de entorno:
  MONGO_URI : cadena de conexión de Atlas (NO ponerla en el código)
  MONGO_DB  : opcional, por defecto "wheels_alpes"
"""
import os
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pymongo import MongoClient
from pymongo.errors import DuplicateKeyError, WriteError

MONGO_URI = os.environ.get("MONGO_URI")
if not MONGO_URI:
    raise RuntimeError("Falta la variable de entorno MONGO_URI")

client = MongoClient(MONGO_URI, tz_aware=True)
db = client[os.environ.get("MONGO_DB", "wheels_alpes")]
resenas = db["resenas"]
calificaciones = db["calificaciones_pasajero"]

VIGENTES = ["publicada", "destacada"]  # las eliminadas no cuentan en perfiles ni promedios

app = FastAPI(title="Wheels Alpes – Reseñas y calificaciones")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------------------
def ahora():
    return datetime.now(timezone.utc)


def serializar(x):
    """Convierte ObjectId y fechas a texto para poder devolver JSON."""
    if isinstance(x, dict):
        return {("id" if k == "_id" else k): serializar(v) for k, v in x.items()}
    if isinstance(x, list):
        return [serializar(v) for v in x]
    if isinstance(x, ObjectId):
        return str(x)
    if isinstance(x, datetime):
        return x.isoformat()
    return x


def a_oid(texto: str) -> ObjectId:
    try:
        return ObjectId(texto)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Identificador de reseña inválido")


def a_fecha(texto: Optional[str]) -> Optional[datetime]:
    if not texto:
        return None
    try:
        return datetime.strptime(texto, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    except ValueError:
        raise HTTPException(status_code=400, detail="Las fechas deben tener formato AAAA-MM-DD")


def rango(desde: Optional[str], hasta: Optional[str]) -> dict:
    """Filtro de fechas. 'hasta' es inclusivo (se suma un día y se usa $lt)."""
    d, h = a_fecha(desde), a_fecha(hasta)
    r = {}
    if d:
        r["$gte"] = d
    if h:
        r["$lt"] = h + timedelta(days=1)
    return r


def insertar(coleccion, doc, mensaje_duplicado):
    try:
        res = coleccion.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail=mensaje_duplicado)
    except WriteError as e:
        # código 121 = el documento no cumple el esquema de validación
        raise HTTPException(status_code=422, detail="El documento no cumple el esquema de validación: " + str(e))
    return res.inserted_id


def obtener_resena(resena_id: str) -> dict:
    doc = resenas.find_one({"_id": a_oid(resena_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Reseña no encontrada")
    return doc


def con_respuesta(docs: list) -> list:
    for d in docs:
        d["tiene_respuesta"] = "respuesta" in d
    return docs


# --------------------------------------------------------------------------------------
# Modelos de entrada
# --------------------------------------------------------------------------------------
class ResenaIn(BaseModel):
    recorrido_id: int
    conductor_id: int
    pasajero_id: int
    nombre_pasajero: str = Field(min_length=1)
    nombre_conductor: str = Field(min_length=1)
    universidad: str = Field(min_length=1)
    zona_origen: str = Field(min_length=1)
    calificacion: int = Field(ge=1, le=5)
    comentario: str = Field(min_length=1, max_length=1000)


class ResenaEdit(BaseModel):
    pasajero_id: int
    calificacion: int = Field(ge=1, le=5)
    comentario: str = Field(min_length=1, max_length=1000)


class RespuestaIn(BaseModel):
    conductor_id: int
    texto: str = Field(min_length=1, max_length=1000)


class CalificacionIn(BaseModel):
    recorrido_id: int
    conductor_id: int
    pasajero_id: int
    puntuacion: int = Field(ge=1, le=5)
    comentario: Optional[str] = Field(default=None, max_length=300)


@app.get("/")
def salud():
    """Sirve para 'despertar' el servicio de Render antes de una demostración."""
    return {"ok": True, "servicio": "Wheels Alpes – reseñas"}


# --------------------------------------------------------------------------------------
# PASAJERO  (RF1 a RF5)
# --------------------------------------------------------------------------------------
@app.post("/resenas", status_code=201)
def crear_resena(body: ResenaIn):
    """RF1. La regla 'recorrido completado donde ambos participaron' se valida en APEX/Oracle
    (la lista de recorridos elegibles sale de Oracle). Aquí el índice único
    {recorrido_id, pasajero_id} impide reseñar dos veces el mismo recorrido."""
    doc = body.model_dump()
    doc.update({"fecha_creacion": ahora(), "estado": "publicada", "votos_utilidad": 0})
    nuevo_id = insertar(resenas, doc, "Ya reseñaste este recorrido")
    return serializar({"_id": nuevo_id, **doc})


@app.put("/resenas/{resena_id}")
def editar_resena(resena_id: str, body: ResenaEdit):
    """RF2. Solo el autor, y solo si la reseña no está eliminada."""
    doc = obtener_resena(resena_id)
    if doc["pasajero_id"] != body.pasajero_id:
        raise HTTPException(status_code=403, detail="Solo el autor puede editar su reseña")
    if doc["estado"] == "eliminada":
        raise HTTPException(status_code=409, detail="La reseña fue eliminada y ya no se puede editar")
    try:
        resenas.update_one(
            {"_id": doc["_id"]},
            {"$set": {"calificacion": body.calificacion, "comentario": body.comentario,
                      "fecha_edicion": ahora()}},
        )
    except WriteError as e:
        raise HTTPException(status_code=422, detail="No cumple el esquema de validación: " + str(e))
    return serializar(resenas.find_one({"_id": doc["_id"]}))


@app.delete("/resenas/{resena_id}")
def eliminar_resena(resena_id: str, actor: Literal["pasajero", "conductor"], usuario_id: int):
    """RF3 (actor=pasajero) y RF8 (actor=conductor). Eliminación lógica con marca de tiempo."""
    doc = obtener_resena(resena_id)
    esperado = doc["pasajero_id"] if actor == "pasajero" else doc["conductor_id"]
    if usuario_id != esperado:
        raise HTTPException(status_code=403, detail="No tienes permiso para eliminar esta reseña")
    if doc["estado"] == "eliminada":
        raise HTTPException(status_code=409, detail="La reseña ya estaba eliminada")
    resenas.update_one(
        {"_id": doc["_id"]},
        {"$set": {"estado": "eliminada", "fecha_eliminacion": ahora(), "eliminada_por": actor}},
    )
    return serializar(resenas.find_one({"_id": doc["_id"]}))


@app.get("/conductores/{conductor_id}/resenas")
def resenas_de_conductor(
    conductor_id: int,
    orden: Literal["fecha", "utilidad"] = "fecha",
    pagina: int = Query(1, ge=1),
    por_pagina: int = Query(10, ge=1, le=50),
):
    """RF4. Público: no requiere usuario. Solo reseñas vigentes, ordenadas y paginadas."""
    filtro = {"conductor_id": conductor_id, "estado": {"$in": VIGENTES}}
    orden_mongo = [("fecha_creacion", -1)] if orden == "fecha" else [("votos_utilidad", -1), ("fecha_creacion", -1)]
    proy = {"fecha_creacion": 1, "calificacion": 1, "comentario": 1, "nombre_pasajero": 1,
            "respuesta": 1, "votos_utilidad": 1, "estado": 1}
    docs = list(resenas.find(filtro, proy).sort(orden_mongo).skip((pagina - 1) * por_pagina).limit(por_pagina))
    resumen = list(resenas.aggregate([
        {"$match": filtro},
        {"$group": {"_id": None, "promedio": {"$avg": "$calificacion"}, "total": {"$sum": 1}}},
    ]))
    total = resumen[0]["total"] if resumen else 0
    promedio = round(resumen[0]["promedio"], 2) if resumen else None
    return serializar({"conductor_id": conductor_id, "total": total, "promedio": promedio,
                       "pagina": pagina, "por_pagina": por_pagina, "resenas": docs})


@app.post("/resenas/{resena_id}/util")
def marcar_util(resena_id: str):
    """Suma un voto de utilidad (sirve para ordenar por utilidad en RF4)."""
    doc = obtener_resena(resena_id)
    if doc["estado"] == "eliminada":
        raise HTTPException(status_code=409, detail="La reseña fue eliminada")
    resenas.update_one({"_id": doc["_id"]}, {"$inc": {"votos_utilidad": 1}})
    return {"id": resena_id, "votos_utilidad": doc["votos_utilidad"] + 1}


@app.get("/pasajeros/{pasajero_id}/resenas")
def historial_pasajero(pasajero_id: int):
    """RF5. Reseñas que escribió el pasajero, con su estado y si recibieron respuesta."""
    proy = {"recorrido_id": 1, "nombre_conductor": 1, "calificacion": 1, "comentario": 1,
            "estado": 1, "fecha_creacion": 1, "fecha_edicion": 1, "fecha_eliminacion": 1, "respuesta": 1}
    docs = list(resenas.find({"pasajero_id": pasajero_id}, proy).sort("fecha_creacion", -1))
    return serializar(con_respuesta(docs))


# --------------------------------------------------------------------------------------
# CONDUCTOR  (RF6 a RF9)
# --------------------------------------------------------------------------------------
@app.post("/calificaciones", status_code=201)
def calificar_pasajero(body: CalificacionIn):
    """RF6. La regla 'recorrido completado' se valida en APEX/Oracle. El índice único
    {recorrido_id, conductor_id, pasajero_id} impide calificar dos veces."""
    doc = body.model_dump(exclude_none=True)
    doc["fecha"] = ahora()
    nuevo_id = insertar(calificaciones, doc, "Ya calificaste a este pasajero en ese recorrido")
    return serializar({"_id": nuevo_id, **doc})


@app.get("/pasajeros/{pasajero_id}/calificaciones")
def perfil_publico_pasajero(pasajero_id: int):
    """RF6 (visibilidad): calificaciones que los conductores le dieron al pasajero."""
    docs = list(calificaciones.find({"pasajero_id": pasajero_id}).sort("fecha", -1))
    prom = round(sum(d["puntuacion"] for d in docs) / len(docs), 2) if docs else None
    return serializar({"pasajero_id": pasajero_id, "total": len(docs), "promedio": prom, "calificaciones": docs})


@app.put("/resenas/{resena_id}/respuesta")
def responder_resena(resena_id: str, body: RespuestaIn):
    """RF7. Agrega o edita la respuesta pública (embebida en la reseña). Solo el conductor dueño."""
    doc = obtener_resena(resena_id)
    if doc["conductor_id"] != body.conductor_id:
        raise HTTPException(status_code=403, detail="Solo el conductor de esta reseña puede responderla")
    if doc["estado"] == "eliminada":
        raise HTTPException(status_code=409, detail="La reseña fue eliminada")
    resenas.update_one({"_id": doc["_id"]}, {"$set": {"respuesta": {"texto": body.texto, "fecha": ahora()}}})
    return serializar(resenas.find_one({"_id": doc["_id"]}))


@app.get("/conductores/{conductor_id}/historial")
def historial_conductor(conductor_id: int, orden: Literal["fecha", "calificacion"] = "fecha"):
    """RF9. Todas las reseñas recibidas (publicadas, destacadas y eliminadas)."""
    campo = "fecha_creacion" if orden == "fecha" else "calificacion"
    proy = {"recorrido_id": 1, "nombre_pasajero": 1, "calificacion": 1, "comentario": 1,
            "estado": 1, "fecha_creacion": 1, "fecha_eliminacion": 1, "respuesta": 1}
    docs = list(resenas.find({"conductor_id": conductor_id}, proy).sort([(campo, -1), ("fecha_creacion", -1)]))
    return serializar(con_respuesta(docs))


# --------------------------------------------------------------------------------------
# CONSULTAS  (RFC1 a RFC3)
# --------------------------------------------------------------------------------------
@app.get("/consultas/top-conductores")
def rfc1_top_conductores(desde: Optional[str] = None, hasta: Optional[str] = None, zona: Optional[str] = None):
    filtro = {"estado": {"$in": VIGENTES}}
    r = rango(desde, hasta)
    if r:
        filtro["fecha_creacion"] = r
    if zona:
        filtro["zona_origen"] = zona
    pipeline = [
        {"$match": filtro},
        {"$group": {
            "_id": "$conductor_id",
            "nombre_conductor": {"$first": "$nombre_conductor"},
            "universidad": {"$first": "$universidad"},
            "promedio": {"$avg": "$calificacion"},
            "total_resenas": {"$sum": 1},
            "viajes": {"$addToSet": "$recorrido_id"},
        }},
        {"$project": {
            "_id": 0, "conductor_id": "$_id", "nombre_conductor": 1, "universidad": 1,
            "promedio": {"$round": ["$promedio", 2]}, "total_resenas": 1,
            "viajes_completados": {"$size": "$viajes"},
        }},
        {"$sort": {"promedio": -1, "total_resenas": -1}},
        {"$limit": 10},
    ]
    return serializar(list(resenas.aggregate(pipeline)))


@app.get("/consultas/evolucion/{conductor_id}")
def rfc2_evolucion(conductor_id: int, anio: int):
    pipeline = [
        {"$match": {
            "conductor_id": conductor_id,
            "estado": {"$in": VIGENTES},
            "fecha_creacion": {"$gte": datetime(anio, 1, 1, tzinfo=timezone.utc),
                               "$lt": datetime(anio + 1, 1, 1, tzinfo=timezone.utc)},
        }},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m", "date": "$fecha_creacion"}},
            "promedio": {"$avg": "$calificacion"},
            "total_resenas": {"$sum": 1},
        }},
        {"$sort": {"_id": 1}},
        {"$project": {"_id": 0, "mes": "$_id", "promedio": {"$round": ["$promedio", 2]}, "total_resenas": 1}},
    ]
    return serializar(list(resenas.aggregate(pipeline)))


@app.get("/consultas/universidad")
def rfc3_comparativo_universidad(universidad: str):
    pipeline = [
        {"$match": {"estado": {"$in": VIGENTES}}},
        {"$setWindowFields": {
            "partitionBy": "$zona_origen",
            "output": {"promedio_zonal": {"$avg": "$calificacion",
                                          "window": {"documents": ["unbounded", "unbounded"]}}},
        }},
        {"$match": {"universidad": universidad}},
        {"$group": {
            "_id": {"conductor_id": "$conductor_id", "zona": "$zona_origen"},
            "nombre_conductor": {"$first": "$nombre_conductor"},
            "promedio": {"$avg": "$calificacion"},
            "total_resenas": {"$sum": 1},
            "con_respuesta": {"$sum": {"$cond": [{"$ne": [{"$type": "$respuesta"}, "missing"]}, 1, 0]}},
            "promedio_zonal": {"$first": "$promedio_zonal"},
        }},
        {"$project": {
            "_id": 0,
            "conductor_id": "$_id.conductor_id",
            "nombre_conductor": 1,
            "zona": "$_id.zona",
            "promedio": {"$round": ["$promedio", 2]},
            "total_resenas": 1,
            "pct_con_respuesta": {"$round": [{"$multiply": [{"$divide": ["$con_respuesta", "$total_resenas"]}, 100]}, 1]},
            "promedio_zonal": {"$round": ["$promedio_zonal", 2]},
            "por_debajo_promedio_zonal": {"$lt": ["$promedio", "$promedio_zonal"]},
        }},
        {"$sort": {"promedio": -1}},
    ]
    return serializar(list(resenas.aggregate(pipeline)))


# --------------------------------------------------------------------------------------
# TABLEROS  (RFA1 y RFA2)
# --------------------------------------------------------------------------------------
@app.get("/tableros/conductor/{conductor_id}")
def rfa1_tablero_conductor(conductor_id: int, desde: Optional[str] = None, hasta: Optional[str] = None):
    filtro = {"conductor_id": conductor_id}
    r = rango(desde, hasta)
    if r:
        filtro["fecha_creacion"] = r
    pipeline = [
        {"$match": filtro},
        {"$facet": {
            "resumen": [
                {"$group": {
                    "_id": None,
                    "total_recibidas": {"$sum": 1},
                    "eliminadas": {"$sum": {"$cond": [{"$eq": ["$estado", "eliminada"]}, 1, 0]}},
                    "vigentes": {"$sum": {"$cond": [{"$eq": ["$estado", "eliminada"]}, 0, 1]}},
                    "respondidas": {"$sum": {"$cond": [
                        {"$and": [{"$ne": ["$estado", "eliminada"]},
                                  {"$ne": [{"$type": "$respuesta"}, "missing"]}]}, 1, 0]}},
                    "promedio": {"$avg": {"$cond": [{"$eq": ["$estado", "eliminada"]}, None, "$calificacion"]}},
                }},
                {"$project": {
                    "_id": 0,
                    "promedio_general": {"$round": ["$promedio", 2]},
                    "total_recibidas": 1,
                    "eliminadas": 1,
                    "pct_respondidas": {"$cond": [
                        {"$eq": ["$vigentes", 0]}, 0,
                        {"$round": [{"$multiply": [{"$divide": ["$respondidas", "$vigentes"]}, 100]}, 1]}]},
                }},
            ],
            "evolucion": [
                {"$match": {"estado": {"$in": VIGENTES}}},
                {"$group": {
                    "_id": {"$dateToString": {"format": "%Y-%m", "date": "$fecha_creacion"}},
                    "promedio": {"$avg": "$calificacion"},
                    "total_resenas": {"$sum": 1},
                }},
                {"$sort": {"_id": 1}},
                {"$project": {"_id": 0, "mes": "$_id", "promedio": {"$round": ["$promedio", 2]}, "total_resenas": 1}},
            ],
        }},
    ]
    salida = list(resenas.aggregate(pipeline))[0]
    resumen = salida["resumen"][0] if salida["resumen"] else {
        "promedio_general": None, "total_recibidas": 0, "eliminadas": 0, "pct_respondidas": 0}
    return serializar({"conductor_id": conductor_id, "resumen": resumen, "evolucion": salida["evolucion"]})


@app.get("/tableros/pasajero/{pasajero_id}")
def rfa2_tablero_pasajero(pasajero_id: int, desde: Optional[str] = None, hasta: Optional[str] = None):
    r = rango(desde, hasta)
    f_resenas = {"pasajero_id": pasajero_id}
    f_calif = {"pasajero_id": pasajero_id}
    if r:
        f_resenas["fecha_creacion"] = r
        f_calif["fecha"] = r

    escritas = list(resenas.aggregate([
        {"$match": f_resenas},
        {"$group": {
            "_id": None,
            "total": {"$sum": 1},
            "promedio": {"$avg": "$calificacion"},
            "con_respuesta": {"$sum": {"$cond": [{"$ne": [{"$type": "$respuesta"}, "missing"]}, 1, 0]}},
        }},
    ]))
    recibidas = list(calificaciones.aggregate([
        {"$match": f_calif},
        {"$group": {"_id": None, "promedio": {"$avg": "$puntuacion"}, "total": {"$sum": 1}}},
    ]))
    e = escritas[0] if escritas else {"total": 0, "promedio": None, "con_respuesta": 0}
    c = recibidas[0] if recibidas else {"total": 0, "promedio": None}
    redondear = lambda x: None if x is None else round(x, 2)
    return {
        "pasajero_id": pasajero_id,
        "total_resenas_escritas": e["total"],
        "promedio_otorgado_a_conductores": redondear(e["promedio"]),
        "resenas_con_respuesta": e["con_respuesta"],
        "promedio_recibido_de_conductores": redondear(c["promedio"]),
        "total_calificaciones_recibidas": c["total"],
    }
