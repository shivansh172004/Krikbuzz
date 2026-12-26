import WebSocket, { WebSocketServer } from "ws";
import pool from "../config/database.js";
import { isRedisConnected } from "../config/redis.js";
import {
  publishMatchEvent,
  subscribeToMatchEvents,
} from "../services/redisPubSub.js";

const HEARTBEAT_INTERVAL_MS = 30000;
const connectedClients = new Map();

let wssInstance = null;
let heartbeatInterval = null;

/* ---------------------------------------
   Basic WebSocket helpers
--------------------------------------- */

function sendMessage(ws, payload) {
  if (ws.readyState !== WebSocket.OPEN) {
    return false;
  }

  try {
    ws.send(JSON.stringify(payload));
    return true;
  } catch (error) {
    console.error("[WebSocket] Send failed:", error.message);
    return false;
  }
}

function clearReplayBuffers(ws) {
  ws.pendingBalls = [];
  ws.pendingCommentaries = [];
  ws.pendingChats = [];
  ws.pendingScore = null;
  ws.pendingSummary = null;
}

function removeClient(matchId, ws) {
  clearReplayBuffers(ws);

  if (!matchId) return;

  const clients = connectedClients.get(matchId);
  if (!clients) return;

  clients.delete(ws);

  if (clients.size === 0) {
    connectedClients.delete(matchId);
  }
}

/* ---------------------------------------
   Replay buffering and local broadcasting
--------------------------------------- */

function broadcastToLocalClients(matchId, event) {
  const clients = connectedClients.get(matchId);
  if (!clients || clients.size === 0) {
    return;
  }

  // Serialize once per broadcast instead of once per client.
  let serialized = null;

  for (const ws of clients) {
    if (ws.readyState !== WebSocket.OPEN) {
      continue;
    }

    // Buffer live events while this client finishes DB replay.
    if (ws.isReplaying) {
      if (event.type === "ball") {
        ws.pendingBalls.push(event);
      } else if (event.type === "commentary") {
        ws.pendingCommentaries.push(event);
      } else if (event.type === "chat") {
        ws.pendingChats.push(event);
      } else if (event.type === "score") {
        ws.pendingScore = event;
      } else if (event.type === "summary") {
        ws.pendingSummary = event;
      }

      continue;
    }

    if (serialized === null) {
      serialized = JSON.stringify(event);
    }

    try {
      ws.send(serialized);
    } catch (error) {
      console.error("[WebSocket] Send failed:", error.message);
    }
  }
}

/* ---------------------------------------
   Redis event dispatch
--------------------------------------- */

function dispatchMatchEvent(matchId, event) {
  if (isRedisConnected()) {
    publishMatchEvent(matchId, event)
      .then((published) => {
        if (!published) {
          broadcastToLocalClients(matchId, event);
        }
      })
      .catch((error) => {
        console.error("[Redis] Event dispatch failed:", error.message);
        broadcastToLocalClients(matchId, event);
      });

    return;
  }

  // Local development or Redis unavailable.
  broadcastToLocalClients(matchId, event);
}

/* ---------------------------------------
   WebSocket server setup
--------------------------------------- */

export function setupMatchSocket(server) {
  const wss = new WebSocketServer({
    server,
    path: "/ws",
  });

  wssInstance = wss;

  console.log("[WebSocket] Match socket server initialized");

  // Detect and clean up dead/half-open connections.
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
  }

  heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }

      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  heartbeatInterval.unref?.();

  // Subscribe to match events published by every backend instance.
  wss.redisReady = subscribeToMatchEvents((matchId, event) => {
    if (!event || !event.type) {
      return;
    }

    broadcastToLocalClients(matchId, event);
  })
    .then((connected) => {
      if (connected) {
        console.log("[WebSocket] Redis Pub/Sub is ready");
      } else {
        console.log("[WebSocket] Running in local-only mode");
      }

      return connected;
    })
    .catch((error) => {
      console.error(
        "[WebSocket] Redis subscription failed:",
        error.message
      );

      return false;
    });

  /* ---------------------------------------
     New client connection
  --------------------------------------- */

  wss.on("connection", async (ws, req) => {
    let url;

    try {
      url = new URL(req.url || "/", "http://localhost");
    } catch {
      sendMessage(ws, {
        type: "error",
        message: "Invalid WebSocket URL",
      });
      ws.close(1008, "Invalid WebSocket URL");
      return;
    }

    const matchId = url.searchParams.get("matchId");
    const sinceValue = url.searchParams.get("since") || "0";

    // Register lifecycle listeners BEFORE any await so early disconnects
    // never leak sockets into connectedClients.
    ws.isAlive = true;
    clearReplayBuffers(ws);

    ws.on("pong", () => {
      ws.isAlive = true;
    });

    ws.on("close", () => {
      removeClient(matchId, ws);

      console.log(
        `[WebSocket] Client disconnected: match=${matchId}`
      );
    });

    ws.on("error", (error) => {
      console.error("[WebSocket] Client error:", error.message);
      removeClient(matchId, ws);
    });

    // Strict non-negative integer check (rejects "-1", "5abc", "1.5", etc.).
    const isValidSince = /^\d+$/.test(sinceValue);
    const since = isValidSince ? Number(sinceValue) : NaN;

    if (!matchId || !Number.isSafeInteger(since) || since < 0) {
      sendMessage(ws, {
        type: "error",
        message: "Invalid matchId or sequence number",
      });

      ws.close(1008, "Invalid matchId or sequence number");
      return;
    }

    try {
      // Confirm the requested match exists.
      const matchResult = await pool.query(
        "SELECT id FROM matches WHERE id = $1",
        [matchId]
      );

      if (ws.readyState !== WebSocket.OPEN) {
        return;
      }

      if (matchResult.rowCount === 0) {
        sendMessage(ws, {
          type: "error",
          message: "Match not found",
        });

        ws.close(1008, "Match not found");
        return;
      }

      // Register client and start buffering live events before DB replay.
      if (!connectedClients.has(matchId)) {
        connectedClients.set(matchId, new Set());
      }

      ws.matchId = matchId;
      ws.isReplaying = true;
      clearReplayBuffers(ws);

      connectedClients.get(matchId).add(ws);

      console.log(
        `[WebSocket] Client connected: match=${matchId}, since=${since}`
      );

      sendMessage(ws, {
        type: "connected",
        matchId,
        since,
      });

      /* ---------------------------------------
         Fetch missed deliveries from PostgreSQL
      --------------------------------------- */

      // For very large match histories in production, bound this query
      // (or serve recent replays from Redis) and paginate older history via REST.
      const missedBallsResult = await pool.query(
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

      // Merge DB rows with live balls buffered during the query.
      // Only include buffered balls newer than the requested `since`.
      // Putting pendingBalls second keeps live events (which carry `score`).
      const allBalls = [
        ...missedBallsResult.rows.map((ball) => ({
          type: "ball",
          ball,
          seq: Number(ball.seq),
        })),
        ...ws.pendingBalls.filter(
          (event) => Number(event.seq) > since
        ),
      ];

      // Deduplicate by sequence number and replay in strict ascending order.
      const uniqueBalls = new Map();

      for (const event of allBalls) {
        uniqueBalls.set(Number(event.seq), event);
      }

      const orderedBalls = [...uniqueBalls.values()].sort(
        (a, b) => Number(a.seq) - Number(b.seq)
      );

      for (const event of orderedBalls) {
        if (ws.readyState !== WebSocket.OPEN) {
          removeClient(matchId, ws);
          return;
        }

        sendMessage(ws, event);
      }

      /* ---------------------------------------
         Replay buffered commentary
      --------------------------------------- */

      // Do not filter commentaries by `since`, because AI commentary can finish
      // for a ball the client already loaded before connecting.
      const uniqueCommentaries = new Map();

      for (const event of ws.pendingCommentaries) {
        uniqueCommentaries.set(Number(event.seq), event);
      }

      const orderedCommentaries = [
        ...uniqueCommentaries.values(),
      ].sort((a, b) => Number(a.seq) - Number(b.seq));

      for (const event of orderedCommentaries) {
        sendMessage(ws, event);
      }

      /* ---------------------------------------
         Replay buffered chat, score & summary
      --------------------------------------- */

      for (const event of ws.pendingChats) {
        sendMessage(ws, event);
      }

      if (ws.pendingScore) {
        sendMessage(ws, ws.pendingScore);
      }

      if (ws.pendingSummary) {
        sendMessage(ws, ws.pendingSummary);
      }

      clearReplayBuffers(ws);

      // Normal real-time delivery starts now.
      ws.isReplaying = false;

      sendMessage(ws, {
        type: "replay_complete",
        matchId,
        lastSeq:
          orderedBalls.length > 0
            ? Number(orderedBalls[orderedBalls.length - 1].seq)
            : since,
      });

      console.log(
        `[WebSocket] Replay complete: match=${matchId}, balls=${orderedBalls.length}`
      );
    } catch (error) {
      console.error("[WebSocket] Connection error:", error);

      sendMessage(ws, {
        type: "error",
        message: "Unable to establish match connection",
      });

      removeClient(matchId, ws);

      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, "Internal server error");
      }
    }
  });

  wss.on("error", (error) => {
    console.error("[WebSocket] Server error:", error.message);
  });

  return wss;
}

/* ---------------------------------------
   Graceful shutdown helper
--------------------------------------- */

export function closeMatchSocket() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }

  if (!wssInstance) {
    return Promise.resolve();
  }

  const wss = wssInstance;
  wssInstance = null;

  for (const ws of wss.clients) {
    if (
      ws.readyState === WebSocket.OPEN ||
      ws.readyState === WebSocket.CONNECTING
    ) {
      ws.close(1001, "Server shutting down");
    }
  }

  return new Promise((resolve) => {
    wss.close(() => {
      connectedClients.clear();
      resolve();
    });
  });
}

/* ---------------------------------------
   Public broadcasting functions
--------------------------------------- */

export function broadcastBall(matchId, ball, score) {
  const event = {
    type: "ball",
    ball,
    score,
    seq: Number(ball.seq),
  };

  dispatchMatchEvent(matchId, event);
}

export function broadcastChat(matchId, message) {
  const event = {
    type: "chat",
    message,
  };

  dispatchMatchEvent(matchId, event);
}

export function broadcastCommentary(matchId, ball) {
  const event = {
    type: "commentary",
    seq: Number(ball.seq),
    commentary: ball.commentary,
  };

  dispatchMatchEvent(matchId, event);
}

export function broadcastScore(matchId, score) {
  const event = {
    type: "score",
    score,
  };

  dispatchMatchEvent(matchId, event);
}

export function broadcastSummary(matchId, summary) {
  const event = {
    type: "summary",
    summary,
  };

  dispatchMatchEvent(matchId, event);
}

// Viewers currently connected to this instance.
export function viewerCount(matchId) {
  return connectedClients.get(matchId)?.size ?? 0;
}