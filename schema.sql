-- TOPOGRAPHICA II Community Map Pins, Auth, Votes, Comments & Admin Schema (Cloudflare D1)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  username_lower TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  register_ip_hash TEXT NOT NULL,
  register_ip_raw TEXT NOT NULL,
  register_region TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_ip_hash ON users(register_ip_hash);

CREATE TABLE IF NOT EXISTS pins (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_ip_raw TEXT NOT NULL,
  author_ip_display TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  place_label TEXT DEFAULT '',
  caption TEXT DEFAULT '',
  photo_key TEXT DEFAULT '',
  thumb_key TEXT DEFAULT '',
  photo_size INTEGER DEFAULT 0,
  photo_status TEXT NOT NULL DEFAULT 'active',
  retention_mode TEXT NOT NULL DEFAULT '24h',
  expires_at INTEGER,
  likes_count INTEGER NOT NULL DEFAULT 0,
  dislikes_count INTEGER NOT NULL DEFAULT 0,
  bookmarks_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pins_coords ON pins(lat, lng);
CREATE INDEX IF NOT EXISTS idx_pins_created ON pins(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pins_status ON pins(photo_status);

CREATE TABLE IF NOT EXISTS pin_votes (
  pin_id TEXT NOT NULL,
  voter_key TEXT NOT NULL,
  vote INTEGER NOT NULL DEFAULT 0,
  bookmarked INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (pin_id, voter_key)
);
CREATE INDEX IF NOT EXISTS idx_votes_pin ON pin_votes(pin_id);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  pin_id TEXT NOT NULL,
  user_id TEXT,
  author_name TEXT,
  ip_raw TEXT NOT NULL,
  ip_display TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_pin ON comments(pin_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_comments_created ON comments(created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  author_name TEXT,
  ip_raw TEXT NOT NULL,
  ip_display TEXT NOT NULL,
  body TEXT NOT NULL,
  photo_key TEXT DEFAULT '',
  photo_size INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);
