-- PostgreSQL 17 disposable fixture only. Never run against actual IA32 project.
-- Requires role creation and superuser test-only time manipulation.
BEGIN;
SET ROLE ia32_edge_operator;
SELECT 1/CASE WHEN ia32_private.submit_job('00000000-0000-4000-8000-000000000001','expiry0001','verify_assets')='queued' THEN 1 ELSE 0 END AS expiry_job;
RESET ROLE;
SET ROLE ia32_edge_worker;
SELECT token FROM ia32_private.claim_job('00000000-0000-4000-8000-000000000003') WHERE id='expiry0001' \gset first_
RESET ROLE;
UPDATE ia32_private.jobs SET lease_until=statement_timestamp()-interval '1 second' WHERE id='expiry0001';
SET ROLE ia32_edge_worker;
SELECT 1/CASE WHEN ia32_private.finish_job('00000000-0000-4000-8000-000000000003','expiry0001',:'first_token',true)='stale_or_invalid' THEN 1 ELSE 0 END AS expired_before_reclaim;
SELECT token FROM ia32_private.claim_job('00000000-0000-4000-8000-000000000004') WHERE id='expiry0001' \gset second_
SELECT 1/CASE WHEN :'second_token'::uuid <> :'first_token'::uuid THEN 1 ELSE 0 END AS token_rotated;
SELECT 1/CASE WHEN ia32_private.finish_job('00000000-0000-4000-8000-000000000003','expiry0001',:'first_token',true)='stale_or_invalid' THEN 1 ELSE 0 END AS old_actor_token_rejected;
SELECT 1/CASE WHEN ia32_private.finish_job('00000000-0000-4000-8000-000000000004','expiry0001',:'first_token',true)='stale_or_invalid' THEN 1 ELSE 0 END AS old_token_new_actor_rejected;
RESET ROLE;
UPDATE ia32_private.jobs SET lease_until=statement_timestamp()-interval '1 second' WHERE id='expiry0001';
SET ROLE ia32_edge_worker;
SELECT token FROM ia32_private.claim_job('00000000-0000-4000-8000-000000000003') WHERE id='expiry0001' \gset third_
SELECT 1/CASE WHEN :'third_token'::uuid <> :'second_token'::uuid AND :'third_token'::uuid <> :'first_token'::uuid THEN 1 ELSE 0 END AS third_unique_lease;
SELECT 1/CASE WHEN ia32_private.finish_job('00000000-0000-4000-8000-000000000004','expiry0001',:'second_token',true)='stale_or_invalid' THEN 1 ELSE 0 END AS stale_second_token;
RESET ROLE;
SELECT 1/CASE WHEN attempts=3 AND status='leased' THEN 1 ELSE 0 END AS third_claim FROM ia32_private.jobs WHERE id='expiry0001';
UPDATE ia32_private.jobs SET lease_until=statement_timestamp()-interval '1 second' WHERE id='expiry0001';
SET ROLE ia32_edge_worker;
SELECT 1/CASE WHEN NOT EXISTS (SELECT FROM ia32_private.claim_job('00000000-0000-4000-8000-000000000004')) THEN 1 ELSE 0 END AS fourth_claim_denied;
SELECT 1/CASE WHEN ia32_private.finish_job('00000000-0000-4000-8000-000000000003','expiry0001',:'third_token',true)='stale_or_invalid' THEN 1 ELSE 0 END AS stale_third_token;
RESET ROLE;
SELECT 1/CASE WHEN attempts=3 AND status='failed' AND outcome='attempts_exhausted' AND lease_token IS NULL AND leased_by IS NULL AND lease_until IS NULL THEN 1 ELSE 0 END AS exhaustion_terminal FROM ia32_private.jobs WHERE id='expiry0001';

-- Operator at daily cap, then simulate prior UTC date and verify reset.
UPDATE ia32_private.rate SET n=249,day_utc=(statement_timestamp() AT TIME ZONE 'UTC')::date WHERE role='operator';
SET ROLE ia32_edge_operator;
SELECT 1/CASE WHEN ia32_private.job_state('00000000-0000-4000-8000-000000000001','expiry0001')='failed' THEN 1 ELSE 0 END AS operator_last_allowed;
SELECT 1/CASE WHEN ia32_private.job_state('00000000-0000-4000-8000-000000000001','expiry0001')='rate_limited' THEN 1 ELSE 0 END AS operator_limit;
RESET ROLE;
SELECT 1/CASE WHEN n=250 THEN 1 ELSE 0 END AS operator_bounded FROM ia32_private.rate WHERE role='operator';
UPDATE ia32_private.rate SET day_utc=(statement_timestamp() AT TIME ZONE 'UTC')::date-1 WHERE role='operator';
SET ROLE ia32_edge_operator;
SELECT 1/CASE WHEN ia32_private.job_state('00000000-0000-4000-8000-000000000001','expiry0001')='failed' THEN 1 ELSE 0 END AS operator_rollover;
RESET ROLE;
SELECT 1/CASE WHEN n=1 AND day_utc=(statement_timestamp() AT TIME ZONE 'UTC')::date THEN 1 ELSE 0 END AS operator_reset FROM ia32_private.rate WHERE role='operator';

-- Worker cap and UTC rollover. Budget counter and pulse must not exceed limits.
UPDATE ia32_private.rate SET n=1439,day_utc=(statement_timestamp() AT TIME ZONE 'UTC')::date WHERE role='agent';
SET ROLE ia32_edge_worker;
SELECT 1/CASE WHEN ia32_private.pulse_worker('00000000-0000-4000-8000-000000000003','ready')='ok' THEN 1 ELSE 0 END AS worker_last_allowed;
SELECT 1/CASE WHEN ia32_private.pulse_worker('00000000-0000-4000-8000-000000000003','busy')='rate_limited' THEN 1 ELSE 0 END AS worker_limit;
RESET ROLE;
SELECT 1/CASE WHEN n=1440 THEN 1 ELSE 0 END AS worker_bounded FROM ia32_private.rate WHERE role='agent';
SELECT 1/CASE WHEN state='ready' THEN 1 ELSE 0 END AS rate_limited_pulse_not_committed FROM ia32_private.heartbeat WHERE id=1;
UPDATE ia32_private.rate SET day_utc=(statement_timestamp() AT TIME ZONE 'UTC')::date-1 WHERE role='agent';
SET ROLE ia32_edge_worker;
SELECT 1/CASE WHEN ia32_private.pulse_worker('00000000-0000-4000-8000-000000000003','busy')='ok' THEN 1 ELSE 0 END AS worker_rollover;
RESET ROLE;
SELECT 1/CASE WHEN n=1 AND day_utc=(statement_timestamp() AT TIME ZONE 'UTC')::date THEN 1 ELSE 0 END AS worker_reset FROM ia32_private.rate WHERE role='agent';
SELECT 1/CASE WHEN state='busy' THEN 1 ELSE 0 END AS rollover_pulse_committed FROM ia32_private.heartbeat WHERE id=1;
ROLLBACK;
\echo 'Expiry, fencing, three-attempt exhaustion and both UTC budgets passed'
