#!/usr/bin/env python3
"""Prototipo QA SQLite exclusivamente sintético. No ejecuta modelos, Colab ni comandos."""
import hashlib
import json
import math
import re
import sqlite3
import uuid
from contextlib import contextmanager

MAX_ARTEFACTO = 1024 * 1024
MAX_CONTEXT = 2048
IDENT = re.compile(r"[A-Za-z0-9_-][A-Za-z0-9_.:-]{0,127}\Z")

def sha(data):
    return hashlib.sha256(data).hexdigest()

def label(value):
    if not isinstance(value, str) or not IDENT.fullmatch(value):
        raise ValueError("identificador QA inválido")
    return value

def canon(operation, destination, payload_ref, payload):
    if not isinstance(payload, bytes) or len(payload) > MAX_CONTEXT:
        raise ValueError("entrada QA no válida o excede 2 KB")
    doc = [label(operation), label(destination), label(payload_ref), sha(payload)]
    return json.dumps(doc, separators=(",", ":"), ensure_ascii=True).encode("ascii")

def preflight(authorized, available, quota, tier="ligero", gpu=False,
              gpu_authorized=False, measured_gain=0):
    for v in (authorized, available, gpu, gpu_authorized):
        if type(v) is not bool:
            raise ValueError("bandera inválida")
    if quota is not None and (type(quota) not in (int, float) or not 0 <= quota <= 100):
        raise ValueError("cuota inválida")
    if type(measured_gain) not in (int, float) or not 0 <= measured_gain <= 100:
        raise ValueError("beneficio inválido")
    if tier not in ("ligero", "intermedio", "fuerte_bajo"):
        raise ValueError("nivel inválido")
    roof = ("local" if quota is not None and quota <= 20 else
            "ligero" if quota is None or quota <= 40 else
            "intermedio" if quota <= 70 else "fuerte_bajo")
    levels = ("local", "ligero", "intermedio", "fuerte_bajo")
    permitted = bool(authorized and available and quota is not None and
                     levels.index(tier) <= levels.index(roof))
    return {"permitido": permitted, "techo": roof,
            "recurso": "gpu" if permitted and gpu and gpu_authorized and measured_gain > 0 else "cpu",
            "consumido": False}

class Bridge:
    def __init__(self, path, clock):
        self.path, self.clock = path, clock
        with self.tx() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS tasks(
              task_id TEXT PRIMARY KEY, idempotency_key TEXT UNIQUE NOT NULL,
              canonical BLOB NOT NULL, state TEXT NOT NULL DEFAULT 'PENDING'
              CHECK(state IN ('PENDING','LOCAL_RUN','ESCALATED','DONE','FAILED')),
              attempt INTEGER NOT NULL DEFAULT 0 CHECK(attempt IN (0,1)),
              local_claims INTEGER NOT NULL DEFAULT 0,
              fence INTEGER NOT NULL DEFAULT 0, owner TEXT, lease_until REAL,
              error TEXT, evidence TEXT, artifact BLOB)""")

    @contextmanager
    def tx(self):
        db = sqlite3.connect(self.path, timeout=10, isolation_level=None)
        db.row_factory = sqlite3.Row
        try:
            db.execute("BEGIN IMMEDIATE")
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    def now(self):
        t = self.clock()
        if type(t) not in (int,float) or not math.isfinite(t) or t < 0:
            raise ValueError("reloj inválido")
        return t

    def submit(self, operation, destination, payload_ref, payload, key=None, task_id=None):
        data = canon(operation,destination,payload_ref,payload)
        actual = sha(data)
        if key is not None and key != actual:
            raise ValueError("clave de idempotencia no coincide")
        ident = label(task_id) if task_id is not None else str(uuid.uuid4())
        with self.tx() as db:
            by_id = db.execute("SELECT * FROM tasks WHERE task_id=?", (ident,)).fetchone()
            if by_id and (by_id["idempotency_key"] != actual or by_id["canonical"] != data):
                raise ValueError("task_id en conflicto")
            by_key = db.execute("SELECT * FROM tasks WHERE idempotency_key=?", (actual,)).fetchone()
            if by_key:
                if by_key["canonical"] != data:
                    raise ValueError("colisión SHA256 de contenido")
                return self.public(by_key)
            db.execute("INSERT INTO tasks(task_id,idempotency_key,canonical) VALUES(?,?,?)",
                       (ident,actual,data))
            return self.public(self.row(db, ident))

    def row(self, db, tid):
        r = db.execute("SELECT * FROM tasks WHERE task_id=?", (label(tid),)).fetchone()
        if not r:
            raise KeyError("tarea no existe")
        return r

    def public(self, row):
        return {k: (json.loads(row[k]) if k=="evidence" and row[k] else row[k])
                for k in ("task_id","idempotency_key","state","attempt","local_claims","fence",
                          "owner","lease_until","error","evidence")}

    def status(self, tid):
        with self.tx() as db:
            return self.public(self.row(db,tid))

    def count(self):
        with self.tx() as db:
            return db.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]

    def claim(self, tid, owner, ttl=10, external=False, **policy):
        owner = label(owner)
        if type(external) is not bool or type(ttl) not in (int,float) or not 0 < ttl <= 60:
            raise ValueError("reclamo inválido")
        with self.tx() as db:
            r = self.row(db,tid)
            now = self.now()
            if external:
                if not preflight(**policy)["permitido"] or r["state"] != "PENDING" or r["error"] != "QWEN_DOWN" or r["attempt"] != 0:
                    return None
                state, inc_local, inc_external = "ESCALATED", 0, 1
            else:
                if not ((r["state"] == "PENDING" and r["error"] is None) or
                        (r["state"] == "LOCAL_RUN" and r["lease_until"] <= now)):
                    return None
                state, inc_local, inc_external = "LOCAL_RUN", 1, 0
            db.execute("""UPDATE tasks SET state=?,owner=?,lease_until=?,fence=fence+1,
                        attempt=attempt+?,local_claims=local_claims+?,error=NULL WHERE task_id=?""",
                       (state,owner,now+ttl,inc_external,inc_local,tid))
            return self.public(self.row(db,tid))

    def fenced(self, db, tid, owner, fence, states):
        r = self.row(db,tid)
        if (type(fence) is not int or r["fence"] != fence or r["owner"] != label(owner) or
                r["state"] not in states or r["lease_until"] is None or self.now() >= r["lease_until"]):
            raise ValueError("reclamo expirado o identidad/fencing inválido")
        return r

    def local_down(self, tid, owner, fence, exit_code):
        if type(exit_code) is not int or exit_code == 0:
            raise ValueError("código local sintético inválido")
        with self.tx() as db:
            self.fenced(db,tid,owner,fence,("LOCAL_RUN",))
            evidence = json.dumps({"runner":"qwen_simulado","estado":"QWEN_DOWN","exit_code":exit_code})
            db.execute("""UPDATE tasks SET state='PENDING',error='QWEN_DOWN',owner=NULL,
                       lease_until=NULL,evidence=? WHERE task_id=?""",(evidence,tid))
            return self.public(self.row(db,tid))

    def external_error(self, tid, owner, fence, code):
        if code not in (500,"TIMEOUT"):
            raise ValueError("código externo sintético inválido")
        with self.tx() as db:
            r = self.fenced(db,tid,owner,fence,("ESCALATED",))
            inicial = json.loads(r["evidence"])
            if inicial.get("estado") != "QWEN_DOWN":
                raise ValueError("falta evidencia local inicial")
            state = "FAILED" if code == 500 else "ESCALATED"
            error = "HTTP_500" if code == 500 else "VERIFICACION_PENDIENTE_TIMEOUT"
            evidence = json.dumps({"runner":"colab_simulado","estado":error,
                                   "http_status":500 if code == 500 else None,"exit_code":None,
                                   "local_inicial":inicial})
            db.execute("""UPDATE tasks SET state=?,error=?,owner=NULL,lease_until=NULL,
                       evidence=? WHERE task_id=?""",(state,error,evidence,tid))
            return self.public(self.row(db,tid))

    def complete(self, tid, owner, fence, artifact, expected_sha, exit_code, execution_ref):
        if (type(fence) is not int or not isinstance(artifact,bytes) or not 0 < len(artifact) <= MAX_ARTEFACTO or
                type(exit_code) is not int or exit_code != 0 or sha(artifact) != expected_sha):
            raise ValueError("evidencia sintética inválida")
        execution_ref = label(execution_ref)
        owner = label(owner)
        with self.tx() as db:
            r = self.row(db,tid)
            if r["state"] == "DONE":
                ev = json.loads(r["evidence"])
                if (r["fence"] == fence and ev["owner"] == owner and ev["sha256"] == expected_sha and
                        ev["execution_ref"] == execution_ref and r["artifact"] == artifact):
                    return self.public(r)
                raise ValueError("commit DONE en conflicto")
            self.fenced(db,tid,owner,fence,("LOCAL_RUN","ESCALATED"))
            ev = {"runner":"local_simulado" if r["state"]=="LOCAL_RUN" else "colab_simulado",
                  "estado":"DONE","exit_code":exit_code,"sha256":sha(artifact),
                  "execution_ref":execution_ref,"owner":owner,"sintetico":True}
            if r["state"] == "ESCALATED":
                inicial = json.loads(r["evidence"])
                if inicial.get("estado") != "QWEN_DOWN":
                    raise ValueError("falta evidencia local inicial")
                ev["local_inicial"] = inicial
            db.execute("""UPDATE tasks SET state='DONE',error=NULL,owner=NULL,lease_until=NULL,
                       evidence=?,artifact=? WHERE task_id=?""",(json.dumps(ev),artifact,tid))
            return self.public(self.row(db,tid))
