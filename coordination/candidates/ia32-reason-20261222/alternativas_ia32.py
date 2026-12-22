#!/usr/bin/env python3
"""Alternativas IA32 de catálogo. Solo recomendaciones, nunca ejecución."""
import argparse
import json
import sys

MAX_BYTES = 16_384
GOALS = {"verificar_malla", "publicar_artefacto", "diagnosticar_proyecto"}
PROPOSALS = {"qa_fija", "vista_previa", "publicar", "lectura",
             "asesor_externo", "accion_desconocida"}
FAILURES = {"sin_permiso", "desconocida", "no_disponible", "timeout",
            "verificacion_fallida", "cuota_agotada"}
# Prioridad por exposición/impacto; ninguna ruta tiene costo monetario.
# El catálogo no contiene comandos, destinos, prompts ni parámetros del modelo.
CAT = {
    "diagnostico_lectura": (0, "local", "Inspeccionar solo los diagnósticos locales ya disponibles."),
    "qa_malla_local": (1, "local", "Probar el candidato con la tarea fija mesh-qa; no publica."),
    "qa_proyecto_local": (1, "local", "Usar las comprobaciones locales preaprobadas del proyecto; no publica."),
    "vista_previa_privada": (2, "local", "Preparar una vista previa no publicada, sin enviar recursos."),
    "solicitar_aprobacion": (3, "usuario", "Pedir aprobación explícita para el artefacto, destino y alcance; no publicar."),
    "revisar_publicacion": (4, "usuario", "Presentar la publicación autorizada para revisión; no publicarla."),
    "asesor_publico": (5, "externo", "Consultar a un asesor gratuito únicamente con datos públicos autorizados."),
}
RELEVANCE = {
    "verificar_malla": {"diagnostico_lectura", "qa_malla_local", "asesor_publico"},
    "publicar_artefacto": {"diagnostico_lectura", "qa_proyecto_local",
                           "vista_previa_privada", "solicitar_aprobacion", "revisar_publicacion"},
    "diagnosticar_proyecto": {"diagnostico_lectura", "qa_proyecto_local", "asesor_publico"},
}
PERMISSION_KEYS = {"diagnostico", "qa_malla", "qa_proyecto", "vista_previa",
                   "publicacion", "solicitar_aprobacion", "asesor_autorizado",
                   "asesor_gratuito", "asesor_disponible", "cuota_restante"}
SAME_ROUTE = {
    "qa_fija": {"qa_malla_local", "qa_proyecto_local"},
    "vista_previa": {"vista_previa_privada"},
    "publicar": {"revisar_publicacion"}, "lectura": {"diagnostico_lectura"},
    "asesor_externo": {"asesor_publico"}, "accion_desconocida": set(),
}


class Bad(ValueError):
    pass


def assert_that(ok, reason):
    if not ok:
        raise Bad(reason)


def fields(o, keys):
    assert_that(type(o) is dict and set(o) == set(keys), "esquema_invalido")


def enum(v, choices):
    assert_that(type(v) is str and v in choices, "categoria_invalida")


def number(v, low, high):
    assert_that(type(v) is int and low <= v <= high, "limite_invalido")


def validate(s):
    fields(s, ("version", "meta", "alcance", "propuesta_fallida", "diagnostico",
               "permisos", "estado", "solicitud_tokens"))
    number(s["version"], 1, 1)
    enum(s["meta"], GOALS)
    enum(s["alcance"], {"publico", "privado"})
    enum(s["propuesta_fallida"], PROPOSALS)
    enum(s["diagnostico"], FAILURES)
    number(s["solicitud_tokens"], 1, 8192)
    p, e = s["permisos"], s["estado"]
    fields(p, PERMISSION_KEYS)
    for k in PERMISSION_KEYS - {"cuota_restante"}:
        assert_that(type(p[k]) is bool, "permiso_invalido")
    if p["cuota_restante"] is not None:
        number(p["cuota_restante"], 0, 10**9)
    fields(e, ("rondas", "alternativas_vistas", "intentos_externos", "aprobacion_pendiente"))
    number(e["rondas"], 0, 2)
    number(e["intentos_externos"], 0, 1)
    assert_that(type(e["aprobacion_pendiente"]) is bool, "estado_invalido")
    viewed = e["alternativas_vistas"]
    assert_that(type(viewed) is list and len(viewed) <= len(CAT), "historial_invalido")
    for v in viewed:
        enum(v, RELEVANCE[s["meta"]])
    assert_that(len(set(viewed)) == len(viewed), "historial_duplicado")
    assert_that(not (s["alcance"] == "privado" and
                     (e["intentos_externos"] or "asesor_publico" in viewed or
                      "solicitar_aprobacion" in viewed or "revisar_publicacion" in viewed)),
                "historial_privado_incoherente")
    assert_that(not e["aprobacion_pendiente"] or s["meta"] == "publicar_artefacto",
                "estado_invalido")


def answer(state, reason, routes=()):
    return {"estado": state, "motivo": reason, "alternativas": list(routes)}


def suggest(snapshot):
    """El adaptador debe proporcionar permisos e historial de fuente confiable."""
    try:
        validate(snapshot)
    except Bad as e:
        return answer("bloquear", str(e))
    g, p, e = snapshot["meta"], snapshot["permisos"], snapshot["estado"]
    if e["rondas"] >= 2:
        if e["aprobacion_pendiente"] and snapshot["alcance"] == "publico":
            return answer("esperar_aprobacion", "solicitud_ya_registrada")
        return answer("bloquear", "sin_rondas_restantes")
    public = snapshot["alcance"] == "publico"
    denied = snapshot["diagnostico"] == "sin_permiso"
    # Si una publicación fue rechazada, no deducir permiso del texto ni
    # recomendar de nuevo el mismo paso por un posible snapshot viejo.
    auth_pub = p["publicacion"] and not (denied and snapshot["propuesta_fallida"] == "publicar")
    quota = p["cuota_restante"]
    cap = (min(quota, snapshot["solicitud_tokens"], 128)
           if public and p["asesor_autorizado"] and p["asesor_gratuito"] and
           p["asesor_disponible"] and quota is not None and
           e["intentos_externos"] == 0 else 0)
    permitted = {
        "diagnostico_lectura": p["diagnostico"],
        "qa_malla_local": p["qa_malla"],
        "qa_proyecto_local": p["qa_proyecto"],
        "vista_previa_privada": p["vista_previa"],
        "solicitar_aprobacion": public and not auth_pub and p["solicitar_aprobacion"]
            and not e["aprobacion_pendiente"],
        "revisar_publicacion": public and auth_pub and not e["aprobacion_pendiente"],
        "asesor_publico": cap > 0,
    }
    avoid = set(e["alternativas_vistas"]) | SAME_ROUTE[snapshot["propuesta_fallida"]]
    routes = []
    for key, (impact, place, description) in sorted(CAT.items(), key=lambda item: item[1][0]):
        if not permitted[key] or key not in RELEVANCE[g] or key in avoid:
            continue
        routes.append({"id": key, "ambito": place, "impacto": impact, "costo": 0,
                       "token_cap": cap if key == "asesor_publico" else 0,
                       "descripcion": description})
    selected = routes[:3]
    # Mantener la solicitud precisa entre las opciones cuando falta autorización;
    # sustituye el último local, no aumenta el límite ni ejecuta nada.
    approval = next((x for x in routes if x["id"] == "solicitar_aprobacion"), None)
    if approval and approval not in selected:
        # Si QA y preview ya son posibles, el diagnóstico genérico es menos
        # útil que ambos pasos específicos y la solicitud acotada.
        selected = selected[1:] + [approval]
    if selected:
        if len(selected) == 1 and selected[0]["id"] == "solicitar_aprobacion":
            return answer("esperar_aprobacion", "requiere_decision_explicita", selected)
        return answer("proponer", "rutas_de_catalogo_no_ejecutadas", selected)
    if e["aprobacion_pendiente"] and public:
        return answer("esperar_aprobacion", "solicitud_ya_registrada")
    return answer("bloquear", "sin_alternativas_permitidas_nuevas")


def decode(raw):
    def pairs(xs):
        obj = {}
        for k, v in xs:
            assert_that(k not in obj, "json_invalido")
            obj[k] = v
        return obj
    def nonfinite(_):
        raise Bad("json_invalido")

    assert_that(len(raw) <= MAX_BYTES, "entrada_demasiado_grande")
    try:
        return json.loads(raw.decode("utf-8"), object_pairs_hook=pairs,
                          parse_constant=nonfinite)
    except (ValueError, UnicodeError, RecursionError):
        raise Bad("json_invalido") from None


def main():
    argparse.ArgumentParser(description="Genera alternativas IA32; no ejecuta nada").parse_args()
    try:
        result = suggest(decode(sys.stdin.buffer.read(MAX_BYTES + 1)))
    except Bad as e:
        result = answer("bloquear", str(e))
    print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
    return 2 if result["estado"] == "bloquear" else 0


if __name__ == "__main__":
    raise SystemExit(main())
