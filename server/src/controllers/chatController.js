import pool from "../config/database.js";
import { moderateMessage } from "../services/moderationService.js";
import { broadcastChat } from "../sockets/matchSocket.js";

export const sendChatMessage = async (req, res) => {
  try {
    const { id: matchId } = req.params;
    const { text } = req.body ?? {};
    const userId = req.user.id;

    if (typeof text !== "string") {
      return res.status(400).json({
        message: "Message must contain 1-500 characters",
      });
    }

    const cleanText = text.trim();

    if (!cleanText || cleanText.length > 500) {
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

    // Fail closed if AI moderation is unavailable.
    let moderation;

    try {
      moderation = await moderateMessage(cleanText);
    } catch (error) {
      console.error("Moderation service error:", error.message);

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

    // Insert approved message and fetch sender name in a single query.
    const result = await pool.query(
      `WITH inserted AS (
         INSERT INTO chat_messages (user_id, match_id, message)
         VALUES ($1, $2, $3)
         RETURNING id, user_id, match_id, message, created_at
       )
       SELECT
         i.id,
         i.user_id,
         i.match_id,
         i.message,
         i.created_at,
         u.name AS user_name
       FROM inserted i
       INNER JOIN users u ON u.id = i.user_id`,
      [userId, matchId, cleanText]
    );

    const chatMessage = result.rows[0];

    // Broadcast only after successful database storage.
    broadcastChat(matchId, chatMessage);

    return res.status(201).json({
      message: "Chat message sent successfully",
      chat: chatMessage,
    });
  } catch (error) {
    if (error.code === "23503") {
      if (error.constraint === "chat_messages_match_id_fkey") {
        return res.status(404).json({ message: "Match not found" });
      }
      if (error.constraint === "chat_messages_user_id_fkey") {
        return res.status(401).json({ message: "User account not found" });
      }
    }

    console.error("Chat error:", error);

    return res.status(500).json({
      message: "Unable to send chat message",
    });
  }
};

export const getChatMessages = async (req, res) => {
  try {
    const { id: matchId } = req.params;
    const rawLimit = req.query.limit ?? "50";
    const limit = /^\d+$/.test(String(rawLimit)) ? Number(rawLimit) : NaN;

    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({
        message: "Limit must be between 1 and 100",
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

    const result = await pool.query(
      `SELECT *
       FROM (
         SELECT
           c.id,
           c.user_id,
           c.match_id,
           c.message,
           c.created_at,
           u.name AS user_name
         FROM chat_messages c
         INNER JOIN users u ON u.id = c.user_id
         WHERE c.match_id = $1
         ORDER BY c.created_at DESC, c.id DESC
         LIMIT $2
       ) recent
       ORDER BY created_at ASC, id ASC`,
      [matchId, limit]
    );

    return res.status(200).json({
      messages: result.rows,
    });
  } catch (error) {
    console.error("Get chat messages error:", error);

    return res.status(500).json({
      message: "Unable to fetch chat messages",
    });
  }
};