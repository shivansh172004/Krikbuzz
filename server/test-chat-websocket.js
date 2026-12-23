import WebSocket from "ws";

const ws = new WebSocket(
  "ws://localhost:5000/ws?matchId=demo&since=0"
);

ws.on("open", () => {
  console.log("WebSocket connected successfully!");
});

ws.on("message", (data) => {
  const payload = JSON.parse(data.toString());

  if (payload.type === "chat") {
    console.log("\nREAL-TIME CHAT RECEIVED:");
    console.log(payload.message);
  }

  if (payload.type === "ball") {
    // Ignore ball events for this test.
  }
});

ws.on("error", (error) => {
  console.error("WebSocket error:", error.message);
});

ws.on("close", () => {
  console.log("WebSocket disconnected.");
});
