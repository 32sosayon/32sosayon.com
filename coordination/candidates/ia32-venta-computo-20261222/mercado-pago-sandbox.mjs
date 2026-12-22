// Pure sandbox contract. No credentials, I/O, execution, or production switch.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REF=/^[A-Za-z0-9_-]{8,64}$/;
const PROVIDER=/^ORDTST[A-Za-z0-9]{8,58}$/;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const amount=s=>typeof s==='string'&&/^(?:0|[1-9][0-9]{0,17})(?:\.0{1,2})?$/.test(s)?BigInt(s.split('.')[0]):null;
const live=(r,now)=>r?.simulacion===true&&r.moneda==='CLP'&&REF.test(r.id??'')&&
  positive(r.unidades)&&positive(r.totalCLP)&&Number.isSafeInteger(r.vence)&&Number.isSafeInteger(now)&&now<r.vence&&r.estado==='reservada';

export function crearAdaptadorSoloSandbox(){
  // In-memory only; restart loses records. Never use as a payment ledger.
  const byRef=new Map(),byKey=new Map(),byProvider=new Map(),snapshots=new WeakMap();
  function preparar(r,{uuid,now}={}){
    if(!live(r,now)||typeof uuid!=='string'||!UUID.test(uuid))return {ok:false,error:'reserva_o_clave_invalida'};
    const key=uuid.toLowerCase(), prev=byRef.get(r.id);
    if((byKey.has(key)&&byKey.get(key)!==r.id)||(prev&&(prev.key!==key||prev.total!==r.totalCLP||prev.unidades!==r.unidades||prev.vence!==r.vence)))return {ok:false,error:'conflicto_idempotencia'};
    if(!prev){if(byRef.size>=10000)return {ok:false,error:'registro_lleno'};byRef.set(r.id,{key,total:r.totalCLP,unidades:r.unidades,vence:r.vence});byKey.set(key,r.id);}
    // A reviewed fragment only: payer/profile and exact provider requirements pending.
    return {ok:true,simulacion:true,enviar:false,metodo:'POST',ruta:'/v1/orders',
      encabezados:{'X-Idempotency-Key':key},
      campos:{type:'online',processing_mode:'manual',total_amount:String(r.totalCLP),external_reference:r.id}};
  }
  function vincularIdSintetico(id,provider){
    const rec=byRef.get(id);
    if(!rec||typeof provider!=='string'||!PROVIDER.test(provider)||(rec.provider&&rec.provider!==provider)||
      (byProvider.has(provider)&&byProvider.get(provider)!==id))return false;
    rec.provider=provider;byProvider.set(provider,id);return true;
  }
  // Deliberately named synthetic. Real integration must replace with authenticated GET,
  // server-controlled seller context and persisted order binding; never call from webhook body.
  function fichaGetSintetica(order){
    const tag=Object.freeze({});
    snapshots.set(tag,structuredClone(order));
    return tag;
  }
  function conciliar(r,tag,{now,monedaVendedor}={}){
    const order=snapshots.get(tag), rec=byRef.get(r?.id);
    const deny=error=>({estado:'revision',error,activarComputo:false});
    if(!order)return deny('sin_consulta_sintetica');
    if(!live(r,now))return deny('reserva_no_vigente');
    if(!rec?.provider||order.id!==rec.provider||order.external_reference!==r.id||rec.unidades!==r.unidades||rec.total!==r.totalCLP||rec.vence!==r.vence)return deny('orden_no_coincide');
    if(monedaVendedor!=='CLP'||(order.currency!==undefined&&order.currency!=='CLP'))return deny('moneda_no_verificada');
    if(order.status!=='processed'||order.status_detail!=='accredited')return deny('estado_no_acreditado');
    if(order.total_refunded_amount!==undefined&&amount(order.total_refunded_amount)!==0n)return deny('reembolso_o_dato_invalido');
    if(amount(order.total_amount)!==BigInt(r.totalCLP)||amount(order.total_paid_amount)!==BigInt(r.totalCLP))return deny('monto_no_coincide');
    if(rec.propuesta)return {estado:'propuesta_duplicada',activarComputo:false};
    rec.propuesta=true;return {estado:'propuesta_sandbox',activarComputo:false,orden:rec.provider,reserva:r.id};
  }
  return Object.freeze({preparar,vincularIdSintetico,fichaGetSintetica,conciliar});
}
