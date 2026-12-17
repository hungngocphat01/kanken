CREATE TABLE IF NOT EXISTS kanken.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL CHECK (username ~ '^[a-z0-9_.-]{2,48}$'),
  password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS kanken.sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES kanken.accounts ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON kanken.sessions(expires_at);
CREATE TABLE IF NOT EXISTS kanken.login_limits (
  bucket text PRIMARY KEY, attempts integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS login_limits_expiry ON kanken.login_limits(expires_at);
CREATE TABLE IF NOT EXISTS kanken.progress (
  account_id uuid PRIMARY KEY REFERENCES kanken.accounts ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 0,
  updated_at timestamptz,
  last_write uuid,
  document jsonb
);
