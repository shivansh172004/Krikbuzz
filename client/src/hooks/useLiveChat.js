
import { useCallback, useEffect, useRef, useState } from "react";
import api from "../services/api";

export default function useLiveChat(matchId = "demo", enabled = true) {
  const [messages, setMessages] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const mountedRef = useRef(false);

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
    if (!enabled || !matchId) return;

    mountedRef.current = true;
    let socket;

    const connect = () => {
      if (!mountedRef.current) return;

      setConnectionStatus("connecting");

      socket = new WebSocket(
        `ws://localhost:5000/ws?matchId=${encodeURIComponent(matchId)}&since=0`
      );

      socketRef.current = socket;

      socket.onopen = () => {
        reconnectAttemptsRef.current = 0;
        setConnectionStatus("connected");
      };

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);

          if (payload.type === "chat" && payload.message) {
            addMessage(payload.message);
          }
        } catch (err) {
          console.error("Invalid WebSocket message:", err);
        }
      };

      socket.onerror = () => {
        setConnectionStatus("disconnected");
      };

      socket.onclose = () => {
        setConnectionStatus("disconnected");

        if (!mountedRef.current) return;

        const delay = Math.min(
          1000 * 2 ** reconnectAttemptsRef.current,
          15000
        );

        reconnectAttemptsRef.current += 1;

        reconnectTimerRef.current = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      mountedRef.current = false;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }

      if (socket) {
        socket.close();
      }

      socketRef.current = null;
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
        errorMessage = "Too many messages. Please wait before sending again.";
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
