// Traslado cartográfico acotado a la cobertura existente; sin geolocalización del usuario.
export function planearViaje32({origen,destino,medio}){
 const norm=p=>{if(!p||typeof p.lat!=="number"||typeof p.lon!=="number"||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>84||Math.abs(p.lon)>180)throw Error("coordenadas fuera de cobertura del motor");return {lat:p.lat,lon:(p.lon+540)%360-180}};
 const a=norm(origen),b=norm(destino),rad=Math.PI/180,dLat=(b.lat-a.lat)*rad,dLon=(b.lon-a.lon)*rad;
 const h=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon/2)**2,km=6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
 if(!["taxi","helicoptero","avion"].includes(medio))throw Error("medio desconocido");
 const limite={taxi:120,helicoptero:600,avion:20040}[medio];
 if(km>limite)return {estado:"fuera_de_alcance",distanciaKm:km,sugerencia:km<=600?"helicoptero":"avion"};
 const z=14,n=2**z,phi=b.lat*rad,x=(Math.floor((b.lon+180)/360*n)+n)%n,y=Math.max(0,Math.min(n-1,Math.floor((1-Math.asinh(Math.tan(phi))/Math.PI)/2*n)));
 return {estado:"viaje_planificado",medio,origen:a,destino:b,distanciaKm:km,sector:{z,x,y},tipoDistancia:"geodésica aproximada; no ruta ni viaje real",simulacionTransporte:false};
}
