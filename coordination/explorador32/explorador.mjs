// QA only. Sampling, not proof of world coverage. Never changes game state.
import {planner,config,pisos} from './continuidad.mjs';
import fs from 'node:fs';import {pathToFileURL} from 'node:url';
const card=[[1,0],[-1,0],[0,1],[0,-1]],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function explore(floor,boxes,auto,spawn,{step=.75,radio=.38,budget=12,maxGrid=50000,doors=[]}={}){
 if(!Number.isFinite(step)||step<.25||!Number.isInteger(budget)||budget<0||budget>40)throw Error('bad QA budget');
 const nav=planner(floor,boxes,auto,{radio,step:.25}),b=nav.bounds;
 const nx=1+Math.floor((b.hiX-b.loX)/step),nz=1+Math.floor((b.hiZ-b.loZ)/step);
 if(nx*nz>maxGrid)throw Error('sampling grid exceeds budget; subdivide into districts');
 const nodes=[],by=new Map();let missingFloor=0,blocked=0,seamNodes=0;
 const key=(x,z)=>z*nx+x;
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
  const p=[b.loX+step*x,b.loZ+step*z];
  if(!nav.suelo(...p)&&!nav.seam(...p)){missingFloor++;continue;}
  if(!nav.libre(...p)){blocked++;continue;}
  if(!nav.suelo(...p))seamNodes++;
  const n={id:nodes.length,x,z,p,neighbors:[],component:-1};nodes.push(n);by.set(key(x,z),n);
 }
 let links=0;
 for(const n of nodes)for(const [dx,dz] of [[1,0],[0,1]]){
   const x=n.x+dx,z=n.z+dz;if(x>=nx||z>=nz)continue;
   const m=by.get(key(x,z));if(m&&nav.rect(n.p,m.p)){n.neighbors.push(m.id);m.neighbors.push(n.id);links++}
 }
 const components=[];
 for(const n of nodes)if(n.component<0){let q=[n.id],ci=components.length;n.component=ci;for(let i=0;i<q.length;i++)for(const k of nodes[q[i]].neighbors)if(nodes[k].component<0){nodes[k].component=ci;q.push(k)}
  components.push({id:ci,points:q.length,representative:n.p,nodeIds:q});
 }
 // Spawn nearest sample requires actual supported segment, not merely Euclidean proximity.
 const start=nodes.filter(n=>dist(n.p,spawn)<=step*1.75&&nav.rect(spawn,n.p)).sort((a,b)=>dist(a.p,spawn)-dist(b.p,spawn)||a.id-b.id)[0];
 const reach=start===undefined?[]:components[start.component].nodeIds.map(k=>nodes[k]);
 // Collect sampled open-space boundaries where controller could step beyond support; no deliberate falls.
 const edges=[],leaves=[];
 for(const n of reach){
   if(n.neighbors.length<=1)leaves.push(n);
   for(const [dx,dz] of card){
    const q=[n.p[0]+dx*step,n.p[1]+dz*step];
    if(!nav.suelo(...q)&&!nav.seam(...q))edges.push({node:n.id,p:n.p,outside:q});
   }
 }
 const prioritised=[];function add(n,label){if(n&&!prioritised.some(v=>v.node.id===n.id))prioritised.push({node:n,label})}
 // At most one representative per 8m boundary bucket, plus degree-one cells first.
 const seen=new Set();for(const n of leaves){const k=Math.floor(n.p[0]/8)+','+Math.floor(n.p[1]/8);if(!seen.has(k)){seen.add(k);add(n,'sampled-dead-end')}}
 const seenEdges=new Set();for(const e of edges){const k=Math.floor(e.p[0]/8)+','+Math.floor(e.p[1]/8);if(!seenEdges.has(k)){seenEdges.add(k);add(nodes[e.node],'floor-edge')}}
 // Greedy farthest point coverage: prioritize risk types, then sample remaining far regions.
 const targets=[];let current=spawn;
 for(let i=0;i<budget&&reach.length;i++){
  const pool=prioritised.filter(t=>!targets.some(v=>v.node===t.node.id)&&!targets.some(v=>dist(v.target,t.node.p)<step));
  const choices=pool.length?pool:reach.filter(n=>!targets.some(t=>t.node===n.id)).map(node=>({node,label:'coverage'}));
  if(!choices.length)break;
  const score=t=>Math.min(dist(t.node.p,spawn),...targets.map(a=>dist(t.node.p,a.target)));
  choices.sort((a,b)=>score(b)-score(a)||a.node.id-b.node.id);let chosen=null;
  for(const t of choices.slice(0,24)){const route=nav.route(current,t.node.p,.18);if(!route)continue;const end=route.puntos.at(-1),returnRoute=nav.route(end,spawn,.22);if(!returnRoute)continue;chosen={node:t.node.id,label:t.label,target:t.node.p,route,returnRoute};break}
  if(!chosen)break;targets.push(chosen);current=chosen.route.puntos.at(-1);
 }
 const doorChecks=doors.map(d=>{const centre=[d.p[0]+d.w/2,d.p[1]],approaches=[-1,1].map(side=>({side,point:[centre[0],centre[1]+side*.65]})).map(a=>({...a,reachable:!!nav.route(spawn,a.point,.26)}));return{centre,approaches,assessment:approaches.some(a=>a.reachable)?'sampled approach exists':'no sampled approach; inspect actual E interaction'}});
 const reachableCount=reach.length;
 return {scope:'static sampled walkable floor+boxes; no runtime traversal yet',step,radio,bounds:b,grid:nx*nz,walkableNodes:nodes.length,missingFloor,blocked,seamNodes,links,reachableNodes:reachableCount,disconnectedNodes:nodes.length-reachableCount,start:start?.p??null,components:components.map(({nodeIds,...c})=>({...c,reachable:c.id===start?.component})),deadEndSamples:leaves.map(n=>n.p),floorEdgeSamples:edges.length,doorChecks,routes:targets,finalReturn:targets.at(-1)?.returnRoute??null};
}
export function audit(id,folder,game){
 const c=config(id,folder,game),f=pisos(JSON.parse(fs.readFileSync(folder+'/mundo.json','utf8')),fs.readFileSync(folder+'/mundo.bin')),doors=c.cosas.filter(x=>x.t==='puerta');
 const closed=[...c.cajas,...doors.map(d=>[d.p[0],d.p[1]-.1,d.p[0]+d.w,d.p[1]+.1])],p=(c.lugares[c.parte]||Object.values(c.lugares).find(l=>!l.auto)).j;
 return {id,...explore(f,closed,c.cpos,[p[0],p[1]],{doors}),doorsOpen:doors.length?explore(f,c.cajas,c.cpos,[p[0],p[1]],{doors,budget:0}).components:null};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [id,folder,game]=process.argv.slice(2);console.log(JSON.stringify(audit(id,folder,fs.readFileSync(game,'utf8')),null,2))}
