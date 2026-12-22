-- Run only against disposable Postgres 17 after schema.sql + candidate.
-- Requires privileged fixture admin able to SET ROLE for this test session.
BEGIN;
GRANT ia32_edge_operator,ia32_edge_worker TO CURRENT_USER;
DO $$
BEGIN
 IF has_schema_privilege('anon','ia32_private','USAGE') OR has_schema_privilege('authenticated','ia32_private','USAGE') THEN RAISE EXCEPTION 'untrusted schema grant'; END IF;
 IF has_table_privilege('ia32_edge_operator','ia32_private.jobs','SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('ia32_edge_worker','ia32_private.jobs','SELECT,INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'raw table grant'; END IF;
 IF has_function_privilege('ia32_edge_worker','ia32_private.submit_job(uuid,text,text)','EXECUTE') OR has_function_privilege('ia32_edge_operator','ia32_private.claim_job(uuid)','EXECUTE') OR has_function_privilege('anon','ia32_private.submit_job(uuid,text,text)','EXECUTE') OR has_function_privilege('authenticated','ia32_private.claim_job(uuid)','EXECUTE') THEN RAISE EXCEPTION 'cross-role function grant'; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('ia32_queue_owner','ia32_edge_operator','ia32_edge_worker') AND (rolcanlogin OR rolbypassrls OR rolcreaterole OR rolsuper)) THEN RAISE EXCEPTION 'role not locked'; END IF;
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ia32_private' AND c.relname IN ('jobs','heartbeat','rate') AND c.relrowsecurity AND c.relforcerowsecurity)<>3 THEN RAISE EXCEPTION 'forced RLS missing'; END IF;
END $$;
SET ROLE ia32_edge_operator;
DO $$
DECLARE actor uuid:='00000000-0000-4000-8000-000000000001'; outsider uuid:='00000000-0000-4000-8000-000000000002';
BEGIN
 IF ia32_private.submit_job(actor,'fixture0001','verify_assets')<>'queued' THEN RAISE EXCEPTION 'submit'; END IF;
 IF ia32_private.submit_job(actor,'fixture0001','verify_assets')<>'queued' THEN RAISE EXCEPTION 'idempotency'; END IF;
 IF ia32_private.submit_job(actor,'fixture0001','check_project_health')<>'conflict' THEN RAISE EXCEPTION 'id conflict'; END IF;
 IF ia32_private.submit_job(outsider,'fixture0001','verify_assets')<>'conflict' THEN RAISE EXCEPTION 'owner conflict'; END IF;
 IF ia32_private.submit_job(actor,'fixture0002','execute_command')<>'invalid' THEN RAISE EXCEPTION 'task allowlist'; END IF;
 IF ia32_private.job_state(outsider,'fixture0001')<>'not_found' THEN RAISE EXCEPTION 'owner isolation'; END IF;
END $$;
RESET ROLE;
SET ROLE ia32_edge_worker;
DO $$
DECLARE actor uuid:='00000000-0000-4000-8000-000000000003'; outsider uuid:='00000000-0000-4000-8000-000000000004'; j record;
BEGIN
 SELECT * INTO j FROM ia32_private.claim_job(actor);
 IF j.id IS DISTINCT FROM 'fixture0001' OR j.token IS NULL THEN RAISE EXCEPTION 'claim'; END IF;
 IF EXISTS (SELECT 1 FROM ia32_private.claim_job(outsider)) THEN RAISE EXCEPTION 'duplicate lease'; END IF;
 IF ia32_private.finish_job(outsider,j.id,j.token,true)<>'stale_or_invalid' THEN RAISE EXCEPTION 'lease isolation'; END IF;
 IF ia32_private.finish_job(actor,j.id,'00000000-0000-4000-8000-000000000099',true)<>'stale_or_invalid' THEN RAISE EXCEPTION 'token isolation'; END IF;
 IF ia32_private.finish_job(actor,j.id,j.token,true)<>'completed' THEN RAISE EXCEPTION 'completion'; END IF;
 IF ia32_private.finish_job(actor,j.id,j.token,true)<>'stale_or_invalid' THEN RAISE EXCEPTION 'replayed completion'; END IF;
END $$;
RESET ROLE;
SET ROLE ia32_edge_operator;
DO $$ BEGIN
 IF ia32_private.job_state('00000000-0000-4000-8000-000000000001','fixture0001')<>'passed' THEN RAISE EXCEPTION 'terminal status'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
-- Separate integration fixture required: two concurrent claims, expired lease retry 3 times,
-- stale token after reclaim, UTC rollover/caps, auth JWT invalid/expired/wrong issuer,
-- unknown user, role spoof, and no Data API access. Don't run on actual IA32 database.
