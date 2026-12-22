"""Offline end-to-end composition. No real charges or fulfillment."""
import json, re, sqlite3, subprocess, sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
for folder in ("ia32-tienda-ledger-20261222","tienda-pasarelas-respaldo-20261222"):
    sys.path.insert(0,str(HERE.parent/folder))
from ledger import Ledger, SyntheticPayment, Conflict
from conciliacion32 import Evidence, classify

PROVIDERS={"mercado_pago","flow","khipu","transbank"}
def node(payload):
    result=subprocess.run(["node",str(HERE/"puente.mjs")],input=json.dumps(payload),
                          capture_output=True,text=True,check=True,timeout=3)
    return json.loads(result.stdout)

class Store:
    def __init__(self,path=":memory:",capacity=0,price=250):
        self.ledger=Ledger(path,capacity)
        self.price=price
        self.ledger.db.executescript("""
        CREATE TABLE IF NOT EXISTS review_holds(
          order_id TEXT PRIMARY KEY REFERENCES orders(id), recorded_at INTEGER NOT NULL);
        CREATE TRIGGER IF NOT EXISTS block_receipt_in_review32
          BEFORE INSERT ON receipts WHEN EXISTS
            (SELECT 1 FROM review_holds WHERE order_id=NEW.order_id)
          BEGIN SELECT RAISE(ABORT, 'review_hold32'); END;
        """)
    def _held(self,order):
        return self.ledger.db.execute("SELECT 1 FROM review_holds WHERE order_id=?",(order,)).fetchone() is not None
    def _hold(self,order,now):
        with self.ledger.tx():
            self.ledger.db.execute("INSERT INTO review_holds VALUES (?,?) ON CONFLICT(order_id) DO NOTHING",
                                   (order,now))
    def reserve(self,order,purchase,units,ttl,now):
        q=node(dict(op="quote",units=units,price=self.price))
        if (q.get("code"), q.get("moneda"), q.get("simulacion")) != (200,"CLP",True):
            raise Conflict("quote_refused")
        return self.ledger.reserve(order,q["unidades"],q["precioCLP"],ttl,now,purchase_id=purchase)
    @staticmethod
    def identity(provider, handle):
        if (type(provider) is not str or provider not in PROVIDERS or type(handle) is not str
            or not re.fullmatch(r"[A-Za-z0-9_-]{8,45}",handle)):
            raise Conflict("invalid_synthetic_provider")
        return (provider,handle) if provider=="mercado_pago" else ("otro_simulado",provider+"_"+handle)
    def choose(self,order,provider,handle,now):
        identity=self.identity(provider,handle)
        if provider=="mercado_pago" and not re.fullmatch(r"ORDTST[A-Za-z0-9]{8,39}",handle):
            raise Conflict("invalid_mp_fixture")
        self.ledger.bind(order,*identity,now)
        return self.view(order,now)
    def view(self,order,now):
        r=self.ledger.status(order,now)
        b=self.ledger.db.execute("SELECT provider,provider_id FROM bindings WHERE order_id=?",(order,)).fetchone()
        return {"order":order,"state":r["state"],"amount_clp":r["total_clp"],
                "provider_selected":b is not None,"review_required":self._held(order),"simulation":True,"charged_clp":0}
    def reconcile_fixture(self,order,provider,handle,fixture,now):
        identity=self.identity(provider,handle)
        r=self.ledger.status(order,now)
        actual=self.ledger.db.execute("SELECT provider,provider_id FROM bindings WHERE order_id=?",(order,)).fetchone()
        if actual is None or tuple(actual)!=identity:
            raise Conflict("binding_mismatch")
        if self._held(order):
            return {**self.view(order,now),"disposition":"manual_review"}
        if r["state"] not in ("reserved","approved_synthetic","fulfilled_synthetic"):
            raise Conflict("reservation_unavailable_or_late")
        if provider=="mercado_pago":
            a=node(dict(op="mp",now=now,providerId=handle,fixture=fixture,reserve={"id":order,
                "estado":"reservada","moneda":"CLP","simulacion":True,"totalCLP":r["total_clp"],
                "unidades":r["units"],"vence":r["expires_at"]}))
            normalized="paid" if a.get("estado")=="propuesta_sandbox" and a.get("activarComputo") is False else "manual"
        else:
            if (type(fixture) is not Evidence or fixture.environment!="synthetic" or
                (fixture.order_ref,fixture.provider,fixture.payment_ref,fixture.merchant_ref,
                 fixture.currency,fixture.amount_clp)!=(order,provider,handle,"TEST_MERCHANT","CLP",r["total_clp"])
                or type(fixture.amount_clp) is not int
                or type(fixture.adjustment_reported) is not bool
                or type(fixture.late_provider_settlement) is not bool):
                raise Conflict("fixture_mismatch")
            normalized=classify(fixture)
        if normalized!="paid":
            if normalized!="pending":
                self._hold(order,now)
            return {**self.view(order,now),"disposition":"pending" if normalized=="pending" else "manual_review"}
        payment=SyntheticPayment(*identity,order,r["total_clp"],"CLP","approved_synthetic")
        try:
            settled=self.ledger.reconcile(order,payment,now)
        except sqlite3.IntegrityError as exc:
            if str(exc)!="review_hold32":
                raise
            return {**self.view(order,now),"disposition":"manual_review"}
        if self._held(order):
            return {**self.view(order,now),"disposition":"manual_review"}
        return {**self.view(order,now),"disposition":"simulated_receipt","receipt":settled}
