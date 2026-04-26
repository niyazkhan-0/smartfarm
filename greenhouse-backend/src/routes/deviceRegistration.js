const express = require("express");
const db = require("../config/db");

const router = express.Router();

/**
 * POST /api/register_devices
 * Body: { "device_id": "..." }  (from ESP32)
 * Stores device_uid in registered_devices table.
 * Idempotent: returns 200 if already registered.
 */
router.post("/register_devices", async (req, res) => {
  try {
    // ESP sends device_id; accept device_uid for API clients too
    const deviceId = req.body?.device_id ?? req.body?.device_uid;
    if (deviceId == null || typeof deviceId !== "string") {
      return res.status(400).json({ error: "device_id is required" });
    }

    const deviceUid = deviceId.trim();
    if (deviceUid.length === 0) {
      return res.status(400).json({ error: "device_id cannot be empty" });
    }
    if (deviceUid.length > 100) {
      return res.status(400).json({ error: "device_id must be at most 100 characters" });
    }

    const [existing] = await db.query(
      "SELECT id FROM registered_devices WHERE device_uid = ?",
      [deviceUid]
    );

    if (existing.length > 0) {
      return res.status(200).send();
    }

    await db.query(
      "INSERT INTO registered_devices (device_uid) VALUES (?)",
      [deviceUid]
    );

    res.status(201).send();
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(200).send();
    }
    console.error("Register device error:", err);
    res.status(500).json({ error: "Failed to register device" });
  }
});

module.exports = router;
