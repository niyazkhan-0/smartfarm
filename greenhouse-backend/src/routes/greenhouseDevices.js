const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/verifyToken");

const router = express.Router();

/**
 * GET /api/greenhouse-devices
 * Returns all greenhouse devices for the authenticated user.
 */
router.get("/greenhouse-devices", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT device_id, user_id, device_name, device_uid, device_type, firmware_version, location, status, last_seen_at, created_at, updated_at FROM greenhouse_devices WHERE user_id = ? ORDER BY created_at DESC",
      [req.user.user_id]
    );
    res.json(rows);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "greenhouse_devices table missing." });
    }
    console.error("Greenhouse devices list error:", err);
    res.status(500).json({ error: "Failed to fetch devices" });
  }
});

/**
 * POST /api/greenhouse-devices
 * Creates a greenhouse_devices record. Requires:
 * - device_uid present in registered_devices (ESP has registered)
 * - device_uid not already in greenhouse_devices (not already claimed)
 * Auth: Bearer token required (user_id from token).
 * Body: { device_uid, device_name, device_type?, firmware_version?, location? }
 */
router.post("/greenhouse-devices", verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { device_uid, device_name, device_type, firmware_version, location, status } =
      req.body || {};

    if (!device_uid || typeof device_uid !== "string") {
      return res.status(400).json({ error: "device_uid is required" });
    }
    if (!device_name || typeof device_name !== "string") {
      return res.status(400).json({ error: "device_name is required" });
    }
    if (!location || typeof location !== "string") {
      return res.status(400).json({ error: "location is required" });
    }

    const uid = device_uid.trim();
    const name = device_name.trim();
    const loc = location.trim();
    if (uid.length === 0) return res.status(400).json({ error: "device_uid cannot be empty" });
    if (name.length === 0) return res.status(400).json({ error: "device_name cannot be empty" });
    if (loc.length === 0) return res.status(400).json({ error: "location cannot be empty" });
    if (uid.length > 100) return res.status(400).json({ error: "device_uid must be at most 100 characters" });
    if (name.length > 100) return res.status(400).json({ error: "device_name must be at most 100 characters" });
    if (loc.length > 255) return res.status(400).json({ error: "location must be at most 255 characters" });

    // 1. Check device_uid exists in registered_devices
    const [registered] = await db.query(
      "SELECT id FROM registered_devices WHERE device_uid = ?",
      [uid]
    );
    if (registered.length === 0) {
      return res.status(404).json({
        error: "Device not registered. Register the device from the ESP first (it must POST to /api/register_devices).",
      });
    }

    // 2. Check no greenhouse_devices row with same device_uid
    const [existing] = await db.query(
      "SELECT device_id FROM greenhouse_devices WHERE device_uid = ?",
      [uid]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        error: "This device is already linked to a user.",
      });
    }

    const deviceId = require("crypto").randomUUID();
    const type = (device_type && String(device_type).trim()) || "greenhouse";
    const fw = firmware_version ? String(firmware_version).trim().slice(0, 50) : null;
    const statusVal = (status && String(status).trim()) ? String(status).trim().slice(0, 50) : "active";

    await db.query(
      `INSERT INTO greenhouse_devices
       (device_id, user_id, device_name, device_uid, device_type, firmware_version, location, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [deviceId, userId, name, uid, type, fw, loc, statusVal]
    );

    const [rows] = await db.query(
      "SELECT device_id, user_id, device_name, device_uid, device_type, firmware_version, location, status, last_seen_at, created_at, updated_at FROM greenhouse_devices WHERE device_id = ?",
      [deviceId]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "greenhouse_devices or registered_devices table missing. Run schema SQL first.",
      });
    }
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "This device is already linked to a user." });
    }
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ error: "Invalid user_id." });
    }
    console.error("Greenhouse device create error:", err);
    res.status(500).json({ error: "Failed to create device" });
  }
});

/**
 * PATCH /api/greenhouse-devices/:deviceId
 * Updates a greenhouse device (e.g. status) for the authenticated user.
 * Body: { status?: string }
 */
router.patch("/greenhouse-devices/:deviceId", verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const deviceId = (req.params.deviceId || "").trim();
    const { status } = req.body || {};
    if (!deviceId) {
      return res.status(400).json({ error: "device_id is required" });
    }

    const [rows] = await db.query(
      "SELECT device_id FROM greenhouse_devices WHERE device_id = ? AND user_id = ?",
      [deviceId, userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Device not found" });
    }

    const statusVal = (status != null && String(status).trim()) ? String(status).trim().slice(0, 50) : null;
    if (statusVal === null) {
      return res.status(400).json({ error: "status is required for update" });
    }

    await db.query(
      "UPDATE greenhouse_devices SET status = ? WHERE device_id = ? AND user_id = ?",
      [statusVal, deviceId, userId]
    );

    const [updated] = await db.query(
      "SELECT device_id, user_id, device_name, device_uid, device_type, firmware_version, location, status, last_seen_at, created_at, updated_at FROM greenhouse_devices WHERE device_id = ?",
      [deviceId]
    );
    res.json(updated[0]);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "Database table missing." });
    }
    console.error("Greenhouse device update error:", err);
    res.status(500).json({ error: "Failed to update device" });
  }
});

/**
 * DELETE /api/greenhouse-devices/:deviceId
 * Deletes a greenhouse device for the authenticated user.
 * Removes dependent rows in device_hourly_logs and device_daily_summary first.
 */
router.delete("/greenhouse-devices/:deviceId", verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const deviceId = (req.params.deviceId || "").trim();
    if (!deviceId) {
      return res.status(400).json({ error: "device_id is required" });
    }

    const [rows] = await db.query(
      "SELECT device_id FROM greenhouse_devices WHERE device_id = ? AND user_id = ?",
      [deviceId, userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Device not found" });
    }

    await db.query("DELETE FROM device_hourly_logs WHERE device_id = ?", [deviceId]);
    await db.query("DELETE FROM device_daily_summary WHERE device_id = ?", [deviceId]);
    await db.query("DELETE FROM greenhouse_devices WHERE device_id = ? AND user_id = ?", [
      deviceId,
      userId,
    ]);

    res.status(204).send();
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "Database table missing." });
    }
    console.error("Greenhouse device delete error:", err);
    res.status(500).json({ error: "Failed to delete device" });
  }
});

/**
 * POST /api/heartbeat
 * ESP32 calls this every ~5 sec with device_uid when connected to WiFi. No auth.
 * Body: { device_uid: "..." }
 * Updates last_seen_at and sets status = 'active' so device is shown as connected.
 */
router.post("/heartbeat", async (req, res) => {
  try {
    const device_uid = req.body?.device_uid;
    if (device_uid == null || typeof device_uid !== "string") {
      return res.status(400).json({ error: "device_uid is required" });
    }
    const uid = String(device_uid).trim();
    if (uid.length === 0) return res.status(400).json({ error: "device_uid cannot be empty" });
    if (uid.length > 100) return res.status(400).json({ error: "device_uid too long" });

    const [result] = await db.query(
      "UPDATE greenhouse_devices SET last_seen_at = CURRENT_TIMESTAMP, status = 'active' WHERE device_uid = ?",
      [uid]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Device not found" });
    }
    res.status(204).send();
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "greenhouse_devices table missing." });
    }
    console.error("Heartbeat error:", err);
    res.status(500).json({ error: "Failed to update heartbeat" });
  }
});

/**
 * GET /api/device-config/:deviceUid
 * ESP32 calls this on startup to get the active crop automation config. No auth.
 */
router.get("/device-config/:deviceUid", async (req, res) => {
  try {
    const uid = (req.params.deviceUid || "").trim();
    if (!uid) return res.status(400).json({ error: "device_uid is required" });

    // 1. Get device_id
    const [devRows] = await db.query("SELECT device_id FROM greenhouse_devices WHERE device_uid = ?", [uid]);
    if (devRows.length === 0) {
      return res.status(404).json({ error: "Device not found" });
    }
    const deviceId = devRows[0].device_id;

    // 2. Get active crop
    const [cropRows] = await db.query(
      `SELECT cp.max_temperature, cp.max_moisture 
       FROM device_crop_profiles dcp
       JOIN crop_profiles cp ON dcp.crop_profile_id = cp.crop_profile_id
       WHERE dcp.device_id = ? AND dcp.is_active = 1 LIMIT 1`,
      [deviceId]
    );

    if (cropRows.length > 0) {
      return res.json({
        max_temperature: parseFloat(cropRows[0].max_temperature),
        max_moisture: parseInt(cropRows[0].max_moisture, 10),
        temp_off_offset: 3,
        pump_duration_sec: 12
      });
    } else {
      return res.json({
        max_temperature: 35,
        max_moisture: 3400,
        temp_off_offset: 3,
        pump_duration_sec: 12
      });
    }
  } catch (err) {
    console.error("Device config fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
