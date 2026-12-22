import unittest,hmac
from dataclasses import replace
from urllib.parse import parse_qs
from flow_offline32 import *

class TestFlow(unittest.TestCase):
    def setUp(self):
        self.q=Quote("QUOTE-32",4990,500)
        self.r=Reservation("ORDER-32",self.q.ref,4990,400)
        self.raw={"url":CHECKOUT,"token":TOKEN,"flowOrder":100}
        self.b=bind_create_fixture(self.r,self.q,200,self.raw)
        self.p=dict(flowOrder=100,commerceOrder="ORDER-32",amount=4990,currency="CLP",status=2)
    def test_get_signature_exact_order(self):
        d=notification(self.b,{"token":TOKEN})
        sig=hmac.digest(SECRET,b"apiKeyFIXTURE-FLOW-API-32tokenFIXTURE-FLOW-TOKEN-32","sha256").hex()
        self.assertEqual(d.endpoint,BASE+"/payment/getStatus")
        self.assertEqual(d.method,"GET")
        self.assertEqual(d.form_or_query,"apiKey="+KEY+"&token="+TOKEN+"&s="+sig)
        self.assertNotIn(TOKEN,repr(d))
    def test_create_amount_order_and_sign_before_encoding(self):
        d=create(self.r,self.q,200); p=parse_qs(d.form_or_query)
        expected=("amount4990apiKey"+KEY+"commerceOrderORDER-32currencyCLPemail"+EMAIL+
                  "subject"+SUBJECT+"urlConfirmation"+CONFIRM+"urlReturn"+RETURN)
        self.assertEqual(p["s"],[hmac.digest(SECRET,expected.encode(),"sha256").hex()])
        self.assertEqual(d.method,"POST")
        self.assertEqual(d.endpoint,BASE+"/payment/create")
        self.assertEqual(d.content_type,"application/x-www-form-urlencoded")
    def test_quote_tampering_and_expiry(self):
        for r in (replace(self.r,amount_clp=4900),replace(self.r,quote_ref="QUOTE-X"),
                  replace(self.r,expires_at=501),replace(self.r,expires_at=200),
                  replace(self.r,open_flow=False),replace(self.r,amount_clp=True)):
            with self.assertRaises(Blocked): create(r,self.q,200)
    def test_checkout_redirect_policy(self):
        for url in ("https://www.flow.cl/web/pay.php",CHECKOUT+"?next=https://evil.invalid",
            CHECKOUT+"#token",CHECKOUT.replace("sandbox.","sandbox-"),CHECKOUT.replace("https:","http:"),
            CHECKOUT.replace("sandbox.flow.cl","sandbox.flow.cl@evil.invalid"),
            CHECKOUT.replace("sandbox.flow.cl","sandbox.flow.cl:444")):
            with self.assertRaises(Blocked): bind_create_fixture(self.r,self.q,200,{**self.raw,"url":url})
    def test_no_real_token(self):
        for form in ({"token":"potential-live-token"},{"token":TOKEN,"status":"2"},{}):
            with self.assertRaises(Blocked): notification(self.b,form)
    def test_payment_status_is_untrusted_by_default(self):
        for verifier in (None,lambda *_:False,lambda *_:1):
            with self.assertRaises(Blocked): inspect_status_fixture(self.b,self.p,200,verify_fixture=verifier)
    def test_match_exact_and_no_implicit_coercion(self):
        for changes in ({"amount":4990.0},{"amount":4991},{"flowOrder":101},{"currency":"USD"},
                        {"commerceOrder":"ORDER-B"},{"status":True},{"status":5}):
            with self.assertRaises(Blocked):
                inspect_status_fixture(self.b,{**self.p,**changes},200,verify_fixture=lambda *_:True)
    def test_all_documented_states_and_expiry(self):
        for s,state in STATUSES.items():
            self.assertEqual(inspect_status_fixture(self.b,{**self.p,"status":s},200,
                                                   verify_fixture=lambda *_:True),state)
        self.assertEqual(inspect_status_fixture(self.b,self.p,400,verify_fixture=lambda *_:True),"manual_review")
