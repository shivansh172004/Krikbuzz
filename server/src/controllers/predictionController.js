
import pool from "../config/database.js";

const VALID_BUCKETS = ["0-5", "6-10", "11+"];

export const submitPrediction = async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const { id: matchId } = req.params;
    const { innings, over, bucket } = req.body;
    const userId = req.user.id;

    // Validate prediction input.
    if (
      !Number.isInteger(innings) ||
      !Number.isInteger(over) ||
      innings < 1 ||
      over < 1 ||
      !VALID_BUCKETS.includes(bucket)
    ) {
      return res.status(400).json({
        message: "Invalid prediction details",
      });
    }

    await client.query("BEGIN");
    transactionStarted = true;

    // Lock match row to prevent race conditions with deliveries.
    const matchResult = await client.query(
      `SELECT
         id,
         status,
         current_innings,
         cycle_number,
         legal_balls
       FROM matches
       WHERE id = $1
       FOR UPDATE`,
      [matchId],
    );

    if (matchResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Match not found",
      });
    }

    const match = matchResult.rows[0];
    const cycleNumber = match.cycle_number;

    if (match.status !== "live") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message: "Predictions are not available for this match",
      });
    }

    if (innings !== match.current_innings) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        message: "Invalid innings",
      });
    }

    // API over numbers are one-based.
    // A prediction is open for the current over if it has not started.
    // Otherwise, it is open for the following over.
    const legalBalls = Number(match.legal_balls);
    const currentOver = Math.floor(legalBalls / 6) + 1;

    const nextOver =
      legalBalls % 6 === 0
        ? currentOver
        : currentOver + 1;

    if (over !== nextOver) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message: `Predictions are currently open for over ${nextOver}`,
      });
    }

    // Save one prediction per user, match, cycle, innings and over.
    const result = await client.query(
      `INSERT INTO predictions (
         user_id,
         match_id,
         cycle_number,
         innings,
         over_number,
         bucket
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (
         user_id,
         match_id,
         cycle_number,
         innings,
         over_number
       )
       DO NOTHING
       RETURNING
         id,
         user_id,
         match_id,
         cycle_number,
         innings,
         over_number,
         bucket,
         points`,
      [userId, matchId, cycleNumber, innings, over, bucket],
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message: "You have already submitted a prediction for this over",
      });
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      message: "Prediction submitted successfully",
      prediction: result.rows[0],
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Prediction error:", error);

    return res.status(500).json({
      message: "Unable to submit prediction",
    });
  } finally {
    client.release();
  }
};


export const getLeaderboard = async (req, res) => {
  try {
    const { id: matchId } = req.params;

    const result = await pool.query(
      `SELECT
         u.id AS user_id,
         u.name,
         COALESCE(SUM(p.points), 0)::int AS total_points,
         COUNT(p.id)::int AS predictions_count
       FROM predictions p
       INNER JOIN users u ON u.id = p.user_id
       WHERE p.match_id = $1
       GROUP BY u.id, u.name
       ORDER BY total_points DESC, u.name ASC`,
      [matchId]
    );

    return res.status(200).json({
      leaderboard: result.rows,
    });
  } catch (error) {
    console.error("Leaderboard error:", error);

    return res.status(500).json({
      message: "Failed to fetch leaderboard",
    });
  }
};
