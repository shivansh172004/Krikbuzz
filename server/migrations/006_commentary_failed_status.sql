ALTER TABLE commentary_jobs
  DROP CONSTRAINT IF EXISTS commentary_jobs_status_check;

ALTER TABLE commentary_jobs
  ADD CONSTRAINT commentary_jobs_status_check
  CHECK (status IN ('pending', 'processing', 'completed', 'failed'));