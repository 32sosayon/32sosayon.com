import argparse, importlib.util, json, os, subprocess, tempfile, unittest
from pathlib import Path
from deskdive_local import local_binary, safe_env, status, open_ui, session_status

class DesktopTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.home=Path(self.tmp.name)
        self.bin=self.home/'.local/bin/deskdive'; self.bin.parent.mkdir(parents=True)
        self.bin.write_text('# fixture, never executed'); self.bin.chmod(0o700)
    def tearDown(self): self.tmp.cleanup()
    def test_missing(self):
        self.bin.unlink();self.assertIsNone(local_binary(self.home));self.assertFalse(status(self.home)['instalado'])
    def test_symlink(self):
        self.bin.unlink();self.bin.symlink_to('/bin/true');self.assertIsNone(local_binary(self.home))
    def test_world_write(self):
        self.bin.chmod(0o777);self.assertIsNone(local_binary(self.home))
    def test_env_no_tokens(self):
        e=safe_env({'DISPLAY':':1','OPENAI_API_KEY':'fake','SOSAYON_AGENT_TOKEN':'fake','PATH':'/evil','LD_PRELOAD':'evil'})
        self.assertEqual(e,{'DISPLAY':':1','PATH':'/usr/bin:/bin:'+str(Path.home()/'.local/bin')})
    def test_doctor_fixed_args_and_summary(self):
        def run(argv,**kw):
            self.assertEqual(argv,[str(self.bin),'doctor','--json']);self.assertEqual(kw['timeout'],8)
            self.assertNotIn('ANTHROPIC_API_KEY',kw['env'])
            return subprocess.CompletedProcess(argv,0,b'{"status":"ok","checks":[{"ok":true,"detail":"private"}]}')
        s=status(self.home,run,{'DISPLAY':':0','ANTHROPIC_API_KEY':'private'})
        self.assertEqual(s,{'instalado':True,'pantalla':True,'diagnostico':'listo','comprobaciones':1,'aprobadas':1})
        self.assertNotIn('private',json.dumps(s))
    def test_doctor_no_display(self):
        def run(*a,**k):return subprocess.CompletedProcess([],0,b'{"status":"issues","checks":[{"ok":false},{"ok":true}]}')
        s=status(self.home,run,{})
        self.assertEqual((s['pantalla'],s['diagnostico'],s['aprobadas']),(False,'requiere revisión',1))
    def test_timeout_and_invalid(self):
        def t(*a,**k):raise subprocess.TimeoutExpired('doctor',8)
        self.assertEqual(status(self.home,t,{})['diagnostico'],'no disponible')
        for v in (b'not json', b'x'*17000, b'{"status":"ok","checks":{}}'):
            self.assertEqual(status(self.home,lambda *a,**k:subprocess.CompletedProcess([],0,v),{})['diagnostico'],'no disponible')
    def test_noninteractive_cannot_open(self):
        def forbidden(*a):self.fail('exec called')
        self.assertEqual(open_ui(self.home,{'DISPLAY':':0'},interactive=False,execute=forbidden),2)
        self.assertEqual(open_ui(self.home,{},interactive=True,execute=forbidden),2)
    def test_daemon_status_summary_never_releases_approval(self):
        def run(argv,**kw):
            self.assertEqual(argv,[str(self.bin),'daemon','status','--json'])
            return subprocess.CompletedProcess(argv,0,b'{"status":{"session":{"state":"paused","pause_cause":{"review":"evidence_unavailable"},"session_id":"private"},"recording":{"state":"idle"},"settings":{"mode":"step_confirm"},"active_route":"private"}}')
        s=session_status(self.home,run,{});self.assertEqual(s['sesion'],'paused');self.assertEqual(s['grabacion'],'idle');self.assertEqual(s['modo'],'step_confirm');self.assertIn('Falta evidencia',s['pausa']);self.assertNotIn('private',json.dumps(s))
    def test_open_exact_manual_ui(self):
        calls=[];s=open_ui(self.home,{'WAYLAND_DISPLAY':'wayland-0','API_KEY':'fake'},interactive=True,execute=lambda *a:calls.append(a))
        self.assertEqual(s,0); self.assertEqual(calls,[(str(self.bin),[str(self.bin),'ui'],{'WAYLAND_DISPLAY':'wayland-0','PATH':'/usr/bin:/bin:'+str(Path.home()/'.local/bin')})])
    def test_cli_parser_preserved(self):
        spec=importlib.util.spec_from_file_location('cli32',Path(__file__).with_name('32ai.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
        p=m.build_parser();self.assertEqual(p.parse_args(['escritorio','estado']).accion,'estado');self.assertEqual(p.parse_args(['chat','hola']).prompt,'hola');self.assertFalse(p.parse_args(['chat','hola']).permitir_colab);self.assertTrue(p.parse_args(['--permitir-colab','chat','hola']).permitir_colab)
        with self.assertRaises(SystemExit):p.parse_args(['escritorio','desktop_act'])

if __name__=='__main__':unittest.main()
