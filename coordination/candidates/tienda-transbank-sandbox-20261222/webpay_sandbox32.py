"""Transbank Integration only. One synthetic POST create and at most one GET status."""
import json
import re
import subprocess
import sys
from uuid import uuid4

HOST = "https://webpay3gint.transbank.cl"
BASE = HOST + "/rswebpaytransaction/api/webpay/v1.2/transactions"
FORM = HOST + "/webpayserver/initTransaction"
PUBLIC_INTEGRATION_COMMERCE = "597055555532"
AMOUNT = 4990

class Failure(Exception):
    pass

def curl_request(method, url, key, data=None):
    valid_url = url == BASE if method == "POST" else (
        method == "GET" and re.fullmatch(re.escape(BASE)+r"/[A-Za-z0-9_-]{16,128}",url))
    if not valid_url or not re.fullmatch(r"[A-F0-9]{64}",key):
        raise Failure("sandbox_target_or_credential_format")
    conf = 'header = "Tbk-Api-Key-Secret: '+key+'"\n'
    cmd = ["curl","-q","--config","-","--silent","--proto","=https","--max-time","15",
           "--request",method,"--header","Tbk-Api-Key-Id: "+PUBLIC_INTEGRATION_COMMERCE,
           "--header","Content-Type: application/json","--write-out","\n%{http_code}",url]
    if data is not None:
        cmd += ["--data-binary",json.dumps(data,separators=(",",":"))]
    result = subprocess.run(cmd,input=conf,capture_output=True,text=True,timeout=17)
    if result.returncode:
        raise Failure(method.lower()+"_network_curl_exit_"+str(result.returncode))
    body,_,code=result.stdout.rpartition("\n")
    if code not in {"200","201"}:
        raise Failure(method.lower()+"_http_"+(code if re.fullmatch(r"\d{3}",code) else "invalid"))
    try:
        parsed=json.loads(body)
    except ValueError:
        raise Failure(method.lower()+"_non_json") from None
    if type(parsed) is not dict:
        raise Failure(method.lower()+"_invalid_payload")
    return int(code),parsed

def smoke(invoke, uid=None):
    uid=uid or uuid4().hex[:20]
    order="QA32-"+uid
    session="TEST32-"+uid
    create,payload=invoke("POST",BASE,dict(buy_order=order,session_id=session,
        amount=AMOUNT,return_url="https://example.com/webpay-sandbox/no-return"))
    token=payload.get("token")
    if type(token) is not str or not re.fullmatch(r"[A-Za-z0-9_-]{16,128}",token) or payload.get("url")!=FORM:
        raise Failure("create_bad_token_or_nonintegration_form")
    status,out=invoke("GET",BASE+"/"+token,None)
    if (out.get("buy_order")!=order or out.get("session_id")!=session
        or type(out.get("amount")) is not int or out["amount"] != AMOUNT):
        raise Failure("status_identity_or_amount_mismatch")
    if out.get("status")!="INITIALIZED":
        raise Failure("status_not_initialized")
    return {"environment":"official_integration","create_http":create,"status_http":status,
        "order_ref":order,"amount_clp":AMOUNT,"status":"INITIALIZED",
        "authorized":False,"granted":False,"payment_form_opened":False}

if __name__=="__main__":
    if sys.argv[1:] != ["--one-integration-order"]:
        raise SystemExit("Opt in explicitly; provide official public integration key via stdin.")
    try:
        key=sys.stdin.readline().strip()
        print(json.dumps(smoke(lambda m,u,d:curl_request(m,u,key,d))))
    except (Failure,subprocess.TimeoutExpired) as error:
        print(json.dumps({"error":str(error) if isinstance(error,Failure) else "transport_timeout",
                          "retry":False}),file=sys.stderr)
        raise SystemExit(1)
