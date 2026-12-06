-- پایگاه دادهٔ کاربران، نشست‌ها و آمار استفادهٔ مشکات (Cloudflare D1)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  contact_type TEXT NOT NULL,
  contact_norm TEXT NOT NULL UNIQUE,
  contact_display TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  lessons_done INTEGER NOT NULL DEFAULT 0,
  marks_count INTEGER NOT NULL DEFAULT 0,
  notes_count INTEGER NOT NULL DEFAULT 0,
  words_count INTEGER NOT NULL DEFAULT 0,
  progress_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_seen ON users(last_seen_at DESC);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS daily_metrics (
  day TEXT NOT NULL,
  metric TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric)
);

CREATE TABLE IF NOT EXISTS active_devices (
  day TEXT NOT NULL,
  device_hash TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'web',
  user_id TEXT,
  last_path TEXT,
  events_count INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (day, device_hash)
);
CREATE INDEX IF NOT EXISTS idx_active_day_platform ON active_devices(day, platform);
