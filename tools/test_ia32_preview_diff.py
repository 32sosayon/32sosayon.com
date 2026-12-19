import json, unittest
from pathlib import Path
from ia32_preview_diff import diff

BASE=Path('coordination/preview/tema.json').read_text(encoding='utf-8')
class PreviewDiffTests(unittest.TestCase):
    def test_only_fixed_target(self):
        patch=diff(BASE,{"version":1,"cambios":{"acento":"#012345"}})
        self.assertIn("+++ b/coordination/preview/tema.json",patch)
        self.assertIn('+  "acento": "#012345"',patch)
    def test_stale_snapshot_is_rejected(self):
        state=json.loads(BASE);state["titulo"]="Otro proyecto"
        with self.assertRaises(ValueError):diff(BASE,{"version":1,"actual":state,"cambios":{"intensidad":8}})
    def test_break_out_rejected(self):
        for proposal in [
            {"version":1,"cambios":{"destino":"../../.env"}},
            {"version":1,"cambios":{"titulo":"<script>x</script>"}},
            {"version":1,"cambios":{},"path":"index.html"},
        ]:
            with self.subTest(proposal=proposal),self.assertRaises(ValueError):diff(BASE,proposal)
    def test_no_op_has_empty_diff(self):
        self.assertEqual(diff(BASE,{"version":1,"cambios":{"calidad":"equilibrada"}}),"")
