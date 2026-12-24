// Escalas educativas con fuentes; tamaños aproximados y fronteras no observadas distinguidas.
const niveles32=[
  {
    "id": "celula",
    "nombre": "Célula humana típica",
    "metros": 0.00001,
    "clase": "orden_de_magnitud",
    "detalle": "Ejemplo aproximado: las células tienen tamaños y formas muy diversos.",
    "fuente": "https://www.genome.gov/About-Genomics/Introduction-to-Genomics"
  },
  {
    "id": "nucleo",
    "nombre": "Núcleo celular",
    "metros": 0.000005,
    "clase": "orden_de_magnitud",
    "detalle": "Contiene gran parte del ADN; su tamaño depende del tipo y estado de la célula.",
    "fuente": "https://www.genome.gov/About-Genomics/Introduction-to-Genomics"
  },
  {
    "id": "adn",
    "nombre": "Doble hélice de ADN",
    "metros": 2.37e-9,
    "clase": "medida_de_referencia",
    "detalle": "Diámetro de referencia de la forma B. La visualización no es una secuencia genética real.",
    "fuente": "https://www.ncbi.nlm.nih.gov/sites/books/NBK21134/"
  },
  {
    "id": "atomo",
    "nombre": "Escala del átomo de hidrógeno",
    "metros": 5.29177210544e-11,
    "clase": "constante_fisica",
    "detalle": "Radio de Bohr de referencia: no es una frontera rígida ni el tamaño universal de los átomos.",
    "fuente": "https://physics.nist.gov/cuu/Constants/"
  },
  {
    "id": "nucleo_atomico",
    "nombre": "Escala nuclear",
    "metros": 1e-15,
    "clase": "orden_de_magnitud",
    "detalle": "El femtómetro es una escala característica de estructuras nucleares; los radios varían.",
    "fuente": "https://home.cern/science/physics/standard-model/"
  },
  {
    "id": "particulas",
    "nombre": "Quarks y electrones",
    "metros": null,
    "clase": "modelo_cuantico",
    "detalle": "Se describen como partículas elementales dentro del Modelo Estándar. No asignamos un radio medido inexistente ni una imagen de bolita literal.",
    "fuente": "https://home.cern/science/physics/standard-model/"
  },
  {
    "id": "planck",
    "nombre": "Longitud de Planck",
    "metros": 5.391247e-35,
    "clase": "escala_teorica",
    "detalle": "Constante derivada; no se ha demostrado que sea un píxel del espacio ni una barrera física que podamos atravesar.",
    "fuente": "https://physics.nist.gov/cuu/Constants/"
  },
  {
    "id": "frontera",
    "nombre": "Fronteras del conocimiento",
    "metros": null,
    "clase": "hipotesis_y_ficcion",
    "detalle": "Aquí caben experimentos mentales sobre gravedad cuántica y nuevas ideas. Una civilización extraterrestre infinitamente inteligente es ficción especulativa, no evidencia.",
    "fuente": "https://home.cern/science/physics/standard-model/"
  }
];
export function escalaActual32(indice){if(!Number.isInteger(indice)||indice<0||indice>=niveles32.length)throw Error("escala inválida");return {...niveles32[indice]}}
export function aumento32(a,b){let x=escalaActual32(a).metros,y=escalaActual32(b).metros;if(x===null||y===null)return null;return x/y}
export function probabilidadQubit32(theta){if(typeof theta!=="number"||!Number.isFinite(theta)||theta<0||theta>Math.PI)throw Error("ángulo inválido");let p0=Math.cos(theta/2)**2,p1=Math.sin(theta/2)**2;return{p0,p1,modelo:"un qubit ideal; medición en base computacional"}}
