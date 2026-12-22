/* IA32: panel local. El transporte autenticado es responsabilidad del puente.
 * Este módulo nunca contacta la red, ejecuta comandos ni declara una cuota por ACK.
 * El servidor debe autorizar la sesión, comprobar boot_id/seq/request_id y lease.
 */
const SCHEMA = 'ia32.resource.v1';
const ORDER = 'ia32.resource.request.v1';
const FRESH_MS = 15000, FUTURE_MS = 1000, TURBO_MS = 300000;
const FIELDS = [
  'schema','boot_id','seq','observed_at_ms','cpu_pct','mem_available_bytes',
  'mem_total_bytes','disk_available_bytes','load_per_cpu','unity_active',
  'mode','quota_pct','desired_quota_pct','turbo_expires_at_ms','turbo_allowed',
  'last_request_id'
];
const QUOTAS = {protected:25,normal:40,turbo:80};
const integer = x => Number.isSafeInteger(x) && x >= 0;
const ident = x => typeof x === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(x);
const nullable = (x, predicate) => x === null || predicate(x);
const number = (x, max) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max;
const quota = x => x === 25 || x === 40 || x === 80;
const plain = x => x !== null && typeof x === 'object' &&
  (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);

export function validateResourceSnapshot(x, t) {
  if (!plain(x) || !integer(t) || Object.keys(x).length !== FIELDS.length ||
      !FIELDS.every(k => Object.prototype.hasOwnProperty.call(x,k))) return null;
  if (x.schema !== SCHEMA || !ident(x.boot_id) || !integer(x.seq) ||
      !integer(x.observed_at_ms) || x.observed_at_ms > t + FUTURE_MS ||
      t - x.observed_at_ms > FRESH_MS ||
      !nullable(x.cpu_pct,v=>number(v,100)) ||
      !nullable(x.mem_available_bytes,integer) ||
      !nullable(x.mem_total_bytes,v=>integer(v)&&v>0) ||
      !nullable(x.disk_available_bytes,integer) ||
      !nullable(x.load_per_cpu,v=>number(v,100000)) ||
      !nullable(x.unity_active,v=>typeof v==='boolean') ||
      !nullable(x.mode,v=>typeof v==='string' && Object.prototype.hasOwnProperty.call(QUOTAS,v)) ||
      !nullable(x.quota_pct,quota) || !quota(x.desired_quota_pct) ||
      typeof x.turbo_allowed !== 'boolean' ||
      !nullable(x.last_request_id,ident)) return null;
  if (x.mem_available_bytes!==null && x.mem_total_bytes!==null &&
      x.mem_available_bytes>x.mem_total_bytes) return null;
  if ((x.mode===null)!==(x.quota_pct===null)) return null;
  if (x.mode!==null && QUOTAS[x.mode]!==x.quota_pct) return null;
  if (x.mode==='turbo') {
    if (!integer(x.turbo_expires_at_ms) ||
        x.turbo_expires_at_ms>x.observed_at_ms+TURBO_MS) return null;
  } else if (x.turbo_expires_at_ms!==null) return null;
  return Object.freeze({...x});
}

export function createResourceController({
  now=()=>Date.now(),
  makeId=()=>globalThis.crypto.randomUUID()
}={}) {
  let transport=null, boot=null, high=-1, snapshot=null, receivedAt=0;
  let pending=null, requestError=false, lastTime=-1;
  function time() {
    const t=now();
    if (!integer(t) || t<lastTime) { snapshot=null; return null; }
    lastTime=t; return t;
  }
  function connect(session) {
    // Invocar únicamente desde el adaptador que verifica la sesión autenticada.
    if (!plain(session) || session.authenticated!==true ||
        !ident(session.boot_id) || typeof session.send!=='function')
      throw new TypeError('Sesión autenticada inválida');
    if (boot!==session.boot_id) { boot=session.boot_id; high=-1; pending=null; requestError=false; }
    transport=session.send; snapshot=null; receivedAt=0;
  }
  function disconnect() {
    transport=null; snapshot=null; receivedAt=0;
    // Si fue incierto, no olvidamos una petición en el mismo arranque.
  }
  function receive(value) {
    const t=time();
    if (!transport || t===null) return false;
    const s=validateResourceSnapshot(value,t);
    if (!s || s.boot_id!==boot) { snapshot=null; return false; }
    if (s.seq<=high) return false;
    high=s.seq; snapshot=s; receivedAt=t;
    if (pending && s.seq>pending.seq && s.last_request_id===pending.id) {
      pending=null; requestError=false;
    }
    return true;
  }
  function state() {
    const t=time();
    const fresh=!!transport && t!==null && snapshot!==null &&
      t>=receivedAt && t-receivedAt<=FRESH_MS &&
      t-snapshot.observed_at_ms<=FRESH_MS &&
      snapshot.observed_at_ms<=t+FUTURE_MS;
    const s=fresh?snapshot:null;
    const timeout=!!pending && t!==null && t-pending.startedAt>FRESH_MS;
    const expired=!!s && s.mode==='turbo' && s.turbo_expires_at_ms<=t;
    const overrideNormal=!!s && timeout && s.seq>pending.seq;
    const metricsKnown=!!s && [
      s.cpu_pct,s.mem_available_bytes,s.mem_total_bytes,
      s.disk_available_bytes,s.load_per_cpu,s.unity_active
    ].every(v=>v!==null);
    // El permiso final es del agente. La UI añade frenos, jamás lo amplía.
    const canTurbo=!!s && !pending && !expired && s.mode!==null &&
      s.mode!=='turbo' && metricsKnown && s.turbo_allowed &&
      !s.unity_active && s.cpu_pct<80 && s.load_per_cpu<1;
    const canNormal=!!s && (!pending || overrideNormal) &&
      (s.mode==='turbo' || s.desired_quota_pct===80 || pending!==null);
    return {
      connected:!!transport, fresh, snapshot:s,
      effectiveMode:expired?null:s?.mode??null,
      expired, remainingSeconds:s?.mode==='turbo'&&!expired?
        Math.ceil((s.turbo_expires_at_ms-t)/1000):0,
      pending:!!pending, timeout, requestError, canTurbo, canNormal
    };
  }
  function request(mode) {
    const st=state();
    if ((mode==='turbo'&&!st.canTurbo)||(mode==='normal'&&!st.canNormal)||
        (mode!=='normal'&&mode!=='turbo')) return false;
    let id;
    try { id=makeId(); } catch { return false; }
    if (!ident(id) || id===pending?.id) return false;
    const s=st.snapshot;
    const msg=Object.freeze({
      schema:ORDER, boot_id:s.boot_id, seq:s.seq, request_id:id,
      mode, ttl_s:mode==='turbo'?300:0
    });
    pending={id,seq:s.seq,startedAt:lastTime};
    requestError=false;
    // ACK de transporte no altera métricas ni modo. Solo nueva lectura verificada.
    const fail=()=>{if (pending?.id===id) requestError=true;};
    try { Promise.resolve(transport(msg)).catch(fail); } catch { fail(); }
    return true;
  }
  return Object.freeze({connect,disconnect,receive,state,request});
}

export function mountResourcePanel(root,controller) {
  const d=root.ownerDocument;
  const panel=d.createElement('section');
  panel.setAttribute('aria-label','Recursos IA 32');
  const title=d.createElement('h2'); title.textContent='Recursos IA 32';
  const label=d.createElement('p'); label.setAttribute('role','status');
  const detail=d.createElement('p');
  const quotaInfo=d.createElement('p');
  const turbo=d.createElement('button'); turbo.type='button'; turbo.textContent='Solicitar turbo · 5 min';
  const normal=d.createElement('button'); normal.type='button'; normal.textContent='Restaurar normal';
  panel.append(title,label,detail,quotaInfo,turbo,normal); root.append(panel);
  const fmt=(v,unit='')=>v===null?'—':v.toFixed(1)+unit;
  const gb=v=>v===null?'—':(v/1073741824).toFixed(1)+' GiB';
  let lastLabel='';
  function render() {
    const st=controller.state(), s=st.snapshot;
    const msg=!st.connected?'Desconectado':!st.fresh?'Sin telemetría reciente':
      st.expired?'Turbo vencido; falta verificar cuota':
      st.pending?(st.timeout?'Solicitud sin confirmar; no se reenvía':
        st.requestError?'Transporte incierto; esperando telemetría':'Esperando confirmación del agente'):
      'Modo verificado: '+({protected:'protegido',normal:'normal',turbo:'turbo'}[st.effectiveMode]??'desconocido');
    if (lastLabel!==msg) { label.textContent=msg; lastLabel=msg; }
    detail.textContent=s?
      'CPU '+fmt(s.cpu_pct,'%')+' | RAM libre '+gb(s.mem_available_bytes)+
      ' / '+gb(s.mem_total_bytes)+' | Disco libre '+gb(s.disk_available_bytes)+
      ' | Carga/núcleo '+fmt(s.load_per_cpu)+' | Unity '+
      (s.unity_active===null?'—':s.unity_active?'activo':'no detectado'):
      'CPU — | RAM — | Disco — | Carga — | Unity —';
    quotaInfo.textContent=s?'Cuota verificada: '+(s.quota_pct??'—')+
      '% de un núcleo. Objetivo: '+s.desired_quota_pct+'%. '+
      (st.remainingSeconds?'Turbo restante: '+st.remainingSeconds+' s. ':'')+
      (!s.turbo_allowed?'Turbo no autorizado por el agente.':''):'Sin cuota confirmada.';
    turbo.disabled=!st.canTurbo; normal.disabled=!st.canNormal;
  }
  turbo.addEventListener('click',()=>{controller.request('turbo');render();});
  normal.addEventListener('click',()=>{controller.request('normal');render();});
  render(); const timer=setInterval(render,1000);
  return ()=>{clearInterval(timer);panel.remove();};
}
