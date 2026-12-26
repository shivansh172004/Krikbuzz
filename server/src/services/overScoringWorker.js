import pool from "../config/database.js";
const MAX_ATTEMPTS = 5;

export function getBucket(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function calculatePoints(predicted, actual) {
  if (predicted === actual) return 10;

  const buckets = ["0-5", "6-10", "11+"];
  const predictedIndex = buckets.indexOf(predicted);
  const actualIndex = buckets.indexOf(actual);

  return Math.abs(predictedIndex - actualIndex) === 1 ? 3 : 0;
}

async function processOneJob() {
  const client = await pool.connect();
  let job;

  try {
    await client.query("BEGIN");

    // Lock one pending job so two workers cannot score it simultaneously.
    const jobResult = await client.query(
      `SELECT *
       FROM over_scoring_jobs
       WHERE status = 'pending'
       ORDER BY created_at ASC
       LIMIT 1
       FOR UPDATE SKIP LOCKED`
    );

    if (jobResult.rows.length === 0) {
      await client.query("COMMIT");
      return false;
    }

    job = jobResult.rows[0];

    // Database over_number is zero-based; prediction over_number is one-based.
    const databaseOverNumber = job.over_number - 1;

    const runsResult = await client.query(
      `SELECT COALESCE(SUM(total_runs), 0)::int AS runs
       FROM balls
       WHERE match_id = $1
         AND cycle_number = $2
         AND innings = $3
         AND over_number = $4`,
      [
        job.match_id,
        job.cycle_number,
        job.innings,
        databaseOverNumber,
      ]
    );

    const runs = runsResult.rows[0].runs;
    const actualBucket = getBucket(runs);

    const predictionsResult = await client.query(
      `SELECT id, bucket
       FROM predictions
       WHERE match_id = $1
         AND cycle_number = $2
         AND innings = $3
         AND over_number = $4`,
      [
        job.match_id,
        job.cycle_number,
        job.innings,
        job.over_number,
      ]
    );

    for (const prediction of predictionsResult.rows) {
      const points = calculatePoints(
        prediction.bucket,
        actualBucket
      );

      await client.query(
        `UPDATE predictions
         SET points = $1
         WHERE id = $2`,
        [points, prediction.id]
      );
    }

    // Mark scored in the same transaction as the point updates.
    await client.query(
      `UPDATE over_scoring_jobs
       SET status = 'scored',
           attempts = attempts + 1,
           last_error = NULL,
           scored_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [job.id]
    );

    await client.query("COMMIT");

    console.log(
      `Scoring job ${job.id} completed: ${job.match_id}, ` +
      `cycle ${job.cycle_number}, innings ${job.innings}, ` +
      `over ${job.over_number}, runs ${runs}, bucket ${actualBucket}`
    );

    return true;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Scoring worker rollback error:", rollbackError);
    }

    if (job) {
  try {
    await pool.query(
      `UPDATE over_scoring_jobs
       SET status = CASE WHEN attempts + 1 >= $3 THEN 'failed' ELSE 'pending' END,
           attempts = attempts + 1,
           last_error = $1,
           updated_at = NOW()
       WHERE id = $2
         AND status = 'pending'`,
      [String(error.message || error).slice(0, 2000), job.id, MAX_ATTEMPTS]
    );
  } catch (updateError) {
    console.error("Could not record scoring failure:", updateError);
  }
}

    console.error("Over scoring worker error:", error);
    return false;
  } finally {
    client.release();
  }
}

let workerRunning = false;
let isProcessing = false;
let pollTimer = null;

export function startOverScoringWorker() {
  if (workerRunning) return;
  workerRunning = true;

  console.log("Over scoring recovery worker started.");

  const processJobs = async () => {
    if (isProcessing) return;
    isProcessing = true;
    try {
      while (workerRunning) {
        const processed = await processOneJob();
        if (!processed) break;
      }
    } finally {
      isProcessing = false;
    }
  };

  processJobs();
  pollTimer = setInterval(processJobs, 3000);
}

export function stopOverScoringWorker() {
  workerRunning = false;
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}