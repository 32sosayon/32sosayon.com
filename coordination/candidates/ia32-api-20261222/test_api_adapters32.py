import json
import unittest
from unittest.mock import patch
import api_adapters32 as a

class Tests(unittest.TestCase):
 def setUp(self):
  self.calls=[]
  self.response={"choices":[{"finish_reason":"stop","message":{"content":"borrador"}}],"usage":{"cost":0,"prompt_tokens":7}}
 def fake(self,h,p,headers,body):
  self.calls.append((h,p,headers,json.loads(body)))
  return self.response if isinstance(self.response,bytes) else json.dumps(self.response).encode()
 def invoke(self,provider="openrouter",model="openrouter/free",proof=True,prompt="hola",max_tokens=32,expiry=50,key="fake_token_123"):
  row=a.CONFIG.get(provider,a.CONFIG["openrouter"])
  proofs=(a.Proof(provider,model,row[3],expiry),) if proof else ()
  return a.Adapter(proofs,self.fake,{row[2]:key},now=lambda:10).invoke(provider,model,prompt,max_tokens)
 def denied(self,**kwargs):
  with self.assertRaises(a.AdapterError):self.invoke(**kwargs)
  self.assertFalse(self.calls)
 def test_default(self):
  with patch.object(a,"https",side_effect=AssertionError):
   with self.assertRaises(a.AdapterError):a.invoke("openrouter","openrouter/free","hola",32)
 def test_no_proof(self):self.denied(proof=False)
 def test_expired(self):self.denied(expiry=9)
 def test_future_far(self):self.denied(expiry=99999)
 def test_model_static(self):self.denied(model="arbitrary:free")
 def test_paid_model(self):self.denied(model="google/gemma-3-27b-it")
 def test_direct_paid(self):
  for name in a.BLOCKED:self.denied(provider=name)
 def test_injected_header(self):self.denied(key="hello\r\nInjected: value")
 def test_prompt_long(self):self.denied(prompt="é"*4097)
 def test_bool_tokens(self):self.denied(max_tokens=True)
 def test_path_input(self):self.denied(provider="https://openrouter.ai")
 def test_openrouter_request(self):
  r=self.invoke()
  h,p,head,body=self.calls[0]
  self.assertEqual((h,p),("openrouter.ai","/api/v1/chat/completions"))
  self.assertEqual(head["Authorization"],"Bearer fake_token_123")
  self.assertEqual(body["provider"]["max_price"],dict(prompt=0,completion=0,request=0,image=0))
  self.assertIs(body["provider"]["allow_fallbacks"],False)
  self.assertFalse(set(body)&{"models","tools","plugins","route"})
  self.assertTrue(r["zero_price_confirmed"]); self.assertEqual(r["usage"]["prompt_tokens"],7)
 def test_explicit_free(self): self.invoke(model="google/gemma-3-27b-it:free")
 def test_unknown_cost(self):
  self.response["usage"]={}
  self.assertFalse(self.invoke()["zero_price_confirmed"])
 def test_nonzero_cost(self):
  self.response["usage"]["cost"]=.01
  with self.assertRaises(a.AdapterError):self.invoke()
  self.assertEqual(len(self.calls),1)
 def test_reject_large(self):
  self.response=b"x"*(a.LIMIT+1)
  with self.assertRaises(a.AdapterError):self.invoke()
 def test_duplicate_response(self):
  self.response=b'{"choices":[],"choices":[]}'
  with self.assertRaises(a.AdapterError):self.invoke()
 def test_tools_output(self):
  self.response["choices"][0]["message"]["tool_calls"]=[{"id":"x"}]
  with self.assertRaises(a.AdapterError):self.invoke()
 def test_qwen(self):
  self.response["model"]="qwen-max"
  r=self.invoke(provider="qwen",model="qwen-max")
  self.assertFalse(r["zero_price_confirmed"])
  self.assertEqual(self.calls[0][:2],("dashscope-intl.aliyuncs.com","/compatible-mode/v1/chat/completions"))
  self.assertEqual(self.calls[0][3]["model"],"qwen-max")
 def test_qwen_requires_operator(self): self.denied(provider="qwen",model="qwen-max",proof=False)
 def test_gemini(self):
  self.response=dict(candidates=[dict(finishReason="STOP",content={"parts":[{"text":"ok"}]})])
  self.assertFalse(self.invoke(provider="gemini",model="gemini-helium")["zero_price_confirmed"])
  self.assertEqual(self.calls[0][:2],("generativelanguage.googleapis.com","/v1beta/models/gemini-helium:generateContent"))
  self.assertEqual(self.calls[0][2]["x-goog-api-key"],"fake_token_123")
 def test_redirect_refused_at_transport(self):
  with patch.object(a.http.client,"HTTPSConnection") as cons:
   conn=cons.return_value
   conn.getresponse.return_value.__enter__.return_value.status=302
   with self.assertRaises(a.AdapterError):a.https("openrouter.ai","/api/v1/chat/completions",{},b"{}")
   conn.request.assert_called_once()

if __name__=="__main__":unittest.main()
