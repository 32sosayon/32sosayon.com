/** Internal, opt-in Workers AI candidate for IA32. Native binding only. */
export const MODEL = "@cf/qwen/qwen2.5-coder-32b-instruct";
export const DAILY_REQUEST_CAP = 5;
export const OUT_CAP = 24;
const MAX_BODY = 512;
const MAX_RESPONSE = 768;
const ORIGIN = "https://ia32-workers-ai.internal";
const PATH = "/synthetic/run";
const LOCK = "active-request";
const JSON_HEADERS = {"content-type":"application/json; charset=utf-8",
                      "cache-control":"no-store", "x-content-type-options":"nosniff"};

function response(body, status) {
  return new Response(JSON.stringify(body), {status, headers: JSON_HEADERS});
}

function allowed(env, now) {
  // Vars are configured by the operator, not authorizations in the request.
  return env.IA32_AI_ENABLED === "1" &&
    env.IA32_ACCOUNT_CONTROL === "workers_free_verified" &&
    typeof env.IA32_VERIFIED_UNTIL === "string" &&
    /^\d{10,13}$/.test(env.IA32_VERIFIED_UNTIL) &&
    now < Number(env.IA32_VERIFIED_UNTIL) &&
    Number(env.IA32_VERIFIED_UNTIL) <= now + 3600_000;
}
function route(req) {
  const url = new URL(req.url);
  return req.method === "POST" && url.origin === ORIGIN &&
    url.pathname === PATH && !url.search;
}
async function read(req) {
  if (req.headers.get("content-type")?.split(";", 1)[0].trim() !== "application/json") return null;
  if (!req.body) return null;
  const reader = req.body.getReader();
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BODY) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const all = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
    const text = new TextDecoder("utf-8", {fatal:true}).decode(all);
    if (text.includes("\\")) return null; // no escaped aliases for fixed keys or values
    const obj = JSON.parse(text);
    // Canonical keys only, no names or text supplied indirectly through a prompt.
    if (!obj || Object.getPrototypeOf(obj) !== Object.prototype ||
        Object.keys(obj).sort().join(",") !== "a,b,scope,template,version") return null;
    const keys = [...text.matchAll(/"([A-Za-z_]+)"\s*:/g)].map(m=>m[1]);
    if (keys.sort().join(",") !== "a,b,scope,template,version") return null;
    if (obj.version !== 1 || obj.scope !== "public_synthetic" ||
        !(obj.template === "sumar" || obj.template === "malla")) return null;
    const min = obj.template === "malla" ? 2 : -10000;
    if (![obj.a, obj.b].every(x=>Number.isInteger(x) && x >= min && x <= 10000)) return null;
    return obj;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function task(o) {
  if (o.template === "sumar") {
    return {prompt: `Suma enteros sintéticos: ${o.a} + ${o.b}. Responde solo el entero.`,
            expected:o.a+o.b};
  }
  return {prompt: `Cuadrícula sintética de ${o.a} por ${o.b} vértices completos. ¿Cuántos triángulos máximos con dos por celda? Solo el entero.`,
          expected:2*(o.a-1)*(o.b-1)};
}

async function digest(text) {
  const result = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(result)].map(x=>x.toString(16).padStart(2,"0")).join("");
}

export class Ia32AiGate {
  constructor(state, env) {
    this.storage = state.storage;
    this.env = env;
  }

  async fetch(req) {
    if (!route(req)) return response({status:"not_found", invoked:false},404);
    if (!allowed(this.env, Date.now()) || typeof this.env.AI?.run !== "function") {
      return response({status:"disabled_or_account_proof_expired", invoked:false},503);
    }
    const input = await read(req);
    if (!input) return response({status:"synthetic_schema_required", invoked:false},400);
    const now = Date.now();
    if (!allowed(this.env, now)) return response({status:"account_proof_expired",invoked:false},503);
    const day = new Date(now).toISOString().slice(0,10);
    const requestId = crypto.randomUUID();
    let reservation;
    try {
      reservation = await this.storage.transaction(async tx => {
        if (await tx.get(LOCK)) return "busy";
        const raw = await tx.get("day-count");
        const n = raw?.day === day ? raw.count : 0;
        if (!Number.isInteger(n) || n < 0 || n >= DAILY_REQUEST_CAP) return "daily_cap";
        await tx.put("day-count", {day,count:n+1});
        await tx.put(LOCK, requestId);
        return n+1;
      });
    } catch {
      return response({status:"quota_store_unavailable",invoked:false},503);
    }
    if (typeof reservation !== "number") return response({status:reservation,invoked:false},429);
    const {prompt,expected} = task(input);
    const evidence = {provider:"cloudflare-workers-ai",model:MODEL,
                      quota_class:"verified_workers_free_operator_assertion",
                      actual_cost_usd:null,cost_meter:"not_verified",
                      request_cap:DAILY_REQUEST_CAP,reservations_today:reservation,
                      requested_max_tokens:OUT_CAP,proposal_sha256:null};
    let outcome;
    try {
      if (!allowed(this.env, Date.now())) {
        outcome = response({status:"account_proof_expired",invoked:false},503);
      } else {
        // No tools, response streaming, user-selected model, URLs, tokens or credentials.
        const raw = await this.env.AI.run(MODEL, {
          messages:[{role:"user",content:prompt}], max_tokens:OUT_CAP,
          temperature:0, stream:false
        });
        const text = raw?.response;
        if (typeof text !== "string" || text.length > MAX_RESPONSE ||
            raw.tool_calls != null || raw.function_call != null) {
          outcome = response({status:"inadmissible_response",invoked:true,evidence},422);
        } else {
          evidence.proposal_sha256 = await digest(text);
          const answer = text.trim();
          const verified = /^-?(?:0|[1-9][0-9]{0,10})$/.test(answer) &&
                           Number(answer) === expected;
          outcome = verified ? response({status:"verified",invoked:true,answer:expected,evidence},200)
                             : response({status:"not_verified",invoked:true,evidence},422);
        }
      }
    } catch {
      outcome = response({status:"binding_call_failed",invoked:true,evidence},502);
    } finally {
      // Release only upon actual completion. A crash leaves a durable lock
      // rather than risking an overlapping charge; there is no automatic retry.
      try {
        await this.storage.transaction(async tx => {
          if (await tx.get(LOCK) === requestId) await tx.delete(LOCK);
        });
      } catch {
        outcome = response({status:"quota_store_unavailable",invoked:true,evidence},503);
      }
    }
    return outcome;
  }
}

export default {
  async fetch(req, env) {
    if (!route(req)) return response({status:"not_found",invoked:false},404);
    if (!allowed(env, Date.now()) || !env.IA32_GATE) {
      return response({status:"disabled_or_account_proof_expired",invoked:false},503);
    }
    try {
      const stub = env.IA32_GATE.get(env.IA32_GATE.idFromName("ia32-workers-ai-singleton-v1"));
      return await stub.fetch(req);
    } catch {
      return response({status:"gate_unavailable",invoked:false},503);
    }
  }
};
