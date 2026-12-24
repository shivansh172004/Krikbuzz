CREATE TABLE IF NOT EXISTS over_scoring_jobs (
  id BIGSERIAL PRIMARY KEY,
  match_id VARCHAR(50) NOT NULL REFERENCES matches(id),
  cycle_number INTEGER NOT NULL,
  innings INTEGER NOT NULL,
  over_number INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  scored_at TIMESTAMPTZ,
  UNIQUE (match_id, cycle_number, innings, over_number)
);

INSERT INTO matches (id, team_a, team_b, status)
VALUES ('demo', 'India', 'Australia', 'live')
ON CONFLICT (id) DO NOTHING;
