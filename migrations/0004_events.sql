-- Food Court Operational Events & Per-Event Outside Staff Lists (D1 / SQLite)
-- Keeps events separate from private quotation prices/payments so Managers can safely
-- select an event, log registered staff shifts, and save that event's outside staff list.

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL, -- YYYY-MM-DD
  venue TEXT,
  guest_count INTEGER,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
  notes TEXT,
  outside_staff_text TEXT NOT NULL DEFAULT '',
  outside_staff_updated_by TEXT,
  outside_staff_updated_at TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date DESC);

ALTER TABLE work_logs ADD COLUMN event_id TEXT;
CREATE INDEX IF NOT EXISTS idx_work_logs_event_id ON work_logs(event_id);
