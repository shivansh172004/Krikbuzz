import { generateAIText } from "./aiProvider.js";

/**
 * Generate one AI commentary line from one persisted delivery.
 * Only facts present in the delivery are supplied to the model.
 */
export async function generateBallCommentary(ball) {
  if (!ball || ball.id == null || ball.seq == null) {
    throw new Error("Invalid delivery supplied for commentary");
  }

  const delivery = {
    sequence: Number(ball.seq),
    innings: Number(ball.innings),
    over: Number(ball.over_number) + 1,
    ball: Number(ball.ball_number),
    batter: ball.batter,
    bowler: ball.bowler,
    batterRuns: Number(ball.batter_runs ?? 0),
    extras: Number(ball.extras ?? 0),
    totalRuns: Number(ball.total_runs ?? 0),
    extraType: ball.extra_type || null,
    wicket: Boolean(ball.is_wicket),
    wicketType: ball.wicket_type || null,
  };

  const prompt = `
You are the live ball-by-ball cricket commentator for Krikbuzz Live.

Write exactly ONE concise, natural, engaging commentary sentence
for this delivery.

Use ONLY the supplied delivery data.
Do not invent shots, fielding actions, player details, match context,
statistics, partnerships, or events.

Rules:
- Mention a wicket only when wicket is true.
- Mention a four only when batterRuns is exactly 4.
- Mention a six only when batterRuns is exactly 6.
- Distinguish batter runs from extras.
- Do not describe a wide or no-ball as a legal delivery.
- Do not calculate or invent the match score.
- Keep the sentence short and suitable for a live cricket feed.
- Return commentary text only, without quotes or markdown.

Delivery:
${JSON.stringify(delivery)}
`;

  const response = await generateAIText(prompt, {
    maxOutputTokens: 120,
  });

  const commentary = response?.text?.trim();

  if (!commentary) {
    throw new Error("AI returned empty commentary");
  }

  return commentary
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 300)
    .trim();
}

/**
 * Generate commentary for multiple deliveries in one AI call to save quota.
 */
export async function generateBatchCommentary(balls) {
  if (!Array.isArray(balls) || balls.length === 0) {
    return [];
  }

  const deliveries = balls.map((ball) => ({
    seq: Number(ball.seq),
    batter: ball.batter,
    bowler: ball.bowler,
    batterRuns: Number(ball.batter_runs ?? 0),
    extras: Number(ball.extras ?? 0),
    totalRuns: Number(ball.total_runs ?? 0),
    extraType: ball.extra_type || null,
    wicket: Boolean(ball.is_wicket),
  }));

  const prompt = `
You are a live cricket commentator for Krikbuzz Live.
Write ONE short, engaging sentence for EACH delivery using only its data.
Never invent shots, fielders, scores, or statistics.
Rules:
- Mention a wicket only when wicket is true.
- Mention a four only when batterRuns is exactly 4.
- Mention a six only when batterRuns is exactly 6.
- Distinguish batter runs from extras.
- Do not describe a wide or no-ball as a legal delivery.
Return ONLY a valid JSON array: [{"seq": 1, "line": "..."}]

Deliveries:
${JSON.stringify(deliveries)}
`;

  const response = await generateAIText(prompt, { maxOutputTokens: 2048 });
  const cleaned = response.text.replace(/```(?:json)?/gi, "").trim();
  const match = cleaned.match(/\[[\s\S]*\]/);

  if (!match) {
    throw new Error("No JSON array found in batch commentary response");
  }

  const items = JSON.parse(match[0]);

  if (!Array.isArray(items)) {
    throw new Error("Batch commentary response is not an array");
  }

  return items
    .filter(
      (item) =>
        Number.isSafeInteger(Number(item?.seq)) &&
        typeof item?.line === "string" &&
        item.line.trim()
    )
    .map((item) => ({
      seq: Number(item.seq),
      line: item.line
        .replace(/^["'`]+|["'`]+$/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 300),
    }));
}