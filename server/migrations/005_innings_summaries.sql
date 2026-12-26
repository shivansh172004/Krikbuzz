CREATE TABLE IF NOT EXISTS innings_summaries (
  match_id VARCHAR(50) NOT NULL REFERENCES matches(id),
  cycle_number INTEGER NOT NULL,
  innings INTEGER NOT NULL,
  highlights JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (match_id, cycle_number, innings)
);
