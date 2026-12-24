CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tokens(digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), scope TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS benefits(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), platform TEXT NOT NULL, membership TEXT NOT NULL, name TEXT NOT NULL, total INTEGER NOT NULL, used INTEGER NOT NULL, starts TEXT NOT NULL, expires TEXT NOT NULL, reset TEXT NOT NULL, cycle TEXT NOT NULL, lead INTEGER NOT NULL, threshold INTEGER NOT NULL, notes TEXT NOT NULL, checked TEXT NOT NULL, high_value INTEGER CHECK(high_value IN (0,1)), external_id TEXT NOT NULL, updated TEXT NOT NULL, CHECK(total>=0 AND used>=0 AND used<=total));
CREATE INDEX IF NOT EXISTS benefit_owner ON benefits(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS unique_item ON benefits(user_id,platform,membership,name);
CREATE UNIQUE INDEX IF NOT EXISTS unique_ref ON benefits(user_id,external_id) WHERE external_id<>'';
CREATE UNIQUE INDEX IF NOT EXISTS unique_agent ON tokens(user_id) WHERE scope='read';
