
import pool from "../config/database.js";

export const getMatches = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         team_a,
         team_b,
         status,
         cycle_number,
         current_innings,
         total_runs,
         wickets,
         legal_balls,
         CASE
           WHEN legal_balls = 0 THEN 0
           ELSE ROUND(
             (total_runs::numeric / legal_balls) * 6, 2
           )
         END AS run_rate
       FROM matches
       ORDER BY created_at DESC`
    );

    return res.status(200).json({
      matches: result.rows,
    });
  } catch (error) {
    console.error("Get matches error:", error);

    return res.status(500).json({
      message: "Unable to fetch matches",
    });
  }
};

export const getMatchBalls = async (req, res) => {
  try {
    const { id } = req.params;
    const since = Number(req.query.since || 0);

    if (!Number.isSafeInteger(since) || since < 0) {
      return res.status(400).json({
        message: "Invalid sequence number",
      });
    }

    // Sequence is global across all innings and match cycles.
    // This allows clients to reconnect without missing deliveries.
    const result = await pool.query(
      `SELECT *
       FROM balls
       WHERE match_id = $1
         AND seq > $2
       ORDER BY seq ASC`,
      [id, since]
    );

    return res.status(200).json({
      balls: result.rows,
    });
  } catch (error) {
    console.error("Get match balls error:", error);

    return res.status(500).json({
      message: "Unable to fetch match deliveries",
    });
  }
};
