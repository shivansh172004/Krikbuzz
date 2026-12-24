
import express from "express";

import {
  submitPrediction,
  getLeaderboard,
  getMyPrediction,
} from "../controllers/predictionController.js";

import { authenticate } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/:id/predictions", authenticate, submitPrediction);

router.get("/:id/predictions/me", authenticate, getMyPrediction);

router.get("/:id/leaderboard", getLeaderboard);

export default router;
