import pool from "../config/database.js";
import { generateAIText } from "./aiProvider.js";

// Facts come from SQL, so every number is correct before AI sees it.
async function buildFacts(params) {
  const where = "FROM balls WHERE match_id = $1 AND cycle_number = $2 AND innings = $3";

  const [total, batter, bowler] = await Promise.all([
    pool.query(
      `SELECT COALESCE(SUM(total_runs), 0)::int AS runs,
              COUNT(*) FILTER (WHERE is_wicket)::int AS wickets,
              COUNT(*) FILTER (WHERE is_legal)::int AS balls,
              COUNT(*) FILTER (WHERE batter_runs = 4)::int AS fours,
              COUNT(*) FILTER (WHERE batter_runs = 6)::int AS sixes ${where}`,
      params
    ),
    pool.query(
      `SELECT batter AS name, SUM(batter_runs)::int AS runs ${where}
       GROUP BY batter ORDER BY runs DESC, batter LIMIT 1`,
      params
    ),
    pool.query(
      `SELECT bowler AS name,
              COUNT(*) FILTER (WHERE is_wicket)::int AS wickets,
              SUM(total_runs)::int AS runs ${where}
       GROUP BY bowler ORDER BY wickets DESC, runs, bowler LIMIT 1`,
      params
    ),
  ]);

const t = total.rows[0];
  const bat = batter.rows[0];
  const bowl = bowler.rows[0];

  if (!bat || !bowl) return [];

  return [
    `Total: ${t.runs}/${t.wickets} in ${Math.floor(t.balls / 6)}.${t.balls % 6} overs, with ${t.fours} fours and ${t.sixes} sixes.`,
    `Top scorer: ${bat.name} with ${bat.runs} runs.`,
    `Best bowler: ${bowl.name} with ${bowl.wickets} wickets for ${bowl.runs} runs.`,
  ];
}

const numbersIn = (text) => (text.match(/\d+(\.\d+)?/g) ?? []).sort().join();

async function polish(facts) {
  try {
    const response = await generateAIText(
      `Rewrite each of these 3 cricket facts as a lively one-sentence highlight.
Keep every name and number exactly. Add no new facts.
Return only a JSON array of 3 strings.
${JSON.stringify(facts)}`,
      { maxOutputTokens: 512 }
    );

    const lines = JSON.parse(response.text.replace(/```(?:json)?/gi, "").trim());

    // Guardrail: reject a line whose numbers differ from the fact.
    return facts.map((fact, i) =>
      typeof lines[i] === "string" && numbersIn(lines[i]) === numbersIn(fact)
        ? lines[i]
        : fact
    );
  } catch (error) {
    console.error("AI summary failed, using plain facts:", error.message);
    return facts;
  }
}

export async function createInningsSummary(matchId, cycle, innings) {
  const params = [matchId, cycle, innings];
  const facts = await buildFacts(params);
  if (facts.length === 0) return null;

  const highlights = await polish(facts);

  const result = await pool.query(
    `INSERT INTO innings_summaries (match_id, cycle_number, innings, highlights)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING
     RETURNING cycle_number, innings, highlights`,
    [...params, JSON.stringify(highlights)]
  );

  return result.rows[0] || null;
}

export async function getLatestSummary(req, res) {
  try {
    const result = await pool.query(
      `SELECT cycle_number, innings, highlights FROM innings_summaries
       WHERE match_id = $1 ORDER BY cycle_number DESC, innings DESC LIMIT 1`,
      [req.params.id]
    );

    return res.json({ summary: result.rows[0] ?? null });
  } catch (error) {
    console.error("Summary error:", error.message);
    return res.status(500).json({ message: "Unable to fetch summary" });
  }
}
