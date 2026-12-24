-- Food Court Staff Work Logs & Wages (D1 / SQLite)
-- Tracks staff shifts/event work & payouts (rate and wage entered per work log entry).

CREATE TABLE IF NOT EXISTS work_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  work_date TEXT NOT NULL, -- YYYY-MM-DD
  event_name TEXT NOT NULL,
  work_type TEXT, -- Serving, Kitchen, Setting, Driver, Cleaning, Other
  unit_type TEXT NOT NULL DEFAULT 'day' CHECK (unit_type IN ('day', 'hour', 'event')),
  units REAL NOT NULL DEFAULT 1,
  rate INTEGER NOT NULL DEFAULT 0,
  wage_amount INTEGER NOT NULL DEFAULT 0, -- Positive/zero INR integer
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  paid_at TEXT,
  payment_note TEXT,
  notes TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_work_logs_user_date ON work_logs(user_id, work_date DESC);
CREATE INDEX IF NOT EXISTS idx_work_logs_status ON work_logs(status);
CREATE INDEX IF NOT EXISTS idx_work_logs_date ON work_logs(work_date DESC);
