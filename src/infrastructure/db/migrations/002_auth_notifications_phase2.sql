CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  session_token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE notification_jobs
  ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ;

ALTER TABLE notification_jobs
  ADD COLUMN IF NOT EXISTS leased_at TIMESTAMPTZ;

ALTER TABLE notification_jobs
  ADD COLUMN IF NOT EXISTS leased_until TIMESTAMPTZ;

ALTER TABLE notification_jobs
  ADD COLUMN IF NOT EXISTS leased_by TEXT;

ALTER TABLE notification_jobs
  ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ;

UPDATE notification_jobs
SET
  status = CASE
    WHEN status = 'pending' THEN 'queued'
    ELSE status
  END,
  next_attempt_at = COALESCE(next_attempt_at, created_at)
WHERE next_attempt_at IS NULL
   OR status = 'pending';

ALTER TABLE notification_jobs
  ALTER COLUMN next_attempt_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS notification_jobs_ready_idx
  ON notification_jobs (status, next_attempt_at, created_at);
