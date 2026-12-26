import { useEffect, useRef, useState } from "react";
import {
  Activity,
  BrainCircuit,
  CircleDot,
  LogOut,
  MessageCircle,
  Send,
  Sparkles,
  Trophy,
  UserCircle,
} from "lucide-react";

import api from "./services/api";
import AuthScreen from "./components/AuthScreen";
import InningsSummary from "./components/InningsSummary";
import { useAuth } from "./context/useAuth";
import useLiveMatch from "./hooks/useLiveMatch";
import useLiveChat from "./hooks/useLiveChat";
import usePredictions from "./hooks/usePredictions";

function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function getBallBadgeStyle(ball) {
  if (ball.is_wicket) {
    return "bg-red-500/20 text-red-400 ring-1 ring-red-500/30";
  }

  if (ball.extra_type === "wide" || ball.extra_type === "no-ball") {
    return "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30";
  }

  if (Number(ball.batter_runs) === 6) {
    return "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40";
  }

  if (Number(ball.batter_runs) === 4) {
    return "bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30";
  }

  if (Number(ball.total_runs) === 0) {
    return "bg-white/5 text-gray-400";
  }

  return "bg-white/10 text-white";
}

function getBallLabel(ball) {
  if (ball.is_wicket) return "W";
  if (ball.extra_type === "wide") return "WD";
  if (ball.extra_type === "no-ball") return "NB";
  return ball.total_runs;
}

function Dashboard() {
  // Authentication
  const { user, logout } = useAuth();

  // Live cricket data
  const { balls, connectionStatus, liveScore } = useLiveMatch();

  // Match state
  const [polledMatch, setMatch] = useState(null);
  // The WebSocket score is newer than the last poll.
  const match = polledMatch && { ...polledMatch, ...liveScore };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Prediction hook (match state is declared before this hook)
  const {
    leaderboard,
    selectedBucket,
    setSelectedBucket,
    myPrediction,
    predictionOver,
    submitting,
    error: predictionError,
    success: predictionSuccess,
    submitPrediction,
  } = usePredictions("demo", match);

  // Fan chat hook
  const {
    messages,
    connectionStatus: chatConnectionStatus,
    sending,
    error: chatError,
    sendMessage,
    setError: setChatError,
  } = useLiveChat("demo", true);

  const [chatInput, setChatInput] = useState("");
  const chatContainerRef = useRef(null);

  // Ask Match AI state
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiMessages, setAiMessages] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // Auto-scroll inside the chat box only (never scrolls the whole page)
  useEffect(() => {
    const container = chatContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length]);

  // Fetch match information periodically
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

  // Ask the Match AI
  const askMatchAI = async (question) => {
    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || aiLoading) return;

    setAiLoading(true);
    setAiError("");
    setAiQuestion("");

    setAiMessages((previous) => [
      ...previous,
      {
        role: "user",
        text: trimmedQuestion,
      },
    ]);

    try {
      const response = await api.post("/matches/demo/ask", {
        question: trimmedQuestion,
      });

      const answer = response.data.answer;

      setAiMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: answer,
          cycle: response.data.matchContext?.cycle,
          innings: response.data.matchContext?.innings,
        },
      ]);
    } catch (err) {
      console.error("Ask Match AI error:", err);

      setAiError(
        err.response?.data?.message ||
          "Unable to get an AI response. Please try again."
      );
    } finally {
      setAiLoading(false);
    }
  };

  // Branded loading screen during initial match loading
  if (loading && !match) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#080d19] text-white">
        <h1 className="text-4xl font-bold tracking-tight">
          <span className="text-emerald-400">KRIK</span>BUZZ
          <span className="ml-2 text-sm font-medium text-gray-400">LIVE</span>
        </h1>

        <p className="mt-3 text-xs tracking-widest text-gray-400">
          LIVE CRICKET · LIVE INTELLIGENCE
        </p>

        <div
          className="mt-8 h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-emerald-400"
          role="status"
          aria-label="Loading live match"
        />

        <p className="mt-4 text-sm text-gray-400">
          Connecting to live match...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080d19] text-white">
      {/* Navbar */}
      <nav className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#080d19]/90 px-5 py-4 backdrop-blur-md sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight">
          <span className="text-emerald-400">KRIK</span>BUZZ
          <span className="ml-2 text-xs font-medium text-gray-400">LIVE</span>
        </h1>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-red-400 sm:text-sm">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            LIVE MATCH
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
            <UserCircle size={18} className="shrink-0 text-emerald-400" />
            <span className="max-w-28 truncate text-sm font-medium sm:max-w-36">
              {user?.name || "Fan"}
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-2 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-5 sm:px-6">
        {/* Match heading */}
        <section className="pt-2">
          <p className="text-xs font-medium tracking-widest text-gray-400">
            INTERNATIONAL CRICKET · DEMO MATCH
          </p>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {match
                ? `${match.team_a} vs ${match.team_b}`
                : "India vs Australia"}
            </h2>

            {match && (
              <div className="flex flex-wrap gap-2 text-xs font-medium text-gray-300">
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
                  Cycle {match.cycle_number}
                </span>
                <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-emerald-300">
                  Innings {match.current_innings}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Scoreboard */}
        <section className="relative overflow-hidden rounded-2xl border border-emerald-400/20 bg-linear-to-br from-[#131e33] via-[#111a2b] to-[#0b1322] p-5 shadow-xl shadow-black/30 sm:p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-widest text-emerald-300/90 uppercase">
              {match?.current_innings === 2
                ? match.team_b
                : match?.team_a || "INDIA"}
            </p>
            <Activity className="text-emerald-400" size={22} />
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-3 sm:gap-4">
            {loading ? (
              <p className="text-gray-400">Loading live score...</p>
            ) : error ? (
              <p role="alert" className="text-red-400">
                {error}
              </p>
            ) : match ? (
              <>
                <h2 className="text-5xl font-extrabold tracking-tight tabular-nums sm:text-6xl">
                  {match.total_runs}/{match.wickets}
                </h2>
                <p className="text-base font-medium text-gray-300 tabular-nums sm:text-lg">
                  Overs {formatOvers(Number(match.legal_balls))}
                </p>
              </>
            ) : (
              <p className="text-gray-400">No match available</p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400">
                Run Rate
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {match?.run_rate ?? "—"}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400">
                Status
              </p>
              <p className="mt-1 font-semibold text-emerald-400">
                {match?.status?.toUpperCase() || "—"}
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs uppercase tracking-wider text-gray-400">
                Feed
              </p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  connectionStatus === "connected"
                    ? "text-emerald-400"
                    : "text-yellow-400"
                }`}
              >
                ● {connectionStatus.toUpperCase()}
              </p>
            </div>
          </div>
        </section>

        <InningsSummary />

        {/* Dashboard sections */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Ball-by-ball Feed */}
          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#111a2b] p-5 shadow-lg shadow-black/20">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CircleDot className="text-emerald-400" size={20} />
                <h3 className="font-semibold">Ball-by-ball Feed</h3>
              </div>

              <span
                className={`text-xs font-medium ${
                  connectionStatus === "connected"
                    ? "text-emerald-400"
                    : "text-yellow-400"
                }`}
              >
                ● {connectionStatus.toUpperCase()}
              </span>
            </div>

            {balls.length === 0 ? (
              <p className="py-16 text-center text-sm text-gray-400">
                Waiting for live deliveries...
              </p>
            ) : (
              <div className="max-h-[34rem] space-y-3 overflow-y-auto pr-1">
                {[...balls].reverse().map((ball) => (
                  <div
                    key={ball.seq}
                    className="rounded-xl border border-white/5 bg-[#0b1220] p-3.5 transition hover:border-white/15"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold tabular-nums">
                          Innings {ball.innings} · Over{" "}
                          {(Number(ball.over_number) || 0) + 1}.
                          {ball.ball_number}
                        </p>

                        <p className="mt-0.5 truncate text-xs text-gray-300">
                          {ball.batter || "Batter"} ·{" "}
                          <span className="text-gray-400">
                            {ball.bowler || "Bowler"}
                          </span>
                        </p>

                        <p className="mt-0.5 text-[11px] text-gray-500 tabular-nums">
                          Cycle {ball.cycle_number} · Seq {ball.seq}
                        </p>
                      </div>

                      <span
                        className={`flex h-10 min-w-11 shrink-0 items-center justify-center rounded-lg px-2.5 text-sm font-bold tabular-nums ${getBallBadgeStyle(ball)}`}
                      >
                        {getBallLabel(ball)}
                      </span>
                    </div>

                    {/* Commentary */}
                    <div className="mt-2.5 rounded-lg border border-indigo-400/15 bg-indigo-500/10 p-3">
                      <div className="mb-1 flex items-center gap-1.5">
                        <Sparkles size={13} className="text-indigo-400" />
                        <span className="text-[11px] font-semibold tracking-wider text-indigo-300">
                          COMMENTARY
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-gray-200">
                        {ball.commentary || "No commentary for this ball."}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Predictions & Leaderboard */}
          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#111a2b] p-5 shadow-lg shadow-black/20">
            <div className="mb-4 flex items-center gap-2">
              <Trophy className="text-yellow-400" size={20} />
              <h3 className="font-semibold">Predictions & Leaderboard</h3>
            </div>

            {/* Prediction card */}
            <div className="rounded-xl border border-white/5 bg-[#080d19] p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-semibold">Predict the next over</h4>
                <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  10 pts exact · 3 pts close
                </span>
              </div>

              <p className="mt-1 text-sm text-gray-400">
                {predictionOver
                  ? `Predict total runs for over ${predictionOver}`
                  : "Waiting for match information..."}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {["0-5", "6-10", "11+"].map((bucket) => {
                  const isActive =
                    selectedBucket === bucket ||
                    myPrediction?.bucket === bucket;

                  return (
                    <button
                      key={bucket}
                      type="button"
                      onClick={() => setSelectedBucket(bucket)}
                      disabled={
                        !predictionOver || submitting || Boolean(myPrediction)
                      }
                      className={`rounded-lg border px-2 py-3 text-sm font-bold transition ${
                        isActive
                          ? "border-emerald-400 bg-emerald-400 text-[#080d19] shadow-md shadow-emerald-400/20"
                          : "border-white/10 bg-white/5 text-white hover:border-emerald-400/60"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {bucket}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={submitPrediction}
                disabled={
                  !selectedBucket || submitting || Boolean(myPrediction)
                }
                className="mt-4 w-full rounded-lg bg-emerald-400 py-3 text-sm font-semibold text-[#080d19] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? "Submitting..."
                  : myPrediction
                    ? "Prediction submitted"
                    : "Submit prediction"}
              </button>

              {myPrediction && (
                <p className="mt-2.5 text-center text-xs text-gray-400">
                  Your pick for over {myPrediction.over_number}:{" "}
                  <span className="font-semibold text-emerald-400">
                    {myPrediction.bucket} runs
                  </span>
                </p>
              )}

              {predictionError && (
                <p role="alert" className="mt-3 text-sm text-red-400">
                  {predictionError}
                </p>
              )}

              {predictionSuccess && (
                <p className="mt-3 text-sm text-emerald-400">
                  {predictionSuccess}
                </p>
              )}
            </div>

            {/* Leaderboard */}
            <div className="mt-6">
              <h4 className="mb-3 font-semibold">Fan Leaderboard</h4>

              {leaderboard.length === 0 ? (
                <p className="rounded-lg bg-white/5 py-8 text-center text-sm text-gray-400">
                  No predictions have been scored yet.
                </p>
              ) : (
                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {leaderboard.slice(0, 10).map((player, index) => (
                    <div
                      key={player.user_id}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-3 transition ${
                        index === 0
                          ? "border-yellow-400/30 bg-yellow-400/10"
                          : "border-transparent bg-white/5 hover:border-white/10"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`w-7 shrink-0 text-sm font-bold tabular-nums ${
                            index === 0 ? "text-yellow-400" : "text-gray-400"
                          }`}
                        >
                          #{index + 1}
                        </span>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {player.name}
                          </p>
                          <p className="text-xs text-gray-500 tabular-nums">
                            {player.predictions_count} predictions
                          </p>
                        </div>
                      </div>

                      <span className="shrink-0 font-bold text-yellow-400 tabular-nums">
                        {player.total_points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Fan Chat */}
          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#111a2b] p-5 shadow-lg shadow-black/20">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircle className="text-blue-400" size={20} />
                <h3 className="font-semibold">Fan Chat</h3>
              </div>

              <span
                className={`text-xs font-medium ${
                  chatConnectionStatus === "connected"
                    ? "text-emerald-400"
                    : "text-yellow-400"
                }`}
              >
                ● {chatConnectionStatus.toUpperCase()}
              </span>
            </div>

            <div
              ref={chatContainerRef}
              className="h-72 space-y-3 overflow-y-auto rounded-xl border border-white/5 bg-[#080d19] p-3"
            >
              {messages.length === 0 ? (
                <p className="py-20 text-center text-sm text-gray-500">
                  No messages yet. Start the conversation!
                </p>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className="rounded-lg border border-white/5 bg-white/5 p-3"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-emerald-400">
                        {message.user_name || "Fan"}
                      </span>

                      <span className="shrink-0 text-xs text-gray-500 tabular-nums">
                        {new Date(message.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <p className="wrap-break-word text-sm text-gray-200">
                      {message.message}
                    </p>
                  </div>
                ))
              )}
            </div>

            {chatError && (
              <p role="alert" className="mt-3 text-xs text-red-400">
                {chatError}
              </p>
            )}

            <form
              className="mt-4 flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();

                const text = chatInput.trim();
                if (!text || sending) return;

                const success = await sendMessage(text);
                if (success) {
                  setChatInput("");
                }
              }}
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => {
                  setChatInput(e.target.value);
                  if (chatError) {
                    setChatError("");
                  }
                }}
                placeholder="Share your cricket thoughts..."
                maxLength={500}
                disabled={sending}
                aria-label="Chat message"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d19] px-3 py-3 text-sm outline-none transition focus:border-emerald-400 disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={sending || !chatInput.trim()}
                aria-label="Send message"
                className="rounded-lg bg-emerald-400 px-4 text-[#080d19] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={18} />
              </button>
            </form>

            <p className="mt-2 text-xs text-gray-500">
              Be respectful. AI moderation protects the community.
            </p>
          </div>

          {/* Ask Match AI */}
          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#111a2b] p-5 shadow-lg shadow-black/20">
            <div className="mb-4 flex items-center gap-2">
              <BrainCircuit className="text-purple-400" size={22} />

              <div>
                <h3 className="font-semibold">Ask the Match AI</h3>
                <p className="text-xs text-gray-500">
                  Grounded in live match data
                </p>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              {[
                "What is the current score and run rate?",
                "Summarise the recent deliveries.",
                "Who has scored the most runs?",
                "How many wickets have fallen?",
              ].map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={aiLoading}
                  onClick={() => askMatchAI(question)}
                  className="rounded-full border border-purple-400/20 bg-purple-400/5 px-3 py-1.5 text-left text-xs text-purple-300 transition hover:bg-purple-400/15 disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>

            <div
              aria-live="polite"
              className="mb-4 min-h-40 max-h-72 flex-1 space-y-3 overflow-y-auto rounded-xl border border-white/5 bg-[#080d19] p-3"
            >
              {aiMessages.length === 0 && (
                <div className="py-10 text-center">
                  <BrainCircuit
                    size={28}
                    className="mx-auto mb-2 text-purple-400"
                  />
                  <p className="text-sm text-gray-400">
                    Your AI cricket assistant is ready!
                  </p>
                  <p className="mt-1 text-xs text-gray-600">
                    Ask a question or pick a prompt above.
                  </p>
                </div>
              )}

              {aiMessages.map((message, index) => (
                <div
                  key={index}
                  className={`rounded-lg p-3 ${
                    message.role === "user"
                      ? "ml-6 border border-purple-400/15 bg-purple-500/10"
                      : "mr-3 border border-white/5 bg-white/5"
                  }`}
                >
                  <p
                    className={`mb-1 text-xs font-semibold ${
                      message.role === "user"
                        ? "text-purple-300"
                        : "text-emerald-400"
                    }`}
                  >
                    {message.role === "user" ? "You" : "Krikbuzz AI"}
                  </p>

                  <p className="whitespace-pre-wrap text-sm leading-6 text-gray-200">
                    {message.text}
                  </p>

                  {message.role === "assistant" && (
                    <p className="mt-2 text-xs text-gray-500 tabular-nums">
                      Cycle {message.cycle} · Innings {message.innings}
                    </p>
                  )}
                </div>
              ))}

              {aiLoading && (
                <div className="mr-3 rounded-lg bg-white/5 p-3">
                  <p className="animate-pulse text-sm text-purple-300">
                    AI is analysing the match...
                  </p>
                </div>
              )}
            </div>

            {aiError && (
              <p role="alert" className="mb-3 text-sm text-red-400">
                {aiError}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askMatchAI(aiQuestion);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => {
                  setAiQuestion(e.target.value);
                  setAiError("");
                }}
                placeholder="Ask about the match..."
                maxLength={500}
                disabled={aiLoading}
                aria-label="Ask a question about the match"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d19] px-3 py-3 text-sm outline-none transition focus:border-purple-400 disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={aiLoading || !aiQuestion.trim()}
                aria-label="Ask AI"
                className="rounded-lg bg-purple-400 px-4 text-[#080d19] transition hover:bg-purple-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={18} />
              </button>
            </form>

            <p className="mt-3 text-xs text-gray-500">
              AI answers are generated from available match data. Verify
              important statistics against the scoreboard.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  return <Dashboard />;
}

export default App;