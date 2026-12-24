
import pool from "../config/database.js";


export const getMatches = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         m.id,
         m.team_a,
         m.team_b,
         m.status,
         m.cycle_number,
         m.current_innings,
         m.total_runs,
         m.wickets,
         m.legal_balls,
         CASE
           WHEN m.legal_balls = 0 THEN 0
           ELSE ROUND(
             (m.total_runs::numeric / m.legal_balls) * 6, 2
           )
         END AS run_rate,
       CASE
  WHEN EXISTS (
    SELECT 1
    FROM balls b
    WHERE b.match_id = m.id
      AND b.cycle_number = m.cycle_number
      AND b.innings = m.current_innings
      AND b.over_number = FLOOR(m.legal_balls / 6.0)
  )
  THEN FLOOR(m.legal_balls / 6.0) + 2
  ELSE FLOOR(m.legal_balls / 6.0) + 1
END AS prediction_over
       FROM matches m
       ORDER BY m.created_at DESC`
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

    const result = await pool.query(
      `SELECT *
       FROM balls
       WHERE match_id = $1 AND seq > $2
       ORDER BY seq ASC`,
      [id, since]
    );

    res.status(200).json({
      balls: result.rows,
    });
  } catch (error) {
    console.error("Get match balls error:", error);

    res.status(500).json({
      message: "Unable to fetch match deliveries",
    });
  }
};


export const getRecentMatchBalls = async (req, res) => {
  try {
    const { id } = req.params;

    const limit = Number(req.query.limit || 10);

    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        message: "Limit must be between 1 and 50",
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM (
         SELECT *
         FROM balls
         WHERE match_id = $1
         ORDER BY seq DESC
         LIMIT $2
       ) recent_balls
       ORDER BY seq ASC`,
      [id, limit]
    );

    return res.status(200).json({
      balls: result.rows,
    });
  } catch (error) {
    console.error("Get recent match balls error:", error);

    return res.status(500).json({
      message: "Unable to fetch recent match deliveries",
    });
  }
};
