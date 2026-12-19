#!/usr/bin/env python3
"""32SOSAYON Debian disk diagnostics: read-only, offline, no Ollama subprocess."""
import os
import shutil
import threading
import tkinter as tk
from datetime import datetime
from pathlib import Path
from tkinter import ttk, filedialog, messagebox

HOME = Path.home()
TARGETS = [
    ("Cache general", ".cache"),
    ("Miniaturas", ".cache/thumbnails"),
    ("Papelera", ".local/share/Trash"),
    ("Cache pip", ".cache/pip"),
    ("Hugging Face (protegido)", ".cache/huggingface"),
    ("Ollama (protegido)", ".ollama"),
    ("Descargas", "Downloads"),
    ("Descargas ES", "Descargas"),
]
def human(value):
    for unit in ("B", "KiB", "MiB", "GiB", "TiB"):
        if value < 1024 or unit == "TiB":
            return f"{value:.1f} {unit}"
        value /= 1024

def measure(folder):
    if folder.is_symlink() or not folder.is_dir():
        return None, 0
    total = errors = 0
    pending = [folder]
    while pending:
        current = pending.pop()
        try:
            with os.scandir(current) as entries:
                for entry in entries:
                    try:
                        if entry.is_symlink():
                            continue
                        if entry.is_dir(follow_symlinks=False):
                            pending.append(entry.path)
                        elif entry.is_file(follow_symlinks=False):
                            total += entry.stat(follow_symlinks=False).st_size
                    except OSError:
                        errors += 1
        except OSError:
            errors += 1
    return total, errors

class Diagnostic(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("32SOSAYON - Diagnostico Debian")
        self.geometry("810x550")
        self.report = ""
        frame = ttk.Frame(self, padding=15)
        frame.pack(fill="both", expand=True)
        ttk.Label(frame, text="Almacenamiento: solo diagnostico", font=("Sans", 16, "bold")).pack(anchor="w")
        ttk.Label(frame, text="Sin borrado, red, sudo ni consultas a Ollama.").pack(anchor="w")
        row = ttk.Frame(frame)
        row.pack(fill="x", pady=10)
        self.run_button = ttk.Button(row, text="Analizar", command=self.start)
        self.run_button.pack(side="left")
        self.save_button = ttk.Button(row, text="Guardar TXT", state="disabled", command=self.save)
        self.save_button.pack(side="left", padx=8)
        self.status = ttk.Label(row, text="Listo")
        self.status.pack(side="left")
        self.output = tk.Text(frame, wrap="word", font=("Monospace", 10))
        self.output.pack(fill="both", expand=True)

    def start(self):
        self.run_button.config(state="disabled")
        self.save_button.config(state="disabled")
        self.status.config(text="Analizando...")
        threading.Thread(target=self.scan, daemon=True).start()

    def scan(self):
        try:
            usage = shutil.disk_usage(HOME)
            lines = [
                "32SOSAYON - Diagnostico local",
                "Fecha: " + datetime.now().astimezone().isoformat(timespec="seconds"),
                "Ruta de usuario: [omitida]",
                "Total: " + human(usage.total),
                "Usado: " + human(usage.used),
                "Libre: " + human(usage.free),
                "",
                "Carpetas (algunas cifras se solapan):",
            ]
            for name, relative in TARGETS:
                size, errors = measure(HOME / relative)
                lines.append(name + ": " + (human(size) if size is not None else "No disponible") +
                             (f" | errores de acceso: {errors}" if errors else ""))
            lines += ["", "No se ejecuto ollama list ni se inicio ningun servicio.",
                      "No se borraron, movieron ni modificaron archivos.",
                      "No se enviaron datos a Internet."]
            report = "\n".join(lines) + "\n"
            self.after(0, lambda: self.finish(report))
        except Exception as exc:
            self.after(0, lambda: self.failure(str(exc)))

    def finish(self, report):
        self.report = report
        self.output.delete("1.0", "end")
        self.output.insert("1.0", report)
        self.run_button.config(state="normal")
        self.save_button.config(state="normal")
        self.status.config(text="Completado")

    def failure(self, error):
        self.run_button.config(state="normal")
        self.status.config(text="Error")
        messagebox.showerror("Diagnostico", error)

    def save(self):
        path = filedialog.asksaveasfilename(defaultextension=".txt",
                                           initialfile="diagnostico-32sosayon.txt")
        if path:
            try:
                Path(path).write_text(self.report, encoding="utf-8")
            except OSError as exc:
                messagebox.showerror("Error", str(exc))

if __name__ == "__main__":
    Diagnostic().mainloop()
