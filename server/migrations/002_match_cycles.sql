
-- Add a cycle number to the demo match.
ALTER TABLE matches
ADD COLUMN cycle_number INTEGER NOT NULL DEFAULT 1;

-- Existing deliveries and predictions belong to cycle 1.
ALTER TABLE balls
ADD COLUMN cycle_number INTEGER NOT NULL DEFAULT 1;

ALTER TABLE predictions
ADD COLUMN cycle_number INTEGER NOT NULL DEFAULT 1;

-- Replace the old prediction uniqueness constraint.
ALTER TABLE predictions
DROP CONSTRAINT predictions_user_id_match_id_innings_over_number_key;

ALTER TABLE predictions
ADD CONSTRAINT predictions_unique_per_cycle
UNIQUE (user_id, match_id, cycle_number, innings, over_number);

-- Helpful indexes for cycle-specific queries.
CREATE INDEX idx_balls_match_cycle_seq
ON balls(match_id, cycle_number, seq);

CREATE INDEX idx_predictions_match_cycle_points
ON predictions(match_id, cycle_number, points DESC);
