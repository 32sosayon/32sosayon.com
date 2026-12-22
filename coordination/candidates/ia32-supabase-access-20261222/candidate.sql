-- CANDIDATE ONLY. Review and fixture on disposable PostgreSQL 17 first.
-- Abort rather than change schema with existing data; never rerun blindly.
BEGIN;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM ia32_private.jobs) THEN
    RAISE EXCEPTION 'Existing jobs; migration needs explicit backfill review';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('ia32_queue_owner','ia32_edge_operator','ia32_edge_worker')) THEN
    RAISE EXCEPTION 'Role collision; review manually';
  END IF;
END $$;
CREATE ROLE ia32_queue_owner NOLOGIN NOINHERIT NOCREATEROLE NOCREATEDB NOBYPASSRLS;
CREATE ROLE ia32_edge_operator NOLOGIN NOINHERIT NOCREATEROLE NOCREATEDB NOBYPASSRLS;
CREATE ROLE ia32_edge_worker NOLOGIN NOINHERIT NOCREATEROLE NOCREATEDB NOBYPASSRLS;
-- Admin applying migration must be permitted to SET ROLE; keep only until transfer.
GRANT ia32_queue_owner TO CURRENT_USER;
GRANT USAGE, CREATE ON SCHEMA ia32_private TO ia32_queue_owner;
GRANT USAGE ON SCHEMA ia32_private TO ia32_edge_operator, ia32_edge_worker;
ALTER TABLE ia32_private.jobs DROP CONSTRAINT jobs_status_check;
ALTER TABLE ia32_private.jobs
  ADD COLUMN requested_by uuid NOT NULL,
  ADD COLUMN leased_by uuid,
  ADD COLUMN lease_token uuid,
  ADD COLUMN lease_until timestamptz,
  ADD COLUMN attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  ADD COLUMN finished_at timestamptz,
  ADD COLUMN outcome text,
  ADD CONSTRAINT ia32_status CHECK (status IN ('queued','leased','passed','failed')),
  ADD CONSTRAINT ia32_state CHECK (
    (status='queued' AND attempts=0 AND leased_by IS NULL AND lease_token IS NULL AND lease_until IS NULL AND finished_at IS NULL AND outcome IS NULL)
    OR (status='leased' AND attempts BETWEEN 1 AND 3 AND leased_by IS NOT NULL AND lease_token IS NOT NULL AND lease_until IS NOT NULL AND finished_at IS NULL AND outcome IS NULL)
    OR (status IN ('passed','failed') AND attempts BETWEEN 1 AND 3 AND leased_by IS NULL AND lease_token IS NULL AND lease_until IS NULL AND finished_at IS NOT NULL AND outcome IS NOT NULL AND outcome IN ('ok','check_failed','attempts_exhausted') AND ((status='passed') = (outcome='ok')))
  );
CREATE INDEX ia32_job_poll ON ia32_private.jobs(status, lease_until, created_at, id);
GRANT SELECT, INSERT, UPDATE ON ia32_private.jobs, ia32_private.rate, ia32_private.heartbeat TO ia32_queue_owner;
CREATE POLICY ia32_owner_only_jobs ON ia32_private.jobs TO ia32_queue_owner USING (true) WITH CHECK (true);
CREATE POLICY ia32_owner_only_rate ON ia32_private.rate TO ia32_queue_owner USING (true) WITH CHECK (true);
CREATE POLICY ia32_owner_only_heartbeat ON ia32_private.heartbeat TO ia32_queue_owner USING (true) WITH CHECK (true);
-- Functions owned by limited no-login role; no session/role or dynamic SQL.
SET ROLE ia32_queue_owner;
CREATE FUNCTION ia32_private.consume_budget(p_role text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE d date := (statement_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
 IF p_role IS NULL OR p_role NOT IN ('operator','agent') THEN RETURN false; END IF;
 INSERT INTO ia32_private.rate AS q(role,day_utc,n) VALUES (p_role,d,1)
 ON CONFLICT(role) DO UPDATE SET day_utc=d,n=CASE WHEN q.day_utc=d THEN q.n+1 ELSE 1 END
 WHERE q.day_utc<d OR (q.day_utc=d AND q.n<CASE WHEN p_role='operator' THEN 250 ELSE 1440 END);
 RETURN FOUND;
END $$;
CREATE FUNCTION ia32_private.submit_job(p_actor uuid,p_id text,p_task text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE j ia32_private.jobs%ROWTYPE;
BEGIN
 IF NOT ia32_private.consume_budget('operator') THEN RETURN 'rate_limited'; END IF;
 IF p_actor IS NULL OR p_id IS NULL OR p_id !~ '^[A-Za-z0-9_-]{8,64}$' OR p_task IS NULL OR p_task NOT IN ('verify_assets','validate_configuration','check_project_health') THEN RETURN 'invalid'; END IF;
 INSERT INTO ia32_private.jobs(id,task,requested_by) VALUES(p_id,p_task,p_actor)
 ON CONFLICT(id) DO NOTHING;
 SELECT * INTO j FROM ia32_private.jobs WHERE id=p_id;
 IF j.requested_by IS DISTINCT FROM p_actor OR j.task IS DISTINCT FROM p_task THEN RETURN 'conflict'; END IF;
 RETURN j.status;
END $$;
CREATE FUNCTION ia32_private.job_state(p_actor uuid,p_id text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE s text;
BEGIN
 IF NOT ia32_private.consume_budget('operator') THEN RETURN 'rate_limited'; END IF;
 SELECT status INTO s FROM ia32_private.jobs WHERE id=p_id AND requested_by=p_actor;
 RETURN coalesce(s,'not_found');
END $$;
CREATE FUNCTION ia32_private.claim_job(p_actor uuid)
RETURNS TABLE(id text,task text,token uuid,expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT ia32_private.consume_budget('agent') THEN RAISE EXCEPTION 'rate_limited'; END IF;
 IF p_actor IS NULL THEN RETURN; END IF;
 -- Mark expired last-attempt leases terminal; no external side effects.
 UPDATE ia32_private.jobs j SET status='failed',finished_at=statement_timestamp(),outcome='attempts_exhausted',leased_by=NULL,lease_token=NULL,lease_until=NULL
   WHERE j.status='leased' AND j.lease_until<=statement_timestamp() AND j.attempts=3;
 RETURN QUERY WITH picked AS (
   SELECT j.id FROM ia32_private.jobs j
   WHERE j.attempts<3 AND (j.status='queued' OR (j.status='leased' AND j.lease_until<=statement_timestamp()))
   ORDER BY j.created_at,j.id LIMIT 1 FOR UPDATE SKIP LOCKED
 ) UPDATE ia32_private.jobs j SET status='leased',attempts=j.attempts+1,
 leased_by=p_actor,lease_token=gen_random_uuid(),lease_until=statement_timestamp()+interval '90 seconds'
 FROM picked WHERE j.id=picked.id
 RETURNING j.id,j.task,j.lease_token,j.lease_until;
END $$;
CREATE FUNCTION ia32_private.finish_job(p_actor uuid,p_id text,p_token uuid,p_ok boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT ia32_private.consume_budget('agent') THEN RETURN 'rate_limited'; END IF;
 IF p_actor IS NULL OR p_token IS NULL OR p_ok IS NULL THEN RETURN 'invalid'; END IF;
 UPDATE ia32_private.jobs j SET status=CASE WHEN p_ok THEN 'passed' ELSE 'failed' END,
   outcome=CASE WHEN p_ok THEN 'ok' ELSE 'check_failed' END,
   finished_at=statement_timestamp(),leased_by=NULL,lease_token=NULL,lease_until=NULL
 WHERE j.id=p_id AND j.status='leased' AND j.leased_by=p_actor AND j.lease_token=p_token
   AND j.lease_until>statement_timestamp();
 RETURN CASE WHEN FOUND THEN 'completed' ELSE 'stale_or_invalid' END;
END $$;
CREATE FUNCTION ia32_private.pulse_worker(p_actor uuid,p_state text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT ia32_private.consume_budget('agent') THEN RETURN 'rate_limited'; END IF;
 IF p_actor IS NULL OR p_state IS NULL OR p_state NOT IN ('ready','busy') THEN RETURN 'invalid'; END IF;
 INSERT INTO ia32_private.heartbeat (id,state,seen_at) VALUES(1,p_state,statement_timestamp())
 ON CONFLICT(id) DO UPDATE SET state=excluded.state,seen_at=excluded.seen_at;
 RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION ia32_private.consume_budget(text),ia32_private.submit_job(uuid,text,text),ia32_private.job_state(uuid,text),ia32_private.claim_job(uuid),ia32_private.finish_job(uuid,text,uuid,boolean),ia32_private.pulse_worker(uuid,text) FROM PUBLIC,anon,authenticated,ia32_edge_operator,ia32_edge_worker;
-- Grant from the function owner, not a superuser/service secret.
GRANT EXECUTE ON FUNCTION ia32_private.submit_job(uuid,text,text),ia32_private.job_state(uuid,text) TO ia32_edge_operator;
GRANT EXECUTE ON FUNCTION ia32_private.claim_job(uuid),ia32_private.finish_job(uuid,text,uuid,boolean),ia32_private.pulse_worker(uuid,text) TO ia32_edge_worker;
RESET ROLE;
REVOKE CREATE ON SCHEMA ia32_private FROM ia32_queue_owner;
REVOKE ia32_queue_owner FROM CURRENT_USER;
COMMIT;
-- No LOGIN / PASSWORD / deployment here. Authenticated service needs separate activation.
