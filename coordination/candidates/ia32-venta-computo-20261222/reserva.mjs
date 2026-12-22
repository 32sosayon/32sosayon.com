const idOK = /^[A-Za-z0-9_-]{8,64}$/;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function crearTiendaSimulada({
  capacidadPropiaVerificada=0, precioCLP=250, maximoPorReserva=12,
  vigenciaMs=300000, reloj=Date.now
}={}){
  if(!integer(capacidadPropiaVerificada,0,10000)||!integer(precioCLP,1,1000000)||
     !integer(maximoPorReserva,1,1000)||!integer(vigenciaMs,1,3600000))throw new RangeError('Configuración inválida');
  const reservas=new Map();
  let ocupadas=0;
  const resultado=(code,data)=>({code, ...data});
  function expirar(now){
    for(const r of reservas.values()){
      if(r.vence<=now && ['reservada','validada_en_simulacion'].includes(r.estado)){
        ocupadas-=r.unidades;r.estado='expirada';
      }
    }
  }
  function cotizar(unidades){
    if(!integer(unidades,1,maximoPorReserva))return resultado(400,{error:'unidades_invalidas'});
    return resultado(200,{moneda:'CLP',unidad:'hora de cómputo propio',unidades,precioCLP,totalCLP:unidades*precioCLP,maximoPorReserva,simulacion:true});
  }
  function solicitar(id,unidades){
    const now=reloj();expirar(now);
    if(typeof id!=='string'||!idOK.test(id))return resultado(400,{error:'id_invalido'});
    const cotizacion=cotizar(unidades);
    if(cotizacion.code!==200)return cotizacion;
    const previa=reservas.get(id);
    if(previa)return previa.unidades===unidades?resultado(200,{reserva:{...previa}}):resultado(409,{error:'conflicto_idempotencia'});
    if(unidades>capacidadPropiaVerificada-ocupadas)return resultado(409,{error:'sin_capacidad'});
    if(reservas.size>=10000)return resultado(503,{error:'registro_lleno'});
    const reserva={id,unidades,totalCLP:cotizacion.totalCLP,moneda:'CLP',estado:'reservada',vence:now+vigenciaMs,simulacion:true};
    ocupadas+=unidades;reservas.set(id,reserva);
    return resultado(201,{reserva:{...reserva}});
  }
  function consultar(id){
    expirar(reloj());const r=reservas.get(id);return r?resultado(200,{reserva:{...r}}):resultado(404,{error:'no_encontrada'});
  }
  function simularPago(id){
    expirar(reloj());const r=reservas.get(id);
    if(!r)return resultado(404,{error:'no_encontrada'});
    if(r.estado==='reservada')r.estado='validada_en_simulacion';
    if(r.estado!=='validada_en_simulacion')return resultado(409,{error:'reserva_no_activa'});
    return resultado(200,{reserva:{...r},cobradoCLP:0});
  }
  function cancelar(id){
    expirar(reloj());const r=reservas.get(id);
    if(!r)return resultado(404,{error:'no_encontrada'});
    if(['reservada','validada_en_simulacion'].includes(r.estado)){ocupadas-=r.unidades;r.estado='cancelada';}
    return resultado(200,{reserva:{...r},cobradoCLP:0});
  }
  return Object.freeze({cotizar,solicitar,consultar,simularPago,cancelar});
}
