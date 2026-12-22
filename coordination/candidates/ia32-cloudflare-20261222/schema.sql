CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, task TEXT NOT NULL CHECK(task IN ('verify_assets','validate_configuration','check_project_health')), status TEXT NOT NULL CHECK(status='queued'), created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS heartbeat(id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL CHECK(state IN ('ready','busy')), seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rate(role TEXT PRIMARY KEY CHECK(role IN ('operator','agent')), day INTEGER NOT NULL, n INTEGER NOT NULL CHECK(n>0));
