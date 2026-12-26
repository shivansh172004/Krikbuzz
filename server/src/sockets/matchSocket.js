
// import WebSocket, { WebSocketServer } from "ws";
// import pool from "../config/database.js";

// import {
//   isRedisConnected,
// } from "../config/redis.js";

// import {
//   publishMatchEvent,
//   subscribeToMatchEvents,
// } from "../services/redisPubSub.js";

// const connectedClients = new Map();

// /* ---------------------------------------
//    Basic WebSocket helpers
// --------------------------------------- */

// function sendMessage(ws, payload) {
//   if (ws.readyState !== WebSocket.OPEN) {
//     return false;
//   }

//   try {
//     ws.send(JSON.stringify(payload));
//     return true;
//   } catch (error) {
//     console.error("[WebSocket] Send failed:", error.message);
//     return false;
//   }
// }

// function removeClient(matchId, ws) {
//   const clients = connectedClients.get(matchId);

//   if (!clients) return;

//   clients.delete(ws);

//   if (clients.size === 0) {
//     connectedClients.delete(matchId);
//   }
// }

// /* ---------------------------------------
//    Replay buffering and local broadcasting
// --------------------------------------- */

// function broadcastToLocalClients(matchId, event) {
//   const clients = connectedClients.get(matchId);

//   if (!clients || clients.size === 0) {
//     return;
//   }

//   for (const ws of clients) {
//     if (ws.readyState !== WebSocket.OPEN) {
//       continue;
//     }

//     // A client is still receiving historical deliveries.
//     // Buffer new events until replay is complete.
//     if (ws.isReplaying) {
//       if (event.type === "ball") {
//         ws.pendingBalls.push(event);
//       } else if (event.type === "commentary") {
//         ws.pendingCommentaries.push(event);
//       } else if (event.type === "chat") {
//         ws.pendingChats.push(event);
//       }

//       continue;
//     }

//     sendMessage(ws, event);
//   }
// }

// /* ---------------------------------------
//    Redis event dispatch
// --------------------------------------- */

// function dispatchMatchEvent(matchId, event) {
//   // Redis is connected:
//   // publish the event and let this server's Redis subscriber
//   // deliver it to its local WebSocket clients.
//   if (isRedisConnected()) {
//     publishMatchEvent(matchId, event)
//       .then((published) => {
//         // If Redis publishing fails, use local broadcasting.
//         if (!published) {
//           broadcastToLocalClients(matchId, event);
//         }
//       })
//       .catch((error) => {
//         console.error("[Redis] Event dispatch failed:", error.message);
//         broadcastToLocalClients(matchId, event);
//       });

//     return;
//   }

//   // Local development or Redis unavailable.
//   broadcastToLocalClients(matchId, event);
// }

// /* ---------------------------------------
//    WebSocket server setup
// --------------------------------------- */

// export function setupMatchSocket(server) {
//   const wss = new WebSocketServer({
//     server,
//     path: "/ws",
//   });

//   console.log("[WebSocket] Match socket server initialized");

//   // Subscribe to events published by every backend instance.
//   // Keep this promise so server.js can wait until subscription
//   // is ready before starting the simulator.
//   wss.redisReady = subscribeToMatchEvents(
//     (matchId, event) => {
//       if (!event || !event.type) {
//         return;
//       }

//       broadcastToLocalClients(matchId, event);
//     }
//   )
//     .then((connected) => {
//       if (connected) {
//         console.log("[WebSocket] Redis Pub/Sub is ready");
//       } else {
//         console.log("[WebSocket] Running in local-only mode");
//       }

//       return connected;
//     })
//     .catch((error) => {
//       console.error(
//         "[WebSocket] Redis subscription failed:",
//         error.message
//       );

//       return false;
//     });

//   /* ---------------------------------------
//      New client connection
//   --------------------------------------- */

//   wss.on("connection", async (ws, req) => {
//     const url = new URL(req.url, "http://localhost");

//     const matchId = url.searchParams.get("matchId");
//     const sinceValue = url.searchParams.get("since") || "0";

//     const since = Number.parseInt(sinceValue, 10);

//    if (!matchId || !Number.isSafeInteger(since) || since < 0) {
//   sendMessage(ws, {
//     type: "error",
//     message: "Invalid matchId or sequence number",
//   });

//   ws.close(1008, "Invalid matchId or sequence number");
//   return;
// }

//     try {
//       // Confirm the requested match exists.
//       const matchResult = await pool.query(
//         "SELECT id FROM matches WHERE id = $1",
//         [matchId]
//       );

//       if (matchResult.rowCount === 0) {
//         sendMessage(ws, {
//           type: "error",
//           message: "Match not found",
//         });

//         ws.close(1008, "Match not found");
//         return;
//       }

//       // Register the client.
//       if (!connectedClients.has(matchId)) {
//         connectedClients.set(matchId, new Set());
//       }

//       connectedClients.get(matchId).add(ws);

//       ws.matchId = matchId;
//       ws.isReplaying = true;

//       ws.pendingBalls = [];
//       ws.pendingCommentaries = [];
//       ws.pendingChats = [];

//       console.log(
//         `[WebSocket] Client connected: match=${matchId}, since=${since}`
//       );

//       sendMessage(ws, {
//         type: "connected",
//         matchId,
//         since,
//       });

//       /* ---------------------------------------
//          Fetch missed deliveries from PostgreSQL
//       --------------------------------------- */

//       const missedBallsResult = await pool.query(
//         `
//           SELECT *
//           FROM balls
//           WHERE match_id = $1
//             AND seq > $2
//           ORDER BY seq ASC
//         `,
//         [matchId, since]
//       );

//       if (ws.readyState !== WebSocket.OPEN) {
//         removeClient(matchId, ws);
//         return;
//       }

//       // Combine database replay with deliveries received
//       // while the database query was running.
//       const allBalls = [
//         ...missedBallsResult.rows.map((ball) => ({
//           type: "ball",
//           ball,
//           seq: Number(ball.seq),
//         })),
//         ...ws.pendingBalls,
//       ];

//       // Remove duplicate sequence numbers.
//       const uniqueBalls = new Map();

//       for (const event of allBalls) {
//         uniqueBalls.set(Number(event.seq), event);
//       }

//       const orderedBalls = [...uniqueBalls.values()].sort(
//         (a, b) => Number(a.seq) - Number(b.seq)
//       );

//       // Replay every missed ball in order.
//       for (const event of orderedBalls) {
//         if (ws.readyState !== WebSocket.OPEN) {
//           removeClient(matchId, ws);
//           return;
//         }

//         sendMessage(ws, event);
//       }

//       /* ---------------------------------------
//          Replay buffered commentary
//       --------------------------------------- */

//       const uniqueCommentaries = new Map();

//       for (const event of ws.pendingCommentaries) {
//         uniqueCommentaries.set(Number(event.seq), event);
//       }

//       const orderedCommentaries = [
//         ...uniqueCommentaries.values(),
//       ].sort((a, b) => Number(a.seq) - Number(b.seq));

//       for (const event of orderedCommentaries) {
//         sendMessage(ws, event);
//       }

//       /* ---------------------------------------
//          Replay buffered chat messages
//       --------------------------------------- */

//       for (const event of ws.pendingChats) {
//         sendMessage(ws, event);
//       }

//       // Clear replay buffers.
//       ws.pendingBalls = [];
//       ws.pendingCommentaries = [];
//       ws.pendingChats = [];

//       // Normal real-time delivery starts now.
//       ws.isReplaying = false;

//       sendMessage(ws, {
//         type: "replay_complete",
//         matchId,
//         lastSeq:
//           orderedBalls.length > 0
//             ? Number(orderedBalls[orderedBalls.length - 1].seq)
//             : since,
//       });

//       console.log(
//         `[WebSocket] Replay complete: match=${matchId}, balls=${orderedBalls.length}`
//       );
//     } catch (error) {
//       console.error("[WebSocket] Connection error:", error);

//       sendMessage(ws, {
//         type: "error",
//         message: "Unable to establish match connection",
//       });

//       removeClient(matchId, ws);

//       if (ws.readyState === WebSocket.OPEN) {
//         ws.close(1011, "Internal server error");
//       }
//     }

//     /* ---------------------------------------
//        Client close and error handling
//     --------------------------------------- */

//     ws.on("close", () => {
//       removeClient(matchId, ws);

//       console.log(
//         `[WebSocket] Client disconnected: match=${matchId}`
//       );
//     });

//     ws.on("error", (error) => {
//       console.error("[WebSocket] Client error:", error.message);
//       removeClient(matchId, ws);
//     });
//   });

//   wss.on("error", (error) => {
//     console.error("[WebSocket] Server error:", error.message);
//   });

//   return wss;
// }

// /* ---------------------------------------
//    Public broadcasting functions
// --------------------------------------- */

// // Broadcast a newly saved ball.
// export function broadcastBall(matchId, ball) {
//   const event = {
//     type: "ball",
//     ball,
//     seq: Number(ball.seq),
//   };

//   dispatchMatchEvent(matchId, event);
// }

// // Broadcast a chat message.
// export function broadcastChat(matchId, message) {
//   const event = {
//     type: "chat",
//     message,
//   };

//   dispatchMatchEvent(matchId, event);
// }

// // Broadcast AI commentary.
// export function broadcastCommentary(matchId, ball) {
//   const event = {
//     type: "commentary",
//     seq: Number(ball.seq),
//     commentary: ball.commentary,
//   };

//   dispatchMatchEvent(matchId, event);
// }


import WebSocket, { WebSocketServer } from "ws";
import pool from "../config/database.js";

import {
  isRedisConnected,
} from "../config/redis.js";

import {
  publishMatchEvent,
  subscribeToMatchEvents,
} from "../services/redisPubSub.js";

const connectedClients = new Map();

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

function removeClient(matchId, ws) {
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

  for (const ws of clients) {
    if (ws.readyState !== WebSocket.OPEN) {
      continue;
    }

    // A client is still receiving historical deliveries.
    // Buffer new events until replay is complete.
    if (ws.isReplaying) {
      if (event.type === "ball") {
        ws.pendingBalls.push(event);
      } else if (event.type === "commentary") {
        ws.pendingCommentaries.push(event);
      } else if (event.type === "chat") {
        ws.pendingChats.push(event);
      }

      continue;
    }

    sendMessage(ws, event);
  }
}

/* ---------------------------------------
   Redis event dispatch
--------------------------------------- */

function dispatchMatchEvent(matchId, event) {
  // Redis is connected:
  // publish the event and let this server's Redis subscriber
  // deliver it to its local WebSocket clients.
  if (isRedisConnected()) {
    publishMatchEvent(matchId, event)
      .then((published) => {
        // If Redis publishing fails, use local broadcasting.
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

  console.log("[WebSocket] Match socket server initialized");

  // Subscribe to events published by every backend instance.
  // Keep this promise so server.js can wait until subscription
  // is ready before starting the simulator.
  wss.redisReady = subscribeToMatchEvents(
    (matchId, event) => {
      if (!event || !event.type) {
        return;
      }

      broadcastToLocalClients(matchId, event);
    }
  )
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
    const url = new URL(req.url, "http://localhost");

    const matchId = url.searchParams.get("matchId");
    const sinceValue = url.searchParams.get("since") || "0";

    const since = Number.parseInt(sinceValue, 10);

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

      if (matchResult.rowCount === 0) {
        sendMessage(ws, {
          type: "error",
          message: "Match not found",
        });

        ws.close(1008, "Match not found");
        return;
      }

      // Register the client.
      if (!connectedClients.has(matchId)) {
        connectedClients.set(matchId, new Set());
      }

      connectedClients.get(matchId).add(ws);

      ws.matchId = matchId;
      ws.isReplaying = true;

      ws.pendingBalls = [];
      ws.pendingCommentaries = [];
      ws.pendingChats = [];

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

      const missedBallsResult = await pool.query(
        `
          SELECT *
          FROM balls
          WHERE match_id = $1
            AND seq > $2
          ORDER BY seq ASC
        `,
        [matchId, since]
      );

      if (ws.readyState !== WebSocket.OPEN) {
        removeClient(matchId, ws);
        return;
      }

      // Combine database replay with deliveries received
      // while the database query was running.
      const allBalls = [
        ...missedBallsResult.rows.map((ball) => ({
          type: "ball",
          ball,
          seq: Number(ball.seq),
        })),
        ...ws.pendingBalls,
      ];

      // Remove duplicate sequence numbers.
      const uniqueBalls = new Map();

      for (const event of allBalls) {
        uniqueBalls.set(Number(event.seq), event);
      }

      const orderedBalls = [...uniqueBalls.values()].sort(
        (a, b) => Number(a.seq) - Number(b.seq)
      );

      // Replay every missed ball in order.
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
         Replay buffered chat messages
      --------------------------------------- */

      for (const event of ws.pendingChats) {
        sendMessage(ws, event);
      }

      // Clear replay buffers.
      ws.pendingBalls = [];
      ws.pendingCommentaries = [];
      ws.pendingChats = [];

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

    /* ---------------------------------------
       Client close and error handling
    --------------------------------------- */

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
  });

  wss.on("error", (error) => {
    console.error("[WebSocket] Server error:", error.message);
  });

  return wss;
}

/* ---------------------------------------
   Public broadcasting functions
--------------------------------------- */

// Broadcast a newly saved ball.
export function broadcastBall(matchId, ball, score) {
  const event = {
    type: "ball",
    ball,
    score,
    seq: Number(ball.seq),
  };

  dispatchMatchEvent(matchId, event);
}

// Broadcast a chat message.
// Viewers on this instance.
export function viewerCount(matchId) {
  return connectedClients.get(matchId)?.size ?? 0;
}

export function broadcastChat(matchId, message) {
  const event = {
    type: "chat",
    message,
  };

  dispatchMatchEvent(matchId, event);
}

// Broadcast AI commentary.
export function broadcastCommentary(matchId, ball) {
  const event = {
    type: "commentary",
    seq: Number(ball.seq),
    commentary: ball.commentary,
  };

  dispatchMatchEvent(matchId, event);
}
