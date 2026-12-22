import {crearTiendaSimulada} from '../ia32-venta-computo-20261222/reserva.mjs';
import {crearAdaptadorSoloSandbox} from '../ia32-venta-computo-20261222/mercado-pago-sandbox.mjs';
import fs from 'node:fs';
const x=JSON.parse(fs.readFileSync(0,'utf8'));
let out;
if(x.op==='quote'){
  out=crearTiendaSimulada({precioCLP: x.price}).cotizar(x.units);
}else if(x.op==='mp'){
  const a=crearAdaptadorSoloSandbox();
  const p=a.preparar(x.reserve,{uuid:'00000000-0000-4000-8000-000000000032',now:x.now});
  if(!p.ok||p.enviar!==false||!a.vincularIdSintetico(x.reserve.id,x.providerId))throw Error('binding');
  const tag=a.fichaGetSintetica(x.fixture);
  out=a.conciliar(x.reserve,tag,{now:x.now,monedaVendedor:'CLP'});
}else throw Error('operation');
process.stdout.write(JSON.stringify(out));
