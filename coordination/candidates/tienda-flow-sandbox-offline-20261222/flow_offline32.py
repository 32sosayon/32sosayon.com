"""Flow Sandbox wire contract, synthetic fixture only. No network/open/redirect."""
import hmac
import re
from dataclasses import dataclass, field
from urllib.parse import urlencode

BASE = "https://sandbox.flow.cl/api"
KEY = "FIXTURE-FLOW-API-32"
SECRET = b"FIXTURE-FLOW-NOT-A-SECRET-32"
TOKEN = "FIXTURE-FLOW-TOKEN-32"
EMAIL = "synthetic@example.invalid"
CONFIRM = "https://shop.example.invalid/flow/confirmation"
RETURN = "https://shop.example.invalid/flow/return"
SUBJECT = "Bolsa de cómputo 32 (prueba)"
CHECKOUT = "https://sandbox.flow.cl/web/pay.php"  # candidate fixture; live path not verified
STATUSES = {1:"pending",2:"paid_candidate",3:"rejected",4:"manual_review"}

class Blocked(ValueError):
    pass

@dataclass(frozen=True)
class Quote:
    ref: str
    amount_clp: int
    expires_at: int

@dataclass(frozen=True)
class Reservation:
    local_order: str
    quote_ref: str
    amount_clp: int
    expires_at: int
    open_flow: bool = True

@dataclass(frozen=True)
class Descriptor:
    method: str
    endpoint: str
    form_or_query: str = field(repr=False)
    content_type: str | None = None

@dataclass(frozen=True)
class SandboxBinding:
    reservation: Reservation
    quote: Quote
    flow_order: int
    token: str = field(repr=False)

def descriptor(method, path, values):
    canonical = "".join(k+values[k] for k in sorted(values))
    signature = hmac.digest(SECRET,canonical.encode("utf-8"),"sha256").hex()
    encoded = urlencode(list(sorted(values.items()))+[("s",signature)])
    return Descriptor(method,BASE+path,encoded,
                      "application/x-www-form-urlencoded" if method=="POST" else None)

def require_reservation(reservation, quote, now):
    if type(reservation) is not Reservation or type(quote) is not Quote:
        raise Blocked("invalid_reservation")
    if not all(type(x) is str and re.fullmatch(r"(?:ORDER|QUOTE)-[A-Z0-9_-]{1,30}",x) for x in
               (reservation.local_order,reservation.quote_ref,quote.ref)):
        raise Blocked("invalid_identifier")
    if (not reservation.local_order.startswith("ORDER-") or not quote.ref.startswith("QUOTE-")
        or not all(type(n) is int and 0<n<2**53 for n in
                   (reservation.amount_clp,quote.amount_clp,reservation.expires_at,quote.expires_at,now))
        or reservation.quote_ref!=quote.ref or reservation.amount_clp!=quote.amount_clp
        or reservation.expires_at>quote.expires_at or reservation.expires_at<=now
        or reservation.open_flow is not True):
        raise Blocked("reservation_quote_mismatch_or_expired")

def create(reservation, quote, now):
    require_reservation(reservation,quote,now)
    return descriptor("POST","/payment/create",{"apiKey":KEY,"commerceOrder":reservation.local_order,
        "subject":SUBJECT,"currency":"CLP","amount":str(quote.amount_clp),"email":EMAIL,
        "urlConfirmation":CONFIRM,"urlReturn":RETURN})

def bind_create_fixture(reservation, quote, now, fixture):
    require_reservation(reservation,quote,now)
    if (type(fixture) is not dict or fixture.keys()!={"url","token","flowOrder"}
        or fixture["token"]!=TOKEN or type(fixture["flowOrder"]) is not int
        or not 0<fixture["flowOrder"]<2**53):
        raise Blocked("unexpected_synthetic_create_fixture")
    # Exact URL equality rejects ports, user-info, redirects, paths, queries and fragments.
    if type(fixture["url"]) is not str or fixture["url"]!=CHECKOUT:
        raise Blocked("checkout_not_on_fixture_allowlist")
    return SandboxBinding(reservation,quote,fixture["flowOrder"],TOKEN)

def notification(binding, form):
    """Untrusted notification merely proposes a future authenticated GET; no grant."""
    if type(binding) is not SandboxBinding or type(form) is not dict or form!={"token":TOKEN} or binding.token!=TOKEN:
        raise Blocked("unknown_notification")
    return descriptor("GET","/payment/getStatus",{"apiKey":KEY,"token":TOKEN})

def inspect_status_fixture(binding, payload, now, *, verify_fixture=None):
    if (type(binding) is not SandboxBinding or binding.token!=TOKEN or type(payload) is not dict
        or not callable(verify_fixture)):
        raise Blocked("unverified_status")
    try:
        if verify_fixture(binding,payload.copy()) is not True:
            raise Blocked("unverified_status")
    except Exception:
        raise Blocked("unverified_status") from None
    r=binding.reservation
    if (type(payload.get("flowOrder")) is not int or payload["flowOrder"]!=binding.flow_order
        or payload.get("commerceOrder")!=r.local_order or payload.get("currency")!="CLP"
        or type(payload.get("amount")) is not int or payload["amount"]!=r.amount_clp):
        raise Blocked("status_identity_amount_or_currency")
    s=payload.get("status")
    if type(s) is not int or s not in STATUSES:
        raise Blocked("unknown_status")
    if s==2:
        try:
            require_reservation(r,binding.quote,now)
        except Blocked:
            return "manual_review"
        # Never grant; spend/credit/reversals belong to a separate authenticated ledger.
    return STATUSES[s]
