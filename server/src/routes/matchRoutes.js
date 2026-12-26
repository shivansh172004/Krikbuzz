
import express from "express";

import {
  getMatches,
  getMatchBalls,
  getRecentMatchBalls,
} from "../controllers/matchController.js";

import {
  simulateMatch,
} from "../controllers/simulatorController.js";

import {
  authenticate,
  requireAdmin,
} from "../middleware/authMiddleware.js";

import { getLatestSummary } from "../services/summaryService.js";

const router = express.Router();

router.get("/:id/summary", getLatestSummary);

router.get("/", getMatches);

// Fetch all deliveries after a given sequence.
router.get("/:id/balls", getMatchBalls);

// Fetch latest deliveries with their saved AI commentary.
router.get("/:id/balls/recent", getRecentMatchBalls);

// Admin-only manual simulation.
router.post(
  "/:id/simulate",
  authenticate,
  requireAdmin,
  simulateMatch
);

export default router;
