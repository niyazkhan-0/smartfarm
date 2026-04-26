const express = require("express");
const db = require("../config/db");
const crypto = require("crypto");

const router = express.Router();

/**
 * POST /api/user_messages
 * Body: { user_email, message [, name, subject, message_id ] }
 * message_id is optional; if omitted, a UUID is generated.
 * Returns: { message_id, name, user_email, subject, message, created_at }
 */
router.post("/user_messages", async (req, res) => {
  try {
    const { user_email, message, name, subject, message_id: providedId } = req.body || {};

    if (!user_email?.trim()) {
      return res.status(400).json({ error: "user_email is required" });
    }
    if (message == null || typeof message !== "string") {
      return res.status(400).json({ error: "message is required" });
    }

    const email = user_email.trim();
    const messageText = message.trim();
    const message_id = providedId?.trim() || crypto.randomUUID();
    const nameVal = name != null ? String(name).trim() : null;
    const subjectVal = subject != null ? String(subject).trim() : null;

    if (email.length > 255) {
      return res.status(400).json({ error: "user_email must be at most 255 characters" });
    }
    if (nameVal && nameVal.length > 255) {
      return res.status(400).json({ error: "name must be at most 255 characters" });
    }
    if (subjectVal && subjectVal.length > 255) {
      return res.status(400).json({ error: "subject must be at most 255 characters" });
    }

    await db.query(
      `INSERT INTO user_messages (message_id, name, user_email, subject, message)
       VALUES (?, ?, ?, ?, ?)`,
      [message_id, nameVal, email, subjectVal, messageText]
    );

    const [rows] = await db.query(
      "SELECT message_id, name, user_email, subject, message, created_at FROM user_messages WHERE message_id = ?",
      [message_id]
    );
    const row = rows[0];

    res.status(201).json({
      message_id: row.message_id,
      name: row.name,
      user_email: row.user_email,
      subject: row.subject,
      message: row.message,
      created_at: row.created_at,
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "message_id already exists" });
    }
    console.error("User message error:", err);
    res.status(500).json({ error: "Failed to save message" });
  }
});

module.exports = router;
