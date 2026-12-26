
// import pool from "../config/database.js";

// const VALID_BUCKETS = ["0-5", "6-10", "11+"];

// export const submitPrediction = async (req, res) => {
//   const client = await pool.connect();
//   let transactionStarted = false;

//   try {
//     const { id: matchId } = req.params;
//     const { innings, over, bucket } = req.body;
//     const userId = req.user.id;

//     // Validate prediction input.
//     if (
//       !Number.isInteger(innings) ||
//       !Number.isInteger(over) ||
//       innings < 1 ||
//       over < 1 ||
//       !VALID_BUCKETS.includes(bucket)
//     ) {
//       return res.status(400).json({
//         message: "Invalid prediction details",
//       });
//     }

//     await client.query("BEGIN");
//     transactionStarted = true;

//     // Lock match row to prevent race conditions with deliveries.
//     const matchResult = await client.query(
//       `SELECT
//          id,
//          status,
//          current_innings,
//          cycle_number,
//          legal_balls
//        FROM matches
//        WHERE id = $1
//        FOR UPDATE`,
//       [matchId],
//     );

//     if (matchResult.rows.length === 0) {
//       await client.query("ROLLBACK");
//       transactionStarted = false;

//       return res.status(404).json({
//         message: "Match not found",
//       });
//     }

//     const match = matchResult.rows[0];
//     const cycleNumber = match.cycle_number;

//     if (match.status !== "live") {
//       await client.query("ROLLBACK");
//       transactionStarted = false;

//       return res.status(409).json({
//         message: "Predictions are not available for this match",
//       });
//     }

//     if (innings !== match.current_innings) {
//       await client.query("ROLLBACK");
//       transactionStarted = false;

//       return res.status(400).json({
//         message: "Invalid innings",
//       });
//     }

   
// // API over numbers are one-based.
// // Check whether any delivery has already started the candidate over.

// const legalBalls = Number(match.legal_balls);

// const candidateOver = Math.floor(legalBalls / 6) + 1;

// const overStartedResult = await client.query(
//   `SELECT EXISTS (
//      SELECT 1
//      FROM balls
//      WHERE match_id = $1
//        AND cycle_number = $2
//        AND innings = $3
//        AND over_number = $4
//    ) AS started`,
//   [
//     matchId,
//     cycleNumber,
//     innings,
//     candidateOver - 1,
//   ]
// );

// const nextOver = overStartedResult.rows[0].started
//   ? candidateOver + 1
//   : candidateOver;

// if (over !== nextOver) {
//   await client.query("ROLLBACK");
//   transactionStarted = false;

//   return res.status(409).json({
//     message: `Predictions are currently open for over ${nextOver}`,
//   });
// }


//     // Save one prediction per user, match, cycle, innings and over.
//     const result = await client.query(
//       `INSERT INTO predictions (
//          user_id,
//          match_id,
//          cycle_number,
//          innings,
//          over_number,
//          bucket
//        )
//        VALUES ($1, $2, $3, $4, $5, $6)
//        ON CONFLICT (
//          user_id,
//          match_id,
//          cycle_number,
//          innings,
//          over_number
//        )
//        DO NOTHING
//        RETURNING
//          id,
//          user_id,
//          match_id,
//          cycle_number,
//          innings,
//          over_number,
//          bucket,
//          points`,
//       [userId, matchId, cycleNumber, innings, over, bucket],
//     );

//     if (result.rows.length === 0) {
//       await client.query("ROLLBACK");
//       transactionStarted = false;

//       return res.status(409).json({
//         message: "You have already submitted a prediction for this over",
//       });
//     }

//     await client.query("COMMIT");
//     transactionStarted = false;

//     return res.status(201).json({
//       message: "Prediction submitted successfully",
//       prediction: result.rows[0],
//     });
//   } catch (error) {
//     if (transactionStarted) {
//       await client.query("ROLLBACK");
//     }

//     console.error("Prediction error:", error);

//     return res.status(500).json({
//       message: "Unable to submit prediction",
//     });
//   } finally {
//     client.release();
//   }
// };


// export const getLeaderboard = async (req, res) => {
//   try {
//     const { id: matchId } = req.params;

//     const result = await pool.query(
//       `SELECT
//          u.id AS user_id,
//          u.name,
//          COALESCE(SUM(p.points), 0)::int AS total_points,
//          COUNT(p.id)::int AS predictions_count
//        FROM predictions p
//        INNER JOIN users u ON u.id = p.user_id
//        WHERE p.match_id = $1
//        GROUP BY u.id, u.name
//        ORDER BY total_points DESC, u.name ASC`,
//       [matchId]
//     );

//     return res.status(200).json({
//       leaderboard: result.rows,
//     });
//   } catch (error) {
//     console.error("Leaderboard error:", error);

//     return res.status(500).json({
//       message: "Failed to fetch leaderboard",
//     });
//   }
// };


// export const getMyPrediction = async (req, res) => {
//   try {
//     const { id: matchId } = req.params;
//     const userId = req.user.id;

//     const matchResult = await pool.query(
//       `SELECT cycle_number, current_innings
//        FROM matches
//        WHERE id = $1`,
//       [matchId]
//     );

//     if (matchResult.rows.length === 0) {
//       return res.status(404).json({
//         message: "Match not found",
//       });
//     }

//     const { cycle_number, current_innings } = matchResult.rows[0];

//     const legalBallsResult = await pool.query(
//       `SELECT legal_balls
//        FROM matches
//        WHERE id = $1`,
//       [matchId]
//     );

//     const legalBalls = Number(legalBallsResult.rows[0].legal_balls);

//     const candidateOver = Math.floor(legalBalls / 6) + 1;

//     const overStartedResult = await pool.query(
//       `SELECT EXISTS (
//          SELECT 1
//          FROM balls
//          WHERE match_id = $1
//            AND cycle_number = $2
//            AND innings = $3
//            AND over_number = $4
//        ) AS started`,
//       [
//         matchId,
//         cycle_number,
//         current_innings,
//         candidateOver - 1,
//       ]
//     );

//     const predictionOver = overStartedResult.rows[0].started
//       ? candidateOver + 1
//       : candidateOver;

//     const result = await pool.query(
//       `SELECT
//          id,
//          user_id,
//          match_id,
//          cycle_number,
//          innings,
//          over_number,
//          bucket,
//          points,
//          created_at
//        FROM predictions
//        WHERE user_id = $1
//          AND match_id = $2
//          AND cycle_number = $3
//          AND innings = $4
//          AND over_number = $5`,
//       [
//         userId,
//         matchId,
//         cycle_number,
//         current_innings,
//         predictionOver,
//       ]
//     );

//     return res.status(200).json({
//       prediction: result.rows[0] || null,
//       prediction_over: predictionOver,
//     });
//   } catch (error) {
//     console.error("Get my prediction error:", error);

//     return res.status(500).json({
//       message: "Unable to fetch your prediction",
//     });
//   }
// };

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
    // Check whether any delivery has already started the candidate over.
    const legalBalls = Number(match.legal_balls);
    const candidateOver = Math.floor(legalBalls / 6) + 1;

    const overStartedResult = await client.query(
      `SELECT EXISTS (
         SELECT 1
         FROM balls
         WHERE match_id = $1
           AND cycle_number = $2
           AND innings = $3
           AND over_number = $4
       ) AS started`,
      [matchId, cycleNumber, innings, candidateOver - 1],
    );

    const nextOver = overStartedResult.rows[0].started
      ? candidateOver + 1
      : candidateOver;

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
      [matchId],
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

export const getMyPrediction = async (req, res) => {
  try {
    const { id: matchId } = req.params;
    const userId = req.user.id;

    const matchResult = await pool.query(
      `SELECT cycle_number, current_innings, legal_balls
       FROM matches
       WHERE id = $1`,
      [matchId],
    );

    if (matchResult.rows.length === 0) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    const { cycle_number, current_innings } = matchResult.rows[0];
    const legalBalls = Number(matchResult.rows[0].legal_balls);
    const candidateOver = Math.floor(legalBalls / 6) + 1;

    const overStartedResult = await pool.query(
      `SELECT EXISTS (
         SELECT 1
         FROM balls
         WHERE match_id = $1
           AND cycle_number = $2
           AND innings = $3
           AND over_number = $4
       ) AS started`,
      [matchId, cycle_number, current_innings, candidateOver - 1],
    );

    const predictionOver = overStartedResult.rows[0].started
      ? candidateOver + 1
      : candidateOver;

    const result = await pool.query(
      `SELECT
         id,
         user_id,
         match_id,
         cycle_number,
         innings,
         over_number,
         bucket,
         points,
         created_at
       FROM predictions
       WHERE user_id = $1
         AND match_id = $2
         AND cycle_number = $3
         AND innings = $4
         AND over_number = $5`,
      [userId, matchId, cycle_number, current_innings, predictionOver],
    );

    return res.status(200).json({
      prediction: result.rows[0] || null,
      prediction_over: predictionOver,
    });
  } catch (error) {
    console.error("Get my prediction error:", error);

    return res.status(500).json({
      message: "Unable to fetch your prediction",
    });
  }
};