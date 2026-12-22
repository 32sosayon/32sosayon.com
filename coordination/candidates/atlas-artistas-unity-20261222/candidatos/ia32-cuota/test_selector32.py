import subprocess,sys,json
script=sys.argv[1]
n=0
def caso(tarea, cuota, esperado, modelos=None, colab=None, local=True):
 global n
 if modelos is None: modelos={x:{"alias":"alias-"+x,"disponible":True} for x in ("fuerte_bajo","intermedio","ligero")}
 p={"remoto":{"disponible":True,"cuota_restante":cuota,"modelos":modelos}}
 if local:p["local"]={"local":True,"disponible":True,"modelos":{"local":{"alias":"Qwen-local","disponible":True}}}
 d={"tarea":tarea,"proveedores":p,"colab":colab or {}}
 r=subprocess.run([sys.executable,script], input=json.dumps(d),text=True,capture_output=True)
 assert r.returncode==0,r.stderr
 o=json.loads(r.stdout);assert not o["ejecutado"]
 got=o["seleccion"] and o["seleccion"]["nivel"]
 assert got==esperado,(d,o,esperado)
 n+=1
 return o
for tarea,cuota,expected in [("compleja",81,"fuerte_bajo"),("compleja",80,"intermedio"),("compleja",80.01,"fuerte_bajo"),("bloqueo",80,"fuerte_bajo"),("bloqueo",70,"intermedio"),("bloqueo",70.01,"fuerte_bajo"),("bloqueo",40,"ligero"),("normal",40.01,"intermedio"),("bloqueo",20,"local"),("bloqueo",20.01,"ligero"),("bloqueo",None,"ligero"),("normal",95,"intermedio"),("rutinaria",95,"local"),("bloqueo",0,"local"),("bloqueo",100,"fuerte_bajo")]:
 caso(tarea,cuota,expected)
caso("bloqueo",99,"ligero",{"fuerte_bajo":{"alias":"x","disponible":False},"ligero":{"alias":"l","disponible":True}})
caso("bloqueo",None,"local",{"fuerte_bajo":{"alias":"x","disponible":True}})
caso("bloqueo",10,None,local=False)
caso("normal",50,None,{},local=False)
for conf,expected in [({"solicitado":True,"cpu_disponible":True,"gpu_disponible":True},"cpu"),({"solicitado":True,"cpu_disponible":True,"gpu_disponible":True,"gpu_autorizada":True},"cpu"),({"solicitado":True,"cpu_disponible":True,"gpu_disponible":True,"gpu_autorizada":True,"beneficio_medido_pct":0},"cpu"),({"solicitado":True,"gpu_disponible":True,"gpu_autorizada":True,"beneficio_medido_pct":25},"gpu"),({"solicitado":True,"gpu_disponible":True},"no_disponible"),({},"no_solicitado")]:
 assert caso("normal",50,"intermedio",colab=conf)["colab"]==expected
for bad in [None,[],{"tarea":"x"},{"tarea":"normal","proveedores":[]},{"tarea":"normal","proveedores":{"p":{"cuota_restante":-1}}},{"tarea":"normal","proveedores":{"p":{"cuota_restante":101}}},{"tarea":"normal","proveedores":{"p":{"cuota_restante":True}}},{"tarea":"normal","proveedores":{"p":{"cuota_restante":"80"}}},{"tarea":"normal","proveedores":{"p":{"disponible":"sí"}}},{"tarea":"normal","proveedores":{"p":{"modelos":{"ligero":{"alias":""}}}}},{"tarea":"normal","proveedores":{"p":{"modelos":{"local":{"alias":"x"}}}}},{"tarea":"normal","colab":{"gpu_autorizada":1}},{"tarea":"normal","colab":{"beneficio_medido_pct":-1}}]:
 r=subprocess.run([sys.executable,script,json.dumps(bad)],text=True,capture_output=True)
 assert r.returncode==2,(bad,r.stdout,r.stderr)
 assert "error" in json.loads(r.stderr)
 n+=1
for malformed in ["{","{\"tarea\":\"normal\",\"colab\":{\"beneficio_medido_pct\":NaN}}"]:
 r=subprocess.run([sys.executable,script,malformed],text=True,capture_output=True);assert r.returncode==2;n+=1
# missing explicit availability cannot make a remote eligible.
d={"tarea":"bloqueo","proveedores":{"a":{"cuota_restante":100,"modelos":{"fuerte_bajo":{"alias":"a","disponible":True}}},"b":{"disponible":True,"cuota_restante":75,"modelos":{"fuerte_bajo":{"alias":"b","disponible":True}}}}}
r=subprocess.run([sys.executable,script,json.dumps(d)],text=True,capture_output=True);assert json.loads(r.stdout)["seleccion"]["alias"]=="b";n+=1
print("APROBADAS",n,"pruebas CLI JSON; fronteras, reserva, recursos, datos erróneos y disponibilidad")
