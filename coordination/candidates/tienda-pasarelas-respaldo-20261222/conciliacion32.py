"""Offline synthetic ledger. No gateway transport, secrets, charge or fulfillment."""
import re
import sqlite3
from dataclasses import dataclass
from contextlib import contextmanager

PROVIDERS = {"flow", "khipu", "transbank"}

@dataclass(frozen=True)
class Evidence:
    provider: str
    payment_ref: str       # opaque internal handle; never a bearer token
    merchant_ref: str       # opaque provisioned account/product identity
    order_ref: str          # expected merchant order, independently compared
    amount_clp: int
    currency: str
    raw_status: int | str
    response_code: int | None = None
    environment: str = "synthetic"
    adjustment_reported: bool = False
    khipu_detail: str | None = None
    late_provider_settlement: bool = False

class Ledger:
    def __init__(self, path=":memory:"):
        self.db = sqlite3.connect(path, isolation_level=None)
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS reservation(
          ref TEXT PRIMARY KEY, amount INTEGER NOT NULL, expires INTEGER NOT NULL,
          provider TEXT NOT NULL, merchant TEXT NOT NULL, payment TEXT NOT NULL,
          state TEXT NOT NULL, observed INTEGER, UNIQUE(provider,payment));
        CREATE TABLE IF NOT EXISTS simulated_grant(
          ref TEXT PRIMARY KEY, provider TEXT NOT NULL, payment TEXT NOT NULL,
          UNIQUE(provider,payment));
        """)

    @contextmanager
    def tx(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
            self.db.commit()
        except BaseException:
            self.db.rollback()
            raise

    def reserve(self, *, ref, amount, expires, provider, merchant, payment, now):
        if not all(ident(v) for v in (ref, merchant, payment)):
            return "invalid"
        if provider not in PROVIDERS or not integer(amount) or not 0 < amount <= 10**12:
            return "invalid"
        if not all(integer(v) and 0 <= v < 2**63 for v in (expires, now)) or expires <= now:
            return "invalid"
        with self.tx():
            old = self.db.execute(
                "SELECT amount,expires,provider,merchant,payment,state FROM reservation WHERE ref=?",
                (ref,)).fetchone()
            if old:
                # Expiry alone never proves that an in-flight payment cannot settle.
                if old[5] != "pending":
                    return "manual_review"
                return "same_reservation" if old[:5] == (amount,expires,provider,merchant,payment) else "locked"
            try:
                self.db.execute("INSERT INTO reservation VALUES (?,?,?,?,?,?,'pending',NULL)",
                                (ref,amount,expires,provider,merchant,payment))
            except sqlite3.IntegrityError:
                return "duplicate_payment"
            return "reserved"

    def inspect(self, evidence, *, now, observed_at, verify=None):
        """The synthetic verifier is an injected trusted callable, never a request field."""
        if (type(evidence) is not Evidence or evidence.environment != "synthetic"
            or type(evidence.provider) is not str or evidence.provider not in PROVIDERS
            or not all(ident(v) for v in (evidence.order_ref,evidence.payment_ref,evidence.merchant_ref))
            or not integer(evidence.amount_clp) or evidence.amount_clp <= 0
            or type(evidence.adjustment_reported) is not bool
            or type(evidence.late_provider_settlement) is not bool
            or not all(integer(v) and 0 <= v < 2**63 for v in (now,observed_at))
            or not 0 <= now-observed_at <= 60 or not callable(verify)):
            return "unverified"
        try:
            if verify(evidence, observed_at) is not True:
                return "unverified"
        except Exception:
            return "unverified"
        with self.tx():
            row = self.db.execute(
                "SELECT amount,expires,provider,merchant,payment,state,observed FROM reservation WHERE ref=?",
                (evidence.order_ref,)).fetchone()
            if not row:
                return "unknown_order"
            amount, expires, provider, merchant, payment, previous, last = row
            if (provider,merchant,payment) != (evidence.provider,evidence.merchant_ref,evidence.payment_ref):
                return "identity_mismatch"
            if amount != evidence.amount_clp or evidence.currency != "CLP":
                self.change(evidence.order_ref, "manual", max(observed_at, last or 0))
                return "amount_or_currency_mismatch"
            state = classify(evidence)
            if state == "manual":
                self.change(evidence.order_ref, "manual", max(observed_at, last or 0))
                return "manual_review"
            if previous == "manual":
                return "manual_review"
            if last is not None and observed_at < last:
                return "stale"
            if previous == "granted" and state == "paid":
                return "already_granted"
            if previous == "granted" and state in ("pending", "rejected"):
                self.change(evidence.order_ref, "manual", observed_at)
                return "manual_review"
            if previous == "rejected" and state != "rejected":
                self.change(evidence.order_ref, "manual", observed_at)
                return "manual_review"
            if state == "paid":
                if now >= expires or observed_at >= expires:
                    self.change(evidence.order_ref, "manual", observed_at)
                    return "manual_review"
                self.db.execute("INSERT INTO simulated_grant VALUES (?,?,?)",
                    (evidence.order_ref, provider, payment))
                self.change(evidence.order_ref, "granted", observed_at)
                return "simulated_grant_recorded"
            if state in ("pending", "rejected"):
                self.change(evidence.order_ref, state, observed_at)
                return state
            return "pending_unclassified"

    def change(self, ref, state, observed):
        self.db.execute("UPDATE reservation SET state=?,observed=? WHERE ref=?",
                        (state,observed,ref))

def integer(v):
    return type(v) is int

def ident(v):
    return type(v) is str and re.fullmatch(r"[A-Za-z0-9_-]{1,128}",v) is not None

def classify(e):
    if e.adjustment_reported or e.late_provider_settlement:
        return "manual"
    s = e.raw_status
    if e.provider == "flow" and type(s) is int:
        return {1:"pending",2:"paid",3:"rejected",4:"manual"}.get(s)
    if e.provider == "khipu" and type(s) is str:
        d = e.khipu_detail
        if type(d) is not str:
            return None
        if d in {"marked-paid-by-receiver","rejected-by-payer","marked-as-abuse",
                 "reversed","partially-refunded","fully-refunded"}:
            return "manual"
        if s in {"pending","verifying"} and d in {"pending","normal"}:
            return "pending"
        if s == "done" and d == "normal":
            return "paid"
    if e.provider == "transbank" and type(s) is str:
        if s == "AUTHORIZED":
            return "paid" if integer(e.response_code) and e.response_code == 0 else "manual"
        return {"INITIALIZED":"pending","FAILED":"rejected","REVERSED":"manual",
                "NULLIFIED":"manual","PARTIALLY_NULLIFIED":"manual","CAPTURED":"manual"}.get(s)
