import { useEffect, useState } from "react";
import { API_URL, WS_URL } from "../services/config";

const DEFAULT_MATCH_ID = "demo";
const MAX_BALLS = 10;
const INITIAL_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 10000;

function mergeBalls(previous, incoming) {
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return previous;
  }

  const unique = new Map(
    previous.map((ball) => [Number(ball.seq), ball])
  );

  for (const ball of incoming) {
    const seq = Number(ball?.seq);
    if (!Number.isSafeInteger(seq)) continue;
    unique.set(seq, ball);
  }

  return [...unique.values()]
    .sort((a, b) => Number(a.seq) - Number(b.seq))
    .slice(-MAX_BALLS);
}

export default function useLiveMatch(matchId = DEFAULT_MATCH_ID) {
  const [balls, setBalls] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [liveScore, setLiveScore] = useState(null);

  useEffect(() => {
    let socket = null;
    let reconnectTimer = null;
    let abortController = null;
    let reconnectDelay = INITIAL_RECONNECT_DELAY_MS;
    let lastSeq = 0;
    let stopped = false;

    const scheduleReconnect = () => {
      if (stopped || reconnectTimer) return;

      const delay = reconnectDelay;
      reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY_MS);

      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };

    const connect = async () => {
      if (stopped) return;

      setConnectionStatus("connecting");
      abortController = new AbortController();
      const { signal } = abortController;

      try {
        // Capture before updating lastSeq from the response below.
        const wasReconnect = lastSeq > 0;

        // First load: latest 10 balls (already includes saved AI commentary).
        // Reconnect: all missed deliveries since the last sequence seen.
        const response = await fetch(
          wasReconnect
            ? `${API_URL}/api/matches/${encodeURIComponent(matchId)}/balls?since=${lastSeq}`
            : `${API_URL}/api/matches/${encodeURIComponent(matchId)}/balls/recent?limit=${MAX_BALLS}`,
          { signal }
        );

        if (!response.ok) {
          throw new Error("Unable to fetch ball history");
        }

        const data = await response.json();
        if (stopped) return;

        const savedBalls = Array.isArray(data.balls) ? data.balls : [];

        if (savedBalls.length > 0) {
          lastSeq = Math.max(
            lastSeq,
            ...savedBalls
              .map((ball) => Number(ball?.seq))
              .filter(Number.isSafeInteger)
          );

          setBalls((previous) => mergeBalls(previous, savedBalls));
        }

        // Only on reconnect: recover AI commentary that finished generating
        // while offline for balls with seq <= lastSeq.
        if (wasReconnect) {
          try {
            const recentResponse = await fetch(
              `${API_URL}/api/matches/${encodeURIComponent(matchId)}/balls/recent?limit=${MAX_BALLS}`,
              { signal }
            );

            if (stopped) return;

            if (recentResponse.ok) {
              const recentData = await recentResponse.json();
              if (stopped) return;

              const recentBalls = Array.isArray(recentData.balls)
                ? recentData.balls
                : [];

              if (recentBalls.length > 0) {
                lastSeq = Math.max(
                  lastSeq,
                  ...recentBalls
                    .map((ball) => Number(ball?.seq))
                    .filter(Number.isSafeInteger)
                );

                setBalls((previous) => mergeBalls(previous, recentBalls));
              }
            }
          } catch (recentError) {
            if (stopped || recentError?.name === "AbortError") return;
            // Don't block WebSocket reconnection if commentary refresh fails.
            console.warn(
              "Commentary recovery fetch failed:",
              recentError.message
            );
          }
        }

        if (stopped) return;

        const ws = new WebSocket(
          `${WS_URL}?matchId=${encodeURIComponent(matchId)}&since=${lastSeq}`
        );

        socket = ws;

        ws.onopen = () => {
          if (stopped || socket !== ws) return;

          setConnectionStatus("connected");
          reconnectDelay = INITIAL_RECONNECT_DELAY_MS;
        };

        ws.onmessage = (event) => {
          if (stopped || socket !== ws) return;

          try {
            const payload = JSON.parse(event.data);

            // Handle new ball deliveries.
            if (payload.type === "ball") {
              const ball = payload.ball;
              const seq = Number(payload.seq);

              if (!ball || !Number.isSafeInteger(seq) || seq <= lastSeq) {
                return;
              }

              lastSeq = seq;

              if (payload.score) {
                setLiveScore(payload.score);
              }

              setBalls((previous) => mergeBalls(previous, [ball]));
              return;
            }

            // Handle asynchronously generated AI commentary.
            if (payload.type === "commentary") {
              const seq = Number(payload.seq);
              const commentary = payload.commentary;

              if (!Number.isSafeInteger(seq) || !commentary) {
                return;
              }

              setBalls((previous) =>
                previous.map((ball) =>
                  Number(ball.seq) === seq
                    ? { ...ball, commentary }
                    : ball
                )
              );
              return;
            }

            // Handle standalone score resets (e.g., innings transitions) if sent.
            if (payload.type === "score" && payload.score) {
              setLiveScore(payload.score);
            }
          } catch (parseError) {
            console.error("Invalid WebSocket message:", parseError);
          }
        };

        ws.onclose = () => {
          if (stopped || socket !== ws) return;

          socket = null;
          setConnectionStatus("disconnected");
          setLiveScore(null); // Fall back to polling until reconnected.
          scheduleReconnect();
        };

        ws.onerror = () => {
          if (stopped || socket !== ws) return;
          ws.close();
        };
      } catch (error) {
        if (stopped || error?.name === "AbortError") return;

        console.error("Live feed error:", error);
        setConnectionStatus("disconnected");
        setLiveScore(null);
        scheduleReconnect();
      }
    };

    connect();

    return () => {
      stopped = true;

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      if (abortController) {
        abortController.abort();
        abortController = null;
      }

      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onclose = null;
        socket.onerror = null;

        if (
          socket.readyState === WebSocket.CONNECTING ||
          socket.readyState === WebSocket.OPEN
        ) {
          socket.close();
        }

        socket = null;
      }
    };
  }, [matchId]);

  return {
    balls,
    connectionStatus,
    liveScore,
  };
}