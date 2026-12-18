import gzip
import json
import tempfile
from pathlib import Path
import unittest
from inspect_chrome_gap import inspect,load,union_us
import probe_ollama_real as ollama

def event(ts,name,pid=1,tid=2,ph="X",dur=0):
    return {"ts":ts,"name":name,"pid":pid,"tid":tid,"ph":ph,"dur":dur}
def metadata(pid=1,tid=2):
    return {**event(0,"thread_name",pid,tid,"M"),"args":{"name":"CrRendererMain"}}

class IndependentTest(unittest.TestCase):
    def test_gpu_trace_keeps_thread_boundaries_and_unions_nested_tasks(self):
        data=[metadata(),event(1_000_000,"FireAnimationFrame"),event(19_000_000,"FireAnimationFrame"),
              event(1_200_000,"RunTask",dur=15_000), event(1_202_000,"RunTask",dur=4000),
              event(3_000_000,"RunTask",pid=4,dur=25_000),event(19_100_000,"MajorGC",dur=100_000)]
        r=inspect(data)
        self.assertEqual(r["mayor_hueco_raf_ms"]["duracion"],18000)
        stats=r["eventos_completos_en_ventana"]
        self.assertEqual([(x["pid"],x["union_en_ventana_ms"]) for x in stats],[(4,25),(1,15)])
        self.assertEqual(r["ventana_ms"]["inicio"],0)
        self.assertEqual(union_us([(2,6),(4,8),(10,12)]),8)
    def test_gpu_trace_requires_explicit_renderer_when_ambiguous(self):
        data=[metadata(),metadata(9,10),event(4000,"FireAnimationFrame"),event(5000,"FireAnimationFrame"),event(2000,"FireAnimationFrame",9,10),event(5000,"FireAnimationFrame",9,10)]
        self.assertNotIn("mayor_hueco_raf_ms",inspect(data))
        self.assertEqual(inspect(data,9)["mayor_hueco_raf_ms"]["duracion"],3)
    def test_accepts_gzip_with_trace_events(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t)/"ejemplo.json.gz"
            with gzip.open(p,"wt") as f:json.dump({"traceEvents":[metadata()]},f)
            self.assertEqual(len(load(p)),1)
    def test_missing_ollama_stops_without_inference(self):
        calls=[]
        def req(*a,**kw):
            calls.append(a)
            raise ollama.cli.ApiError("no disponible")
        rc,r=ollama.probe("http://127.0.0.1:11434","qwen",5,req)
        self.assertEqual(rc,2);self.assertFalse(r["ejecucion"]["daemon_responde"])
        self.assertEqual(len(calls),1)
    def test_ollama_probe_takes_two_turns_and_never_downloads(self):
        urls=[]
        def req(method,url,**kw):
            urls.append(url.rsplit("/",1)[-1])
            return {"models":[{"name":"qwen"}]} if method=="GET" else {"message":{"content":"LISTO"}}
        rc,r=ollama.probe("http://127.0.0.1:11434","qwen",5,req)
        self.assertEqual(rc,0)
        self.assertEqual(urls,["tags","chat","chat"])
        self.assertEqual(len(r["ejecucion"]["turnos"]),2)
