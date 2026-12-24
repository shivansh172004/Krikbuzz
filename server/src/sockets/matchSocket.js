
import WebSocket, { WebSocketServer } from "ws";
import pool from "../config/database.js";

const connectedClients = new Map();

function sendMessage(ws, payload) {
  if (ws.readyState !== WebSocket.OPEN) return;

  ws.send(JSON.stringify(payload));
}

function removeClient(matchId, ws) {
  const clients = connectedClients.get(matchId);

  if (!clients) return;

  clients.delete(ws);

  if (clients.size === 0) {
    connectedClients.delete(matchId);
  }
}

export function setupMatchSocket(server) {
  const wss = new WebSocketServer({
    server,
    path: "/ws",
  });

  wss.on("connection", async (ws, req) => {
    let matchId;

    try {
      const url = new URL(req.url, "http://localhost");

      matchId = url.searchParams.get("matchId");
      const since = Number(url.searchParams.get("since") || 0);

      if (
        !matchId ||
        !Number.isSafeInteger(since) ||
        since < 0
      ) {
        ws.close(1008, "Invalid matchId or sequence");
        return;
      }

      const matchExists = await pool.query(
        "SELECT id FROM matches WHERE id = $1",
        [matchId]
      );

      if (ws.readyState !== WebSocket.OPEN) return;

      if (matchExists.rows.length === 0) {
        ws.close(1008, "Match not found");
        return;
      }

      if (!connectedClients.has(matchId)) {
        connectedClients.set(matchId, new Set());
      }

      const clients = connectedClients.get(matchId);

      // Queue live deliveries while historical replay is running.
  ws.isReplaying = true;
ws.pendingBalls = [];
ws.pendingCommentaries = [];

      clients.add(ws);

      ws.on("close", () => {
        removeClient(matchId, ws);
      });

      ws.on("error", (error) => {
        console.error("WebSocket error:", error);
        removeClient(matchId, ws);
      });

      // Fetch all missed deliveries after the client's last sequence.
      const missedBalls = await pool.query(
        `SELECT *
         FROM balls
         WHERE match_id = $1
           AND seq > $2
         ORDER BY seq ASC`,
        [matchId, since]
      );

      if (ws.readyState !== WebSocket.OPEN) {
        removeClient(matchId, ws);
        return;
      }

      // Combine database replay with deliveries received during replay.
      const combinedBalls = [
        ...missedBalls.rows,
        ...ws.pendingBalls,
      ];

      // Remove duplicates and maintain global sequence ordering.
      const uniqueBalls = new Map();

      for (const ball of combinedBalls) {
        const seq = Number(ball.seq);

        if (seq > since) {
          uniqueBalls.set(seq, ball);
        }
      }

      const orderedBalls = [...uniqueBalls.values()].sort(
        (a, b) => Number(a.seq) - Number(b.seq)
      );

      // Send historical deliveries first, then queued live deliveries.
      for (const ball of orderedBalls) {
        sendMessage(ws, {
          type: "ball",
          ball,
          seq: Number(ball.seq),
        });
      }

      // No await between flushing the buffer and switching to live mode.
      // This prevents another delivery from being lost in between.
   // Flush commentary generated during historical replay.
for (const commentary of ws.pendingCommentaries) {
  sendMessage(ws, {
    type: "commentary",
    ...commentary,
  });
}

ws.pendingBalls = [];
ws.pendingCommentaries = [];
ws.isReplaying = false;

      console.log(
        `WebSocket connected: ${matchId}, replayed ${orderedBalls.length} deliveries`
      );

    } catch (error) {
      console.error("WebSocket connection error:", error);

      if (matchId) {
        removeClient(matchId, ws);
      }

      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, "Internal server error");
      }
    }
  });

  return wss;
}

export function broadcastBall(matchId, ball) {
  const clients = connectedClients.get(matchId);

  if (!clients) return;

  clients.forEach((ws) => {
    if (ws.readyState !== WebSocket.OPEN) return;

    if (ws.isReplaying) {
      // Do not drop deliveries during historical replay.
      ws.pendingBalls.push(ball);
      return;
    }

    sendMessage(ws, {
      type: "ball",
      ball,
      seq: Number(ball.seq),
    });
  });
}


export function broadcastChat(matchId, message) {
  const clients = connectedClients.get(matchId);

  if (!clients) return;

  clients.forEach((ws) => {
    if (ws.readyState !== WebSocket.OPEN) return;

    sendMessage(ws, {
      type: "chat",
      message,
    });
  });
}

export function broadcastCommentary(matchId, ball) {
  const clients = connectedClients.get(matchId);

  if (!clients) return;

  const payload = {
    seq: Number(ball.seq),
    commentary: ball.commentary,
  };

  clients.forEach((ws) => {
    if (ws.readyState !== WebSocket.OPEN) return;

    if (ws.isReplaying) {
      ws.pendingCommentaries.push(payload);
      return;
    }

    sendMessage(ws, {
      type: "commentary",
      ...payload,
    });
  });
}
