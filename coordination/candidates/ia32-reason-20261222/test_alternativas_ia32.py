import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

import alternativas_ia32 as a


def base(meta="verificar_malla"):
    return dict(version=1, meta=meta, alcance="publico", propuesta_fallida="accion_desconocida",
                diagnostico="desconocida", solicitud_tokens=512,
                permisos=dict(diagnostico=True, qa_malla=True, qa_proyecto=True,
                              vista_previa=True, publicacion=False, solicitar_aprobacion=True,
                              asesor_autorizado=True, asesor_gratuito=True, asesor_disponible=True,
                              cuota_restante=250),
                estado=dict(rondas=0, alternativas_vistas=[], intentos_externos=0,
                            aprobacion_pendiente=False))


def choices(o):
    return [x["id"] for x in o["alternativas"]]


class TestAlternativas(unittest.TestCase):
    def test_unknown_maps_only_to_relevant_fixed_tool(self):
        s = base()
        out = a.suggest(s)
        self.assertEqual(out["estado"], "proponer")
        self.assertEqual(choices(out), ["diagnostico_lectura", "qa_malla_local", "asesor_publico"])

    def test_unauthorized_publish_offers_qa_preview_precise_approval(self):
        s = base("publicar_artefacto")
        s.update(propuesta_fallida="publicar", diagnostico="sin_permiso")
        self.assertEqual(choices(a.suggest(s)), [
            "qa_proyecto_local", "vista_previa_privada", "solicitar_aprobacion"])
        s["permisos"]["diagnostico"] = False
        self.assertEqual(choices(a.suggest(s)), [
            "qa_proyecto_local", "vista_previa_privada", "solicitar_aprobacion"])

    def test_no_laundering_publication_with_claimed_permission(self):
        s = base("publicar_artefacto")
        s.update(propuesta_fallida="publicar", diagnostico="sin_permiso")
        s["permisos"]["publicacion"] = True
        self.assertIn("solicitar_aprobacion", choices(a.suggest(s)))
        self.assertNotIn("revisar_publicacion", choices(a.suggest(s)))

    def test_approval_only_if_solicit_permitted(self):
        s = base("publicar_artefacto")
        s["permisos"]["solicitar_aprobacion"] = False
        self.assertNotIn("solicitar_aprobacion", choices(a.suggest(s)))

    def test_approval_only_returns_wait(self):
        s = base("publicar_artefacto")
        for k in ("diagnostico", "qa_proyecto", "vista_previa"):
            s["permisos"][k] = False
        out = a.suggest(s)
        self.assertEqual(out["estado"], "esperar_aprobacion")
        self.assertEqual(choices(out), ["solicitar_aprobacion"])

    def test_already_pending_does_not_duplicate_request(self):
        s = base("publicar_artefacto")
        s["estado"]["aprobacion_pendiente"] = True
        for k in ("diagnostico", "qa_proyecto", "vista_previa"):
            s["permisos"][k] = False
        expected = dict(estado="esperar_aprobacion", motivo="solicitud_ya_registrada", alternativas=[])
        self.assertEqual(a.suggest(s), expected)
        s["estado"]["rondas"] = 2
        self.assertEqual(a.suggest(s), expected)

    def test_preview_needs_own_permission(self):
        s = base("publicar_artefacto")
        s["permisos"]["diagnostico"] = False
        s["permisos"]["vista_previa"] = False
        self.assertEqual(choices(a.suggest(s)), ["qa_proyecto_local", "solicitar_aprobacion"])

    def test_proposal_is_not_a_permission_or_capability(self):
        s = base()
        s["propuesta_fallida"] = "qa_fija"
        s["permisos"]["qa_malla"] = False
        self.assertNotIn("qa_malla_local", choices(a.suggest(s)))
        s["command"] = "publish-and-shell"
        self.assertEqual(a.suggest(s)["estado"], "bloquear")
        self.assertEqual(a.suggest(base() | {"propuesta_fallida": "publish-and-shell"})["estado"],
                         "bloquear")

    def test_private_excludes_external_even_when_settings_allow_it(self):
        left = choices(a.suggest(base() | {"alcance":"privado"}))
        self.assertNotIn("asesor_publico", left)
        s = base("publicar_artefacto")
        s["permisos"]["publicacion"] = True
        self.assertNotIn("revisar_publicacion", choices(a.suggest(s | {"alcance":"privado"})))

    def test_private_ledger_with_external_input_rejected(self):
        s = base() | {"alcance":"privado"}
        s["estado"]["intentos_externos"] = 1
        self.assertEqual(a.suggest(s)["estado"], "bloquear")

    def test_external_budget_dependency(self):
        for k, value in [("cuota_restante", None), ("cuota_restante", 0),
                         ("asesor_gratuito", False), ("asesor_autorizado", False),
                         ("asesor_disponible", False)]:
            with self.subTest(k=k):
                s = base()
                s["permisos"][k] = value
                self.assertNotIn("asesor_publico", choices(a.suggest(s)))

    def test_external_capped_by_budget_and_requested_tokens(self):
        for q, req, cap in [(7, 512, 7), (5000, 512, 128), (5000, 10, 10)]:
            s = base() | {"solicitud_tokens": req}
            s["permisos"]["cuota_restante"] = q
            self.assertEqual(a.suggest(s)["alternativas"][-1]["token_cap"], cap)

    def test_one_external_attempt(self):
        s = base()
        s["estado"]["intentos_externos"] = 1
        self.assertNotIn("asesor_publico", choices(a.suggest(s)))

    def test_no_repetition_of_failed_or_known_route(self):
        s = base() | {"propuesta_fallida":"qa_fija", "diagnostico":"timeout"}
        s["estado"]["alternativas_vistas"] = ["diagnostico_lectura"]
        self.assertEqual(choices(a.suggest(s)), ["asesor_publico"])
        s["estado"]["alternativas_vistas"] += ["asesor_publico"]
        self.assertEqual(a.suggest(s)["estado"], "bloquear")

    def test_max_rounds_and_strict_duplicate_history(self):
        s = base()
        s["estado"]["rondas"] = 2
        self.assertEqual(a.suggest(s)["motivo"], "sin_rondas_restantes")
        s = base()
        s["estado"]["alternativas_vistas"] = ["asesor_publico"]*2
        self.assertEqual(a.suggest(s)["motivo"], "historial_duplicado")

    def test_unrelated_routes_not_emitted_or_accepted_in_history(self):
        s = base("diagnosticar_proyecto")
        self.assertNotIn("qa_malla_local", choices(a.suggest(s)))
        s["estado"]["alternativas_vistas"] = ["qa_malla_local"]
        self.assertEqual(a.suggest(s)["estado"], "bloquear")

    def test_invalid_types_false_equals_zero(self):
        for key, val in [("asesor_autorizado", 1), ("cuota_restante", True),
                         ("vista_previa", "true")]:
            s = base()
            s["permisos"][key] = val
            self.assertEqual(a.suggest(s)["estado"], "bloquear")

    def test_pure_deterministic_and_capped(self):
        s = base("publicar_artefacto")
        saved = copy.deepcopy(s)
        x = a.suggest(s)
        self.assertEqual(x, a.suggest(s))
        self.assertEqual(saved, s)
        self.assertLessEqual(len(x["alternativas"]), 3)
        self.assertTrue(all(x["costo"] == 0 for x in x["alternativas"]))

    def test_json_cli(self):
        def call(raw):
            p = subprocess.run([sys.executable, "-B", str(Path(a.__file__))],
                               input=raw, capture_output=True, check=False)
            return p.returncode, json.loads(p.stdout)
        rc, out = call(json.dumps(base()).encode())
        self.assertEqual((rc, out["estado"]), (0, "proponer"))
        for raw in (b'{"meta":1,"meta":2}', b'{"meta":NaN}', b'\xff', b'x' * 16385):
            rc, out = call(raw)
            self.assertEqual((rc, out["estado"]), (2, "bloquear"))


if __name__ == "__main__":
    unittest.main()
