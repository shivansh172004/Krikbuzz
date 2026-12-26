
// import { broadcastCommentary } from "../sockets/matchSocket.js";
// import pool from "../config/database.js";
// import { generateAIText } from "./aiProvider.js";

// export async function generateBallCommentary(ball) {
//   const prompt = `
// You are a professional cricket commentator.

// Generate exactly one short, exciting commentary line
// using ONLY the following delivery data.

// Match: ${ball.match_id}
// Innings: ${ball.innings}
// Over: ${Number(ball.over_number) + 1}
// Ball: ${ball.ball_number}
// Batter: ${ball.batter}
// Bowler: ${ball.bowler}
// Batter runs: ${ball.batter_runs}
// Extras: ${ball.extras}
// Total runs: ${ball.total_runs}
// Extra type: ${ball.extra_type || "None"}
// Wicket: ${ball.is_wicket ? "Yes" : "No"}
// Wicket type: ${ball.wicket_type || "Not specified"}

// Rules:
// - Do not invent events, statistics or player information.
// - Do not claim a boundary unless batter runs are 4 or 6.
// - Mention a wicket only if is_wicket is true.
// - Keep commentary to one sentence.
// - Do not add information outside the supplied delivery data.
// - Return commentary text only.
// `;

//   const response = await generateAIText(prompt, {
//     maxOutputTokens: 256,
//   });

//   const commentary = response?.text?.trim();

//   if (!commentary) {
//     throw new Error("AI returned empty commentary");
//   }

//   return commentary;
// }

// /**
//  * Generate commentary asynchronously for every saved delivery.
//  * This function must never block the match simulator.
//  */
// export function queueBallCommentary(ball) {
//   if (!ball?.id || !ball?.match_id || ball.seq == null) {
//     console.error("[Commentary] Invalid delivery data");
//     return;
//   }

//   void (async () => {
//     try {
//       const commentary = await generateBallCommentary(ball);

//       const result = await pool.query(
//         `UPDATE balls
//          SET commentary = $1
//          WHERE id = $2
//            AND commentary IS NULL
//          RETURNING *`,
//         [commentary, ball.id]
//       );

//       if (result.rows.length > 0) {
//         broadcastCommentary(ball.match_id, result.rows[0]);

//         console.log(
//           `[Commentary] Saved for delivery ${ball.seq}`
//         );
//       }
//     } catch (error) {
//       if (
//         error.message ===
//         "All AI providers are currently unavailable"
//       ) {
//         console.warn(
//           `[Commentary] Providers unavailable for delivery ${ball.seq}`
//         );
//         return;
//       }

//       console.error(
//         `[Commentary] Failed for delivery ${ball.seq}:`,
//         error.message
//       );
//     }
//   })();
// }

import { broadcastCommentary, viewerCount } from "../sockets/matchSocket.js";
import pool from "../config/database.js";
import { generateAIText } from "./aiProvider.js";

// One AI call covers several balls, which keeps us inside free quotas.
const BATCH_SIZE = 6;
let pending = [];

async function generateBatch(balls) {
  const data = balls.map((ball) => ({
    seq: ball.seq,
    batter: ball.batter,
    bowler: ball.bowler,
    batterRuns: ball.batter_runs,
    extraType: ball.extra_type,
    wicket: ball.is_wicket,
  }));

  const prompt = `
You are a cricket commentator. Write one short, lively line for EACH delivery.
Use only the data given. Do not invent shots, fielders, scores or statistics.
Return only JSON: [{"seq": 1, "line": "..."}]

Deliveries: ${JSON.stringify(data)}
`;

  const response = await generateAIText(prompt, { maxOutputTokens: 1024 });

  return JSON.parse(response.text.replace(/```(?:json)?/gi, "").trim());
}

export function queueBallCommentary(ball) {
  if (!ball?.id) return;

  // Nobody watching on this instance: the template line is enough.
  if (viewerCount(ball.match_id) === 0) {
    pending = [];
    return;
  }

  pending.push(ball);
  if (pending.length < BATCH_SIZE) return;

  const batch = pending;
  pending = [];

  // Runs in the background, so the live feed is never blocked.
  void (async () => {
    try {
      for (const { seq, line } of await generateBatch(batch)) {
        const ball = batch.find((item) => item.seq === Number(seq));
        if (!ball || typeof line !== "string" || !line.trim()) continue;

        await pool.query("UPDATE balls SET commentary = $1 WHERE id = $2", [
          line.trim(),
          ball.id,
        ]);
        broadcastCommentary(ball.match_id, { seq: ball.seq, commentary: line.trim() });
      }
    } catch (error) {
      console.error("AI commentary batch failed:", error.message);
    }
  })();
}
