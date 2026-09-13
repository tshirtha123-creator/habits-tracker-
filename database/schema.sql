CREATE SCHEMA IF NOT EXISTS sixty;
CREATE TABLE IF NOT EXISTS sixty.challenges (
 id integer PRIMARY KEY DEFAULT 1 CHECK (id=1), title text NOT NULL DEFAULT '60-Day Personal Transformation',
 settings jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sixty.phases (id integer PRIMARY KEY, name text NOT NULL, start_day integer NOT NULL, end_day integer NOT NULL);
CREATE TABLE IF NOT EXISTS sixty.habits (id text PRIMARY KEY, definition jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS sixty.daily_logs (
 date date PRIMARY KEY, challenge_id integer NOT NULL DEFAULT 1 REFERENCES sixty.challenges(id),
 data jsonb NOT NULL, rules jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sixty.eps_videos (
 id integer PRIMARY KEY CHECK(id BETWEEN 1 AND 70), category text NOT NULL CHECK(category IN ('EPS','Science Education')),
 number integer NOT NULL, title text NOT NULL DEFAULT '', completed_date date, notes text NOT NULL DEFAULT '', UNIQUE(category,number)
);
CREATE INDEX IF NOT EXISTS eps_completion_date ON sixty.eps_videos(completed_date);
CREATE TABLE IF NOT EXISTS sixty.sessions (
 id uuid PRIMARY KEY, date date NOT NULL, type text NOT NULL CHECK(type IN ('sport','coursera','web','accounting')),
 name text NOT NULL, module text NOT NULL DEFAULT '', task text NOT NULL DEFAULT '', minutes integer NOT NULL CHECK(minutes>0 AND minutes<=1440), notes text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS sessions_date_type ON sixty.sessions(date,type);
CREATE TABLE IF NOT EXISTS sixty.product_milestones (id integer PRIMARY KEY, name text NOT NULL, completed boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS sixty.weekly_reviews (week integer PRIMARY KEY CHECK(week BETWEEN 1 AND 10), good text NOT NULL DEFAULT '', difficult text NOT NULL DEFAULT '', improve text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now());
