-- CONQUER.io Initial Schema
-- Requires: PostGIS extension

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  handle        TEXT NOT NULL UNIQUE,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  color         TEXT NOT NULL DEFAULT '#FF4500',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Runs (one per activity session)
CREATE TABLE runs (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_time       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_time         TIMESTAMPTZ,
  distance         FLOAT,
  avg_speed        FLOAT,
  max_speed        FLOAT,
  anti_cheat_score FLOAT,
  status           TEXT NOT NULL DEFAULT 'active'
  -- status: 'active' | 'completed' | 'failed'
);

CREATE INDEX runs_user_id_idx ON runs(user_id);

-- GPS points for each run
CREATE TABLE run_points (
  id          BIGSERIAL PRIMARY KEY,
  run_id      UUID NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL,
  accuracy    FLOAT NOT NULL,
  geom        GEOMETRY(Point, 4326) NOT NULL
);

CREATE INDEX run_points_run_id_idx ON run_points(run_id);
CREATE INDEX run_points_geom_idx   ON run_points USING GIST(geom);

-- Territories (one MultiPolygon per user, merged on capture)
CREATE TABLE territories (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  geom             GEOMETRY(MultiPolygon, 4326) NOT NULL,
  area_m2          FLOAT NOT NULL,
  strength         FLOAT NOT NULL DEFAULT 1.0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_defended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX territories_geom_idx  ON territories USING GIST(geom);
CREATE INDEX territories_owner_idx ON territories(owner_user_id);

-- Leaderboard (denormalised total for fast ranking queries)
CREATE TABLE leaderboard_totals (
  user_id       UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  total_area_m2 FLOAT NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
