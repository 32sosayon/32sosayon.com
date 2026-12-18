/** Opt-in local frame probe. No telemetry is transmitted or persisted. */
export const FRAME_LIMIT = 5000;
export const CAPTURE_MS = 20000;

const round = n => Math.round(n * 1000) / 1000;
export function summarize(values) {
  const sorted = values.filter(v => Number.isFinite(v) && v > 0).sort((a,b)=>a-b);
  const n=sorted.length;
  if (!n) return {n:0,avg:null,p50:null,p95:null,p99:null,max:null};
  const quantile = p => round(sorted[Math.max(0,Math.ceil(p*n)-1)]);
  return {n,avg:round(sorted.reduce((sum,v)=>sum+v,0)/n),p50:quantile(.50),p95:quantile(.95),p99:quantile(.99),max:round(sorted[n-1])};
}

export class FrameCapture {
  constructor(durationMs=CAPTURE_MS) {
    this.durationMs = durationMs;
    this.reset();
  }
  reset() {
    this.started = null;
    this.stopped = null;
    this.reason = null;
    this.prev = null;
    this.frames = [];
    this.pending = null;
    this.lastGap = null;
  }
  start(at) {
    this.reset();
    this.started = at;
  }
  get active() { return this.started !== null && this.stopped === null; }
  stop(at,reason='manual') {
    if (!this.active) return;
    this.stopped=Math.max(this.started,at);
    this.reason=reason;
    this.pending=null;
  }
  before(at, visible, playing) {
    if (!this.active) return false;
    if (!visible || !playing) {
      this.stop(at,!visible?'pestaña-oculta':'juego-no-activo');
      return false;
    }
    if (this.frames.length>=FRAME_LIMIT) {
      this.stop(at,'límite-de-muestras');
      return false;
    }
    const ago=at-this.started;
    if (!Number.isFinite(ago)||ago<0||(this.prev!==null&&at<=this.prev)) return false;
    if (ago>this.durationMs) {
      // A gap that straddles the end is tracked separately rather than silently
      // counted in percentiles for an interval that was not fully inside the run.
      this.lastGap=this.prev===null?null:round(at-this.prev);
      this.stop(at,'duración');
      return false;
    }
    this.pending={ at:round(ago), rafMs:this.prev===null?null:round(at-this.prev) };
    this.prev=at;
    return true;
  }
  after(simMs,drawCpuMs,jsMs,width,height,scale) {
    if (!this.pending || !this.active) return;
    const frame=this.pending;
    this.pending=null;
    if (![simMs,drawCpuMs,jsMs,scale].every(n=>Number.isFinite(n)&&n>=0)) return;
    this.frames.push({...frame,simMs:round(simMs),drawCpuMs:round(drawCpuMs),jsMs:round(jsMs),width,height,renderScale:round(scale)});
  }
  report() {
    const sizes=[...new Set(this.frames.map(f=>f.width+"×"+f.height))];
    const scales=this.frames.map(f=>f.renderScale);
    return {
      schema:"32sosayon.frame-probe.v1",
      mode:"local-no-network",
      reason:this.reason,
      targetMs:this.durationMs,
      observedMs:this.stopped===null?null:round(this.stopped-this.started),
      sampleCount:this.frames.length,
      resolution:sizes,
      scaleMin:scales.length?Math.min(...scales):null,
      scaleMax:scales.length?Math.max(...scales):null,
      boundaryGapMs:this.reason==="duración"?this.lastGap??null:null,
      rafMs:summarize(this.frames.map(x=>x.rafMs)),
      cpuFrameMs:summarize(this.frames.map(x=>x.jsMs)),
      cpuSimulationMs:summarize(this.frames.map(x=>x.simMs)),
      cpuDrawSubmitMs:summarize(this.frames.map(x=>x.drawCpuMs)),
      gpuMs:null,
      frames:this.frames.slice(),
    };
  }
}

export function mountFrameProbe({isPlaying}) {
  const capture=new FrameCapture();
  const box=document.createElement('section');
  box.setAttribute('aria-label','Medición local de cuadros');
  box.className='frame-probe32';
  box.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483000;max-width:min(330px,calc(100vw - 24px));padding:12px;border:1px solid #469f95;border-radius:12px;background:#061419;color:#ebfffd;font:13px system-ui;box-shadow:0 5px 22px #0009';
  const title=document.createElement('b');
  title.textContent='Medición local · 20 s';
  const msg=document.createElement('p');
  msg.setAttribute('role','status');
  msg.textContent='Entra a la escena y espera 15 s antes de grabar.';
  const begin=document.createElement('button');
  begin.type='button'; begin.textContent='Grabar';
  const save=document.createElement('button');
  save.type='button'; save.textContent='Exportar JSON'; save.disabled=true; save.style.marginLeft='6px';
  box.addEventListener('pointerdown',e=>e.stopPropagation());
  box.addEventListener('keydown',e=>e.stopPropagation());
  box.append(title,msg,begin,save);
  document.body.append(box);
  let lastSecond=-1;
  function refresh(at) {
    if (!capture.active) {
      begin.disabled=false;
      begin.textContent='Grabar';
      save.disabled=capture.frames.length===0;
      const snap=capture.report();
      const p=snap.rafMs;
      msg.textContent=p.n? `${p.n} intervalos · p50 ${p.p50} ms · p95 ${p.p95} ms · p99 ${p.p99} ms${snap.reason==='duración'?'':` · ${snap.reason}`}`:'Sin intervalos suficientes. Repite en la escena activa.';
      return;
    }
    const sec=Math.floor((at-capture.started)/1000);
    if (sec===lastSecond) return;
    lastSecond=sec;
    msg.textContent=sec<5?`Quieto · ${5-sec} s`:sec<15?`Avanza · ${15-sec} s`:`Gira cámara · ${Math.max(0,20-sec)} s`;
  }
  begin.onclick=()=>{
    if (capture.active) {
      capture.stop(performance.now());
      refresh(performance.now());
      return;
    }
    if (!isPlaying()||document.hidden) {
      msg.textContent='Primero entra al juego en una pestaña visible.';
      return;
    }
    capture.start(performance.now());
    lastSecond=-1;
    begin.textContent='Detener';
    save.disabled=true;
    refresh(performance.now());
  };
  save.onclick=()=>{
    if(capture.active||!capture.frames.length)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(capture.report(),null,2)],{type:'application/json'}));
    const a=document.createElement('a'); a.href=url; a.download='pulso32-captura-local.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&capture.active){
      const t=performance.now();capture.stop(t,'pestaña-oculta');refresh(t);
    }
  });
  return {
    before(at) {
      if (!capture.active) return false;
      const record=capture.before(at,!document.hidden,isPlaying());
      if (record||!capture.active) refresh(at);
      return record;
    },
    after(...args) {capture.after(...args);}
  };
}
