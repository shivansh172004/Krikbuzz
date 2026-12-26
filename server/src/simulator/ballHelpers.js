import matchState from "./matchState.js";

// Instant line built only from the ball data. AI may replace it later.
export function templateCommentary({ batter, bowler, batterRuns, isWicket, extraType }) {
  if (isWicket) return `OUT! ${bowler} gets the wicket of ${batter}.`;
  if (extraType) return `A ${extraType} from ${bowler}, one extra run.`;
  if (batterRuns === 6) return `SIX! ${batter} launches ${bowler}.`;
  if (batterRuns === 4) return `FOUR! ${batter} finds the boundary off ${bowler}.`;
  if (batterRuns === 0) return `Dot ball, ${bowler} to ${batter}.`;
  return `${batter} takes ${batterRuns} off ${bowler}.`;
}

// Scoreboard as it stands immediately after this ball.
export function currentScore(ball) {
  const { legalBalls, totalRuns, wickets } = matchState;
  const over = Math.floor(legalBalls / 6);

  return {
    cycle_number: matchState.cycleNumber,
    current_innings: matchState.innings,
    total_runs: totalRuns,
    wickets,
    legal_balls: legalBalls,
    // ballHelpers.js
run_rate: legalBalls ? Number(((totalRuns * 6) / legalBalls).toFixed(2)) : 0,
    // If this over has started, predictions are open for the one after.
    prediction_over: ball.over_number === over ? over + 2 : over + 1,
  };
}
