
import { broadcastCommentary } from "../sockets/matchSocket.js";
import pool from "../config/database.js";
import { generateAIText } from "./aiProvider.js";

export async function generateBallCommentary(ball) {
  const prompt = `
You are a professional cricket commentator.

Generate exactly one short, exciting cricket commentary line
using ONLY the following delivery data.

Match: ${ball.match_id}
Innings: ${ball.innings}
Over: ${ball.over_number + 1}
Ball: ${ball.ball_number}
Batter: ${ball.batter}
Bowler: ${ball.bowler}
Batter runs: ${ball.batter_runs}
Extras: ${ball.extras}
Total runs: ${ball.total_runs}
Extra type: ${ball.extra_type || "None"}
Wicket: ${ball.is_wicket ? "Yes" : "No"}
Wicket type: ${ball.wicket_type || "Not specified"}

Rules:
- Do not invent events, statistics or player information.
- Do not claim a boundary unless batter runs are 4 or 6.
- Mention a wicket only if is_wicket is true.
- Keep commentary to one sentence.
- Do not add information outside the supplied delivery data.
- Return commentary text only.
`;

  const response = await generateAIText(prompt, {
    maxOutputTokens: 256,
  });

  return response.text;
}

function shouldGenerateCommentary(ball) {
  const isWicket = Boolean(ball.is_wicket);

  const isBoundary =
    Number(ball.batter_runs) === 4 ||
    Number(ball.batter_runs) === 6;

  const hasExtras = Number(ball.extras) > 0;

  const isOverComplete =
    Boolean(ball.is_legal) &&
    Number(ball.ball_number) === 6;

  return (
    isWicket ||
    isBoundary ||
    hasExtras ||
    isOverComplete
  );
}

export function queueBallCommentary(ball) {
  if (!ball?.id) return;

  if (!shouldGenerateCommentary(ball)) {
    return;
  }

  // AI generation remains independent of the simulator.
  void (async () => {
    try {
      const commentary = await generateBallCommentary(ball);

      const result = await pool.query(
        `UPDATE balls
         SET commentary = $1
         WHERE id = $2
         RETURNING *`,
        [commentary, ball.id]
      );

      if (result.rows.length > 0) {
        broadcastCommentary(ball.match_id, result.rows[0]);
      }

      console.log(
        `AI commentary saved for delivery ${ball.seq}`
      );
   } catch (error) {
  if (
    error.message ===
    "All AI providers are currently unavailable"
  ) {
    return;
  }

  console.error(
    `AI commentary failed for delivery ${ball.seq}:`,
    error.message
  );
}
  })();
}
