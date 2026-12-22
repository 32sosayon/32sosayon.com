#!/usr/bin/env bash
# Disposable CI container only; never point at an external host.
set -euo pipefail
cid="${CONTAINER_ID:?CI service container required}"
pg() { docker exec -i "$cid" psql --no-psqlrc -v ON_ERROR_STOP=1 -U postgres -d fixture "$@"; }
pg -qAt <<'SQL' | grep -Fx 'queued'
SET ROLE ia32_edge_operator;
SELECT ia32_private.submit_job('00000000-0000-4000-8000-000000000001','parallel_a','verify_assets');
SELECT ia32_private.submit_job('00000000-0000-4000-8000-000000000001','parallel_b','verify_assets');
SQL
files="$(mktemp -d)"
p1=""; p2=""
trap 'if [ -n "$p1" ]; then kill "$p1" 2>/dev/null || true; fi; if [ -n "$p2" ]; then kill "$p2" 2>/dev/null || true; fi; rm -rf "$files"' EXIT
(pg -qAt <<'SQL' >"$files/a"
SET application_name='ia32_fixture_claim_a';
SET ROLE ia32_edge_worker;
BEGIN;
SELECT id FROM ia32_private.claim_job('00000000-0000-4000-8000-000000000003');
SELECT pg_sleep(8);
COMMIT;
SQL
) &
p1=$!
# Ensure A acquired a lease and is still holding its transaction open before B begins.
found=0
for _ in $(seq 1 40); do
 if pg -qAtc "SELECT EXISTS (SELECT FROM pg_stat_activity WHERE application_name='ia32_fixture_claim_a' AND wait_event='PgSleep')" | grep -Fxq t; then found=1; break; fi
 sleep 0.1
done
test "$found" = 1
(pg -qAt <<'SQL' >"$files/b"
SET application_name='ia32_fixture_claim_b';
SET ROLE ia32_edge_worker;
BEGIN;
SELECT id FROM ia32_private.claim_job('00000000-0000-4000-8000-000000000004');
COMMIT;
SQL
) &
p2=$!
# Shared transactional rate counter should cause B to wait for A's outstanding lock.
# This confirms genuinely overlapping calls, not two sequential tests.
found=0
for _ in $(seq 1 30); do
 if pg -qAtc "SELECT EXISTS (SELECT FROM pg_stat_activity WHERE application_name='ia32_fixture_claim_b' AND wait_event_type='Lock')" | grep -Fxq t; then found=1; break; fi
 sleep 0.1
done
test "$found" = 1
wait "$p1"; p1=""
wait "$p2"; p2=""
grep -Fxq 'parallel_a' "$files/a"
grep -Fxq 'parallel_b' "$files/b"
pg -qAt <<'SQL'
DO $$
BEGIN
 IF (SELECT count(*) FROM ia32_private.jobs WHERE id IN ('parallel_a','parallel_b') AND status='leased' AND attempts=1)<>2 THEN RAISE EXCEPTION 'duplicate or missing claim'; END IF;
 IF (SELECT count(DISTINCT leased_by) FROM ia32_private.jobs WHERE id IN ('parallel_a','parallel_b'))<>2 THEN RAISE EXCEPTION 'same worker'; END IF;
 IF (SELECT count(DISTINCT lease_token) FROM ia32_private.jobs WHERE id IN ('parallel_a','parallel_b'))<>2 THEN RAISE EXCEPTION 'same token'; END IF;
END $$;
SELECT lease_token AS token FROM ia32_private.jobs WHERE id='parallel_a' \gset a_
SELECT lease_token AS token FROM ia32_private.jobs WHERE id='parallel_b' \gset b_
SET ROLE ia32_edge_worker;
SELECT 1/CASE WHEN ia32_private.finish_job('00000000-0000-4000-8000-000000000003','parallel_a',:'a_token',true)='completed' THEN 1 ELSE 0 END;
SELECT 1/CASE WHEN ia32_private.finish_job('00000000-0000-4000-8000-000000000004','parallel_b',:'b_token',true)='completed' THEN 1 ELSE 0 END;
RESET ROLE;
SELECT 1/CASE WHEN NOT EXISTS (SELECT FROM ia32_private.jobs WHERE status='queued' OR status='leased') THEN 1 ELSE 0 END;
SQL
echo 'Concurrent PostgreSQL claims overlapped and returned distinct jobs, actors and tokens'
