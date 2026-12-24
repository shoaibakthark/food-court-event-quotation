-- Food Court Outside Staff List (shared copy/paste notepad for Owner, Admin & Manager)

CREATE TABLE IF NOT EXISTS shared_notes (
  key TEXT PRIMARY KEY,
  content TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  updated_by_name TEXT,
  updated_at TEXT NOT NULL
);
