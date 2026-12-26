import pool from "../config/database.js";

// Common questions are answered straight from PostgreSQL with no AI call.
// Patterns match the full question so anything unusual still goes to the AI.
const START = "^(?:(?:who|what) ?(?:is|s|are) )?(?:the )?";
const END = "(?: (?:in|of) (?:this|the) match| so far| today| now)?$";
const pattern = (middle) => new RegExp(START + middle + END);

const TOP_SCORER = pattern("(?:top|highest|leading|best) (?:run )?(?:scorer|batter|batsman)");
const TOP_BOWLER = pattern("(?:top|highest|leading|best) (?:wicket ?taker|bowler)");
const SCORE = pattern("(?:current )?(?:score|run rate)(?: (?:overs )?and run rate)?");

const overs = (balls) => `${Math.floor(balls / 6)}.${balls % 6}`;

export async function quickAnswer(question, match) {
  const text = question
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return null;

  const params = [match.id, match.cycle_number];
  const teamOf = (innings) => (innings === 1 ? match.team_a : match.team_b);

  if (SCORE.test(text)) {
    const balls = Number(match.legal_balls);
    const totalRuns = Number(match.total_runs);
    const rate = balls ? ((totalRuns * 6) / balls).toFixed(2) : "0.00";

    return `${teamOf(Number(match.current_innings))} are ${totalRuns}/${match.wickets} after ${overs(balls)} overs, run rate ${rate}.`;
  }

  const bowling = TOP_BOWLER.test(text);
  if (!bowling && !TOP_SCORER.test(text)) return null;

  // Covers both innings of the current cycle.
  const { rows } = await pool.query(
    bowling
      ? `SELECT innings, bowler AS name, COUNT(*) FILTER (WHERE is_wicket)::int AS value
         FROM balls
         WHERE match_id = $1 AND cycle_number = $2
         GROUP BY innings, bowler
         ORDER BY value DESC, name`
      : `SELECT innings, batter AS name, SUM(batter_runs)::int AS value
         FROM balls
         WHERE match_id = $1 AND cycle_number = $2
         GROUP BY innings, batter
         ORDER BY value DESC, name`,
    params
  );

  if (rows.length === 0) return "No balls have been bowled in this match yet.";
  if (bowling && rows[0].value === 0) return "No wickets have fallen in this match yet.";

  // Bowlers belong to the fielding side (opposite innings team).
  const names = rows
    .filter((row) => row.value === rows[0].value)
    .map((row) => `${row.name} (${teamOf(bowling ? 3 - row.innings : row.innings)})`)
    .join(" and ");

  return bowling
    ? `Most wickets: ${names} with ${rows[0].value}.`
    : `Top scorer: ${names} with ${rows[0].value} runs.`;
}