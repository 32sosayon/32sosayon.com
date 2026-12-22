// Synthetic contact/pose contract. For caller-provided project-owned rigs only.
const SIDES=['L','R'];
const v3=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
const meters=x=>typeof x==='number'&&Number.isFinite(x);
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const node=s=>typeof s==='string'&&/^[A-Za-z0-9_.-]{1,48}$/.test(s);
export function makeChannels(bindings){
 if(!bindings||typeof bindings!=='object')throw new TypeError('missing owned rig bindings');
 const seen=new Set(),out={};
 for(const side of SIDES){
  const src=bindings[side],dst={};
  for(const role of ['wrist','finger0','finger1','finger2','ankle','ball','toe']){
   const id=src?.[role];
   if(!node(id)||seen.has(id))throw new TypeError('invalid or duplicate node mapping');
   seen.add(id);dst[role]=id;
  }
  out[side]=Object.freeze(dst);
 }
 return Object.freeze(out);
}
export function poseSettings({previous='far',distance,projectedPx,reducedMotion=false}){
 if(!['close','far'].includes(previous)||!meters(distance)||distance<0||!meters(projectedPx)||projectedPx<0)throw new RangeError('invalid view metrics');
 // Hysteresis to avoid switching rig/detail on every camera oscillation.
 const close=reducedMotion!==true&&(previous==='close'?distance<=2.5&&projectedPx>=64:distance<=2&&projectedPx>=96);
 return close?{mode:'close',evaluateOnPose:true,maxPoseHz:20,detail:'authored_normal_optional'}:
 {mode:'far',evaluateOnPose:false,maxPoseHz:0,detail:'baked_only'};
}
export function inspectContact(points,planeY,{tolerance=0.005}={}){
 if(!Array.isArray(points)||points.length<1||points.length>32||!points.every(v3)||!meters(planeY)||
     !meters(tolerance)||tolerance<0||tolerance>.05)throw new RangeError('invalid Y-up contact samples');
 const offset=Math.min(...points.map(p=>p[1]))-planeY;
 return {offsetMeters:offset,state:offset < -tolerance?'penetrating':offset>tolerance?'gap':'near'};
}
export function verifyBoneLengths(neutral,posed,tolerance=0.001){
 if(!Array.isArray(neutral)||!Array.isArray(posed)||neutral.length!==posed.length||
     neutral.length<2||neutral.length>16||!neutral.every(v3)||!posed.every(v3)||!meters(tolerance)||tolerance<0||tolerance>.05)throw new RangeError('invalid limb chain');
 for(let i=1;i<neutral.length;i++){
   const ref=length(neutral[i],neutral[i-1]);const current=length(posed[i],posed[i-1]);
   if(!Number.isFinite(ref)||ref<1e-5||!Number.isFinite(current)||Math.abs(ref-current)>tolerance)return false;
 }
 return true;
}
