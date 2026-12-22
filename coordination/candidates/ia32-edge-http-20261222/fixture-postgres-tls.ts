import postgres from "npm:postgres@3.4.7";
import { validateDsn, createAdapters } from "./edge-adapters.mjs";
const dir = Deno.env.get("IA32_TLS_FIXTURE_DIR");
if (!dir) throw new Error("fixture directory required");
const ca = Deno.readTextFileSync(`${dir}/ca.crt`);
const badCa = Deno.readTextFileSync(`${dir}/bad-ca.crt`);
const ref = "abcdefghijklmnopqrst";
const opRole = "ia32_edge_operator";
const workerRole = "ia32_edge_worker";
const opDsn = `postgresql://${opRole}.${ref}:fixture-placeholder@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`;
const workerDsn = `postgresql://${workerRole}.${ref}:fixture-placeholder@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`;
const actorOp = "00000000-0000-4000-8000-000000000001";
const actorWorker = "00000000-0000-4000-8000-000000000002";
function assert(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(label); }
const opened: ReturnType<typeof postgres>[] = [];
type Role = typeof opRole | typeof workerRole;
type TLS = false | { ca: string; rejectUnauthorized: true };
function local(role: Role, host = "ia32-good.test", ssl: TLS = { ca, rejectUnauthorized: true }) {
  // Deliberately fixture-only. The real adapter validates its production-form DSN before this injected transport maps to the isolated loopback service.
  assert(host === "ia32-good.test" || host === "ia32-wrong.test", "unexpected fixture host");
  const password = role === opRole ? "fixture-operator-local" : "fixture-worker-local";
  const sql = postgres({ host, port: 54329, database: "fixture", username: role, password,
    max: 1, prepare: false, ssl, connect_timeout: 5, idle_timeout: 20, debug: false });
  opened.push(sql);
  return sql;
}
async function expectDenied(action: () => Promise<unknown>, pattern: RegExp, label: string) {
  try { await action(); } catch (e) {
    const value = e as { code?: unknown; message?: unknown };
    const observed = String(value?.code ?? "") + " " + String(value?.message ?? e);
    assert(pattern.test(observed), label + " failed for an unverified reason");
    console.log(label + " rejected"); return;
  }
  throw new Error(label + " unexpectedly succeeded");
}
try {
  let localRejected = false;
  try { validateDsn(`postgresql://${opRole}:fixture-local@ia32-good.test:54329/postgres`, ref, opRole); }
  catch { localRejected = true; }
  assert(localRejected, "production validateDsn accepted local host");
  assert(validateDsn(opDsn, ref, opRole) === opDsn, "production-form DSN rejected");
  const directOp = local(opRole), directWorker = local(workerRole);
  for (const [sql, role] of [[directOp, opRole], [directWorker, workerRole]] as const) {
    const result = await sql.unsafe("SELECT current_user AS role, ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()");
    assert(result.length === 1 && result[0].role === role && result[0].ssl === true, "role/TLS identity mismatch");
  }
  console.log("Both dedicated database roles negotiated verified TLS");
  const fixtureConfig = { url: `https://${ref}.supabase.co`, operatorDsn: opDsn, workerDsn };
  const authClient = { auth: { getUser: async () => { throw new Error("not an Auth fixture"); }, getClaims: async () => { throw new Error("not an Auth fixture"); } } };
  const db = createAdapters(fixtureConfig, (dsn: string, settings: Record<string, unknown>) => {
    assert(settings.max === 1 && settings.prepare === false && settings.debug === false, "adapter options changed");
    const ssl = settings.ssl as { rejectUnauthorized?: boolean } | undefined;
    assert(ssl?.rejectUnauthorized === true, "adapter TLS verification disabled");
    if (dsn === opDsn) return local(opRole);
    if (dsn === workerDsn) return local(workerRole);
    throw new Error("unexpected fixture DSN");
  }, authClient);
  const job = "tlsfixture01";
  assert(await db.operator.submit(actorOp, job, "verify_assets") === "queued", "operator submit");
  const lease = await db.worker.claim(actorWorker);
  assert(lease && typeof lease === "object" && lease.id === job && lease.token, "worker claim");
  assert(await db.worker.finish(actorWorker, job, lease.token, true) === "completed", "completion");
  assert(await db.operator.state(actorOp, job) === "passed", "read status");
  console.log("Actual adapter operator/worker SQL completed over TLS");
  await expectDenied(async () => { await directOp.unsafe("SELECT id FROM ia32_private.jobs"); }, /42501|permission denied/i, "operator direct read");
  await expectDenied(async () => { await directWorker.unsafe("SELECT ia32_private.submit_job($1::uuid,$2::text,$3::text)", [actorWorker, "tlsfixture02", "verify_assets"]); }, /42501|permission denied/i, "worker operator function");
  const wrongHost = local(opRole, "ia32-wrong.test");
  await expectDenied(async () => { await wrongHost.unsafe("SELECT 1"); }, /hostname|notvalidforname|altname|name mismatch|not valid for|does not match/i, "incorrect TLS hostname");
  const wrongCA = local(opRole, "ia32-good.test", { ca: badCa, rejectUnauthorized: true });
  await expectDenied(async () => { await wrongCA.unsafe("SELECT 1"); }, /unknownissuer|issuer|certificate|unable.to.verify|self.signed/i, "untrusted TLS CA");
  const plain = local(opRole, "ia32-good.test", false);
  await expectDenied(async () => { await plain.unsafe("SELECT 1"); }, /28000|pg_hba|no encryption|reject/i, "insecure transport");
  console.log("Production DSN validation unchanged; all TLS fixture checks passed");
} finally {
  await Promise.allSettled(opened.map(sql => sql.end({ timeout: 1 })));
}
