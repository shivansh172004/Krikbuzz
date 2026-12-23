
import pool from "../config/database.js";

function getBucket(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

function calculatePoints(predicted, actual) {
  if (predicted === actual) return 10;

  const buckets = ["0-5", "6-10", "11+"];

  const predictedIndex = buckets.indexOf(predicted);
  const actualIndex = buckets.indexOf(actual);

  return Math.abs(predictedIndex - actualIndex) === 1 ? 3 : 0;
}

export async function scoreCompletedOver(
  matchId,
  cycleNumber,
  innings,
  overNumber
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // API overNumber is one-based.
    // Database over_number is zero-based.
    const overIndex = overNumber - 1;

    // Calculate runs from this exact cycle, innings and over.
    const ballResult = await client.query(
      `SELECT
         COALESCE(SUM(total_runs), 0)::int AS runs
       FROM balls
       WHERE match_id = $1
         AND cycle_number = $2
         AND innings = $3
         AND over_number = $4`,
      [matchId, cycleNumber, innings, overIndex]
    );

    const runs = ballResult.rows[0].runs;
    const actualBucket = getBucket(runs);

    // Fetch only predictions for this completed over.
    const predictions = await client.query(
      `SELECT id, bucket
       FROM predictions
       WHERE match_id = $1
         AND cycle_number = $2
         AND innings = $3
         AND over_number = $4`,
      [matchId, cycleNumber, innings, overNumber]
    );

    for (const prediction of predictions.rows) {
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

    await client.query("COMMIT");

    console.log(
      `Cycle ${cycleNumber} | Innings ${innings} | ` +
      `Over ${overNumber} completed | Runs: ${runs} | ` +
      `Bucket: ${actualBucket} | Predictions scored: ${predictions.rows.length}`
    );

  } catch (error) {
  try {
    await client.query("ROLLBACK");
  } catch (rollbackError) {
    console.error("Prediction scoring rollback error:", rollbackError);
  }

  console.error("Prediction scoring error:", error);
  throw error;
} finally {
  client.release();
}
}
