// node hornear.mjs <carpeta juego> <lugar>  ->  lugares/<lugar>.luz
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'
const d = path.resolve(process.argv[2]), n = process.argv[3], im = f => import(pathToFileURL(path.join(d, f)))
const T = await im('lib/three.module.min.js'), { crearKit32 } = await im('kit32.mjs'), L = await im(`lugares/${n}.mjs`), k = crearKit32(T); L.construir(k); L.extras?.(k)
const t = Date.now(), u = k.empaca(k.hornea({ ...L.ambiente, fino: true })); fs.writeFileSync(path.join(d, `lugares/${n}.luz`), u); console.log(n, JSON.stringify(k.cuenta()), 'bytes', u.length, 'cajas', k.cajas.length, 'ms', Date.now() - t)
