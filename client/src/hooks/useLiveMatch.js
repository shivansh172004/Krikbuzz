
// import { useEffect, useState } from "react";

// const WS_URL = "ws://localhost:5000/ws";
// const MATCH_ID = "demo";

// export default function useLiveMatch() {
//   const [balls, setBalls] = useState([]);
//   const [connectionStatus, setConnectionStatus] = useState("connecting");

//   useEffect(() => {
//     let socket;
//     let reconnectTimer;
//     let reconnectDelay = 1000;
//     let lastSeq = 0;
//     let stopped = false;

//     const connect = async () => {
//       try {
//         // Fetch saved deliveries, including any existing commentary.
//         const response = await fetch(
//           `http://localhost:5000/api/matches/${MATCH_ID}/balls?since=${lastSeq}`
//         );

//         if (!response.ok) {
//           throw new Error("Unable to fetch ball history");
//         }

//         const data = await response.json();
//         const savedBalls = data.balls || [];

//         if (savedBalls.length > 0) {
//           lastSeq = Math.max(
//             lastSeq,
//             ...savedBalls.map((ball) => Number(ball.seq))
//           );

//           setBalls((previous) => {
//             const combined = [...previous, ...savedBalls];

//             const unique = new Map(
//               combined.map((ball) => [Number(ball.seq), ball])
//             );

//             return [...unique.values()]
//               .sort((a, b) => Number(a.seq) - Number(b.seq))
//               .slice(-10);
//           });
//         }

//         // Recover AI commentary generated while the client was disconnected.
// const recentResponse = await fetch(
//   `http://localhost:5000/api/matches/${MATCH_ID}/balls/recent?limit=10`
// );

// if (recentResponse.ok) {
//   const recentData = await recentResponse.json();

//   setBalls((previous) => {
//     const combined = [...previous, ...(recentData.balls || [])];

//     const unique = new Map(
//       combined.map((ball) => [Number(ball.seq), ball])
//     );

//     return [...unique.values()]
//       .sort((a, b) => Number(a.seq) - Number(b.seq))
//       .slice(-10);
//   });
// }

//         if (stopped) return;

//         socket = new WebSocket(
//           `${WS_URL}?matchId=${MATCH_ID}&since=${lastSeq}`
//         );

//         socket.onopen = () => {
//           if (stopped) return;

//           setConnectionStatus("connected");
//           reconnectDelay = 1000;
//         };

//         socket.onmessage = (event) => {
//           if (stopped) return;

//           try {
//             const data = JSON.parse(event.data);

//             // Handle new ball deliveries.
//             if (data.type === "ball") {
//               const ball = data.ball;
//               const seq = Number(data.seq);

//               if (!Number.isSafeInteger(seq) || seq <= lastSeq) {
//                 return;
//               }

//               lastSeq = seq;

//               setBalls((previous) => {
//                 const combined = [...previous, ball];

//                 const unique = new Map(
//                   combined.map((item) => [
//                     Number(item.seq),
//                     item,
//                   ])
//                 );

//                 return [...unique.values()]
//                   .sort((a, b) => Number(a.seq) - Number(b.seq))
//                   .slice(-10);
//               });

//               return;
//             }

//             // Handle asynchronously generated AI commentary.
//             if (data.type === "commentary") {
//               const seq = Number(data.seq);
//               const commentary = data.commentary;

//               if (!Number.isSafeInteger(seq) || !commentary) {
//                 return;
//               }

//               setBalls((previous) =>
//                 previous.map((ball) =>
//                   Number(ball.seq) === seq
//                     ? { ...ball, commentary }
//                     : ball
//                 )
//               );
//             }
//           } catch (error) {
//             console.error("Invalid WebSocket message:", error);
//           }
//         };

//         socket.onclose = () => {
//           if (stopped) return;

//           setConnectionStatus("disconnected");

//           reconnectTimer = setTimeout(() => {
//             connect();
//           }, reconnectDelay);

//           reconnectDelay = Math.min(
//             reconnectDelay * 2,
//             10000
//           );
//         };

//         socket.onerror = () => {
//           socket.close();
//         };
//       } catch (error) {
//         console.error("Live feed error:", error);

//         if (!stopped) {
//           setConnectionStatus("disconnected");

//           reconnectTimer = setTimeout(
//             connect,
//             reconnectDelay
//           );

//           reconnectDelay = Math.min(
//             reconnectDelay * 2,
//             10000
//           );
//         }
//       }
//     };

//     connect();

//     return () => {
//       stopped = true;
//       clearTimeout(reconnectTimer);

//       if (socket) {
//         // Prevent an intentional cleanup from triggering reconnection.
//         socket.onclose = null;
//         socket.onerror = null;
//         socket.close();
//       }
//     };
//   }, []);

//   return {
//     balls,
//     connectionStatus,
//   };
// }



// import { useEffect, useState } from "react";
// import { API_URL, WS_URL } from "../services/config";

// const MATCH_ID = "demo";

// export default function useLiveMatch() {
//   const [balls, setBalls] = useState([]);
//   const [connectionStatus, setConnectionStatus] = useState("connecting");

//   useEffect(() => {
//     let socket;
//     let reconnectTimer;
//     let reconnectDelay = 1000;
//     let lastSeq = 0;
//     let stopped = false;

//     const connect = async () => {
//       try {
//         // Fetch saved deliveries, including any existing commentary.
//         const response = await fetch(
//           `${API_URL}/api/matches/${MATCH_ID}/balls?since=${lastSeq}`
//         );

//         if (!response.ok) {
//           throw new Error("Unable to fetch ball history");
//         }

//         const data = await response.json();
//         const savedBalls = data.balls || [];

//         if (savedBalls.length > 0) {
//           lastSeq = Math.max(
//             lastSeq,
//             ...savedBalls.map((ball) => Number(ball.seq))
//           );

//           setBalls((previous) => {
//             const combined = [...previous, ...savedBalls];

//             const unique = new Map(
//               combined.map((ball) => [Number(ball.seq), ball])
//             );

//             return [...unique.values()]
//               .sort((a, b) => Number(a.seq) - Number(b.seq))
//               .slice(-10);
//           });
//         }

//         // Recover AI commentary generated while the client was disconnected.
// const recentResponse = await fetch(
//   `${API_URL}/api/matches/${MATCH_ID}/balls/recent?limit=10`
// );

// if (recentResponse.ok) {
//   const recentData = await recentResponse.json();

//   setBalls((previous) => {
//     const combined = [...previous, ...(recentData.balls || [])];

//     const unique = new Map(
//       combined.map((ball) => [Number(ball.seq), ball])
//     );

//     return [...unique.values()]
//       .sort((a, b) => Number(a.seq) - Number(b.seq))
//       .slice(-10);
//   });
// }

//         if (stopped) return;

//         socket = new WebSocket(
//           `${WS_URL}?matchId=${MATCH_ID}&since=${lastSeq}`
//         );

//         socket.onopen = () => {
//           if (stopped) return;

//           setConnectionStatus("connected");
//           reconnectDelay = 1000;
//         };

//         socket.onmessage = (event) => {
//           if (stopped) return;

//           try {
//             const data = JSON.parse(event.data);

//             // Handle new ball deliveries.
//             if (data.type === "ball") {
//               const ball = data.ball;
//               const seq = Number(data.seq);

//               if (!Number.isSafeInteger(seq) || seq <= lastSeq) {
//                 return;
//               }

//               lastSeq = seq;

//               setBalls((previous) => {
//                 const combined = [...previous, ball];

//                 const unique = new Map(
//                   combined.map((item) => [
//                     Number(item.seq),
//                     item,
//                   ])
//                 );

//                 return [...unique.values()]
//                   .sort((a, b) => Number(a.seq) - Number(b.seq))
//                   .slice(-10);
//               });

//               return;
//             }

//             // Handle asynchronously generated AI commentary.
//             if (data.type === "commentary") {
//               const seq = Number(data.seq);
//               const commentary = data.commentary;

//               if (!Number.isSafeInteger(seq) || !commentary) {
//                 return;
//               }

//               setBalls((previous) =>
//                 previous.map((ball) =>
//                   Number(ball.seq) === seq
//                     ? { ...ball, commentary }
//                     : ball
//                 )
//               );
//             }
//           } catch (error) {
//             console.error("Invalid WebSocket message:", error);
//           }
//         };

//         socket.onclose = () => {
//           if (stopped) return;

//           setConnectionStatus("disconnected");

//           reconnectTimer = setTimeout(() => {
//             connect();
//           }, reconnectDelay);

//           reconnectDelay = Math.min(
//             reconnectDelay * 2,
//             10000
//           );
//         };

//         socket.onerror = () => {
//           socket.close();
//         };
//       } catch (error) {
//         console.error("Live feed error:", error);

//         if (!stopped) {
//           setConnectionStatus("disconnected");

//           reconnectTimer = setTimeout(
//             connect,
//             reconnectDelay
//           );

//           reconnectDelay = Math.min(
//             reconnectDelay * 2,
//             10000
//           );
//         }
//       }
//     };

//     connect();

//     return () => {
//       stopped = true;
//       clearTimeout(reconnectTimer);

//       if (socket) {
//         // Prevent an intentional cleanup from triggering reconnection.
//         socket.onclose = null;
//         socket.onerror = null;
//         socket.close();
//       }
//     };
//   }, []);

//   return {
//     balls,
//     connectionStatus,
//   };
// }

import { useEffect, useState } from "react";
import { API_URL, WS_URL } from "../services/config";

const MATCH_ID = "demo";

export default function useLiveMatch() {
  const [balls, setBalls] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [liveScore, setLiveScore] = useState(null);

  useEffect(() => {
    let socket;
    let reconnectTimer;
    let reconnectDelay = 1000;
    let lastSeq = 0;
    let stopped = false;

    const connect = async () => {
      try {
        // First load needs only the latest balls, not the whole history.
        // After a disconnect, fetch everything since the last seq seen.
        const response = await fetch(
          lastSeq === 0
            ? `${API_URL}/api/matches/${MATCH_ID}/balls/recent?limit=10`
            : `${API_URL}/api/matches/${MATCH_ID}/balls?since=${lastSeq}`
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

        // Recover AI commentary generated while the client was disconnected.
const recentResponse = await fetch(
  `${API_URL}/api/matches/${MATCH_ID}/balls/recent?limit=10`
);

if (recentResponse.ok) {
  const recentData = await recentResponse.json();

  setBalls((previous) => {
    const combined = [...previous, ...(recentData.balls || [])];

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
          if (stopped) return;

          setConnectionStatus("connected");
          reconnectDelay = 1000;
        };

        socket.onmessage = (event) => {
          if (stopped) return;

          try {
            const data = JSON.parse(event.data);

            // Handle new ball deliveries.
            if (data.type === "ball") {
              const ball = data.ball;
              const seq = Number(data.seq);

              if (!Number.isSafeInteger(seq) || seq <= lastSeq) {
                return;
              }

              lastSeq = seq;
              if (data.score) setLiveScore(data.score);

              setBalls((previous) => {
                const combined = [...previous, ball];

                const unique = new Map(
                  combined.map((item) => [
                    Number(item.seq),
                    item,
                  ])
                );

                return [...unique.values()]
                  .sort((a, b) => Number(a.seq) - Number(b.seq))
                  .slice(-10);
              });

              return;
            }

            // Handle asynchronously generated AI commentary.
            if (data.type === "commentary") {
              const seq = Number(data.seq);
              const commentary = data.commentary;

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
            }
          } catch (error) {
            console.error("Invalid WebSocket message:", error);
          }
        };

        socket.onclose = () => {
          if (stopped) return;

          setConnectionStatus("disconnected");
          setLiveScore(null); // fall back to polling until reconnected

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
        // Prevent an intentional cleanup from triggering reconnection.
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
      }
    };
  }, []);

  return {
    balls,
    connectionStatus,
    liveScore,
  };
}
