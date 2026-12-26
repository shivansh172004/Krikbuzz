
CREATE TABLE IF NOT EXISTS commentary_jobs (
    id BIGSERIAL PRIMARY KEY,

    ball_id BIGINT NOT NULL UNIQUE
        REFERENCES balls(id) ON DELETE CASCADE,

    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed')),

    attempts INTEGER NOT NULL DEFAULT 0,

    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    locked_until TIMESTAMPTZ,

    last_error TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_commentary_jobs_pending
ON commentary_jobs(available_at, id)
WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_commentary_jobs_processing
ON commentary_jobs(locked_until)
WHERE status = 'processing';
