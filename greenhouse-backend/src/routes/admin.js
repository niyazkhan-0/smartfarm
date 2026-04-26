const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/verifyToken");

const router = express.Router();

/**
 * GET /api/admin/stats
 * Returns counts for admin overview: totalUsers, totalDevices, activeDevices, inactiveDevices, criticalAlerts.
 * Requires Bearer token.
 */
router.get("/admin/stats", verifyToken, async (req, res) => {
  try {
    const [[userCount]] = await db.query(
      "SELECT COUNT(*) AS total FROM users"
    );
    const [[deviceCount]] = await db.query(
      "SELECT COUNT(*) AS total FROM greenhouse_devices"
    );
    const [[activeCount]] = await db.query(
      "SELECT COUNT(*) AS total FROM greenhouse_devices WHERE status = 'active'"
    );
    const [[inactiveCount]] = await db.query(
      "SELECT COUNT(*) AS total FROM greenhouse_devices WHERE COALESCE(status, '') != 'active'"
    );
    // Critical alerts: placeholder until you have an alerts table
    const criticalAlerts = 0;

    res.json({
      totalUsers: userCount?.total ?? 0,
      totalDevices: deviceCount?.total ?? 0,
      activeDevices: activeCount?.total ?? 0,
      inactiveDevices: inactiveCount?.total ?? 0,
      criticalAlerts,
    });
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "Database table missing." });
    }
    console.error("Admin stats error:", err);
    res.status(500).json({ error: "Failed to fetch admin stats" });
  }
});

/**
 * GET /api/admin/devices
 * Returns all greenhouse devices with owner user_name for admin registry.
 * Requires Bearer token.
 */
router.get("/admin/devices", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT g.device_id, g.device_uid, g.device_name, g.user_id, g.location, g.status, g.created_at, g.last_seen_at,
              u.user_name AS farmer_name
       FROM greenhouse_devices g
       LEFT JOIN users u ON u.user_id = g.user_id
       ORDER BY g.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "Database table missing." });
    }
    console.error("Admin devices list error:", err);
    res.status(500).json({ error: "Failed to fetch devices" });
  }
});

/**
 * GET /api/admin/messages
 * Returns all contact-us messages for admin inbox.
 * Requires Bearer token.
 */
router.get("/admin/messages", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT message_id, name, user_email, subject, message, created_at FROM user_messages ORDER BY created_at DESC"
    );
    res.json(rows);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "user_messages table missing." });
    }
    console.error("Admin messages list error:", err);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

/**
 * DELETE /api/admin/messages/:messageId
 * Deletes a contact-us message. Requires Bearer token.
 * Returns 204 even when message already missing (idempotent).
 * Uses TRIM so rows stored with leading/trailing spaces (e.g. first message, CHAR padding) still match.
 */
router.delete("/admin/messages/:messageId", verifyToken, async (req, res) => {
  try {
    const messageId = (req.params.messageId ?? "").trim();
    if (!messageId) {
      return res.status(400).json({ error: "message_id is required" });
    }
    await db.query("DELETE FROM user_messages WHERE TRIM(message_id) = ?", [messageId]);
    return res.status(204).send();
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "user_messages table missing." });
    }
    console.error("Admin message delete error:", err);
    return res.status(500).json({
      error: err.message || "Failed to delete message",
    });
  }
});

module.exports = router;
