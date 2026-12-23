# Captura con WebKitGTK (apt) bajo Xvfb: abre una URL local, espera document.title que empiece por "listo" o "WEBGL"/"SIN", guarda PNG.
import sys, gi
gi.require_version("Gtk","3.0"); gi.require_version("WebKit2","4.1")
from gi.repository import Gtk, WebKit2, GLib
url, salida, ancho, alto = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
espera = int(sys.argv[5]) if len(sys.argv) > 5 else 120
w = Gtk.OffscreenWindow(); w.set_default_size(ancho, alto)
v = WebKit2.WebView(); s = v.get_settings()
s.set_enable_webgl(True); s.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
s.set_enable_write_console_messages_to_stdout(True)
w.add(v); w.show_all(); v.load_uri(url)
def fin(*a): Gtk.main_quit()
def guardar(view, res):
    surf = view.get_snapshot_finish(res); surf.write_to_png(salida); fin()
def mirar():
    t = v.get_title() or ""
    if t.startswith(("listo","WEBGL","SIN","error")):
        print("TITULO:", t, flush=True)
        v.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, guardar); return False
    return True
GLib.timeout_add(250, mirar); GLib.timeout_add_seconds(espera, lambda: (print("TIEMPO AGOTADO", v.get_title()), fin()))
Gtk.main()
