import { queueBallCommentary } from "../services/commentaryService.js";
import pool from "../config/database.js";
import matchState from "./matchState.js";
import { broadcastBall } from "../sockets/matchSocket.js";

const BATTERS = ["Rohit Sharma", "Virat Kohli", "Shubman Gill"];
const BOWLERS = ["Mitchell Starc", "Pat Cummins", "Josh Hazlewood"];

const MAX_OVERS = 20;
const MAX_WICKETS = 10;
const DELIVERY_INTERVAL = 3000;

let simulatorTimeout = null;
let simulatorBusy = false;

function generateDelivery() {
  const outcomes = [
    { batterRuns: 0, extras: 0, isWicket: false },
    { batterRuns: 1, extras: 0, isWicket: false },
    { batterRuns: 2, extras: 0, isWicket: false },
    { batterRuns: 3, extras: 0, isWicket: false },
    { batterRuns: 4, extras: 0, isWicket: false },
    { batterRuns: 6, extras: 0, isWicket: false },
    { batterRuns: 0, extras: 0, isWicket: true },
    {
      batterRuns: 0,
      extras: 1,
      isWicket: false,
      extraType: "wide",
      isLegal: false,
    },
    {
      batterRuns: 0,
      extras: 1,
      isWicket: false,
      extraType: "no-ball",
      isLegal: false,
    },
  ];

  const outcome = outcomes[Math.floor(Math.random() * outcomes.length)];

  return {
    ...outcome,
    isLegal: outcome.isLegal ?? true,
    batter: BATTERS[Math.floor(Math.random() * BATTERS.length)],
    bowler: BOWLERS[Math.floor(Math.random() * BOWLERS.length)],
  };
}

function inningsFinished() {
  return (
    matchState.wickets >= MAX_WICKETS ||
    matchState.legalBalls >= MAX_OVERS * 6
  );
}

async function finishInnings() {
  const client = await pool.connect();

  let nextState;

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT cycle_number, current_innings
       FROM matches
       WHERE id = $1
       FOR UPDATE`,
      [matchState.matchId]
    );

    if (result.rows.length === 0) {
      throw new Error("Demo match not found");
    }

    const savedMatch = result.rows[0];

    if (
      Number(savedMatch.cycle_number) !== matchState.cycleNumber ||
      Number(savedMatch.current_innings) !== matchState.innings
    ) {
      throw new Error("Match state changed unexpectedly");
    }

    if (matchState.innings === 1) {
      // First innings ends. Start the second innings.
      await client.query(
        `UPDATE matches
         SET current_innings = 2,
             total_runs = 0,
             wickets = 0,
             legal_balls = 0,
             status = 'live'
         WHERE id = $1`,
        [matchState.matchId]
      );

      nextState = {
        cycleNumber: matchState.cycleNumber,
        innings: 2,
      };

      console.log(
        `Cycle ${matchState.cycleNumber}: second innings started.`
      );
    } else {
      // Second innings ends. Start a fresh match cycle.
      const nextCycle = matchState.cycleNumber + 1;

      await client.query(
        `UPDATE matches
         SET cycle_number = $1,
             current_innings = 1,
             total_runs = 0,
             wickets = 0,
             legal_balls = 0,
             status = 'live'
         WHERE id = $2`,
        [nextCycle, matchState.matchId]
      );

      nextState = {
        cycleNumber: nextCycle,
        innings: 1,
      };

      console.log(
        `Match cycle completed. Starting cycle ${nextCycle}.`
      );
    }

    await client.query("COMMIT");

    // Update memory only after successful database commit.
    matchState.cycleNumber = nextState.cycleNumber;
    matchState.innings = nextState.innings;
    matchState.totalRuns = 0;
    matchState.wickets = 0;
    matchState.legalBalls = 0;

  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Innings rollback error:", rollbackError);
    }

    throw error;
  } finally {
    client.release();
  }
}

async function simulateDelivery() {
  if (simulatorBusy || matchState.isCompleted) {
    return null;
  }

  simulatorBusy = true;

  try {
    const delivery = generateDelivery();

    const nextSeq = matchState.seq + 1;
    const previousLegalBalls = matchState.legalBalls;

    const nextLegalBalls =
      previousLegalBalls + (delivery.isLegal ? 1 : 0);

    const previousOver = Math.floor(previousLegalBalls / 6);
    const nextOver = Math.floor(nextLegalBalls / 6);

    const overCompleted =
      delivery.isLegal && nextOver > previousOver;

    const overNumber = previousOver;
    const ballNumber = (previousLegalBalls % 6) + 1;

    const totalRuns = delivery.batterRuns + delivery.extras;

    const client = await pool.connect();
    let savedBall;

    try {
      await client.query("BEGIN");

      // Lock the match row.
      const matchResult = await client.query(
        `SELECT cycle_number, current_innings, status
         FROM matches
         WHERE id = $1
         FOR UPDATE`,
        [matchState.matchId]
      );

      if (matchResult.rows.length === 0) {
        throw new Error("Demo match not found");
      }

      const savedMatch = matchResult.rows[0];

      if (
        Number(savedMatch.cycle_number) !== matchState.cycleNumber ||
        Number(savedMatch.current_innings) !== matchState.innings ||
        savedMatch.status !== "live"
      ) {
        throw new Error(
          "Simulator and database match state differ"
        );
      }

      // Save delivery.
      const result = await client.query(
        `INSERT INTO balls (
          match_id,
          cycle_number,
          seq,
          innings,
          over_number,
          ball_number,
          batter,
          bowler,
          batter_runs,
          extras,
          total_runs,
          extra_type,
          is_wicket,
          is_legal
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        RETURNING *`,
        [
          matchState.matchId,
          matchState.cycleNumber,
          nextSeq,
          matchState.innings,
          overNumber,
          ballNumber,
          delivery.batter,
          delivery.bowler,
          delivery.batterRuns,
          delivery.extras,
          totalRuns,
          delivery.extraType ?? null,
          delivery.isWicket,
          delivery.isLegal,
        ]
      );

      savedBall = result.rows[0];

      // Update match score.
      await client.query(
        `UPDATE matches
         SET total_runs = $1,
             wickets = $2,
             legal_balls = $3
         WHERE id = $4`,
        [
          matchState.totalRuns + totalRuns,
          matchState.wickets + (delivery.isWicket ? 1 : 0),
          nextLegalBalls,
          matchState.matchId,
        ]
      );

      // Queue scoring job inside the same transaction.
      if (overCompleted) {
        await client.query(
          `INSERT INTO over_scoring_jobs (
            match_id,
            cycle_number,
            innings,
            over_number
          )
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (
            match_id,
            cycle_number,
            innings,
            over_number
          )
          DO NOTHING`,
          [
            matchState.matchId,
            matchState.cycleNumber,
            matchState.innings,
            previousOver + 1,
          ]
        );

        console.log(
          `Scoring job queued: cycle ${matchState.cycleNumber}, ` +
          `innings ${matchState.innings}, over ${previousOver + 1}`
        );
      }

      // Commit delivery, score and scoring job together.
      await client.query("COMMIT");

    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Delivery rollback error:", rollbackError);
      }

      throw error;
    } finally {
      client.release();
    }

    // Update memory only after successful database commit.
    matchState.seq = nextSeq;
    matchState.legalBalls = nextLegalBalls;
    matchState.totalRuns += totalRuns;

    if (delivery.isWicket) {
      matchState.wickets += 1;
    }

// Broadcast immediately. Never wait for Gemini.
broadcastBall(matchState.matchId, savedBall);

// Generate and save AI commentary asynchronously.
queueBallCommentary(savedBall);

console.log("New delivery:", savedBall);

    // Check innings completion BEFORE returning.
    if (inningsFinished()) {
      console.log(
        `Innings ${matchState.innings} finished: ` +
        `${matchState.totalRuns}/${matchState.wickets}`
      );

      await finishInnings();
    }

    return savedBall;

  } catch (error) {
    console.error("Simulator error:", error);
    return null;

  } finally {
    simulatorBusy = false;
  }
}

async function restoreMatchState() {
  const matchResult = await pool.query(
    `SELECT current_innings, cycle_number, status
     FROM matches
     WHERE id = $1`,
    [matchState.matchId]
  );

  if (matchResult.rows.length === 0) {
    throw new Error("Demo match not found in database");
  }

  const savedMatch = matchResult.rows[0];

  matchState.cycleNumber = Number(savedMatch.cycle_number);

  // If the last cycle was completed before a restart,
  // start a new cycle instead of permanently stopping.
  if (savedMatch.status === "completed") {
    const nextCycle = matchState.cycleNumber + 1;

    await pool.query(
      `UPDATE matches
       SET cycle_number = $1,
           current_innings = 1,
           total_runs = 0,
           wickets = 0,
           legal_balls = 0,
           status = 'live'
       WHERE id = $2
         AND status = 'completed'`,
      [nextCycle, matchState.matchId]
    );

    matchState.cycleNumber = nextCycle;
    matchState.innings = 1;
    matchState.totalRuns = 0;
    matchState.wickets = 0;
    matchState.legalBalls = 0;
    matchState.isCompleted = false;

    console.log(`Restored by starting cycle ${nextCycle}.`);

  } else {
    matchState.innings = Number(savedMatch.current_innings);

    const sequenceResult = await pool.query(
      `SELECT COALESCE(MAX(seq), 0)::int AS seq
       FROM balls
       WHERE match_id = $1`,
      [matchState.matchId]
    );

    const scoreResult = await pool.query(
      `SELECT
         COALESCE(SUM(total_runs), 0)::int AS total_runs,
         COALESCE(COUNT(*) FILTER (WHERE is_legal), 0)::int
           AS legal_balls,
         COALESCE(COUNT(*) FILTER (WHERE is_wicket), 0)::int
           AS wickets
       FROM balls
       WHERE match_id = $1
         AND cycle_number = $2
         AND innings = $3`,
      [
        matchState.matchId,
        matchState.cycleNumber,
        matchState.innings,
      ]
    );

    matchState.seq = Number(sequenceResult.rows[0].seq);

    const saved = scoreResult.rows[0];

    matchState.totalRuns = Number(saved.total_runs);
    matchState.legalBalls = Number(saved.legal_balls);
    matchState.wickets = Number(saved.wickets);
    matchState.isCompleted = false;
  }

  console.log("Match state restored:", matchState);
}

function scheduleNextDelivery() {
  if (!matchState.isRunning || matchState.isCompleted) {
    return;
  }

  simulatorTimeout = setTimeout(async () => {
    await simulateDelivery();
    scheduleNextDelivery();
  }, DELIVERY_INTERVAL);
}

export async function startSimulator() {
  if (matchState.isRunning) {
    return;
  }

  await restoreMatchState();

  // Immediately finish an innings that was already complete
  // when the server restarted.
  if (inningsFinished()) {
    console.log(
      `Restored innings ${matchState.innings} is already complete.`
    );

    await finishInnings();
  }

  matchState.isRunning = true;

  console.log("Cricket simulator started!");

  scheduleNextDelivery();
}

// Allows an authenticated admin to trigger one delivery manually.
export async function simulateNextDelivery(matchId) {
  if (matchId !== matchState.matchId) {
    return {
      success: false,
      status: 404,
      message: "Match not found in simulator",
    };
  }

  if (!matchState.isRunning) {
    return {
      success: false,
      status: 409,
      message: "Simulator is not running",
    };
  }

  if (simulatorBusy) {
    return {
      success: false,
      status: 409,
      message: "Simulator is currently processing a delivery",
    };
  }

  if (matchState.isCompleted) {
    return {
      success: false,
      status: 409,
      message: "Match simulation is completed",
    };
  }

  const ball = await simulateDelivery();

  if (!ball) {
    return {
      success: false,
      status: 500,
      message: "Unable to simulate delivery",
    };
  }

  return {
    success: true,
    ball,
  };
}
