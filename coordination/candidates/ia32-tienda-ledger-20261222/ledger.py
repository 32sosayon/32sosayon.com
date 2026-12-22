"""Offline-only SQLite ledger. No live payment, network, execution or secrets."""
import re
import sqlite3
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

PROVIDERS={"mercado_pago","otro_simulado"}
IDENT=re.compile(r"[A-Za-z0-9_-]{8,64}\Z")
MAX_UNITS=1000
MAX_TTL=3600000

class Conflict(Exception): pass

def number(value,low,high):
    return type(value) is int and low<=value<=high

def ident(value):
    return isinstance(value,str) and IDENT.fullmatch(value) is not None

@dataclass(frozen=True)
class SyntheticPayment:
    provider: str
    provider_id: str
    reference: str
    amount_clp: int
    currency: str
    status: str
    refunded_clp: int = 0

class Ledger:
    def __init__(self,path:Path|str,capacity:int=0):
        if not number(capacity,0,10000): raise ValueError("invalid_capacity")
        self.db=sqlite3.connect(path,isolation_level=None,timeout=10)
        self.db.row_factory=sqlite3.Row
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS inventory (
          id INTEGER PRIMARY KEY CHECK(id=1), capacity INTEGER NOT NULL CHECK(capacity BETWEEN 0 AND 10000)
        );
        CREATE TABLE IF NOT EXISTS orders (
          id TEXT PRIMARY KEY, units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 1000),
          price_clp INTEGER NOT NULL CHECK(price_clp BETWEEN 1 AND 1000000),
          total_clp INTEGER NOT NULL CHECK(total_clp=price_clp*units),
          ttl_ms INTEGER NOT NULL CHECK(ttl_ms BETWEEN 1 AND 3600000), expires_at INTEGER NOT NULL,
          state TEXT NOT NULL CHECK(state IN ('reserved','expired','canceled','approved_synthetic','fulfilled_synthetic'))
        );
        CREATE TABLE IF NOT EXISTS bindings (
          order_id TEXT PRIMARY KEY REFERENCES orders(id), provider TEXT NOT NULL,
          provider_id TEXT NOT NULL, UNIQUE(provider,provider_id)
        );
        CREATE TABLE IF NOT EXISTS purchase_attempts (
          order_id TEXT PRIMARY KEY REFERENCES orders(id), purchase_id TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS purchase_attempts_purchase ON purchase_attempts(purchase_id);
        CREATE TABLE IF NOT EXISTS receipts (
          order_id TEXT PRIMARY KEY REFERENCES bindings(order_id), receipt_id TEXT UNIQUE NOT NULL,
          amount_clp INTEGER NOT NULL CHECK(amount_clp>0), recorded_at INTEGER NOT NULL
        );""")
        self.db.execute("INSERT INTO inventory VALUES(1,?) ON CONFLICT(id) DO NOTHING",(capacity,))
    def close(self): self.db.close()
    @contextmanager
    def tx(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
            self.db.execute("COMMIT")
        except BaseException:
            self.db.execute("ROLLBACK")
            raise
    def _check_time(self,now):
        if not number(now,0,2**53-1-MAX_TTL): raise ValueError("invalid_time")
    def _expire(self,now):
        self._check_time(now)
        self.db.execute("UPDATE orders SET state='expired' WHERE expires_at<=? AND state IN ('reserved','approved_synthetic')",(now,))
    def _get(self,id):
        return self.db.execute("SELECT * FROM orders WHERE id=?",(id,)).fetchone()
    def _required(self,id):
        row=self._get(id)
        if row is None: raise Conflict("no_reservation")
        return row
    def _free(self):
        return self.db.execute("""SELECT capacity-COALESCE(
          (SELECT SUM(units) FROM orders WHERE state IN ('reserved','approved_synthetic')),0)
          FROM inventory WHERE id=1""").fetchone()[0]
    def reserve(self,id,units,price_clp,ttl_ms,now,*,purchase_id):
        if not ident(id) or not ident(purchase_id) or not number(units,1,MAX_UNITS) or not number(price_clp,1,1000000) or not number(ttl_ms,1,MAX_TTL):
            raise ValueError("invalid_order")
        with self.tx():
            self._expire(now)
            prev=self._get(id)
            if prev:
                old=self.db.execute("SELECT purchase_id FROM purchase_attempts WHERE order_id=?",(id,)).fetchone()
                if old is None or old[0]!=purchase_id:raise Conflict("purchase_identity_mismatch")
                if (units,price_clp,ttl_ms)!=(prev["units"],prev["price_clp"],prev["ttl_ms"]): raise Conflict("idempotency_conflict")
                return dict(prev)
            if self.db.execute("""SELECT 1 FROM orders o LEFT JOIN purchase_attempts p ON p.order_id=o.id
              LEFT JOIN bindings b ON b.order_id=o.id LEFT JOIN receipts r ON r.order_id=o.id
              WHERE (p.purchase_id=? OR p.purchase_id IS NULL) AND (
                o.state IN ('reserved','approved_synthetic','fulfilled_synthetic')
                OR (o.state='expired' AND b.order_id IS NOT NULL)
                OR r.order_id IS NOT NULL
              ) LIMIT 1""",(purchase_id,)).fetchone():raise Conflict("purchase_has_open_or_settled_attempt")
            if units>self._free(): raise Conflict("insufficient_capacity")
            self.db.execute("INSERT INTO orders VALUES(?,?,?,?,?,?,?)",(id,units,price_clp,units*price_clp,ttl_ms,now+ttl_ms,"reserved"))
            self.db.execute("INSERT INTO purchase_attempts VALUES(?,?)",(id,purchase_id))
            return dict(self._get(id))
    def bind(self,id,provider,provider_id,now):
        if not isinstance(provider,str) or provider not in PROVIDERS or not ident(provider_id): raise ValueError("invalid_provider")
        with self.tx():
            self._expire(now)
            order=self._required(id)
            old=self.db.execute("SELECT provider,provider_id FROM bindings WHERE order_id=?",(id,)).fetchone()
            if old:
                if tuple(old)!=(provider,provider_id): raise Conflict("provider_already_bound")
                return
            if order["state"]!="reserved": raise Conflict("reservation_unavailable")
            try: self.db.execute("INSERT INTO bindings VALUES(?,?,?)",(id,provider,provider_id))
            except sqlite3.IntegrityError as exc: raise Conflict("provider_id_already_bound") from exc
    def reconcile(self,id,evidence,now):
        if type(evidence) is not SyntheticPayment: raise ValueError("synthetic_fixture_required")
        with self.tx():
            self._expire(now)
            order=self._required(id)
            bind=self.db.execute("SELECT provider,provider_id FROM bindings WHERE order_id=?",(id,)).fetchone()
            if bind is None or evidence.reference!=id or tuple(bind)!=(evidence.provider,evidence.provider_id):
                raise Conflict("binding_mismatch")
            if (evidence.currency!="CLP" or evidence.status!="approved_synthetic" or
                not number(evidence.refunded_clp,0,0) or not number(evidence.amount_clp,1,1000000000)
                or evidence.amount_clp!=order["total_clp"]):
                raise Conflict("payment_requires_review")
            if order["state"] not in ("reserved","approved_synthetic","fulfilled_synthetic"):
                raise Conflict("reservation_unavailable")
            row=self.db.execute("SELECT * FROM receipts WHERE order_id=?",(id,)).fetchone()
            if row: return {**dict(row),"synthetic":True,"execute":False,"duplicate":True}
            receipt_id="test:"+id
            self.db.execute("INSERT INTO receipts VALUES(?,?,?,?)",(id,receipt_id,evidence.amount_clp,now))
            self.db.execute("UPDATE orders SET state='approved_synthetic' WHERE id=?",(id,))
            return {"order_id":id,"receipt_id":receipt_id,"amount_clp":evidence.amount_clp,
                    "recorded_at":now,"synthetic":True,"execute":False,"duplicate":False}
    def _transition(self,id,now,origin,target):
        with self.tx():
            self._expire(now)
            order=self._required(id)
            if order["state"] not in (*origin,target): raise Conflict("state_transition_denied")
            if order["state"]!=target: self.db.execute("UPDATE orders SET state=? WHERE id=?",(target,id))
            return dict(self._get(id))
    def cancel(self,id,now,terminal=None):
        with self.tx():
            self._expire(now)
            order=self._required(id)
            bind=self.db.execute("SELECT provider,provider_id FROM bindings WHERE order_id=?",(id,)).fetchone()
            if order["state"]=="canceled": return dict(order)
            if order["state"]!="reserved": raise Conflict("state_transition_denied")
            if bind and (type(terminal) is not SyntheticPayment
                or (terminal.provider,terminal.provider_id)!=tuple(bind) or terminal.reference!=id
                or terminal.status!="canceled_terminal_synthetic" or terminal.currency!="CLP"
                or not number(terminal.amount_clp,0,0) or not number(terminal.refunded_clp,0,0)):
                raise Conflict("provider_terminal_evidence_required")
            self.db.execute("UPDATE orders SET state='canceled' WHERE id=?",(id,))
            return dict(self._get(id))
    def finish_simulation(self,id,now):
        return self._transition(id,now,("approved_synthetic",),"fulfilled_synthetic")
    def status(self,id,now):
        with self.tx():
            self._expire(now)
            return dict(self._required(id))
    def available(self,now):
        with self.tx():
            self._expire(now)
            return self._free()
