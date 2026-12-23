
import { useEffect, useState } from "react";

const WS_URL = "ws://localhost:5000/ws";
const MATCH_ID = "demo";

export default function useLiveMatch() {
  const [balls, setBalls] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("connecting");

  useEffect(() => {
    let socket;
    let reconnectTimer;
    let reconnectDelay = 1000;
    let lastSeq = 0;
    let stopped = false;

    const connect = async () => {
      try {
        // Fetch saved deliveries before connecting.
        const response = await fetch(
          `http://localhost:5000/api/matches/${MATCH_ID}/balls?since=${lastSeq}`
        );

        if (!response.ok) {
          throw new Error("Unable to fetch ball history");
        }

        const data = await response.json();

        const savedBalls = data.balls || [];

        if (savedBalls.length > 0) {
          lastSeq = Math.max(
            lastSeq,
            ...savedBalls.map((ball) => Number(ball.seq))
          );

          setBalls((previous) => {
            const combined = [...previous, ...savedBalls];
            const unique = new Map(
              combined.map((ball) => [Number(ball.seq), ball])
            );

            return [...unique.values()]
              .sort((a, b) => Number(a.seq) - Number(b.seq))
              .slice(-10);
          });
        }

        if (stopped) return;

        socket = new WebSocket(
          `${WS_URL}?matchId=${MATCH_ID}&since=${lastSeq}`
        );

        socket.onopen = () => {
          setConnectionStatus("connected");
          reconnectDelay = 1000;
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.type !== "ball") return;

            const ball = data.ball;
            const seq = Number(data.seq);

            if (!Number.isSafeInteger(seq) || seq <= lastSeq) {
              return;
            }

            lastSeq = seq;

            setBalls((previous) =>
              [...previous, ball].slice(-10)
            );
          } catch (error) {
            console.error("Invalid WebSocket message:", error);
          }
        };

        socket.onclose = () => {
          if (stopped) return;

          setConnectionStatus("disconnected");

          reconnectTimer = setTimeout(() => {
            connect();
          }, reconnectDelay);

          reconnectDelay = Math.min(
            reconnectDelay * 2,
            10000
          );
        };

        socket.onerror = () => {
          socket.close();
        };

      } catch (error) {
        console.error("Live feed error:", error);

        if (!stopped) {
          setConnectionStatus("disconnected");

          reconnectTimer = setTimeout(
            connect,
            reconnectDelay
          );

          reconnectDelay = Math.min(
            reconnectDelay * 2,
            10000
          );
        }
      }
    };

    connect();

    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);

      if (socket) {
        socket.close();
      }
    };
  }, []);

  return {
    balls,
    connectionStatus,
  };
}