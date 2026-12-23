import contextlib, importlib.util, io, json, os, unittest
from pathlib import Path
from unittest.mock import Mock, patch
spec=importlib.util.spec_from_file_location('cli32',Path(__file__).with_name('32ai.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class CloudOptIn(unittest.TestCase):
    def parse(self,*args):return m.build_parser().parse_args(args)
    def test_environment_cannot_opt_in(self):
        with patch.dict(os.environ,{'SOSAYON_BACKEND':'colab','SOSAYON_COLAB_URL':'https://example.invalid'}):
            a=self.parse('chat','hola');self.assertEqual(a.backend,'auto');self.assertFalse(m.remote_opt_in(a))
    def test_chat_local_failure_no_network(self):
        with patch.object(m,'local_health',return_value=False),patch.object(m,'llama_local_health',return_value=False),patch.object(m,'resolve_colab_url',side_effect=AssertionError('remote')):
            with self.assertRaises(m.ApiError):m.choose_backend(self.parse('chat','hola'))
    def test_health_local_no_network_even_with_url(self):
        with patch.object(m,'local_health',return_value=True),patch.object(m,'llama_local_health',return_value=False),patch.object(m,'read_runtime',return_value={'colab_url':'https://example.invalid'}),patch.object(m,'resolve_colab_url',side_effect=AssertionError('remote')):
            for a in (self.parse('health'),self.parse('--backend','local','--permitir-colab','health'),self.parse('--url','https://example.invalid','health')):
                out=io.StringIO()
                with contextlib.redirect_stdout(out):self.assertEqual(m.command_health(a),0)
                self.assertFalse(json.loads(out.getvalue())['colab']['consultado'])
    def test_health_explicit_remote(self):
        with patch.object(m,'local_health',return_value=False),patch.object(m,'llama_local_health',return_value=False),patch.object(m,'read_runtime',return_value={}),patch.object(m,'resolve_colab_url',return_value='https://example.invalid'),patch.object(m,'bridge_health',return_value={'status':'ok'}) as h, contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(m.command_health(self.parse('--backend','colab','health')),0);h.assert_called_once_with('https://example.invalid')
    def test_dev_default_blocks_before_token_or_url(self):
        with patch.object(m,'resolve_colab_url',side_effect=AssertionError('URL')),patch.object(m,'resolve_token',side_effect=AssertionError('token')):
            for a in (self.parse('dev','test'),self.parse('--backend','local','--permitir-colab','dev','test')):
                with self.assertRaises(m.ApiError):m.command_dev(a)
    def test_dev_opt_in_no_commit(self):
        with patch.object(m,'resolve_colab_url',return_value='https://example.invalid'),patch.object(m,'resolve_token',return_value='fixture'),patch.object(m,'http_json',return_value={'ok':True}) as post,contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(m.command_dev(self.parse('--backend','bridge','dev','test')),0)
            self.assertEqual(post.call_args.args[2]['commit'],False)

if __name__=='__main__':unittest.main()
