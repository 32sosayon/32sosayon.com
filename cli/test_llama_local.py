import contextlib,importlib.util,io,json,unittest
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('cli32',Path(__file__).with_name('32ai.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class LlamaLocal(unittest.TestCase):
    def test_health_fixed_endpoint_and_model(self):
        with patch.object(m,'http_json',side_effect=[{'status':'ok'},{'data':[{'id':m.LLAMA_LOCAL_MODEL}]}]) as q:
            self.assertTrue(m.llama_local_health());self.assertEqual([c.args[:2] for c in q.call_args_list],[('GET',m.LLAMA_LOCAL_URL+'/health'),('GET',m.LLAMA_LOCAL_URL+'/v1/models')])
    def test_health_different_model_not_selected(self):
        with patch.object(m,'http_json',side_effect=[{'status':'ok'},{'data':[{'id':'other'}]}]): self.assertFalse(m.llama_local_health())
    def test_local_route_no_cloud(self):
        p=m.build_parser()
        with patch.object(m,'local_health',return_value=False),patch.object(m,'llama_local_health',return_value=True),patch.object(m,'resolve_colab_url',side_effect=AssertionError('cloud')):
            for a in (p.parse_args(['chat','hola']),p.parse_args(['--backend','local','chat','hola'])):self.assertEqual(m.choose_backend(a),('llama-local',m.LLAMA_LOCAL_URL))
    def test_cpu_high_never_infer_or_fallback(self):
        a=m.build_parser().parse_args(['--permitir-colab','chat','x'])
        with patch.object(m,'choose_backend',return_value=('llama-local',m.LLAMA_LOCAL_URL)),patch.object(m,'llama_local_margin',return_value=False),patch.object(m,'http_json',side_effect=AssertionError('network')),patch.object(m,'bridge_chat',side_effect=AssertionError('remote')):
            with self.assertRaises(m.ApiError):m.chat_once(a,[{'role':'user','content':'x'}])
    def test_local_text_bounded_no_tokens(self):
        with patch.object(m,'llama_local_margin',return_value=True),patch.object(m,'http_json',return_value={'choices':[{'message':{'content':'hola'}}]}) as q:
            self.assertEqual(m.llama_local_chat([{'role':'user','content':'hola'}]),'hola');args=q.call_args.args; self.assertEqual(args[:2],('POST',m.LLAMA_LOCAL_URL+'/v1/chat/completions'));self.assertEqual(args[2]['max_tokens'],96);self.assertFalse(args[2]['stream']);self.assertNotIn('headers',q.call_args.kwargs)
    def test_health_reports_backend_and_margin_without_infer(self):
        with patch.object(m,'local_health',return_value=False),patch.object(m,'llama_local_health',return_value=True),patch.object(m,'llama_local_margin',return_value=False),patch.object(m,'resolve_colab_url',side_effect=AssertionError('cloud')):
            out=io.StringIO()
            with contextlib.redirect_stdout(out):self.assertEqual(m.command_health(m.build_parser().parse_args(['health'])),0)
            d=json.loads(out.getvalue());self.assertTrue(d['local']['llama_cpp']);self.assertFalse(d['local']['llama_cpu_disponible']);self.assertFalse(d['colab']['consultado'])

if __name__=='__main__':unittest.main()
