// import express from "express";
// import cors from "cors";
// import helmet from "helmet";
// import dotenv from "dotenv";

// import pool from "./config/database.js";

// import authRoutes from "./routes/authRoutes.js";
// import matchRoutes from "./routes/matchRoutes.js";
// import predictionRoutes from "./routes/predictionRoutes.js";
// import chatRoutes from "./routes/chatRoutes.js";
// import askRoutes from "./routes/askRoutes.js";

// import { authenticate } from "./middleware/authMiddleware.js";

// import {
//   startSimulator,
//   stopSimulator,
// } from "./simulator/matchSimulator.js";
// import { setupMatchSocket } from "./sockets/matchSocket.js";

// import { startOverScoringWorker } from "./services/overScoringWorker.js";
// import { connectRedis } from "./config/redis.js";
// import {
//   startCommentaryWorker,
//   stopCommentaryWorker,
// } from "./services/commentaryWorker.js";

// dotenv.config();

// const app = express();

// /* ---------------------------------------
//    Middleware
// --------------------------------------- */

// app.use(helmet());

// app.use(
//   cors({
//     origin: process.env.CLIENT_URL,
//   })
// );

// app.use(express.json());

// /* ---------------------------------------
//    API Routes
// --------------------------------------- */

// app.use("/api/auth", authRoutes);
// app.use("/api/matches", matchRoutes);
// app.use("/api/matches", predictionRoutes);
// app.use("/api/matches", chatRoutes);
// app.use("/api/matches", askRoutes);

// /* ---------------------------------------
//    Health Check
// --------------------------------------- */

// app.get("/api/health", async (req, res) => {
//   try {
//     await pool.query("SELECT 1");

//     res.status(200).json({
//       status: "ok",
//       database: "connected",
//     });
//   } catch (error) {
//     console.error(
//       "[Health Check] Database connection failed:",
//       error.message
//     );

//     res.status(500).json({
//       status: "error",
//       database: "disconnected",
//       message: "Database connection failed",
//     });
//   }
// });

// /* ---------------------------------------
//    Authentication Check
// --------------------------------------- */

// app.get("/api/auth/me", authenticate, (req, res) => {
//   res.status(200).json({
//     message: "Authentication successful",
//     user: req.user,
//   });
// });

// /* ---------------------------------------
//    Start Server
// --------------------------------------- */

// const PORT = process.env.PORT || 5000;

// const server = app.listen(PORT, "0.0.0.0", async () => {
//   console.log(`[Server] Backend running on port ${PORT}`);

//   try {
//     /* ---------------------------------------
//        1. Connect Redis
//     --------------------------------------- */

//     if (process.env.REDIS_URL) {
//       try {
//         await connectRedis();
//         console.log("[Server] Redis connection established");
//       } catch (error) {
//         console.error(
//           "[Server] Redis unavailable:",
//           error.message
//         );

//         console.log("[Server] Continuing in local-only mode");
//       }
//     } else {
//       console.log(
//         "[Server] REDIS_URL missing. Running without Redis."
//       );
//     }

//     /* ---------------------------------------
//        2. Initialize WebSocket
//     --------------------------------------- */

//     const matchWss = setupMatchSocket(server);

//     // Wait until Redis Pub/Sub subscription is ready.
//     await matchWss.redisReady;

//     console.log("[Server] WebSocket initialization complete");

//     /* ---------------------------------------
//        3. Start Over Scoring Worker
//     --------------------------------------- */

//     startOverScoringWorker();

//     console.log("[Server] Over scoring worker started");

//     startCommentaryWorker();

// console.log("[Server] Commentary worker started");
//     /* ---------------------------------------
//        4. Start Cricket Simulator
//     --------------------------------------- */

//     if (process.env.SIMULATOR_ENABLED === "true") {
//       await startSimulator();

//       console.log("[Server] Cricket simulator started");
//     } else {
//       console.log("[Server] Cricket simulator is paused");
//     }
//   } catch (error) {
//     console.error("[Server] Startup error:", error);
//   }
// });

// async function shutdown(signal) {
//   console.log(`[Server] ${signal} received. Shutting down...`);

//   try {
//     // Stop new deliveries first.
//     await stopSimulator();

//     // Allow the current commentary job to finish.
//     await stopCommentaryWorker();

//     server.close(async () => {
//       await pool.end();
//       process.exit(0);
//     });
//   } catch (error) {
//     console.error("[Server] Shutdown error:", error);
//     process.exit(1);
//   }
// }

// process.once("SIGTERM", () => shutdown("SIGTERM"));
// process.once("SIGINT", () => shutdown("SIGINT"));

import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";

import pool from "./config/database.js";

import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import predictionRoutes from "./routes/predictionRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import askRoutes from "./routes/askRoutes.js";

import { authenticate } from "./middleware/authMiddleware.js";

import {
  startSimulator,
  stopSimulator,
} from "./simulator/matchSimulator.js";
import { setupMatchSocket } from "./sockets/matchSocket.js";

import { startOverScoringWorker } from "./services/overScoringWorker.js";
import { connectRedis } from "./config/redis.js";

dotenv.config();

const app = express();

/* ---------------------------------------
   Middleware
--------------------------------------- */

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
  })
);

app.use(express.json());

/* ---------------------------------------
   API Routes
--------------------------------------- */

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

/* ---------------------------------------
   Health Check
--------------------------------------- */

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ok",
    });
  } catch (error) {
    console.error(
      "[Health Check] Database connection failed:",
      error.message
    );

    res.status(500).json({
      status: "error",
      database: "disconnected",
      message: "Database connection failed",
    });
  }
});

/* ---------------------------------------
   Authentication Check
--------------------------------------- */

app.get("/api/auth/me", authenticate, (req, res) => {
  res.status(200).json({
    message: "Authentication successful",
    user: req.user,
  });
});

/* ---------------------------------------
   Start Server
--------------------------------------- */

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, "0.0.0.0", async () => {
  console.log(`[Server] Backend running on port ${PORT}`);

  try {
    /* ---------------------------------------
       1. Connect Redis
    --------------------------------------- */

    if (process.env.REDIS_URL) {
      try {
        await connectRedis();
        console.log("[Server] Redis connection established");
      } catch (error) {
        console.error(
          "[Server] Redis unavailable:",
          error.message
        );

        console.log("[Server] Continuing in local-only mode");
      }
    } else {
      console.log(
        "[Server] REDIS_URL missing. Running without Redis."
      );
    }

    /* ---------------------------------------
       2. Initialize WebSocket
    --------------------------------------- */

    const matchWss = setupMatchSocket(server);

    // Wait until Redis Pub/Sub subscription is ready.
    await matchWss.redisReady;

    console.log("[Server] WebSocket initialization complete");

    /* ---------------------------------------
       3. Start Over Scoring Worker
    --------------------------------------- */

    startOverScoringWorker();

    console.log("[Server] Over scoring worker started");

    /* ---------------------------------------
       4. Start Cricket Simulator
    --------------------------------------- */

    if (process.env.SIMULATOR_ENABLED === "true") {
      await startSimulator();

      console.log("[Server] Cricket simulator started");
    } else {
      console.log("[Server] Cricket simulator is paused");
    }
  } catch (error) {
    console.error("[Server] Startup error:", error);
  }
});

async function shutdown(signal) {
  console.log(`[Server] ${signal} received. Shutting down...`);

  try {
    await stopSimulator();

    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  } catch (error) {
    console.error("[Server] Shutdown error:", error);
    process.exit(1);
  }
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));