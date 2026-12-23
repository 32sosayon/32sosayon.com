// Lógica candidata 32SOSAYON: 32 aserciones VM, no 3D integrado.
// Registrar solo props decorativos propios explícitos, sin colisión esencial; ID de collider confirmado, no proximidad genérica.
// Intensidad ficticia 0..1. Al impacto cambiar material/mesh propio sin remover hitbox esencial.
// Drenar efectos una vez por frame, reutilizar destello de 160 ms; descargar por ciclo de sector. No partículas extra.
export function crearDanoProps() {
  const sectores=new Map(),fx=[];
  const okId=v=>typeof v==='string'&&/^[a-z0-9_-]{1,36}$/i.test(v);
  const desc=p=>({estado:p.vida===0?'roto':p.vida<=1?'dañado':'intacto',vida:p.vida});
  function cargar(sector,props){
    if(!okId(sector)||!Array.isArray(props)||props.length>24||sectores.has(sector)||sectores.size>=8)return false;
    const mapa=new Map();
    for(const p of props){
      if(!p||!okId(p.id)||mapa.has(p.id)||p.deco!==true||p.colisionEsencial!==false||p.clase!=='prop-escenico')return false;
      mapa.set(p.id,{vida:2});
    }
    sectores.set(sector,mapa);return true;
  }
  function impacto(sector,id,intensidad){
    const p=sectores.get(sector)?.get(id);
    if(!p||!Number.isFinite(intensidad)||intensidad<.4||intensidad>1||p.vida===0)return null;
    const antes=desc(p).estado;
    p.vida=Math.max(0,p.vida-(intensidad>=.85?2:1));
    const despues=desc(p);
    if(fx.length<4)fx.push({sector,id,estado:despues.estado,efecto:'destello-material',ms:160});
    return {...despues,antes};
  }
  function descargar(sector){
    if(!sectores.delete(sector))return false;
    for(let i=fx.length-1;i>=0;i--)if(fx[i].sector===sector)fx.splice(i,1);
    return true;
  }
  return {cargar,impacto,descargar,estado(sector,id){const p=sectores.get(sector)?.get(id);return p?desc(p):null},efectos:()=>fx.splice(0,4)};
}
