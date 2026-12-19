import contextlib,io,json,re,unittest
import probe_colab_two_turns as probe

CONFIG={"SOSAYON_COLAB_URL":"https://fixture.invalid","SOSAYON_AGENT_TOKEN":"solo-test"}
class ProbeTest(unittest.TestCase):
    def run_probe(self,ask,env=CONFIG):
        out=io.StringIO()
        with contextlib.redirect_stdout(out):
            code=probe.main(["--real"],env,ask)
        return code,json.loads(out.getvalue()),out.getvalue()
    def test_2_turns_and_no_secret_in_log(self):
        seen=[]
        def ask(url,token,m,timeout):
            seen.append(m)
            self.assertEqual(url,"https://fixture.invalid")
            self.assertEqual(token,"solo-test")
            if len(seen)==1:return "LISTO"
            return re.search(r"IA32-[A-F0-9]{8}",m[0]["content"])[0]
        rc,result,raw=self.run_probe(ask)
        self.assertEqual(rc,0)
        self.assertTrue(result["contexto_verificado"])
        self.assertNotIn("fixture.invalid",raw)
        self.assertNotIn("solo-test",raw)
        self.assertIsNone(re.search(r"IA32-[A-F0-9]{8}",raw))
        self.assertNotIn("IA32-",seen[1][-1]["content"])
    def test_timeout_is_not_claimed_as_server_receipt(self):
        def fail(*a):raise probe.cli.ApiError("falló",True)
        rc,d,_=self.run_probe(fail)
        self.assertEqual(rc,1)
        self.assertFalse(d["turnos"][0]["recepcion_servidor_confirmada"])
    def test_no_configuration_means_no_send(self):
        rc,d,_=self.run_probe(lambda *a:self.fail("No enviar"),{})
        self.assertEqual(rc,2)
        self.assertEqual(d["turnos"],[])
