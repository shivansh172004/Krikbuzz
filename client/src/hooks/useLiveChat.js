
// import { useCallback, useEffect, useRef, useState } from "react";
// import api from "../services/api";

// export default function useLiveChat(matchId = "demo", enabled = true) {
//   const [messages, setMessages] = useState([]);
//   const [connectionStatus, setConnectionStatus] = useState("disconnected");
//   const [sending, setSending] = useState(false);
//   const [error, setError] = useState("");

//   const socketRef = useRef(null);
//   const reconnectTimerRef = useRef(null);
//   const reconnectAttemptsRef = useRef(0);

//   const addMessage = useCallback((message) => {
//     if (!message?.id) return;

//     setMessages((previous) => {
//       const exists = previous.some(
//         (item) => String(item.id) === String(message.id)
//       );

//       if (exists) return previous;

//       return [...previous, message].slice(-100);
//     });
//   }, []);

//   useEffect(() => {
//     if (!enabled || !matchId) {
//       return;
//     }

//     // This belongs to this specific effect instance.
//     let active = true;
//     let socket = null;
//     let initialConnectTimer = null;

//     const connect = () => {
//       if (!active) return;

//       // Prevent multiple active connections.
//       if (
//         socket &&
//         (socket.readyState === WebSocket.CONNECTING ||
//           socket.readyState === WebSocket.OPEN)
//       ) {
//         return;
//       }

//       setConnectionStatus("connecting");

//       const ws = new WebSocket(
//         `ws://localhost:5000/ws?matchId=${encodeURIComponent(matchId)}&since=0`
//       );

//       socket = ws;
//       socketRef.current = ws;

//       ws.onopen = () => {
//         if (!active || socketRef.current !== ws) return;

//         reconnectAttemptsRef.current = 0;
//         setConnectionStatus("connected");
//       };

//       ws.onmessage = (event) => {
//         if (!active || socketRef.current !== ws) return;

//         try {
//           const payload = JSON.parse(event.data);

//           if (payload.type === "chat" && payload.message) {
//             addMessage(payload.message);
//           }
//         } catch (err) {
//           console.error("Invalid WebSocket message:", err);
//         }
//       };

//       ws.onerror = () => {
//         if (!active || socketRef.current !== ws) return;

//         setConnectionStatus("disconnected");
//       };

//       ws.onclose = () => {
//         if (!active || socketRef.current !== ws) return;

//         socketRef.current = null;
//         setConnectionStatus("disconnected");

//         const delay = Math.min(
//           1000 * 2 ** reconnectAttemptsRef.current,
//           15000
//         );

//         reconnectAttemptsRef.current += 1;

//         reconnectTimerRef.current = setTimeout(() => {
//           reconnectTimerRef.current = null;
//           connect();
//         }, delay);
//       };
//     };

//     // Deferring the first connection prevents StrictMode's
//     // immediate development cleanup from opening a redundant socket.
//     initialConnectTimer = setTimeout(connect, 0);

//     return () => {
//       active = false;

//       if (initialConnectTimer) {
//         clearTimeout(initialConnectTimer);
//       }

//       if (reconnectTimerRef.current) {
//         clearTimeout(reconnectTimerRef.current);
//         reconnectTimerRef.current = null;
//       }

//       if (socket) {
//         // Detach callbacks so this old socket cannot trigger reconnection.
//         socket.onopen = null;
//         socket.onmessage = null;
//         socket.onerror = null;
//         socket.onclose = null;

//         if (
//           socket.readyState === WebSocket.CONNECTING ||
//           socket.readyState === WebSocket.OPEN
//         ) {
//           socket.close();
//         }
//       }

//       if (socketRef.current === socket) {
//         socketRef.current = null;
//       }
//     };
//   }, [matchId, enabled, addMessage]);

//   const sendMessage = async (text) => {
//     const cleanText = text.trim();

//     if (!cleanText) return false;

//     setSending(true);
//     setError("");

//     try {
//       const response = await api.post(
//         `/matches/${matchId}/chat`,
//         { text: cleanText }
//       );

//       addMessage(response.data.chat);

//       return true;
//     } catch (err) {
//       const status = err.response?.status;

//       let errorMessage =
//         err.response?.data?.message ||
//         "Unable to send message. Please try again.";

//       if (status === 422) {
//         errorMessage = "Your message was rejected by AI moderation.";
//       } else if (status === 429) {
//         errorMessage =
//           "Too many messages. Please wait before sending again.";
//       } else if (status === 503) {
//         errorMessage = "Chat moderation is temporarily unavailable.";
//       } else if (!err.response) {
//         errorMessage = "Unable to connect to the server.";
//       }

//       setError(errorMessage);

//       return false;
//     } finally {
//       setSending(false);
//     }
//   };

//   return {
//     messages,
//     connectionStatus,
//     sending,
//     error,
//     sendMessage,
//     setError,
//   };
// }



// import { useCallback, useEffect, useRef, useState } from "react";
// import api from "../services/api";
// import { WS_URL } from "../services/config";

// export default function useLiveChat(matchId = "demo", enabled = true) {
//   const [messages, setMessages] = useState([]);
//   const [connectionStatus, setConnectionStatus] = useState("disconnected");
//   const [sending, setSending] = useState(false);
//   const [error, setError] = useState("");

//   const socketRef = useRef(null);
//   const reconnectTimerRef = useRef(null);
//   const reconnectAttemptsRef = useRef(0);

//   const addMessage = useCallback((message) => {
//     if (!message?.id) return;

//     setMessages((previous) => {
//       const exists = previous.some(
//         (item) => String(item.id) === String(message.id)
//       );

//       if (exists) return previous;

//       return [...previous, message].slice(-100);
//     });
//   }, []);

//   useEffect(() => {
//     if (!enabled || !matchId) {
//       return;
//     }

//     // This belongs to this specific effect instance.
//     let active = true;
//     let socket = null;
//     let initialConnectTimer = null;

//     const connect = () => {
//       if (!active) return;

//       // Prevent multiple active connections.
//       if (
//         socket &&
//         (socket.readyState === WebSocket.CONNECTING ||
//           socket.readyState === WebSocket.OPEN)
//       ) {
//         return;
//       }

//       setConnectionStatus("connecting");

//       const ws = new WebSocket(
//         `${WS_URL}?matchId=${encodeURIComponent(matchId)}&since=0`
//       );

//       socket = ws;
//       socketRef.current = ws;

//       ws.onopen = () => {
//         if (!active || socketRef.current !== ws) return;

//         reconnectAttemptsRef.current = 0;
//         setConnectionStatus("connected");
//       };

//       ws.onmessage = (event) => {
//         if (!active || socketRef.current !== ws) return;

//         try {
//           const payload = JSON.parse(event.data);

//           if (payload.type === "chat" && payload.message) {
//             addMessage(payload.message);
//           }
//         } catch (err) {
//           console.error("Invalid WebSocket message:", err);
//         }
//       };

//       ws.onerror = () => {
//         if (!active || socketRef.current !== ws) return;

//         setConnectionStatus("disconnected");
//       };

//       ws.onclose = () => {
//         if (!active || socketRef.current !== ws) return;

//         socketRef.current = null;
//         setConnectionStatus("disconnected");

//         const delay = Math.min(
//           1000 * 2 ** reconnectAttemptsRef.current,
//           15000
//         );

//         reconnectAttemptsRef.current += 1;

//         reconnectTimerRef.current = setTimeout(() => {
//           reconnectTimerRef.current = null;
//           connect();
//         }, delay);
//       };
//     };

//     // Deferring the first connection prevents StrictMode's
//     // immediate development cleanup from opening a redundant socket.
//     initialConnectTimer = setTimeout(connect, 0);

//     return () => {
//       active = false;

//       if (initialConnectTimer) {
//         clearTimeout(initialConnectTimer);
//       }

//       if (reconnectTimerRef.current) {
//         clearTimeout(reconnectTimerRef.current);
//         reconnectTimerRef.current = null;
//       }

//       if (socket) {
//         // Detach callbacks so this old socket cannot trigger reconnection.
//         socket.onopen = null;
//         socket.onmessage = null;
//         socket.onerror = null;
//         socket.onclose = null;

//         if (
//           socket.readyState === WebSocket.CONNECTING ||
//           socket.readyState === WebSocket.OPEN
//         ) {
//           socket.close();
//         }
//       }

//       if (socketRef.current === socket) {
//         socketRef.current = null;
//       }
//     };
//   }, [matchId, enabled, addMessage]);

//   const sendMessage = async (text) => {
//     const cleanText = text.trim();

//     if (!cleanText) return false;

//     setSending(true);
//     setError("");

//     try {
//       const response = await api.post(
//         `/matches/${matchId}/chat`,
//         { text: cleanText }
//       );

//       addMessage(response.data.chat);

//       return true;
//     } catch (err) {
//       const status = err.response?.status;

//       let errorMessage =
//         err.response?.data?.message ||
//         "Unable to send message. Please try again.";

//       if (status === 422) {
//         errorMessage = "Your message was rejected by AI moderation.";
//       } else if (status === 429) {
//         errorMessage =
//           "Too many messages. Please wait before sending again.";
//       } else if (status === 503) {
//         errorMessage = "Chat moderation is temporarily unavailable.";
//       } else if (!err.response) {
//         errorMessage = "Unable to connect to the server.";
//       }

//       setError(errorMessage);

//       return false;
//     } finally {
//       setSending(false);
//     }
//   };

//   return {
//     messages,
//     connectionStatus,
//     sending,
//     error,
//     sendMessage,
//     setError,
//   };
// }

import { useCallback, useEffect, useRef, useState } from "react";
import api from "../services/api";
import { WS_URL } from "../services/config";

export default function useLiveChat(matchId = "demo", enabled = true) {
  const [messages, setMessages] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);

  const addMessage = useCallback((message) => {
    if (!message?.id) return;

    setMessages((previous) => {
      const exists = previous.some(
        (item) => String(item.id) === String(message.id)
      );

      if (exists) return previous;

      return [...previous, message].slice(-100);
    });
  }, []);

  useEffect(() => {
    if (!enabled || !matchId) {
      return;
    }

    // This belongs to this specific effect instance.
    let active = true;
    let socket = null;
    let initialConnectTimer = null;

    const connect = () => {
      if (!active) return;

      // Prevent multiple active connections.
      if (
        socket &&
        (socket.readyState === WebSocket.CONNECTING ||
          socket.readyState === WebSocket.OPEN)
      ) {
        return;
      }

      setConnectionStatus("connecting");

      const ws = new WebSocket(
        `${WS_URL}?matchId=${encodeURIComponent(matchId)}&since=2147483647` // chat only: skip ball replay
      );

      socket = ws;
      socketRef.current = ws;

      ws.onopen = () => {
        if (!active || socketRef.current !== ws) return;

        reconnectAttemptsRef.current = 0;
        setConnectionStatus("connected");
      };

      ws.onmessage = (event) => {
        if (!active || socketRef.current !== ws) return;

        try {
          const payload = JSON.parse(event.data);

          if (payload.type === "chat" && payload.message) {
            addMessage(payload.message);
          }
        } catch (err) {
          console.error("Invalid WebSocket message:", err);
        }
      };

      ws.onerror = () => {
        if (!active || socketRef.current !== ws) return;

        setConnectionStatus("disconnected");
      };

      ws.onclose = () => {
        if (!active || socketRef.current !== ws) return;

        socketRef.current = null;
        setConnectionStatus("disconnected");

        const delay = Math.min(
          1000 * 2 ** reconnectAttemptsRef.current,
          15000
        );

        reconnectAttemptsRef.current += 1;

        reconnectTimerRef.current = setTimeout(() => {
          reconnectTimerRef.current = null;
          connect();
        }, delay);
      };
    };

    // Deferring the first connection prevents StrictMode's
    // immediate development cleanup from opening a redundant socket.
    initialConnectTimer = setTimeout(connect, 0);

    return () => {
      active = false;

      if (initialConnectTimer) {
        clearTimeout(initialConnectTimer);
      }

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (socket) {
        // Detach callbacks so this old socket cannot trigger reconnection.
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;

        if (
          socket.readyState === WebSocket.CONNECTING ||
          socket.readyState === WebSocket.OPEN
        ) {
          socket.close();
        }
      }

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [matchId, enabled, addMessage]);

  const sendMessage = async (text) => {
    const cleanText = text.trim();

    if (!cleanText) return false;

    setSending(true);
    setError("");

    try {
      const response = await api.post(
        `/matches/${matchId}/chat`,
        { text: cleanText }
      );

      addMessage(response.data.chat);

      return true;
    } catch (err) {
      const status = err.response?.status;

      let errorMessage =
        err.response?.data?.message ||
        "Unable to send message. Please try again.";

      if (status === 422) {
        errorMessage = "Your message was rejected by AI moderation.";
      } else if (status === 429) {
        errorMessage =
          "Too many messages. Please wait before sending again.";
      } else if (status === 503) {
        errorMessage = "Chat moderation is temporarily unavailable.";
      } else if (!err.response) {
        errorMessage = "Unable to connect to the server.";
      }

      setError(errorMessage);

      return false;
    } finally {
      setSending(false);
    }
  };

  return {
    messages,
    connectionStatus,
    sending,
    error,
    sendMessage,
    setError,
  };
}
