export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

// http -> ws, https -> wss
export const WS_URL = `${API_URL.replace(/^http/, "ws")}/ws`;