"""IA32 local queue, with separate submission and executor capabilities."""
import argparse, contextlib, hmac, json, os, re, secrets, sqlite3, stat, time
from http.server import BaseHTTPRequestHandler, HTTPServer

TASKS = {"mesh-qa"}
AGENTS = ("acer", "cloud")
TTL = 90
TOKEN = re.compile(r"[A-Za-z0-9_-]{32,128}")
IDENT = re.compile(r"[A-Za-z0-9_-]{1,64}")
DIGEST = re.compile(r"[a-f0-9]{64}")
MAX = 4096
LIMIT = 1000

class Reject(Exception):
    def __init__(self, code, message):
        self.code, self.message = code, message

def need(test, message="entrada inválida", code=400):
    if not test:
        raise Reject(code, message)

class Queue:
    def __init__(self, path, clock=time.time):
        self.path, self.clock = path, clock
        with self.db() as db:
            db.executescript("""
            CREATE TABLE IF NOT EXISTS beats(agent TEXT PRIMARY KEY, seen REAL);
            CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, idem TEXT UNIQUE,
              task TEXT, mode TEXT, state TEXT, agent TEXT, claim TEXT, started REAL,
              result TEXT, evidence TEXT);
            """)
    @contextlib.contextmanager
    def db(self):
        with contextlib.closing(sqlite3.connect(self.path, timeout=3)) as conn:
            conn.row_factory = sqlite3.Row
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                yield conn
    def live(self, db, now):
        return {r["agent"] for r in db.execute("SELECT * FROM beats") if 0<=now-r["seen"]<=TTL}
    def act(self, role, path, data):
        now=self.clock()
        with self.db() as db:
            if path=="/status":
                need(role=="client","no permitido",403)
                alive=self.live(db,now)
                return {"executors":{a:a in alive for a in AGENTS}}
            if path=="/jobs":
                need(role=="client","no permitido",403)
                return {"jobs":[dict(r) for r in db.execute(
                    "SELECT id,task,mode,state,agent,result,evidence FROM jobs ORDER BY rowid LIMIT 1000")]}
            if path=="/submit":
                need(role=="client","no permitido",403)
                need(set(data)=={"task","mode","idempotency_key"}
                     and all(isinstance(v,str) for v in data.values()))
                task,mode,idem=(data[k] for k in ("task","mode","idempotency_key"))
                need(task in TASKS and mode in ("local","nube","inteligente") and IDENT.fullmatch(idem))
                old=db.execute("SELECT id,task,mode,state FROM jobs WHERE idem=?",(idem,)).fetchone()
                if old:
                    need((old["task"],old["mode"])==(task,mode),"clave ya usada con otro trabajo",409)
                    return dict(old)
                need(db.execute("SELECT count(*) FROM jobs").fetchone()[0]<LIMIT,"cola llena",503)
                jid=secrets.token_hex(16)
                db.execute("INSERT INTO jobs(id,idem,task,mode,state) VALUES(?,?,?,?,'queued')",(jid,idem,task,mode))
                return {"id":jid,"task":task,"mode":mode,"state":"queued"}
            if path in ("/heartbeat","/claim","/complete"):
                need(role in AGENTS,"no permitido",403)
            if path=="/heartbeat":
                need(not data)
                db.execute("INSERT INTO beats VALUES(?,?) ON CONFLICT(agent) DO UPDATE SET seen=excluded.seen",(role,now))
                return {"online":True}
            if path=="/claim":
                need(not data)
                alive=self.live(db,now)
                if role not in alive or db.execute("SELECT 1 FROM jobs WHERE state='running' AND agent=?",(role,)).fetchone():
                    return {"job":None}
                for row in db.execute("SELECT id,task,mode FROM jobs WHERE state='queued' ORDER BY rowid").fetchall():
                    target={"local":"acer","nube":"cloud","inteligente":"acer" if "acer" in alive else "cloud"}[row["mode"]]
                    if target==role:
                        claim=secrets.token_hex(24)
                        db.execute("UPDATE jobs SET state='running',agent=?,claim=?,started=? WHERE id=?",(role,claim,now,row["id"]))
                        return {"job":dict(row),"claim":claim}
                return {"job":None}
            if path=="/complete":
                need(set(data)=={"id","claim","result","evidence"} and all(isinstance(v,str) for v in data.values()))
                need(data["result"] in ("ok","failed") and DIGEST.fullmatch(data["evidence"]))
                old=db.execute("SELECT state,agent,claim,result,evidence FROM jobs WHERE id=?",(data["id"],)).fetchone()
                need(old and old["agent"]==role and hmac.compare_digest(old["claim"],data["claim"]),"trabajo o asignación incorrecta",409)
                if old["state"]=="done":
                    need((old["result"],old["evidence"])==(data["result"],data["evidence"]),"resultado ya registrado",409)
                    return {"done":True}
                db.execute("UPDATE jobs SET state='done',result=?,evidence=? WHERE id=?",
                           (data["result"],data["evidence"],data["id"]))
                return {"done":True}
            raise Reject(404,"ruta desconocida")

class Handler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(4)
        super().setup()
    def log_message(self,*_): pass
    def respond(self, code, payload):
        raw=json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def route(self):
        try:
            need(self.headers.get("Host")==f"127.0.0.1:{self.server.server_port}","host no permitido",403)
            need(not self.headers.get("Origin"),"sin acceso cross-origin",403)
            if self.command=="GET" and self.path=="/health":
                return self.respond(200,{"status":"ok"})
            auth=self.headers.get("Authorization","")
            role=next((role for role,key in self.server.keys.items() if hmac.compare_digest(auth,"Bearer "+key)),None)
            need(role,"autenticación requerida",401)
            if self.command=="GET":
                need(self.path in ("/status","/jobs"),"método no admitido",405)
                data={}
            else:
                need(self.path not in ("/status","/jobs","/health"),"método no admitido",405)
                need(self.headers.get("Content-Type")=="application/json" and not self.headers.get("Transfer-Encoding"))
                lengths=self.headers.get_all("Content-Length",[])
                need(len(lengths)==1 and lengths[0].isascii() and lengths[0].isdigit() and len(lengths[0])<=5)
                size=int(lengths[0])
                need(0<size<=MAX,"solicitud demasiado larga",413)
                data=json.loads(self.rfile.read(size))
                need(isinstance(data,dict))
            self.respond(200,self.server.queue.act(role,self.path,data))
        except Reject as e:
            self.respond(e.code,{"error":e.message})
        except (ValueError,UnicodeError,TypeError):
            self.respond(400,{"error":"solicitud inválida"})
        except sqlite3.Error:
            self.respond(503,{"error":"cola no disponible"})
        except OSError:
            pass
    do_GET=do_POST=route

def read_key(role):
    name="IA32_"+role.upper()+"_TOKEN"
    token=os.environ.get(name)
    if token is None:
        path=os.environ.get(name+"_FILE")
        if not path:
            raise ValueError("falta configuración de credenciales")
        fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK)
        with os.fdopen(fd,"rb") as f:
            s=os.fstat(f.fileno())
            if s.st_uid!=os.getuid() or not stat.S_ISREG(s.st_mode) or stat.S_IMODE(s.st_mode)!=0o600:
                raise ValueError("archivo de credencial no seguro")
            token=f.read(130).decode("ascii").strip()
    if not TOKEN.fullmatch(token):
        raise ValueError("credencial no válida")
    return token

def server(queue,keys,port):
    if len(set(keys.values()))!=3 or set(keys)!={"client",*AGENTS}:
        raise ValueError("se requieren tres credenciales diferentes")
    s=HTTPServer(("127.0.0.1",port),Handler)
    s.queue,s.keys=queue,keys
    return s

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--db",required=True,help="ruta en directorio privado")
    p.add_argument("--port",type=int,default=8471)
    a=p.parse_args()
    os.umask(0o077)
    try:
        keys={role:read_key(role) for role in ("client",*AGENTS)}
        with server(Queue(a.db),keys,a.port) as s:
            s.serve_forever()
    except KeyboardInterrupt:
        return
    except (OSError,ValueError,sqlite3.Error):
        raise SystemExit("No se pudo iniciar la cola IA32. Revisa credenciales, base y puerto.")

if __name__=="__main__":
    main()
