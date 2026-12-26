import pool from "../config/database.js";
import { broadcastCommentary, viewerCount } from "../sockets/matchSocket.js";
import { generateBatchCommentary } from "./commentaryService.js";
import { getAIProvidersNextAvailableInMs } from "./aiProvider.js";

const POLL_INTERVAL_MS = 2000;
// At most 3 AI calls per minute, reserving quota for Fan Chat and Ask AI.
const MIN_CALL_GAP_MS = 20000;
// Covers every ball bowled between two calls (~10 in 20s).
const BATCH_SIZE = 12;
const MATCH_ID = "demo";

let workerRunning = false;
let workerPromise = null;
let lastCallAt = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Old balls keep their instant template line so backlogs never drain AI quota.
async function skipStaleJobs() {
  await pool.query(
    `UPDATE commentary_jobs
     SET status = 'completed',
         last_error = 'skipped: stale',
         completed_at = NOW(),
         updated_at = NOW()
     WHERE status = 'pending'
       AND id NOT IN (
         SELECT id
         FROM commentary_jobs
         WHERE status = 'pending'
         ORDER BY id DESC
         LIMIT $1
       )`,
    [BATCH_SIZE]
  );
}

async function claimBatch() {
  const result = await pool.query(
    `UPDATE commentary_jobs
     SET status = 'processing',
         attempts = attempts + 1,
         locked_until = NOW() + INTERVAL '5 minutes',
         updated_at = NOW()
     WHERE id IN (
       SELECT id
       FROM commentary_jobs
       WHERE status = 'pending'
       ORDER BY id DESC
       FOR UPDATE SKIP LOCKED
       LIMIT $1
     )
     RETURNING id, ball_id`,
    [BATCH_SIZE]
  );

  return result.rows;
}

async function finishJobs(ids, status, errorText) {
  await pool.query(
    `UPDATE commentary_jobs
     SET status = $2::varchar,
         last_error = $3,
         locked_until = NULL,
         completed_at = CASE
           WHEN $2::varchar = 'completed' THEN NOW()
           ELSE completed_at
         END,
         updated_at = NOW()
     WHERE id = ANY($1::bigint[])`,
    [ids, status, errorText]
  );
}

async function processBatch() {
  // Spend zero tokens when nobody is watching or all providers are cooling down.
  if (viewerCount(MATCH_ID) === 0) return;
  if (Date.now() - lastCallAt < MIN_CALL_GAP_MS) return;
  if (getAIProvidersNextAvailableInMs() > 0) return;

  await skipStaleJobs();

  const jobs = await claimBatch();
  if (jobs.length === 0) return;

  const jobIds = jobs.map((job) => job.id);

  try {
    const { rows: balls } = await pool.query(
      "SELECT * FROM balls WHERE id = ANY($1::bigint[]) ORDER BY seq ASC",
      [jobs.map((job) => job.ball_id)]
    );

    if (balls.length === 0) {
      await finishJobs(jobIds, "completed", null);
      return;
    }

    lastCallAt = Date.now();

    const lines = await generateBatchCommentary(balls);
    const updatedSeqs = new Set();

    for (const { seq, line } of lines) {
      if (updatedSeqs.has(seq)) continue;

      const ball = balls.find((item) => Number(item.seq) === seq);
      if (!ball) continue;

      const saved = await pool.query(
        "UPDATE balls SET commentary = $1 WHERE id = $2 RETURNING *",
        [line, ball.id]
      );

      if (saved.rows[0]) {
        updatedSeqs.add(seq);
        broadcastCommentary(ball.match_id, saved.rows[0]);
      }
    }

    await finishJobs(jobIds, "completed", null);

    console.log(
      `[Commentary Worker] Batch saved ${updatedSeqs.size}/${balls.length} AI lines.`
    );
  } catch (error) {
    // Template commentary stays in place, so we don't retry failed batches.
    console.error("[Commentary Worker] Batch failed:", error.message);
    await finishJobs(
      jobIds,
      "failed",
      String(error.message || error).slice(0, 2000)
    );
  }
}

async function runWorker() {
  console.log("[Commentary Worker] Started.");

  while (workerRunning) {
    try {
      await processBatch();
    } catch (error) {
      console.error("[Commentary Worker] Polling error:", error.message);
    }

    if (workerRunning) {
      await sleep(POLL_INTERVAL_MS);
    }
  }

  console.log("[Commentary Worker] Stopped.");
}

export function startCommentaryWorker() {
  if (workerRunning) return;

  workerRunning = true;
  workerPromise = runWorker();

  console.log("[Commentary Worker] Batch worker initialized.");
}

export async function stopCommentaryWorker() {
  workerRunning = false;

  if (workerPromise) {
    await workerPromise;
    workerPromise = null;
  }
}