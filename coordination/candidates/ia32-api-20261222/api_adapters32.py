"""Text-only free-first adapters. Proofs are supplied by trusted operator code, not prompts."""
import http.client
import json
import os
import re
import signal
import ssl
import time
from dataclasses import dataclass

LIMIT=65536
CONFIG={
 "gemini":("generativelanguage.googleapis.com","/v1beta/models/gemini-helium:generateContent","GEMINI_API_KEY",
           "unbilled_project_verified",("gemini-helium",)),
 "openrouter":("openrouter.ai","/api/v1/chat/completions","OPENROUTER_API_KEY","free_only_verified",
               ("openrouter/free","google/gemma-3-27b-it:free")),
 "qwen":("dashscope-intl.aliyuncs.com","/compatible-mode/v1/chat/completions","DASHSCOPE_API_KEY",
         "singapore_free_quota_only_verified",("qwen-max",)),
}
BLOCKED=frozenset(("deepseek","kimi","mistral","anthropic","openai"))

class AdapterError(RuntimeError): pass
@dataclass(frozen=True)
class Proof:
    provider:str
    model:str
    control:str
    expires_at:float

def unique(pairs):
    d={}
    for k,v in pairs:
        if k in d: raise ValueError("JSON duplicado")
        d[k]=v
    return d

def bad_constant(_): raise ValueError("JSON no finito")
def loads(raw): return json.loads(raw,object_pairs_hook=unique,parse_constant=bad_constant)

def https(host,path,headers,payload):
    # HTTPSConnection accesses the fixed host directly: no environment proxy, redirect or retry.
    conn=http.client.HTTPSConnection(host,443,timeout=12,context=ssl.create_default_context())
    def expire(*_): raise TimeoutError()
    try:
        if any(signal.getitimer(signal.ITIMER_REAL)): raise AdapterError("Límite de tiempo no disponible.")
        old=signal.signal(signal.SIGALRM,expire)
    except (ValueError,AttributeError):
        conn.close()
        raise AdapterError("Se requiere proceso principal POSIX para límite total.") from None
    try:
        signal.setitimer(signal.ITIMER_REAL,16)
        conn.request("POST",path,body=payload,headers=headers)
        with conn.getresponse() as r:
            if r.status!=200: raise AdapterError(f"Proveedor devolvió HTTP {r.status}; sin reintento.")
            if r.getheader("Content-Encoding","identity").lower()!="identity":
                raise AdapterError("Codificación de respuesta no permitida.")
            return r.read(LIMIT+1)
    except (OSError,http.client.HTTPException):
        raise AdapterError("No se completó la consulta HTTPS autorizada.") from None
    finally:
        signal.setitimer(signal.ITIMER_REAL,0)
        signal.signal(signal.SIGALRM,old)
        conn.close()

class Adapter:
    def __init__(self,proofs=(),transport=https,env=None,now=time.time):
        self.proofs=tuple(proofs)
        self.transport=transport
        self.env=os.environ if env is None else env
        self.now=now

    def invoke(self,provider,model,prompt,max_tokens):
        if not isinstance(provider,str) or provider not in CONFIG: raise AdapterError("Proveedor no permitido.")
        host,path,key_name,control,models=CONFIG[provider]
        if model not in models: raise AdapterError("Modelo exacto no permitido.")
        now=self.now()
        if not any(isinstance(p,Proof) and (p.provider,p.model,p.control)==(provider,model,control)
                   and type(p.expires_at) in (float,int) and now<p.expires_at<=now+3600 for p in self.proofs):
            raise AdapterError("Sin verificación reciente de la cuenta sin cargos; no se hizo la consulta.")
        if not isinstance(prompt,str) or not prompt.strip(): raise AdapterError("Se requiere texto.")
        try: n=len(prompt.encode("utf-8"))
        except UnicodeError: raise AdapterError("Texto inválido.") from None
        if n>8192 or type(max_tokens)is not int or not 1<=max_tokens<=512:
            raise AdapterError("Límites de entrada o salida inválidos.")
        key=self.env.get(key_name)
        if not isinstance(key,str) or not re.fullmatch(r"[A-Za-z0-9._~-]{8,512}",key):
            raise AdapterError("Credencial ausente o no válida.")
        headers={"Content-Type":"application/json","Accept":"application/json","Accept-Encoding":"identity","Connection":"close"}
        if provider=="gemini":
            headers["x-goog-api-key"]=key
            body={"contents":[{"role":"user","parts":[{"text":prompt}]}],
                  "generationConfig":{"maxOutputTokens":max_tokens,"temperature":0}}
        else:
            headers["Authorization"]="Bearer "+key
            body={"model":model,"messages":[{"role":"user","content":prompt}],
                  "max_tokens":max_tokens,"temperature":0,"stream":False}
            if provider=="openrouter":
                body["provider"]={"max_price":{"prompt":0,"completion":0,"request":0,"image":0},
                                  "allow_fallbacks":False,"require_parameters":True}
        raw=self.transport(host,path,headers,json.dumps(body,ensure_ascii=False).encode())
        if not isinstance(raw,bytes) or len(raw)>LIMIT: raise AdapterError("Respuesta excede límite o es inválida.")
        try:
            result=loads(raw)
            if not isinstance(result,dict) or result.get("error"): raise ValueError()
            if provider=="gemini":
                chosen,=result["candidates"]
                if chosen.get("finishReason")!="STOP": raise ValueError()
                parts=chosen["content"]["parts"]
                if any(set(p)-{"text","thought","thoughtSignature"} for p in parts): raise ValueError()
                answer="".join(p["text"] for p in parts if p.get("thought") is not True)
                usage=result.get("usageMetadata",{})
                returned=result.get("modelVersion")
                used={"prompt_tokens":"promptTokenCount","completion_tokens":"candidatesTokenCount","total_tokens":"totalTokenCount"}
            else:
                chosen,=result["choices"]
                msg=chosen["message"]
                if chosen.get("finish_reason")!="stop" or msg.get("tool_calls") or msg.get("function_call"): raise ValueError()
                answer=msg["content"]
                usage=result.get("usage",{})
                returned=result.get("model")
                if provider=="qwen" and returned not in (None,model): raise ValueError()
                used={n:n for n in ("prompt_tokens","completion_tokens","total_tokens")}
            if not isinstance(answer,str) or not answer.strip() or not isinstance(usage,dict): raise ValueError()
            counts={out:usage[i] for out,i in used.items() if type(usage.get(i)) is int and usage[i]>=0}
            cost=usage.get("cost") if provider=="openrouter" else None
            if cost is not None and (type(cost) not in (int,float) or cost!=0):
                raise AdapterError("El recibo no confirma costo cero; no se reintenta.")
        except (ValueError,TypeError,AttributeError,KeyError,RecursionError,UnicodeError):
            raise AdapterError("El proveedor no devolvió texto completo admisible.") from None
        return {"provider":provider,"model":model,"returned_model":returned if isinstance(returned,str) else None,
                "text":answer,"proposal":answer,"usage":counts,"cost_usd":cost,
                "zero_price_confirmed":provider=="openrouter" and type(cost) in (int,float) and cost==0}

def invoke(provider,model,prompt,max_tokens):
    """Stand-alone route is disabled by default; inject a verified Adapter from the operator."""
    return Adapter().invoke(provider,model,prompt,max_tokens)
