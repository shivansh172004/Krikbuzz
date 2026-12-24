// This API will check if my backend is responding and postgres is reachable.
import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import pool from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import { authenticate } from "./middleware/authMiddleware.js";
import { startSimulator } from "./simulator/matchSimulator.js";
import { setupMatchSocket } from "./sockets/matchSocket.js";
import matchRoutes from "./routes/matchRoutes.js";
import predictionRoutes from "./routes/predictionRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import askRoutes from "./routes/askRoutes.js";
import { startOverScoringWorker } from "./services/overScoringWorker.js";
dotenv.config();

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL,
}));

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

// health check API
app.get("/api/health", async (req, res) => {
  try{
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ok",
    });
  } catch (error){
    console.error("Database connection failed:", error);

    res.status(500).json({
      status: "error",
      message: "Database connection failed",
    });
  }
});

app.get("/api/auth/me", authenticate, (req, res) => {
  res.status(200).json({
    message: "Authentication successful",
    user: req.user,
  });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend running on port ${PORT}`);

  setupMatchSocket(server);
  startOverScoringWorker();

  if (process.env.SIMULATOR_ENABLED === "true") {
    startSimulator().catch((error) => {
      console.error("Failed to start simulator:", error);
    });
  } else {
    console.log("Cricket simulator is paused.");
  }
});