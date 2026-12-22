from ia32_linux_policy import *

import unittest
from types import SimpleNamespace
class Tests(unittest.TestCase):
    def s(self,t,c=.25,l=.2,mem=4*GIB,unity=False,disk=5*GIB):
        return Sample(c,l,mem,6*GIB,disk,unity,t)
    def warm(self,g):
        for t in (1,6,11):r=g.tick(self.s(t),t)
        self.assertEqual(r["quota"],40)
    def test_start_and_hysteresis(self):
        g=Governor();self.assertEqual(g.tick(self.s(1),1)["quota"],25)
        self.assertEqual(g.tick(self.s(6),6)["quota"],25)
        self.assertEqual(g.tick(self.s(11),11)["quota"],40)
        self.assertEqual(g.tick(self.s(16,c=.96),16)["quota"],25)
        self.assertEqual(g.tick(self.s(21),21)["quota"],25)
        self.assertEqual(g.tick(self.s(26),26)["quota"],25)
        self.assertEqual(g.tick(self.s(31),31)["quota"],40)
    def test_turbo_expiry(self):
        g=Governor();self.warm(g)
        self.assertFalse(g.request_turbo(11,301,self.s(11)))
        self.assertTrue(g.request_turbo(11,300,self.s(11)))
        self.assertFalse(g.request_turbo(11,300,self.s(11)))
        self.assertEqual(g.tick(self.s(16),16)["quota"],80)
        self.assertEqual(g.tick(self.s(311),311)["quota"],40)
    def test_pressure_and_normal(self):
        g=Governor();self.warm(g)
        self.assertTrue(g.request_turbo(11,60,self.s(11)))
        self.assertEqual(g.tick(self.s(16,unity=True),16)["quota"],25)
        self.assertIsNone(g.until)
        for t in (21,26,31):g.tick(self.s(t),t)
        self.assertTrue(g.request_turbo(31,60,self.s(31)))
        self.assertEqual(g.tick(self.s(36,c=.55),36)["quota"],40)
        self.assertIsNone(g.until)
        self.assertFalse(g.request_turbo(36,60,self.s(36,c=.25)))
        g.tick(self.s(41),41)
        self.assertTrue(g.request_turbo(41,60,self.s(41)))
        g.request_normal();self.assertEqual(g.tick(self.s(46),46)["quota"],40)
    def test_fail_closed(self):
        for s in (self.s(16,unity=None), self.s(16,mem=GIB),self.s(16,disk=0),self.s(16,c=float("nan")),self.s(1),self.s(16,l=1.1)):
            g=Governor();self.warm(g)
            self.assertEqual(g.tick(s,16)["quota"],25)
        g=Governor();self.warm(g); self.assertEqual(g.tick(self.s(11),11)["quota"],25)
    def test_cpu(self):
        a=parse_stat("cpu 30 10 10 50 0 0 0 0 100 5\n")
        b=parse_stat("cpu 50 10 10 80 0 0 0 0 150 5")
        self.assertAlmostEqual(cpu_delta(a,b),.4)
        with self.assertRaises(ValueError):cpu_delta(b,a)
        self.assertAlmostEqual(parse_quota("250ms"),25)
    def test_actuator(self):
        calls=[]
        def run(cmd,**kw):
            calls.append(cmd)
            if "set-property" in cmd:return SimpleNamespace(stdout="")
            if "--value" in cmd:return SimpleNamespace(stdout="250ms")
            return SimpleNamespace(stdout="Id=32sosayon-chat-web.service\nLoadState=loaded\nActiveState=active\nControlGroup=/user.slice/32sosayon-chat-web.service")
        self.assertFalse(enforce(25,run=run)["applied"]);self.assertEqual(calls,[])
        self.assertTrue(enforce(25,enabled=True,host_confirmed=True,run=run)["applied"])
        self.assertEqual(calls[1],["systemctl","--user","set-property","--runtime",UNIT,"CPUQuota=25%"])
        before=len(calls)
        for q in (80,100):
            with self.assertRaises((ValueError,RuntimeError)):enforce(q,enabled=True,host_confirmed=True,run=run)
        self.assertEqual(len(calls),before)
unittest.main(verbosity=2)
