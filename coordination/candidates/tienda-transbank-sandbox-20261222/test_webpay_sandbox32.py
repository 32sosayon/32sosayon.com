import unittest
from webpay_sandbox32 import smoke,BASE,FORM,Failure,curl_request
class Smoke(unittest.TestCase):
    def fixture(self,change=None, url=FORM):
        calls=[]
        def call(method,target,data):
            calls.append((method,target,data))
            if method=="POST":
                return 200,{"token":"ax"*20,"url":url}
            d=calls[0][2].copy();d["status"]="INITIALIZED";d.update(change or {})
            return 200,d
        return calls,call
    def test_real_entry_contract(self):
        calls,fn=self.fixture()
        v=smoke(fn,"example")
        self.assertEqual([x[0] for x in calls],["POST","GET"])
        self.assertEqual(v["amount_clp"],4990)
        self.assertEqual(v["status"],"INITIALIZED")
        self.assertNotIn("token",v)
        self.assertFalse(v["granted"])
    def test_never_open_wrong_form(self):
        calls,fn=self.fixture(url="https://webpay3g.transbank.cl/webpayserver/initTransaction")
        with self.assertRaises(Failure): smoke(fn,"example")
        self.assertEqual(len(calls),1)
    def test_mismatch_rejected(self):
        for change in ({"amount":1},{"amount":"4990"},{"buy_order":"another"},
                       {"session_id":"another"},{"status":"AUTHORIZED"}):
            calls,fn=self.fixture(change)
            with self.assertRaises(Failure): smoke(fn,"example")
            self.assertEqual(len(calls),2)
    def test_preflight_pins_environment(self):
        for method,url in [("POST",BASE+"/another"),("PUT",BASE),("GET","https://example.org")]:
            with self.assertRaises(Failure): curl_request(method,url,"A"*64)
    def test_no_retry_after_timeout_like_failure(self):
        calls=[]
        def invoke(m,u,d):
            calls.append(m)
            raise Failure("network_failed")
        with self.assertRaises(Failure): smoke(invoke,"example")
        self.assertEqual(calls,["POST"])
