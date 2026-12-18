import argparse
import contextlib
import io
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

spec=importlib.util.spec_from_file_location("canonical",Path(__file__).resolve().parents[1]/"cli/32ai.py")
canonical=importlib.util.module_from_spec(spec)
spec.loader.exec_module(canonical)
MESSAGES=[{"role":"system","content":"local privado"}, {"role":"user","content":"pedido actual"}]
def options(permit):
    return argparse.Namespace(backend='auto',permitir_colab=permit,url='https://example.test',model='qwen',ollama_url='http://127.0.0.1:11434',plazo_local=12)

class CanonicalTest(unittest.TestCase):
    def test_timed_out_local_can_fallback_only_with_permission(self):
        for permit in (True,False):
            with self.subTest(permit=permit), patch.object(canonical,'local_health',return_value=True), patch.object(canonical,'local_chat',side_effect=canonical.ApiError("timeout",True)) as l, patch.object(canonical,'bridge_health'),patch.object(canonical,'resolve_token',return_value='hidden'),patch.object(canonical,'bridge_chat',return_value='resultado hidden') as c:
                if permit:
                    self.assertEqual(canonical.chat_once(options(permit),MESSAGES),('resultado [credencial omitida]','colab'))
                    c.assert_called_once_with('https://example.test','hidden',MESSAGES[-1:])
                else:
                    with self.assertRaisesRegex(canonical.ApiError,'timeout'):canonical.chat_once(options(permit),MESSAGES)
                    c.assert_not_called()
                self.assertEqual(l.call_args.args[-1],12)
    def test_public_runtime_is_not_used_as_a_network_destination(self):
        with patch.dict(canonical.os.environ,{},clear=True),patch.object(canonical,'read_runtime',return_value={'colab_url':'https://example.test'}):
            self.assertIsNone(canonical.resolve_colab_url(None))
    def test_local_and_remote_routes_have_distinct_guards(self):
        self.assertEqual(canonical.checked_url('http://127.0.0.1:11434',False),'http://127.0.0.1:11434')
        for url in ('http://example.test','https://u@example.test'):
            with self.assertRaises(canonical.ApiError):canonical.checked_url(url,True)
        with self.assertRaises(canonical.ApiError):canonical.bridge_headers(None)
    def test_two_turn_explicit_colab_keeps_session_history(self):
        sent=[]
        out=io.StringIO()
        def endpoint(method,url,payload=None,headers=None,timeout=0):
            route=url.rsplit("/",1)[-1]
            if route=="health":
                return {"ok":True}
            self.assertEqual(method,"POST")
            sent.append([dict(x) for x in payload["messages"]])
            self.assertEqual(headers,{"X-32AI-Token":"test-token-omitted"})
            code="luna-cobre-732"
            return {"reply": "Anotado." if len(sent)==1 else code if code in sent[-1][1]["content"] else "Sin contexto."}
        a=options(False)
        a.backend='colab'
        a.prompt=None
        a.verbose=False
        inputs=["Mi código de ensayo es luna-cobre-732.","¿Cuál es mi código de ensayo?","/exit"]
        with patch('builtins.input',side_effect=inputs), patch.object(canonical,'http_json',side_effect=endpoint), patch.dict(canonical.os.environ,{"SOSAYON_AGENT_TOKEN":"test-token-omitted"},clear=True),contextlib.redirect_stdout(out):
            self.assertEqual(canonical.command_chat(a),0)
        self.assertEqual([m["role"] for m in sent[-1]],["system","user","assistant","user"])
        self.assertIn("luna-cobre-732",out.getvalue())
        self.assertNotIn("test-token-omitted",out.getvalue())

    def test_dev_only_enqueues_no_commit(self):
        args=argparse.Namespace(url='https://example.test',instruction='Visualizar un tema',priority='normal')
        with patch.object(canonical,'resolve_token',return_value='hidden'),patch.object(canonical,'http_json',return_value={"task":{"id":"draft"}}) as m:
            self.assertEqual(canonical.command_dev(args),0)
            self.assertIs(m.call_args.args[2]['commit'],False)

if __name__=='__main__':unittest.main()
