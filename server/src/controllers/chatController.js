import pool from "../config/database.js";
import { moderateMessage } from "../services/moderationService.js";
import { broadcastChat } from "../sockets/matchSocket.js";

export const sendChatMessage = async (req, res) => {
  try {
    const { id: matchId } = req.params;
    const { text } = req.body;
    const userId = req.user.id;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.trim().length > 500
    ) {
      return res.status(400).json({
        message: "Message must contain 1-500 characters",
      });
    }

    const matchResult = await pool.query(
      "SELECT id FROM matches WHERE id = $1",
      [matchId]
    );

    if (matchResult.rows.length === 0) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    // Ask Gemini to moderate the message.
    let moderation;

    try {
      moderation = await moderateMessage(text.trim());
    } catch (error) {
      console.error("Moderation service error:", error);

      return res.status(503).json({
        message: "Chat moderation is temporarily unavailable",
      });
    }

    if (!moderation.allowed) {
      return res.status(422).json({
        message: "Message rejected by moderation",
        reason: moderation.reason,
      });
    }

    // Save only approved messages.
    const result = await pool.query(
      `INSERT INTO chat_messages (user_id, match_id, message)
       VALUES ($1, $2, $3)
       RETURNING id, user_id, match_id, message, created_at`,
      [userId, matchId, text.trim()]
    );

    const savedMessage = result.rows[0];

    const userResult = await pool.query(
      "SELECT name FROM users WHERE id = $1",
      [userId]
    );

    const chatMessage = {
      ...savedMessage,
      user_name: userResult.rows[0]?.name,
    };

    // Broadcast only after successful database storage.
    broadcastChat(matchId, chatMessage);

    return res.status(201).json({
      message: "Chat message sent successfully",
      chat: chatMessage,
    });

  } catch (error) {
    console.error("Chat error:", error);

    return res.status(500).json({
      message: "Unable to send chat message",
    });
  }
};
