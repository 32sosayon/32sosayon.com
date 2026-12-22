BEGIN;

CREATE SCHEMA IF NOT EXISTS ia32_private;
REVOKE ALL ON SCHEMA ia32_private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS ia32_private.jobs (
  id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{8,64}$'),
  task text NOT NULL CHECK (task IN ('verify_assets','validate_configuration','check_project_health')),
  status text NOT NULL DEFAULT 'queued' CHECK (status = 'queued'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ia32_private.heartbeat (
  id smallint PRIMARY KEY CHECK (id=1),
  state text NOT NULL CHECK (state IN ('ready','busy')),
  seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ia32_private.rate (
  role text PRIMARY KEY CHECK (role IN ('operator','agent')),
  day_utc date NOT NULL,
  n integer NOT NULL CHECK (n BETWEEN 1 AND 1440 AND (role <> 'operator' OR n <= 250))
);

ALTER TABLE ia32_private.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ia32_private.heartbeat ENABLE ROW LEVEL SECURITY;
ALTER TABLE ia32_private.rate ENABLE ROW LEVEL SECURITY;
ALTER TABLE ia32_private.jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE ia32_private.heartbeat FORCE ROW LEVEL SECURITY;
ALTER TABLE ia32_private.rate FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE ia32_private.jobs, ia32_private.heartbeat, ia32_private.rate FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='ia32_private' AND tablename IN ('jobs','heartbeat','rate')) THEN
    RAISE EXCEPTION 'Unexpected existing RLS policy; review manually';
  END IF;
END;
$$;
COMMIT;
