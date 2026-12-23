import express from "express";
import { askMatch } from "../controllers/askController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/:id/ask", authenticate, askMatch);

export default router;
