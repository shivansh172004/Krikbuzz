import pool from "../config/database.js";
import { broadcastCommentary } from "../sockets/matchSocket.js";
import { generateBallCommentary } from "./commentaryService.js";
import {
  getAIProviderCooldownRemainingMs,
} from "./aiProvider.js";

const POLL_INTERVAL_MS = 3000;
const JOB_LOCK_MS = 5 * 60 * 1000;
const BASE_RETRY_DELAY_MS = 10 * 1000;
const MAX_RETRY_DELAY_MS = 5 * 60 * 1000;

let workerRunning = false;
let workerPromise = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelay(attempts) {
  const exponent = Math.min(
    Math.max(attempts - 1, 0),
    5
  );

  const exponentialDelay = Math.min(
    BASE_RETRY_DELAY_MS * (2 ** exponent),
    MAX_RETRY_DELAY_MS
  );

  const providerCooldown =
    getAIProviderCooldownRemainingMs();

  return Math.max(
    exponentialDelay,
    providerCooldown + 5000
  );
}

/**
 * Atomically claim one pending or abandoned job.
 * SKIP LOCKED allows multiple backend instances to work safely.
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
       ORDER BY available_at ASC, id ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     RETURNING *`,
    [JOB_LOCK_MS]
  );

  return result.rows[0] || null;
}

/**
 * Save commentary and complete the job atomically.
 */
async function completeJob(job, commentary) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const ballResult = await client.query(
      `UPDATE balls
       SET commentary = $1
       WHERE id = $2
         AND commentary IS NULL
       RETURNING *`,
      [commentary, job.ball_id]
    );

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

    await client.query("COMMIT");

    if (ballResult.rows.length > 0) {
      const savedBall = ballResult.rows[0];

      broadcastCommentary(
        savedBall.match_id,
        savedBall
      );

      console.log(
        `[Commentary Worker] Completed job ${job.id}, ` +
        `delivery ${savedBall.seq}`
      );
    } else {
      console.log(
        `[Commentary Worker] Job ${job.id} completed; ` +
        "delivery already had commentary."
      );
    }
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error(
        "[Commentary Worker] Completion rollback failed:",
        rollbackError.message
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

/**
 * Return a failed job to pending state with a delayed retry.
 */
async function retryJob(job, error) {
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
    [
      retryDelay,
      String(error.message || error).slice(0, 2000),
      job.id,
    ]
  );

  console.warn(
    `[Commentary Worker] Job ${job.id} failed. ` +
    `Retrying in ${Math.ceil(retryDelay / 1000)} seconds.`
  );
}

/**
 * Process one job without holding a database transaction
 * while communicating with the AI provider.
 */
async function processOneJob() {
  const job = await claimOneJob();

  if (!job) {
    return false;
  }

  try {
    const ballResult = await pool.query(
      `SELECT *
       FROM balls
       WHERE id = $1`,
      [job.ball_id]
    );

    if (ballResult.rows.length === 0) {
      throw new Error(`Delivery ${job.ball_id} not found`);
    }

    const ball = ballResult.rows[0];

    if (ball.commentary) {
      await completeJob(job, ball.commentary);
      return true;
    }

    const commentary = await generateBallCommentary(ball);

    if (!commentary || !commentary.trim()) {
      throw new Error("AI returned empty commentary");
    }

    await completeJob(job, commentary.trim());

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
 * Main polling loop.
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
  if (workerRunning) {
    return;
  }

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
