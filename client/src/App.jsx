
import { useEffect, useState } from "react";
import api from "./services/api";
import useLiveMatch from "./hooks/useLiveMatch";

import {
  Activity,
  Trophy,
  MessageCircle,
  BrainCircuit,
  CircleDot,
} from "lucide-react";

function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function App() {
  const { balls, connectionStatus } = useLiveMatch();

  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchMatch = async () => {
      try {
        const response = await api.get("/matches");

        const demoMatch = response.data.matches.find(
          (item) => item.id === "demo"
        );

        if (active) {
          setMatch(demoMatch || null);
          setError("");
        }
      } catch (err) {
        console.error("Match fetching error:", err);

        if (active) {
          setError("Unable to load live match");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchMatch();

    const interval = setInterval(fetchMatch, 3000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#080d19] text-white">

      {/* Navbar */}
      <nav className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <h1 className="text-2xl font-bold tracking-tight">
          <span className="text-emerald-400">KRIK</span>BUZZ
          <span className="ml-2 text-xs text-gray-400">LIVE</span>
        </h1>

        <div className="flex items-center gap-2 rounded-full bg-red-500/10 px-4 py-2 text-sm text-red-400">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
          LIVE MATCH
        </div>
      </nav>

      <main className="mx-auto max-w-7xl space-y-6 p-5">

        {/* Match heading */}
        <section className="pt-4">
          <p className="text-sm text-gray-400">
            INTERNATIONAL CRICKET · DEMO MATCH
          </p>

          <h2 className="mt-2 text-3xl font-bold">
            {match
              ? `${match.team_a} vs ${match.team_b}`
              : "India vs Australia"}
          </h2>

          {match && (
            <div className="mt-3 flex flex-wrap gap-3 text-sm text-gray-400">
              <span className="rounded-lg bg-white/5 px-3 py-2">
                Cycle {match.cycle_number}
              </span>

              <span className="rounded-lg bg-white/5 px-3 py-2">
                Innings {match.current_innings}
              </span>
            </div>
          )}
        </section>

        {/* Scoreboard */}
        <section className="rounded-2xl border border-white/10 bg-[#111a2b] p-6">

          <div className="flex items-center justify-between">
            <p className="text-gray-400">
              {match?.current_innings === 2
                ? match.team_b
                : match?.team_a || "INDIA"}
            </p>

            <Activity className="text-emerald-400" />
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-3">
            {loading ? (
              <p className="text-gray-400">
                Loading live score...
              </p>
            ) : error ? (
              <p className="text-red-400">{error}</p>
            ) : match ? (
              <>
                <h2 className="text-6xl font-bold">
                  {match.total_runs}/{match.wickets}
                </h2>

                <p className="pb-2 text-gray-400">
                  Overs {formatOvers(match.legal_balls)}
                </p>
              </>
            ) : (
              <p className="text-gray-400">
                No match available
              </p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">

            <div>
              <p className="text-sm text-gray-400">
                Run Rate
              </p>

              <p className="mt-1 text-xl font-semibold">
                {match?.run_rate ?? "—"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-400">
                Status
              </p>

              <p className="mt-1 font-semibold text-emerald-400">
                {match?.status?.toUpperCase() || "—"}
              </p>
            </div>

          </div>
        </section>

        {/* Dashboard sections */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">

          {/* Ball-by-ball Feed */}
          <div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">

            <div className="mb-4 flex items-center justify-between">

              <div className="flex items-center gap-2">
                <CircleDot className="text-emerald-400" />
                <h3 className="font-semibold">
                  Ball-by-ball Feed
                </h3>
              </div>

              <span className={`text-xs ${
                connectionStatus === "connected"
                  ? "text-emerald-400"
                  : "text-yellow-400"
              }`}>
                ● {connectionStatus.toUpperCase()}
              </span>

            </div>

            {balls.length === 0 ? (
              <p className="text-sm text-gray-400">
                Waiting for live deliveries...
              </p>
            ) : (
              <div className="space-y-3">

                {[...balls].reverse().map((ball) => (
                  <div
                    key={ball.seq}
                    className="flex items-center justify-between border-b border-white/5 pb-3"
                  >

                    <div>
                      <p className="text-sm font-medium">
                        Innings {ball.innings} · Over{" "}
                        {(Number(ball.over_number) || 0) + 1}.
                        {ball.ball_number}
                      </p>

                      <p className="text-xs text-gray-400">
                        {ball.batter || "Batter"} ·{" "}
                        {ball.bowler || "Bowler"}
                      </p>

                      <p className="text-xs text-gray-500">
                        Cycle {ball.cycle_number} · Seq {ball.seq}
                      </p>
                    </div>

                    <span className={`rounded-lg px-3 py-2 text-sm font-bold ${
                      ball.is_wicket
                        ? "bg-red-500/20 text-red-400"
                        : "bg-white/10"
                    }`}>
                      {ball.is_wicket
                        ? "W"
                        : ball.extra_type === "wide"
                          ? "WD"
                          : ball.extra_type === "no-ball"
                            ? "NB"
                            : ball.total_runs}
                    </span>

                  </div>
                ))}

              </div>
            )}

          </div>

          {/* Predictions */}
          <div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">
            <div className="mb-4 flex items-center gap-2">
              <Trophy className="text-yellow-400" />
              <h3 className="font-semibold">
                Predictions & Leaderboard
              </h3>
            </div>

            <p className="text-sm text-gray-400">
              Prediction centre coming online...
            </p>
          </div>

          {/* Fan Chat */}
          <div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">
            <div className="mb-4 flex items-center gap-2">
              <MessageCircle className="text-blue-400" />
              <h3 className="font-semibold">Fan Chat</h3>
            </div>

            <p className="text-sm text-gray-400">
              Join the match conversation...
            </p>
          </div>

          {/* Ask Match AI */}
          <div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">
            <div className="mb-4 flex items-center gap-2">
              <BrainCircuit className="text-purple-400" />
              <h3 className="font-semibold">Ask the Match AI</h3>
            </div>

            <p className="text-sm text-gray-400">
              Ask questions about the match...
            </p>
          </div>

        </section>
      </main>
    </div>
  );
}

export default App;
