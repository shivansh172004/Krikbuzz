import express from "express";
import { rateLimit } from "express-rate-limit";

import { authenticate } from "../middleware/authMiddleware.js";
import {
  sendChatMessage,
  getChatMessages,
} from "../controllers/chatController.js";

const router = express.Router();

const chatLimiter = rateLimit({
  windowMs: 10 * 1000,
  max: 5,
  keyGenerator: (req) => String(req.user.id),
  message: {
    message: "Too many messages. Please wait before sending again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.get("/:id/chat", getChatMessages);

router.post(
  "/:id/chat",
  authenticate,
  chatLimiter,
  sendChatMessage
);

export default router;