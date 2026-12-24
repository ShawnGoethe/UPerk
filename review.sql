CREATE TABLE IF NOT EXISTS review_auth(k TEXT PRIMARY KEY,v TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS proposals(
 id INTEGER PRIMARY KEY AUTOINCREMENT,source TEXT,issue INTEGER UNIQUE,original TEXT,proposal TEXT,
 note TEXT,image TEXT,created INTEGER DEFAULT(unixepoch()),state TEXT DEFAULT 'pending',
 result TEXT,reviewed INTEGER,actor TEXT);
CREATE INDEX IF NOT EXISTS queue_state ON proposals(state,id);
CREATE TABLE IF NOT EXISTS throttle(k TEXT PRIMARY KEY,n INTEGER,expires INTEGER);
