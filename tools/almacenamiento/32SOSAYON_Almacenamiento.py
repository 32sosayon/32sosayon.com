#!/usr/bin/env python3
"""32 Sosayón Almacenamiento · diagnóstico gráfico local para Debian."""
import argparse
import json
import os
from pathlib import Path
import queue
import subprocess
import sys
import threading
from datetime import datetime, timezone
import urllib.error
import urllib.request

MI=1024**2
KNOWN=(
 ("Miniaturas","thumbnails","Se pueden regenerar.",20*MI),
 ("Caché de pip","pip","Solo paquetes descargados; necesitarás red si debes volver a obtenerlos.",50*MI),
 ("Caché de compilación C/C++","ccache","Se puede regenerar; las próximas compilaciones tardarán más.",80*MI),
)
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, msg, headers, target):
        return None
LOCAL=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())

def bytes_text(n):
    if n is None:return "sin medir"
    for size in ("B","KiB","MiB","GiB","TiB"):
        if n<1024 or size=="TiB":return f"{n:.1f} {size}"
        n/=1024

def disk_usage(p):
    v=os.statvfs(p)
    units=v.f_frsize or v.f_bsize
    capacity=v.f_blocks*units
    used=(v.f_blocks-v.f_bfree)*units
    avail=max(0,v.f_bavail*units)
    denominator=used+avail
    return {"total_bytes":capacity,"usado_bytes":used,"disponible_bytes":avail,"uso_pct":round(100*used/denominator) if denominator else None}

def measure(path,home,timeout=8,run=subprocess.run):
    try:
        if not path.exists():return {"estado":"no existe","bytes":None}
        actual=path.resolve(strict=True)
        if actual!=path or os.path.commonpath([actual,home])!=str(home) or actual==home or not actual.is_dir():
            return {"estado":"fuera del alcance","bytes":None}
        p=run(["du","-s","-x","--block-size=1","--",str(actual)],capture_output=True,text=True,timeout=timeout,check=False)
        first=p.stdout.split(maxsplit=1)
        if p.returncode or not first or not first[0].isdecimal():
            return {"estado":"sin permisos o lectura incompleta","bytes":None}
        return {"estado":"medido","bytes":int(first[0])}
    except subprocess.TimeoutExpired:
        return {"estado":"se agotó el tiempo; no se estimó","bytes":None}
    except OSError:
        return {"estado":"no disponible","bytes":None}

def ollama_models(port, opener=LOCAL):
    try:
        with opener.open(f"http://127.0.0.1:{port}/api/tags",timeout=2) as res:
            raw=res.read(1_048_577)
        if len(raw)>1_048_576: return {"estado":"respuesta demasiado grande","modelos":[]}
        data=json.loads(raw)
        valid=[]
        if isinstance(data,dict) and isinstance(data.get("models"),list):
            for m in data["models"][:300]:
                if not isinstance(m,dict):continue
                n=m.get("name") or m.get("model")
                v=m.get("size")
                if isinstance(n,str) and 0<len(n)<180 and n.isprintable():
                    valid.append({"nombre":n,"bytes":v if type(v) is int and v>=0 else None})
            return {"estado":"disponible","modelos":valid}
        return {"estado":"respuesta no compatible","modelos":[]}
    except (OSError,ValueError,urllib.error.URLError,TimeoutError):
        return {"estado":"no responde en este equipo","modelos":[]}

def scan(home,port):
    h=Path(home).resolve()
    root=Path("/")
    devices={"sistema":os.stat(root).st_dev,"hogar":os.stat(h).st_dev}
    disks={"sistema":disk_usage(root)}
    same=devices["sistema"]==devices["hogar"]
    if not same:disks["hogar"]=disk_usage(h)
    cache=h/".cache"
    trash=h/".local/share/Trash"
    downloads={}
    for label in ("Descargas","Downloads"):
        m=measure(h/label,h)
        if m["estado"]!="no existe":downloads[label]=m
    if not downloads:downloads["Descargas"]={"estado":"no existe","bytes":None}
    root_results={"cache":measure(cache,h),"papelera":measure(trash,h),"descargas":downloads}
    suggestions=[]
    for label,name,why,minimum in KNOWN:
        item=cache/name
        row=measure(item,h,timeout=4)
        if row["estado"]!="medido" or row["bytes"]<minimum:continue
        try:dv=item.resolve().stat().st_dev
        except OSError:continue
        volume="sistema" if dv==devices["sistema"] else ("hogar" if dv==devices["hogar"] else "otro")
        suggestions.append({"categoria":label,"estimado_bytes":row["bytes"],"motivo":why,"volumen":volume,"accion":"Revisar y autorizar aparte"})
    suggestions.sort(key=lambda x:(x["volumen"]!="sistema",-x["estimado_bytes"]))
    pending_trash=root_results["papelera"]["bytes"]
    if pending_trash:
        suggestions.append({"categoria":"Papelera","estimado_bytes":pending_trash,"motivo":"Puede contener archivos personales recuperables. Revisar elemento por elemento; no vaciar automáticamente.","volumen":None,"accion":"Solo revisión manual"})
    return {"version":1,"solo_lectura":True,"fecha_utc":datetime.now(timezone.utc).isoformat(timespec="seconds"),"discos":disks,"hogar_mismo_volumen":same,**root_results,"ollama":ollama_models(port),"propuestas":suggestions,
            "exclusiones":["modelos de Ollama","proyectos","archivos personales","cachés de modelos y datos de perfiles"]}

def summary(d):
    # Built from an allow-list: never copy local Ollama identifiers or raw paths.
    return {"version":1,"solo_lectura":True,"fecha_utc":d["fecha_utc"],
        "discos":{k:{n:v[n] for n in ("total_bytes","usado_bytes","disponible_bytes","uso_pct")} for k,v in d["discos"].items()},
        "cache":d["cache"],"papelera":d["papelera"],"descargas":d["descargas"],
        "ollama":{"estado":d["ollama"]["estado"],"cantidad":len(d["ollama"]["modelos"])},
        "propuestas":[{"categoria":x["categoria"],"estimado_bytes":x["estimado_bytes"],"volumen":x["volumen"]} for x in d["propuestas"]]}


def format_report(d, private=False):
    out=["32 Sosayón Almacenamiento · diagnóstico de solo lectura",
         "Fecha UTC: "+d["fecha_utc"],""]
    for k,v in d["discos"].items():
        out+= [f"Disco de {k}: {bytes_text(v['disponible_bytes'])} disponibles de {bytes_text(v['total_bytes'])} ({v['uso_pct']} % utilizado)"]
    if d["hogar_mismo_volumen"]:out+=["La carpeta de usuario comparte el volumen del sistema."]
    out+=["","Carpetas (no sumar tamaños que se solapan):"]
    for k,v in [("Caché",d["cache"]),("Papelera",d["papelera"]),*d["descargas"].items()]:
        out.append(f"  {k}: {bytes_text(v['bytes'])} · {v['estado']}")
    models=d["ollama"]["modelos"]
    count=len(models) if d["ollama"]["estado"]=="disponible" else "sin verificar"
    out+=["",f"Ollama: {d['ollama']['estado']} · modelos: {count}"]
    if private:
        for m in models:out.append(f"  {m['nombre']} · {bytes_text(m['bytes'])} (tamaño declarado por Ollama)")
    out+=["","Propuestas para revisar, no ejecutadas:"]
    if not d["propuestas"]:
        out.append("  No se identificó una caché seleccionada con espacio relevante y medido.")
    for x in d["propuestas"]:
        label=f" · volumen: {x['volumen']}" if x["volumen"] else ""
        out.append(f"  {x['categoria']}: {bytes_text(x['estimado_bytes'])} estimados{label}. {x['motivo']}")
    out+=["","Protegido: modelos, proyectos, Descargas y archivos personales.",
          "No se borró, movió, desinstaló ni envió nada."]
    return "\n".join(out)+"\n"

def save_report(path,data):
    # Exclusive creation never replaces an existing file, even a symlink.
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,"w",encoding="utf-8") as f:
        f.write(format_report(data))

def open_gui(home,port):
    import tkinter as tk
    from tkinter import ttk,filedialog,messagebox
    root=tk.Tk()
    root.title("32 Sosayón Almacenamiento")
    root.geometry("790x560")
    root.minsize(540,400)
    root.configure(background="#101927")
    style=ttk.Style(root)
    style.theme_use("clam")
    style.configure("TFrame",background="#101927")
    style.configure("TLabel",background="#101927",foreground="#e6f0fa")
    style.configure("Header.TLabel",font=("Sans",19,"bold"),foreground="#62e2ca")
    style.configure("Notice.TLabel",foreground="#a6bbce")
    shell=ttk.Frame(root,padding=16);shell.pack(fill="both",expand=True)
    ttk.Label(shell,text="32 Sosayón Almacenamiento",style="Header.TLabel").pack(anchor="w")
    ttk.Label(shell,text="Diagnóstico local · no borra, no instala, no publica.",style="Notice.TLabel").pack(anchor="w",pady=(2,12))
    bar=ttk.Frame(shell);bar.pack(fill="x")
    status=ttk.Label(shell,text="Listo para medir.",style="Notice.TLabel")
    status.pack(anchor="w",pady=8)
    content=ttk.Frame(shell);content.pack(fill="both",expand=True)
    output=tk.Text(content,wrap="word",background="#0a121e",foreground="#e6f0fa",insertbackground="#e6f0fa",font=("Sans",11),relief="flat",padx=10,pady=10)
    scroll=ttk.Scrollbar(content,command=output.yview);scroll.pack(side="right",fill="y")
    output.configure(yscrollcommand=scroll.set);output.pack(side="left",fill="both",expand=True)
    def show(s):
        output.configure(state="normal");output.delete("1.0","end");output.insert("1.0",s);output.configure(state="disabled")
    show("Pulsa Analizar. Verás qué volumen está lleno, cuánto ocupa cada carpeta y cuáles son candidatos para revisar, sin tocar sus archivos.")
    work=queue.Queue(maxsize=1)
    result=None
    def start():
        action.configure(state="disabled");export.configure(state="disabled")
        status.configure(text="Leyendo tamaños y modelos locales…")
        def job():
            try:work.put(scan(home,port))
            except (OSError,ValueError):work.put(None)
        threading.Thread(target=job,daemon=True).start()
        root.after(120,poll)
    def poll():
        nonlocal result
        try:result=work.get_nowait()
        except queue.Empty:
            root.after(120,poll);return
        action.configure(state="normal")
        if result is None:
            status.configure(text="No se pudo terminar la lectura.");show("No hay datos completos para recomendar limpieza.");return
        status.configure(text="Lectura terminada. Nada se borró.")
        show(format_report(result,private=True));export.configure(state="normal")
    def save():
        if result is None:return
        filename=filedialog.asksaveasfilename(parent=root,title="Guardar informe local sin nombres de modelos",
            initialfile="32sosayon-almacenamiento.txt",defaultextension=".txt",filetypes=[("Informe","*.txt")])
        if not filename:return
        try:save_report(filename,result)
        except FileExistsError:
            messagebox.showwarning("No sobrescrito","Ese informe ya existe. Elige un nombre nuevo.",parent=root);return
        except OSError:
            messagebox.showerror("Sin guardar","No se pudo escribir el informe. Revisa el espacio o los permisos.",parent=root);return
        status.configure(text="Informe local guardado, sin rutas personales ni nombres de modelos.")
    action=ttk.Button(bar,text="Analizar almacenamiento",command=start)
    action.pack(side="left")
    export=ttk.Button(bar,text="Guardar informe local",command=save,state="disabled")
    export.pack(side="left",padx=8)
    root.mainloop()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    m=p.add_mutually_exclusive_group()
    m.add_argument("--texto",action="store_true",help="Diagnóstico local desde terminal, incluyendo nombres de modelos.")
    m.add_argument("--json",action="store_true",help="Diagnóstico sin rutas ni nombres de modelos.")
    p.add_argument("--ollama-puerto",type=int,choices=(11434,11437),default=11434)
    args=p.parse_args()
    if not sys.platform.startswith("linux"):p.error("Este diagnóstico es para Linux.")
    if args.texto or args.json:
        d=scan(Path.home(),args.ollama_puerto)
        print(json.dumps(summary(d),ensure_ascii=False,indent=2) if args.json else format_report(d,private=True))
        return 0
    try:
        open_gui(Path.home(),args.ollama_puerto)
    except ImportError:
        print("Falta Tkinter. Para no instalar nada, abre con --texto.",file=sys.stderr)
        return 2
    except Exception as exc:
        if exc.__class__.__name__!="TclError":raise
        print("No hay sesión gráfica disponible. Puedes usar --texto o --json.",file=sys.stderr)
        return 2
    return 0

if __name__=="__main__":raise SystemExit(main())
