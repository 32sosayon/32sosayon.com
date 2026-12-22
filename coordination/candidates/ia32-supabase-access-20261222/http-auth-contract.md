# IA32 Edge HTTP authentication contract — candidate / NOT deployed

Validated PostgreSQL repository layer: see workflow run 51118561300. The following is a transport contract; JWT, HTTP, Auth server and TLS negatives are **not yet run**. Do not enable login/key provisioning or publish routes on the actual Supabase project as part of this document.

## Request routes and DB methods

All five routes POST JSON (except OPTIONS). Body UTF-8 at most 4096 bytes, actual streamed limit, no duplicate/unknown keys, exact string/boolean types. For browser origin use explicit owner-configured allowlist, no wildcard; non-browser worker requests may omit Origin. The owner allowlist and worker allowlist contain verified distinct Auth UUIDs, not emails or user-selected roles.

| Relative path | Actor | Exact body keys | SQL function |
|---|---|---|---|
| /submit | operator | id, task | submit_job(actor,id,task) |
| /state | operator | id | job_state(actor,id) |
| /claim | worker | none ({}) | claim_job(actor) |
| /finish | worker | id, token, ok | finish_job(actor,id,token,ok) |
| /pulse | worker | state | pulse_worker(actor,state) |

Mandatory DB allowlist stays fixed: verify_assets,validate_configuration,check_project_health. No arbitrary URLs, shell commands, untrusted JSON, model choice, actor, role or credentials in request bodies. Valid IDs regex [A-Za-z0-9_-]{8,64}; token canonical UUID; pulse states ready/busy. Worker no-claim response 204; valid claim JSON only {id,task,token,expires_at}; token never logged. State returns generic status; invalid/foreign job never leaks ownership.

## Auth/proxy pseudocode

```text
startup:
  fail closed unless both UUID allowlists are nonempty/disjoint,
   both dedicated TLS DB secrets available and distinct,
   project origin and issuer configured; never fall back to administrator secrets.
  create one short-lived pool client per role; max=1, TLS cert verification,
   prepared statements disabled for transaction pooler.
request(r):
  reject unknown/mismatched Origin if supplied; reject non-POST except valid OPTIONS
  map exact path -> fixed route + required role (unknown => 404)
  enforce actual body byte limit/content-type; no arbitrary request metadata accepted
  extract exactly one nonempty Bearer token (bounded length) else 401
  independently ask Supabase Auth getUser(jwt) for validated user
  verify claims signature/issuer/aud/exp via official Auth SDK getClaims(jwt)
  reject if verification error, user missing or anonymous, role claim not authenticated,
   sub differs from verified user UUID, expected issuer/audience mismatch, token expired
  match user UUID to exactly one configured server allowlist; mismatch => 403
  validate strict schema incl unique keys; actor derived only from verified UUID
  choose dedicated role pool from route; never use client request field for SQL/role
  invoke parameterized fixed DB function; no SQL concatenation
  set request timeout; sanitize/map DB and quota errors (429/503), no raw errors
  return minimal JSON, no cache, no credentials; strip sensitive log fields
```

Use official Supabase function Auth guidance; gateway JWT remains on where compatible with project configuration and independent auth check is mandatory. Any change to gateway verification requires a separate explicit security review. For browser-origin checks, CORS is convenience, not an authentication boundary; every POST must verify JWT and permissions.

Never activate these routes in actual project until disposable integration tests pass. Treat claimed work as at-least-once: worker must verify actual evidence; retry only safe allowlisted checks.

## Planned negative HTTP matrix (not executed)

| Input | Expected | Assert storage untouched |
|---|---|---|
| No Authorization, malformed Bearer, two credentials | 401 | no DB call |
| forged signature, expired token, other issuer/aud | 401 | no DB call |
| service credential, anonymous user, mismatched sub | 401 | no DB call |
| valid unrelated user, operator calling claim, worker calling submit | 403 | no DB call |
| valid user sends actor/role override, task not allowed, extra fields, duplicate key | 400 | no DB call |
| invalid methods / unknown route / nonallowed origin | 405 / 404 / 403 | no DB call |
| oversized stream, misleading Content-Length | 413 | no DB call |
| missing/disjoint allowlist config or missing DB secret | fail closed/503 | no privileged fallback |
| TLS cert mismatch, network timeout, unavailable DB | 503 | no account/credential leakage |
| foreign ID / stale token / replay (valid auth) | not_found / 409 | no mutation |
| exceeded valid-role quota | 429 | no new job/heartbeat |
| unauthorized Data API schema select | denied | no row/no private schema exposure |

Positive integration: explicit disposable Auth user identities in test environment only; actual server-validated JWT against correct project, operator submit+state, worker claim+finish+pulse; check two independent DB connection roles, encrypted TLS, no API-visible schema. Verify trace audit includes request ID/result only; JWT, DB URI and lease tokens redacted. Production activation requires user authorization and verified free plan as in README.

Official docs: https://supabase.com/docs/guides/functions/auth ; https://supabase.com/docs/reference/javascript/auth-getuser ; https://supabase.com/docs/reference/javascript/auth-getclaims ; https://supabase.com/docs/guides/functions/secrets ; https://supabase.com/docs/guides/functions/connect-to-postgres
