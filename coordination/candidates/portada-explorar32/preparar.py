from pathlib import Path
import hashlib, sys

EXPECTED = 'a3097bf7c91a03d8af332b6eb71bfa4d92d66599e48a15ccb1c140aea8146874'
base, patch, studio, target = map(Path, sys.argv[1:])
original = base.read_bytes()
if hashlib.sha256(original).hexdigest() != EXPECTED:
    raise SystemExit("La portada no coincide con la copia probada; se requiere revisión antes de aplicar.")
closing = b"</body></html>"
if original.count(closing) != 1 or b'id="novedad-juanita32"' not in original or b'id="explorar32"' in original:
    raise SystemExit("Estructura inesperada: no se aplicaron cambios.")
target.mkdir(parents=True, exist_ok=True)
directory = target / "jugar" / "estudio-reinos32"
directory.mkdir(parents=True, exist_ok=True)
(directory / "index.html").write_bytes(studio.read_bytes())
(target / "index.html").write_bytes(original.replace(closing, b"\n" + patch.read_bytes() + closing))
