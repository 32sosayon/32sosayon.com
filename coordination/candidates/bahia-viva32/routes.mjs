export const ideas = ['explorar','foto','restaurar'];
export const settings = ['gold','rain','night'];
export const sites = [
 {name:'Paseo de las Mareas',x:0,z:-40,band:'costa'}, {name:'Jardín del Muelle',x:40,z:-40,band:'costa'},
 {name:'Mirador Alerce',x:-40,z:40,band:'barrio'}, {name:'Pasaje de los Faroles',x:40,z:40,band:'barrio'},
 {name:'Rompeolas Azul',x:-40,z:-40,band:'costa'}, {name:'Plaza Luciérnaga',x:0,z:40,band:'barrio'}
];
export const blank = () => ({enabled:false,weather:'gold',scores:Object.fromEntries(ideas.map(k=>[k,0]))});
export function loadProfile(s) {const p=blank();try{const o=JSON.parse(s);p.enabled=o.enabled===true;p.weather=settings.includes(o.weather)?o.weather:p.weather;for(const k of ideas)if(Number.isInteger(o.scores?.[k]))p.scores[k]=Math.min(50, Math.max(0,o.scores[k]));}catch{}return p}
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
export function generate(input, weather, profile, seed){
 const p=normalize(input.trim().slice(0,100));
 const explicit=/\b(foto\w*|camara|retrat\w*)\b/.test(p)?'foto':/\b(jardin\w*|plant\w*|restaur\w*|repar\w*)\b/.test(p)?'restaurar':/\b(explor\w*|recorr\w*|pase\w*)\b/.test(p)?'explorar':null;
 const ranked=[...ideas].sort((a,b)=>profile.scores[b]-profile.scores[a]);
 const tendency=profile.enabled&&profile.scores[ranked[0]]>0?ranked[0]:null;
 const kind=explicit??tendency??ideas[seed%ideas.length];
 const climate=/\b(lluv\w*|mojad\w*)\b/.test(p)?'rain':/\b(noche|nocturn\w*)\b/.test(p)?'night':/\b(sol|atardecer)\b/.test(p)?'gold':settings.includes(weather)?weather:'gold';
 const band=/\b(mar|costa|muelle|oceano)\b/.test(p)?'costa':/\b(barrio|plaza|farol\w*)\b/.test(p)?'barrio':null;
 const choices=sites.filter(s=>!band||s.band===band), offset=seed%choices.length;
 return {kind,climate,site:choices[offset],source:explicit?'tu petición':tendency?'tu perfil local':'una combinación nueva',recognized:!!(explicit||band||/\b(lluv\w*|mojad\w*|noche|nocturn\w*|sol|atardecer)\b/.test(p))};
}
export function record(profile,kind){if(profile.enabled&&ideas.includes(kind)) profile.scores[kind]=Math.min(50,profile.scores[kind]+1)}
