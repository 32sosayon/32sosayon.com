// Datos de riesgo natural, no perfiles ni alertas policiales. Fuente: USGS GeoJSON oficial.
export function normalizarUSGS32(feed,ahora){
 const MAX=5000,esN=x=>typeof x==="number"&&Number.isFinite(x),esT=x=>Number.isSafeInteger(x)&&x>0;
 if(!esT(ahora)||!feed||feed.type!=="FeatureCollection"||!esT(feed.metadata?.generated)||feed.metadata.generated>ahora+300000||!Array.isArray(feed.features)||feed.features.length>MAX)throw Error("Boletín inválido");
 const map=new Map();let rechazados=0;
 for(const f of feed.features){
  const p=f?.properties,c=f?.geometry?.coordinates;
  if(f?.type!=="Feature"||p?.type!=="earthquake"||typeof f.id!=="string"||!/^[a-zA-Z0-9_-]{1,64}$/.test(f.id)||f.geometry?.type!=="Point"||!Array.isArray(c)||c.length!==3||!c.every(esN)||Math.abs(c[0])>180||Math.abs(c[1])>90||c[2]<-10||c[2]>800||!esN(p.mag)||p.mag< -3||p.mag>10.5||!esT(p.time)||!esT(p.updated)||p.updated<p.time||p.time>ahora+300000||p.updated>ahora+300000||!["automatic","reviewed"].includes(p.status)){rechazados++;continue}
  const id="usgs:"+f.id,e={id,tipo:"sismo",fuente:"USGS",url:"https://earthquake.usgs.gov/earthquakes/eventpage/"+f.id,ocurrido:p.time,actualizado:p.updated,lon:c[0],lat:c[1],profundidadKm:c[2],magnitud:p.mag,intensidadReportada:esN(p.mmi)&&p.mmi>=1&&p.mmi<=12?p.mmi:null,revisado:p.status==="reviewed",observacion:"datos sísmicos; daños no inferidos",visualizacion:"reconstruccion_basada_en_datos"};
  if(!map.has(id)||map.get(id).actualizado<e.actualizado)map.set(id,e);
 }
 return {version:1,fuente:"USGS",generado:feed.metadata.generated,consultado:ahora,estado:ahora-feed.metadata.generated<=300000?"vigente":"desactualizado",eventos:[...map.values()].sort((a,b)=>b.ocurrido-a.ocurrido),rechazados};
}
export function combinarSismos32(previo,nuevo,ahora){
 if(!Number.isSafeInteger(ahora)||ahora<=0)throw Error("reloj inválido");
 // Solo snapshots normalizados por el adaptador de confianza. Conservar la última copia si falla la fuente.
 const ambos=[previo,nuevo].filter(x=>x?.version===1&&x.fuente==="USGS"&&Array.isArray(x.eventos)&&x.eventos.length<=5000&&Number.isSafeInteger(x.generado)&&x.generado<=ahora+300000);
 const mapa=new Map(),corte=ahora-7*86400000;
 for(const b of ambos)for(const e of b.eventos)if(e?.tipo==="sismo"&&e.fuente==="USGS"&&Number.isSafeInteger(e.ocurrido)&&e.ocurrido>=corte&&Number.isSafeInteger(e.actualizado)&&typeof e.id==="string"&&(!mapa.has(e.id)||mapa.get(e.id).actualizado<e.actualizado))mapa.set(e.id,e);
 const generado=ambos.reduce((max,x)=>Math.max(max,x.generado),0),eventos=[...mapa.values()].sort((a,b)=>b.ocurrido-a.ocurrido).slice(0,5000);
 return {version:1,fuente:"USGS",generado,consultado:ahora,estado:!nuevo?"sin_conexion":ahora-generado<=300000?"vigente":"desactualizado",eventos,indicacion:"No es un servicio de emergencia. No inferir daño real sin evidencia independiente."};
}
