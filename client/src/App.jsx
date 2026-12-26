// import { useEffect, useState } from "react";
// import api from "./services/api";

// import AuthScreen from "./components/AuthScreen";
// import { useAuth } from "./context/useAuth";
// import { LogOut, UserCircle } from "lucide-react";
// import useLiveMatch from "./hooks/useLiveMatch";
// import useLiveChat from "./hooks/useLiveChat";
// import usePredictions from "./hooks/usePredictions";

// import {
//   Activity,
//   Trophy,
//   MessageCircle,
//   BrainCircuit,
//   CircleDot,
//   Send,
//   Sparkles
// } from "lucide-react";

// function formatOvers(legalBalls) {
//   return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
// }

// function Dashboard() {
//   // Authentication
//   const { user, logout } = useAuth();
//   // Live cricket data
//   const { balls, connectionStatus } = useLiveMatch();

//   // Match state
//   const [match, setMatch] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   // Prediction hook
//   // IMPORTANT: match state is declared before this hook.
//   const {
//     leaderboard,
//     selectedBucket,
//     setSelectedBucket,
//     myPrediction,
//     predictionOver,
//     submitting,
//     error: predictionError,
//     success: predictionSuccess,
//     submitPrediction,
//   } = usePredictions("demo", match);

//   // Fan chat hook
//   const {
//     messages,
//     connectionStatus: chatConnectionStatus,
//     sending,
//     error: chatError,
//     sendMessage,
//     setError: setChatError,
//   } = useLiveChat("demo", true);

//   const [chatInput, setChatInput] = useState("");
//   // Ask Match AI state
//   const [aiQuestion, setAiQuestion] = useState("");
//   const [aiMessages, setAiMessages] = useState([]);
//   const [aiLoading, setAiLoading] = useState(false);
//   const [aiError, setAiError] = useState("");

//   // Fetch match information periodically.
//   useEffect(() => {
//     let active = true;

//     const fetchMatch = async () => {
//       try {
//         const response = await api.get("/matches");

//         const demoMatch = response.data.matches.find(
//           (item) => item.id === "demo",
//         );

//         if (active) {
//           setMatch(demoMatch || null);
//           setError("");
//         }
//       } catch (err) {
//         console.error("Match fetching error:", err);

//         if (active) {
//           setError("Unable to load live match");
//         }
//       } finally {
//         if (active) {
//           setLoading(false);
//         }
//       }
//     };

//     fetchMatch();

//     const interval = setInterval(fetchMatch, 3000);

//     return () => {
//       active = false;
//       clearInterval(interval);
//     };
//   }, []);

//   // Ask the Match AI
//   const askMatchAI = async (question) => {
//     const trimmedQuestion = question.trim();

//     if (!trimmedQuestion || aiLoading) return;

//     setAiLoading(true);
//     setAiError("");
//     setAiQuestion("");

//     // Add user's question to conversation
//     setAiMessages((previous) => [
//       ...previous,
//       {
//         role: "user",
//         text: trimmedQuestion,
//       },
//     ]);

//     try {
//       const response = await api.post("/matches/demo/ask", {
//         question: trimmedQuestion,
//       });

//       const answer = response.data.answer;

//       setAiMessages((previous) => [
//         ...previous,
//         {
//           role: "assistant",
//           text: answer,
//           cycle: response.data.matchContext?.cycle,
//           innings: response.data.matchContext?.innings,
//         },
//       ]);
//     } catch (err) {
//       console.error("Ask Match AI error:", err);

//       setAiError(
//         err.response?.data?.message ||
//           "Unable to get an AI response. Please try again.",
//       );
//     } finally {
//       setAiLoading(false);
//     }
//   };

//   // Show a branded loading screen during initial match loading.
// if (loading && !match) {
//   return (
//     <div className="flex min-h-screen flex-col items-center justify-center bg-[#080d19] text-white">
//       <h1 className="text-4xl font-bold tracking-tight">
//         <span className="text-emerald-400">KRIK</span>BUZZ
//         <span className="ml-2 text-sm text-gray-400">LIVE</span>
//       </h1>

//       <p className="mt-3 text-sm text-gray-400">
//         LIVE CRICKET · LIVE INTELLIGENCE
//       </p>

//       <div
//         className="mt-8 h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-emerald-400"
//         role="status"
//         aria-label="Loading live match"
//       />

//       <p className="mt-4 text-sm text-gray-400">
//         Connecting to live match...
//       </p>
//     </div>
//   );
// }

// return (
//   <div className="min-h-screen bg-[#080d19] text-white">
//       {/* Navbar */}
//       <nav className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
//         {/* Brand */}
//         <h1 className="text-2xl font-bold tracking-tight">
//           <span className="text-emerald-400">KRIK</span>BUZZ
//           <span className="ml-2 text-xs text-gray-400">LIVE</span>
//         </h1>

//         {/* Right side */}
//         <div className="flex items-center gap-3">
//           {/* Live indicator */}
//           <div className="flex items-center gap-2 rounded-full bg-red-500/10 px-4 py-2 text-sm text-red-400">
//             <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
//             LIVE MATCH
//           </div>

//           {/* User information */}
//           <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
//             <UserCircle size={20} className="text-emerald-400" />

//             <span className="max-w-32 truncate text-sm font-medium">
//               {user?.name || "Fan"}
//             </span>
//           </div>

//           {/* Logout */}
//           <button
//             type="button"
//             onClick={logout}
//             className="flex items-center gap-2 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20"
//           >
//             <LogOut size={17} />
//             Logout
//           </button>
//         </div>
//       </nav>

//       <main className="mx-auto max-w-7xl space-y-6 p-5">
//         {/* Match heading */}
//         <section className="pt-4">
//           <p className="text-sm text-gray-400">
//             INTERNATIONAL CRICKET · DEMO MATCH
//           </p>

//           <h2 className="mt-2 text-3xl font-bold">
//             {match
//               ? `${match.team_a} vs ${match.team_b}`
//               : "India vs Australia"}
//           </h2>

//           {match && (
//             <div className="mt-3 flex flex-wrap gap-3 text-sm text-gray-400">
//               <span className="rounded-lg bg-white/5 px-3 py-2">
//                 Cycle {match.cycle_number}
//               </span>

//               <span className="rounded-lg bg-white/5 px-3 py-2">
//                 Innings {match.current_innings}
//               </span>
//             </div>
//           )}
//         </section>

//         {/* Scoreboard */}
//         <section className="rounded-2xl border border-white/10 bg-[#111a2b] p-6">
//           <div className="flex items-center justify-between">
//             <p className="text-gray-400">
//               {match?.current_innings === 2
//                 ? match.team_b
//                 : match?.team_a || "INDIA"}
//             </p>

//             <Activity className="text-emerald-400" />
//           </div>

//           <div className="mt-5 flex flex-wrap items-end gap-3">
//             {loading ? (
//               <p className="text-gray-400">Loading live score...</p>
//             ) : error ? (
//               <p className="text-red-400">{error}</p>
//             ) : match ? (
//               <>
//                 <h2 className="text-6xl font-bold">
//                   {match.total_runs}/{match.wickets}
//                 </h2>

//                 <p className="pb-2 text-gray-400">
//                   Overs {formatOvers(Number(match.legal_balls))}
//                 </p>
//               </>
//             ) : (
//               <p className="text-gray-400">No match available</p>
//             )}
//           </div>

//           <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
//             <div>
//               <p className="text-sm text-gray-400">Run Rate</p>

//               <p className="mt-1 text-xl font-semibold">
//                 {match?.run_rate ?? "—"}
//               </p>
//             </div>

//             <div>
//               <p className="text-sm text-gray-400">Status</p>

//               <p className="mt-1 font-semibold text-emerald-400">
//                 {match?.status?.toUpperCase() || "—"}
//               </p>
//             </div>
//           </div>
//         </section>

//         {/* Dashboard sections */}
//         <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
         
// {/* Ball-by-ball Feed */}
// <div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">
//   <div className="mb-4 flex items-center justify-between">
//     <div className="flex items-center gap-2">
//       <CircleDot className="text-emerald-400" />
//       <h3 className="font-semibold">Ball-by-ball Feed</h3>
//     </div>

//     <span
//       className={`text-xs ${
//         connectionStatus === "connected"
//           ? "text-emerald-400"
//           : "text-yellow-400"
//       }`}
//     >
//       â— {connectionStatus.toUpperCase()}
//     </span>
//   </div>

//   {balls.length === 0 ? (
//     <p className="text-sm text-gray-400">
//       Waiting for live deliveries...
//     </p>
//   ) : (
//     <div className="space-y-3">
//       {[...balls].reverse().map((ball) => (
//         <div
//           key={ball.seq}
//           className="border-b border-white/5 pb-3"
//         >
//           <div className="flex items-center justify-between">
//             <div>
//               <p className="text-sm font-medium">
//                 Innings {ball.innings} · Over{" "}
//                 {(Number(ball.over_number) || 0) + 1}.{ball.ball_number}
//               </p>

//               <p className="text-xs text-gray-400">
//                 {ball.batter || "Batter"} · {ball.bowler || "Bowler"}
//               </p>

//               <p className="text-xs text-gray-500">
//                 Cycle {ball.cycle_number} · Seq {ball.seq}
//               </p>
//             </div>

//             <span
//               className={`rounded-lg px-3 py-2 text-sm font-bold ${
//                 ball.is_wicket
//                   ? "bg-red-500/20 text-red-400"
//                   : "bg-white/10"
//               }`}
//             >
//               {ball.is_wicket
//                 ? "W"
//                 : ball.extra_type === "wide"
//                   ? "WD"
//                   : ball.extra_type === "no-ball"
//                     ? "NB"
//                     : ball.total_runs}
//             </span>
//           </div>

//           {/* AI Commentary */}
//           <div className="mt-2 rounded-lg bg-indigo-500/10 p-3">
//             <div className="mb-1 flex items-center gap-2">
//               <Sparkles size={14} className="text-indigo-400" />

//               <span className="text-xs font-semibold text-indigo-400">
//                 AI COMMENTARY
//               </span>
//             </div>

//             <p className="text-sm text-gray-300">
//               {ball.commentary || "Generating AI commentary..."}
//             </p>
//           </div>
//         </div>
//       ))}
//     </div>
//   )}
// </div>


//           {/* Predictions & Leaderboard */}
//           <div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">
//             <div className="mb-5 flex items-center gap-2">
//               <Trophy className="text-yellow-400" />

//               <h3 className="font-semibold">Predictions & Leaderboard</h3>
//             </div>

//             {/* Prediction */}
//             <div className="rounded-xl bg-[#080d19] p-4">
//               <h4 className="font-semibold">Predict the next over</h4>

//               <p className="mt-1 text-sm text-gray-400">
//                 {predictionOver
//                   ? `Predict runs for over ${predictionOver}`
//                   : "Waiting for match information..."}
//               </p>

//               <div className="mt-4 grid grid-cols-3 gap-2">
//                 {["0-5", "6-10", "11+"].map((bucket) => (
//                   <button
//                     key={bucket}
//                     type="button"
//                     onClick={() => setSelectedBucket(bucket)}
//                     disabled={
//                       !predictionOver || submitting || Boolean(myPrediction)
//                     }
//                     className={`rounded-lg border px-2 py-3 text-sm font-semibold transition ${
//                       selectedBucket === bucket
//                         ? "border-emerald-400 bg-emerald-400 text-[#080d19]"
//                         : "border-white/10 bg-white/5 hover:border-emerald-400"
//                     } disabled:cursor-not-allowed disabled:opacity-50`}
//                   >
//                     {bucket}
//                   </button>
//                 ))}
//               </div>

//               <button
//                 type="button"
//                 onClick={submitPrediction}
//                 disabled={
//                   !selectedBucket || submitting || Boolean(myPrediction)
//                 }
//                 className="mt-4 w-full rounded-lg bg-emerald-400 py-3 font-semibold text-[#080d19] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
//               >
//                 {submitting
//                   ? "Submitting..."
//                   : myPrediction
//                     ? "Prediction submitted"
//                     : "Submit prediction"}
//               </button>

//               {predictionError && (
//                 <p role="alert" className="mt-3 text-sm text-red-400">
//                   {predictionError}
//                 </p>
//               )}

//               {predictionSuccess && (
//                 <p className="mt-3 text-sm text-emerald-400">
//                   {predictionSuccess}
//                 </p>
//               )}
//             </div>

//             {/* Leaderboard */}
//             <div className="mt-6">
//               <h4 className="mb-3 font-semibold">Fan Leaderboard</h4>

//               {leaderboard.length === 0 ? (
//                 <p className="text-sm text-gray-400">
//                   No predictions have been scored yet.
//                 </p>
//               ) : (
//                 <div className="space-y-3">
//                   {leaderboard.slice(0, 10).map((player, index) => (
//                     <div
//                       key={player.user_id}
//                       className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-3"
//                     >
//                       <div className="flex items-center gap-3">
//                         <span className="font-bold text-gray-400">
//                           #{index + 1}
//                         </span>

//                         <div>
//                           <p className="text-sm font-medium">{player.name}</p>

//                           <p className="text-xs text-gray-500">
//                             {player.predictions_count} predictions
//                           </p>
//                         </div>
//                       </div>

//                       <span className="font-bold text-yellow-400">
//                         {player.total_points} pts
//                       </span>
//                     </div>
//                   ))}
//                 </div>
//               )}
//             </div>
//           </div>

//           {/* Fan Chat */}
//           <div className="flex flex-col rounded-xl border border-white/10 bg-[#111a2b] p-5">
//             <div className="mb-4 flex items-center justify-between">
//               <div className="flex items-center gap-2">
//                 <MessageCircle className="text-blue-400" />

//                 <h3 className="font-semibold">Fan Chat</h3>
//               </div>

//               <span
//                 className={`text-xs ${
//                   chatConnectionStatus === "connected"
//                     ? "text-emerald-400"
//                     : "text-yellow-400"
//                 }`}
//               >
//                 â— {chatConnectionStatus.toUpperCase()}
//               </span>
//             </div>

//             {/* Messages */}
//             <div className="h-72 space-y-3 overflow-y-auto rounded-lg bg-[#080d19] p-3">
//               {messages.length === 0 ? (
//                 <p className="py-20 text-center text-sm text-gray-500">
//                   No messages yet. Start the conversation!
//                 </p>
//               ) : (
//                 messages.map((message) => (
//                   <div
//                     key={message.id}
//                     className="rounded-lg border border-white/5 bg-white/5 p-3"
//                   >
//                     <div className="mb-1 flex items-center justify-between gap-2">
//                       <span className="text-sm font-semibold text-emerald-400">
//                         {message.user_name || "Fan"}
//                       </span>

//                       <span className="text-xs text-gray-500">
//                         {new Date(message.created_at).toLocaleTimeString([], {
//                           hour: "2-digit",
//                           minute: "2-digit",
//                         })}
//                       </span>
//                     </div>

//                     <p className="wrap-break-word text-sm text-gray-200">
//                       {message.message}
//                     </p>
//                   </div>
//                 ))
//               )}
//             </div>

//             {/* Chat error */}
//             {chatError && (
//               <p role="alert" className="mt-3 text-xs text-red-400">
//                 {chatError}
//               </p>
//             )}

//             {/* Chat input */}
//             <form
//               className="mt-4 flex gap-2"
//               onSubmit={async (e) => {
//                 e.preventDefault();

//                 const text = chatInput.trim();

//                 if (!text || sending) return;

//                 const success = await sendMessage(text);

//                 if (success) {
//                   setChatInput("");
//                 }
//               }}
//             >
//               <input
//                 type="text"
//                 value={chatInput}
//                 onChange={(e) => {
//                   setChatInput(e.target.value);

//                   if (chatError) {
//                     setChatError("");
//                   }
//                 }}
//                 placeholder="Share your cricket thoughts..."
//                 maxLength={500}
//                 disabled={sending}
//                 className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d19] px-3 py-3 text-sm outline-none focus:border-emerald-400 disabled:opacity-50"
//               />

//               <button
//                 type="submit"
//                 disabled={sending || !chatInput.trim()}
//                 aria-label="Send message"
//                 className="rounded-lg bg-emerald-400 px-4 text-[#080d19] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
//               >
//                 <Send size={18} />
//               </button>
//             </form>

//             <p className="mt-2 text-xs text-gray-500">
//               Be respectful. AI moderation protects the community.
//             </p>
//           </div>

//           {/* Ask Match AI */}
//           <div className="flex flex-col rounded-xl border border-white/10 bg-[#111a2b] p-5">
//             {/* Header */}
//             <div className="mb-4 flex items-center gap-2">
//               <BrainCircuit className="text-purple-400" size={22} />

//               <div>
//                 <h3 className="font-semibold">Ask the Match AI</h3>

//                 <p className="text-xs text-gray-500">
//                   Powered by Gemini · Live match intelligence
//                 </p>
//               </div>
//             </div>

//             <p className="mb-3 text-sm text-gray-400">
//               Ask anything about the ongoing match.
//             </p>

//             {/* Suggested questions */}
//             <div className="mb-4 flex flex-wrap gap-2">
//               {[
//                 "What is the current score and run rate?",
//                 "Summarise the recent deliveries.",
//                 "Who has scored the most runs?",
//                 "How many wickets have fallen?",
//               ].map((question) => (
//                 <button
//                   key={question}
//                   type="button"
//                   disabled={aiLoading}
//                   onClick={() => askMatchAI(question)}
//                   className="rounded-lg border border-purple-400/20 bg-purple-400/5 px-3 py-2 text-left text-xs text-purple-300 transition hover:bg-purple-400/10 disabled:opacity-50"
//                 >
//                   {question}
//                 </button>
//               ))}
//             </div>

//             {/* Conversation */}
//             <div
//               aria-live="polite"
//               className="mb-4 min-h-32 max-h-80 space-y-3 overflow-y-auto rounded-lg bg-[#080d19] p-3"
//             >
//               {aiMessages.length === 0 && (
//                 <div className="py-8 text-center">
//                   <BrainCircuit
//                     size={30}
//                     className="mx-auto mb-2 text-purple-400"
//                   />

//                   <p className="text-sm text-gray-400">
//                     Your AI cricket assistant is ready!
//                   </p>

//                   <p className="mt-1 text-xs text-gray-600">
//                     Ask a question or choose a suggestion above.
//                   </p>
//                 </div>
//               )}

//               {aiMessages.map((message, index) => (
//                 <div
//                   key={index}
//                   className={`rounded-lg p-3 ${
//                     message.role === "user"
//                       ? "ml-6 bg-purple-500/10"
//                       : "mr-3 border border-white/5 bg-white/5"
//                   }`}
//                 >
//                   <p
//                     className={`mb-1 text-xs font-semibold ${
//                       message.role === "user"
//                         ? "text-purple-300"
//                         : "text-emerald-400"
//                     }`}
//                   >
//                     {message.role === "user" ? "You" : "Krikbuzz AI"}
//                   </p>

//                   <p className="whitespace-pre-wrap text-sm leading-6 text-gray-200">
//                     {message.text}
//                   </p>

//                   {message.role === "assistant" && (
//                     <p className="mt-2 text-xs text-gray-600">
//                       Cycle {message.cycle} · Innings {message.innings}
//                     </p>
//                   )}
//                 </div>
//               ))}

//               {aiLoading && (
//                 <div className="mr-3 rounded-lg bg-white/5 p-3">
//                   <p className="animate-pulse text-sm text-purple-300">
//                     Gemini is analysing the match...
//                   </p>
//                 </div>
//               )}
//             </div>

//             {/* Error */}
//             {aiError && (
//               <p role="alert" className="mb-3 text-sm text-red-400">
//                 {aiError}
//               </p>
//             )}

//             {/* Question input */}
//             <form
//               onSubmit={(e) => {
//                 e.preventDefault();
//                 askMatchAI(aiQuestion);
//               }}
//               className="flex gap-2"
//             >
//               <input
//                 type="text"
//                 value={aiQuestion}
//                 onChange={(e) => {
//                   setAiQuestion(e.target.value);
//                   setAiError("");
//                 }}
//                 placeholder="Ask about the match..."
//                 maxLength={500}
//                 disabled={aiLoading}
//                 aria-label="Ask a question about the match"
//                 className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d19] px-3 py-3 text-sm outline-none focus:border-purple-400 disabled:opacity-50"
//               />

//               <button
//                 type="submit"
//                 disabled={aiLoading || !aiQuestion.trim()}
//                 aria-label="Ask AI"
//                 className="rounded-lg bg-purple-400 px-4 text-[#080d19] transition hover:bg-purple-300 disabled:cursor-not-allowed disabled:opacity-50"
//               >
//                 <Send size={18} />
//               </button>
//             </form>

//             <p className="mt-3 text-xs text-gray-500">
//               AI answers are generated from available match data. Verify
//               important statistics against the scoreboard.
//             </p>
//           </div>
//         </section>
//       </main>
//     </div>
//   );
// }

// function App() {
//   const { isAuthenticated } = useAuth();

//   if (!isAuthenticated) {
//     return <AuthScreen />;
//   }

//   return <Dashboard />;
// }

// export default App;

import { useEffect, useState } from "react";
import api from "./services/api";

import AuthScreen from "./components/AuthScreen";
import InningsSummary from "./components/InningsSummary";
import { useAuth } from "./context/useAuth";
import { LogOut, UserCircle } from "lucide-react";
import useLiveMatch from "./hooks/useLiveMatch";
import useLiveChat from "./hooks/useLiveChat";
import usePredictions from "./hooks/usePredictions";

import {
  Activity,
  Trophy,
  MessageCircle,
  BrainCircuit,
  CircleDot,
  Send,
  Sparkles
} from "lucide-react";

function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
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

  // Prediction hook
  // IMPORTANT: match state is declared before this hook.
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
  // Ask Match AI state
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiMessages, setAiMessages] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // Fetch match information periodically.
  useEffect(() => {
    let active = true;

    const fetchMatch = async () => {
      try {
        const response = await api.get("/matches");

        const demoMatch = response.data.matches.find(
          (item) => item.id === "demo",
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

    // Add user's question to conversation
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
          "Unable to get an AI response. Please try again.",
      );
    } finally {
      setAiLoading(false);
    }
  };

  // Show a branded loading screen during initial match loading.
if (loading && !match) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080d19] text-white">
      <h1 className="text-4xl font-bold tracking-tight">
        <span className="text-emerald-400">KRIK</span>BUZZ
        <span className="ml-2 text-sm text-gray-400">LIVE</span>
      </h1>

      <p className="mt-3 text-sm text-gray-400">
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
      <nav className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
        {/* Brand */}
        <h1 className="text-2xl font-bold tracking-tight">
          <span className="text-emerald-400">KRIK</span>BUZZ
          <span className="ml-2 text-xs text-gray-400">LIVE</span>
        </h1>

        {/* Right side */}
        <div className="flex items-center gap-3">
          {/* Live indicator */}
          <div className="flex items-center gap-2 rounded-full bg-red-500/10 px-4 py-2 text-sm text-red-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            LIVE MATCH
          </div>

          {/* User information */}
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
            <UserCircle size={20} className="text-emerald-400" />

            <span className="max-w-32 truncate text-sm font-medium">
              {user?.name || "Fan"}
            </span>
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-2 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20"
          >
            <LogOut size={17} />
            Logout
          </button>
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
              <p className="text-gray-400">Loading live score...</p>
            ) : error ? (
              <p className="text-red-400">{error}</p>
            ) : match ? (
              <>
                <h2 className="text-6xl font-bold">
                  {match.total_runs}/{match.wickets}
                </h2>

                <p className="pb-2 text-gray-400">
                  Overs {formatOvers(Number(match.legal_balls))}
                </p>
              </>
            ) : (
              <p className="text-gray-400">No match available</p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
            <div>
              <p className="text-sm text-gray-400">Run Rate</p>

              <p className="mt-1 text-xl font-semibold">
                {match?.run_rate ?? "—"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-400">Status</p>

              <p className="mt-1 font-semibold text-emerald-400">
                {match?.status?.toUpperCase() || "—"}
              </p>
            </div>
          </div>
        </section>

        <InningsSummary />

        {/* Dashboard sections */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
         
{/* Ball-by-ball Feed */}
<div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">
  <div className="mb-4 flex items-center justify-between">
    <div className="flex items-center gap-2">
      <CircleDot className="text-emerald-400" />
      <h3 className="font-semibold">Ball-by-ball Feed</h3>
    </div>

    <span
      className={`text-xs ${
        connectionStatus === "connected"
          ? "text-emerald-400"
          : "text-yellow-400"
      }`}
    >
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
          className="border-b border-white/5 pb-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">
                Innings {ball.innings} · Over{" "}
                {(Number(ball.over_number) || 0) + 1}.{ball.ball_number}
              </p>

              <p className="text-xs text-gray-400">
                {ball.batter || "Batter"} · {ball.bowler || "Bowler"}
              </p>

              <p className="text-xs text-gray-500">
                Cycle {ball.cycle_number} · Seq {ball.seq}
              </p>
            </div>

            <span
              className={`rounded-lg px-3 py-2 text-sm font-bold ${
                ball.is_wicket
                  ? "bg-red-500/20 text-red-400"
                  : "bg-white/10"
              }`}
            >
              {ball.is_wicket
                ? "W"
                : ball.extra_type === "wide"
                  ? "WD"
                  : ball.extra_type === "no-ball"
                    ? "NB"
                    : ball.total_runs}
            </span>
          </div>

          {/* AI Commentary */}
          <div className="mt-2 rounded-lg bg-indigo-500/10 p-3">
            <div className="mb-1 flex items-center gap-2">
              <Sparkles size={14} className="text-indigo-400" />

              <span className="text-xs font-semibold text-indigo-400">
                COMMENTARY
              </span>
            </div>

            <p className="text-sm text-gray-300">
              {ball.commentary || "No commentary for this ball."}
            </p>
          </div>
        </div>
      ))}
    </div>
  )}
</div>


          {/* Predictions & Leaderboard */}
          <div className="rounded-xl border border-white/10 bg-[#111a2b] p-5">
            <div className="mb-5 flex items-center gap-2">
              <Trophy className="text-yellow-400" />

              <h3 className="font-semibold">Predictions & Leaderboard</h3>
            </div>

            {/* Prediction */}
            <div className="rounded-xl bg-[#080d19] p-4">
              <h4 className="font-semibold">Predict the next over</h4>

              <p className="mt-1 text-sm text-gray-400">
                {predictionOver
                  ? `Predict runs for over ${predictionOver}`
                  : "Waiting for match information..."}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {["0-5", "6-10", "11+"].map((bucket) => (
                  <button
                    key={bucket}
                    type="button"
                    onClick={() => setSelectedBucket(bucket)}
                    disabled={
                      !predictionOver || submitting || Boolean(myPrediction)
                    }
                    className={`rounded-lg border px-2 py-3 text-sm font-semibold transition ${
                      selectedBucket === bucket
                        ? "border-emerald-400 bg-emerald-400 text-[#080d19]"
                        : "border-white/10 bg-white/5 hover:border-emerald-400"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    {bucket}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={submitPrediction}
                disabled={
                  !selectedBucket || submitting || Boolean(myPrediction)
                }
                className="mt-4 w-full rounded-lg bg-emerald-400 py-3 font-semibold text-[#080d19] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? "Submitting..."
                  : myPrediction
                    ? "Prediction submitted"
                    : "Submit prediction"}
              </button>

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
                <p className="text-sm text-gray-400">
                  No predictions have been scored yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {leaderboard.slice(0, 10).map((player, index) => (
                    <div
                      key={player.user_id}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-gray-400">
                          #{index + 1}
                        </span>

                        <div>
                          <p className="text-sm font-medium">{player.name}</p>

                          <p className="text-xs text-gray-500">
                            {player.predictions_count} predictions
                          </p>
                        </div>
                      </div>

                      <span className="font-bold text-yellow-400">
                        {player.total_points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Fan Chat */}
          <div className="flex flex-col rounded-xl border border-white/10 bg-[#111a2b] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircle className="text-blue-400" />

                <h3 className="font-semibold">Fan Chat</h3>
              </div>

              <span
                className={`text-xs ${
                  chatConnectionStatus === "connected"
                    ? "text-emerald-400"
                    : "text-yellow-400"
                }`}
              >
                ● {chatConnectionStatus.toUpperCase()}
              </span>
            </div>

            {/* Messages */}
            <div className="h-72 space-y-3 overflow-y-auto rounded-lg bg-[#080d19] p-3">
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
                      <span className="text-sm font-semibold text-emerald-400">
                        {message.user_name || "Fan"}
                      </span>

                      <span className="text-xs text-gray-500">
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

            {/* Chat error */}
            {chatError && (
              <p role="alert" className="mt-3 text-xs text-red-400">
                {chatError}
              </p>
            )}

            {/* Chat input */}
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
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d19] px-3 py-3 text-sm outline-none focus:border-emerald-400 disabled:opacity-50"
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
          <div className="flex flex-col rounded-xl border border-white/10 bg-[#111a2b] p-5">
            {/* Header */}
            <div className="mb-4 flex items-center gap-2">
              <BrainCircuit className="text-purple-400" size={22} />

              <div>
                <h3 className="font-semibold">Ask the Match AI</h3>

                <p className="text-xs text-gray-500">
                  Answers from live match data
                </p>
              </div>
            </div>

            <p className="mb-3 text-sm text-gray-400">
              Ask anything about the ongoing match.
            </p>

            {/* Suggested questions */}
            <div className="mb-4 flex flex-wrap gap-2">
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
                  className="rounded-lg border border-purple-400/20 bg-purple-400/5 px-3 py-2 text-left text-xs text-purple-300 transition hover:bg-purple-400/10 disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>

            {/* Conversation */}
            <div
              aria-live="polite"
              className="mb-4 min-h-32 max-h-80 space-y-3 overflow-y-auto rounded-lg bg-[#080d19] p-3"
            >
              {aiMessages.length === 0 && (
                <div className="py-8 text-center">
                  <BrainCircuit
                    size={30}
                    className="mx-auto mb-2 text-purple-400"
                  />

                  <p className="text-sm text-gray-400">
                    Your AI cricket assistant is ready!
                  </p>

                  <p className="mt-1 text-xs text-gray-600">
                    Ask a question or choose a suggestion above.
                  </p>
                </div>
              )}

              {aiMessages.map((message, index) => (
                <div
                  key={index}
                  className={`rounded-lg p-3 ${
                    message.role === "user"
                      ? "ml-6 bg-purple-500/10"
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
                    <p className="mt-2 text-xs text-gray-600">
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

            {/* Error */}
            {aiError && (
              <p role="alert" className="mb-3 text-sm text-red-400">
                {aiError}
              </p>
            )}

            {/* Question input */}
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
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d19] px-3 py-3 text-sm outline-none focus:border-purple-400 disabled:opacity-50"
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
