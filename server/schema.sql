CREATE TABLE IF NOT EXISTS users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name varchar(80) NOT NULL,
  email varchar(254) NOT NULL UNIQUE,
  password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS readings (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date date NOT NULL CHECK (reading_date <= (now() AT TIME ZONE 'Asia/Kolkata')::date),
  slot text NOT NULL CHECK (slot IN ('fasting', 'breakfast', 'lunch', 'dinner')),
  value smallint NOT NULL CHECK (value BETWEEN 40 AND 600),
  UNIQUE (user_id, reading_date, slot)
);

-- The session store reads and writes these columns.
CREATE TABLE IF NOT EXISTS session (
  sid varchar PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON session (expire);
