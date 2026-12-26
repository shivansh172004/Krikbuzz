
import pool from "../config/database.js";
import { broadcastCommentary } from "../sockets/matchSocket.js";
import { generateBallCommentary } from "./commentaryService.js";
import {
  getAIProvidersNextAvailableInMs,
} from "./aiProvider.js";

const POLL_INTERVAL_MS = 2000;
const JOB_LOCK_MS = 5 * 60 * 1000;
const BASE_RETRY_DELAY_MS = 10000;
const MAX_RETRY_DELAY_MS = 5 * 60 * 1000;

let workerRunning = false;
let workerPromise = null;
const MAX_ATTEMPTS = 5;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelay(attempts) {
  const exponent = Math.min(Math.max(attempts - 1, 0), 5);

  const exponentialDelay = Math.min(
    BASE_RETRY_DELAY_MS * (2 ** exponent),
    MAX_RETRY_DELAY_MS
  );

  return Math.max(
    exponentialDelay,
    getAIProvidersNextAvailableInMs() + 5000
  );
}

/**
 * Claim one available job atomically.
 * Multiple backend instances can safely share this queue.
 */
async function claimOneJob() {
  const result = await pool.query(
    `UPDATE commentary_jobs
     SET status = 'processing',
         attempts = attempts + 1,
         locked_until = NOW() + ($1 * INTERVAL '1 millisecond'),
         updated_at = NOW()
     WHERE id = (
       SELECT id
       FROM commentary_jobs
       WHERE (
         status = 'pending'
         AND available_at <= NOW()
       )
       OR (
         status = 'processing'
         AND locked_until <= NOW()
       )
        ORDER BY id DESC
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     RETURNING *`,
    [JOB_LOCK_MS]
  );

  return result.rows[0] || null;
}

/**
 * Save AI commentary and mark the job completed in one transaction.
 * This deliberately overwrites the provisional template commentary.
 */
async function completeJob(job, commentary) {
  const client = await pool.connect();

  let savedBall = null;

  try {
    await client.query("BEGIN");

    const jobResult = await client.query(
      `UPDATE commentary_jobs
       SET status = 'completed',
           locked_until = NULL,
           last_error = NULL,
           completed_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
         AND status = 'processing'
       RETURNING id`,
      [job.id]
    );

    if (jobResult.rows.length === 0) {
      throw new Error(
        `Commentary job ${job.id} lost its processing claim`
      );
    }

    const ballResult = await client.query(
      `UPDATE balls
       SET commentary = $1
       WHERE id = $2
       RETURNING *`,
      [commentary, job.ball_id]
    );

    if (ballResult.rows.length === 0) {
      throw new Error(`Delivery ${job.ball_id} was not found`);
    }

    savedBall = ballResult.rows[0];

    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error(
        "[Commentary Worker] Rollback failed:",
        rollbackError.message
      );
    }

    throw error;
  } finally {
    client.release();
  }

  // Broadcast only after the database transaction has committed.
  broadcastCommentary(savedBall.match_id, savedBall);

  console.log(
    `[Commentary Worker] AI commentary saved for seq ${savedBall.seq}`
  );
}

/**
 * Schedule a retry without losing the persistent job.
 */
async function retryJob(job, error) {
  const errorText = String(error.message || error).slice(0, 2000);

  if (job.attempts >= MAX_ATTEMPTS) {
    await pool.query(
      `UPDATE commentary_jobs
       SET status = 'failed',
           locked_until = NULL,
           last_error = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [errorText, job.id]
    );

    console.error(
      `[Commentary Worker] Job ${job.id} permanently failed after ${job.attempts} attempts.`
    );
    return;
  }

  const retryDelay = getRetryDelay(job.attempts);

  await pool.query(
    `UPDATE commentary_jobs
     SET status = 'pending',
         available_at = NOW() + ($1 * INTERVAL '1 millisecond'),
         locked_until = NULL,
         last_error = $2,
         updated_at = NOW()
     WHERE id = $3
       AND status = 'processing'`,
    [retryDelay, errorText, job.id]
  );

  console.warn(
    `[Commentary Worker] Job ${job.id} failed. ` +
    `Retrying in ${Math.ceil(retryDelay / 1000)} seconds.`
  );
}
/**
 * Process one queued delivery.
 */
async function processOneJob() {
  // Do not claim jobs while AI providers are cooling down.
  const cooldownRemainingMs =
  getAIProvidersNextAvailableInMs();

if (cooldownRemainingMs > 0) {
  return false;
}

  const job = await claimOneJob();

  if (!job) return false;

  try {
    const result = await pool.query(
      `SELECT *
       FROM balls
       WHERE id = $1`,
      [job.ball_id]
    );

    if (result.rows.length === 0) {
      throw new Error(`Delivery ${job.ball_id} not found`);
    }

    const ball = result.rows[0];

    // Always generate AI commentary. Existing template text is provisional.
    const commentary = await generateBallCommentary(ball);

    await completeJob(job, commentary);

    return true;
  } catch (error) {
    console.error(
      `[Commentary Worker] Job ${job.id} failed:`,
      error.message
    );

    try {
      await retryJob(job, error);
    } catch (retryError) {
      console.error(
        `[Commentary Worker] Could not schedule retry for job ${job.id}:`,
        retryError.message
      );
    }

    return true;
  }
}

/**
 * Persistent background polling loop.
 */
async function runWorker() {
  console.log("[Commentary Worker] Started.");

  while (workerRunning) {
    try {
      const processed = await processOneJob();

      if (!processed && workerRunning) {
        await sleep(POLL_INTERVAL_MS);
      }
    } catch (error) {
      console.error(
        "[Commentary Worker] Polling error:",
        error.message
      );

      if (workerRunning) {
        await sleep(POLL_INTERVAL_MS);
      }
    }
  }

  console.log("[Commentary Worker] Stopped.");
}

export function startCommentaryWorker() {
  if (workerRunning) return;

  workerRunning = true;
  workerPromise = runWorker();

  console.log("[Commentary Worker] Recovery worker initialized.");
}

export async function stopCommentaryWorker() {
  workerRunning = false;

  if (workerPromise) {
    await workerPromise;
    workerPromise = null;
  }
}
