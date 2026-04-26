const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/verifyToken");
const crypto = require("crypto");
const { publishAutomationConfig, waitForAutomationConfirm } = require("../mqtt/automation");

const router = express.Router();

/** Ensure device exists and belongs to the authenticated user. Returns device_id or null. */
async function getDeviceForUser(deviceId, userId) {
  const [rows] = await db.query(
    "SELECT device_id FROM greenhouse_devices WHERE device_id = ? AND user_id = ?",
    [deviceId, userId]
  );
  return rows.length > 0 ? rows[0].device_id : null;
}

/**
 * GET /api/devices/:deviceId/crop-profiles
 * Get crop profiles linked to this device (device_crop_profiles + crop_profiles).
 * Query: active_only=true (default) to return only the active link; active_only=false for full history.
 * Auth required; device must belong to user.
 */
router.get("/devices/:deviceId/crop-profiles", verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const deviceId = (req.params.deviceId || "").trim();
    const activeOnly = req.query.active_only !== "false";

    if (!deviceId) {
      return res.status(400).json({ error: "device_id is required" });
    }

    const device = await getDeviceForUser(deviceId, userId);
    if (!device) {
      return res.status(404).json({ error: "Device not found" });
    }

    const [rows] = await db.query(
      `SELECT dcp.id, dcp.device_id, dcp.crop_profile_id, dcp.planted_at, dcp.harvest_expected_at, dcp.is_active, dcp.created_at,
              cp.crop_name, cp.crop_category,
              cp.min_temperature, cp.max_temperature,
              cp.min_humidity, cp.max_humidity,
              cp.min_moisture, cp.max_moisture,
              cp.description, cp.image_url, cp.reference_url
       FROM device_crop_profiles dcp
       JOIN crop_profiles cp ON cp.crop_profile_id = dcp.crop_profile_id
       WHERE dcp.device_id = ?
       ${activeOnly ? "AND dcp.is_active = 1" : ""}
       ORDER BY dcp.is_active DESC, dcp.created_at DESC`,
      [deviceId]
    );

    res.json(rows);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "device_crop_profiles or crop_profiles table missing. Run schema first.",
      });
    }
    console.error("Device crop profiles list error:", err);
    res.status(500).json({ error: "Failed to fetch device crop profiles" });
  }
});

/**
 * POST /api/devices/:deviceId/crop-profiles
 * Link device to a crop (existing profile or new custom profile).
 * Auth required; device must belong to user.
 *
 * Option A – use existing crop profile:
 *   Body: { crop_profile_id, planted_at, harvest_expected_at? }
 *
 * Option B – create custom crop and link:
 *   Body: { crop_profile: { crop_name, crop_category?, min_temperature, max_temperature, ... }, planted_at, harvest_expected_at? }
 *   crop_profile may include image_url, reference_url.
 *
 * On success: any previous active link for this device is set to is_active = false; new link is is_active = true.
 */
router.post("/devices/:deviceId/crop-profiles", verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const deviceId = (req.params.deviceId || "").trim();
    const { crop_profile_id, crop_profile, planted_at, harvest_expected_at } = req.body || {};

    if (!deviceId) {
      return res.status(400).json({ error: "device_id is required" });
    }

    const device = await getDeviceForUser(deviceId, userId);
    if (!device) {
      return res.status(404).json({ error: "Device not found" });
    }

    if (!planted_at || typeof planted_at !== "string") {
      return res.status(400).json({ error: "planted_at is required (YYYY-MM-DD)" });
    }
    const plantedDate = planted_at.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(plantedDate)) {
      return res.status(400).json({ error: "planted_at must be YYYY-MM-DD" });
    }
    const harvestDate =
      harvest_expected_at != null && String(harvest_expected_at).trim() !== ""
        ? String(harvest_expected_at).trim()
        : null;
    if (harvestDate && !/^\d{4}-\d{2}-\d{2}$/.test(harvestDate)) {
      return res.status(400).json({ error: "harvest_expected_at must be YYYY-MM-DD or empty" });
    }

    let cropProfileId;
    /** Set when we create a new custom crop; used to delete it from crop_profiles on ESP confirm failure */
    let createdCustomCropProfileId = null;

    if (crop_profile_id) {
      // Use existing crop profile
      const id = String(crop_profile_id).trim();
      if (id.length === 0) return res.status(400).json({ error: "crop_profile_id cannot be empty" });
      const [existing] = await db.query(
        "SELECT crop_profile_id FROM crop_profiles WHERE crop_profile_id = ?",
        [id]
      );
      if (existing.length === 0) {
        return res.status(404).json({ error: "Crop profile not found" });
      }
      cropProfileId = id;
    } else if (crop_profile && typeof crop_profile === "object") {
      // Create custom crop profile then link
      const {
        crop_name,
        crop_category,
        min_temperature,
        max_temperature,
        min_humidity,
        max_humidity,
        min_moisture,
        max_moisture,
        description,
        image_url,
        reference_url,
      } = crop_profile;

      if (!crop_name || typeof crop_name !== "string") {
        return res.status(400).json({ error: "crop_profile.crop_name is required for custom crop" });
      }
      const name = crop_name.trim();
      if (name.length === 0) return res.status(400).json({ error: "crop_profile.crop_name cannot be empty" });

      const minT = parseFloat(min_temperature);
      const maxT = parseFloat(max_temperature);
      const minH = parseFloat(min_humidity);
      const maxH = parseFloat(max_humidity);
      const minM = parseInt(min_moisture, 10);
      const maxM = parseInt(max_moisture, 10);

      if (Number.isNaN(minT) || Number.isNaN(maxT) || Number.isNaN(minH) || Number.isNaN(maxH) || Number.isNaN(minM) || Number.isNaN(maxM)) {
        return res.status(400).json({
          error: "crop_profile min/max temperature, humidity, and moisture must be valid numbers",
        });
      }
      if (minT > maxT || minH > maxH || minM > maxM) {
        return res.status(400).json({ error: "min values must be <= max for temperature, humidity, moisture" });
      }

      cropProfileId = crypto.randomUUID();
      const category = crop_category != null ? String(crop_category).trim().slice(0, 100) || null : null;
      const desc = description != null ? String(description).trim().slice(0, 65535) || null : null;
      const imgUrl = image_url != null ? String(image_url).trim().slice(0, 500) || null : null;
      const refUrl = reference_url != null ? String(reference_url).trim().slice(0, 500) || null : null;

      await db.query(
        `INSERT INTO crop_profiles
         (crop_profile_id, crop_name, crop_category,
          min_temperature, max_temperature, min_humidity, max_humidity,
          min_moisture, max_moisture, description, image_url, reference_url, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cropProfileId,
          name,
          category,
          minT,
          maxT,
          minH,
          maxH,
          minM,
          maxM,
          desc,
          imgUrl,
          refUrl,
          userId,
        ]
      );
      createdCustomCropProfileId = cropProfileId;
    } else {
      return res.status(400).json({
        error: "Provide either crop_profile_id (existing profile) or crop_profile (custom crop object)",
      });
    }

    // Delete any existing crop links for this device (one crop per device only)
    await db.query("DELETE FROM device_crop_profiles WHERE device_id = ?", [deviceId]);

    const linkId = crypto.randomUUID();
    await db.query(
      `INSERT INTO device_crop_profiles (id, device_id, crop_profile_id, planted_at, harvest_expected_at, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [linkId, deviceId, cropProfileId, plantedDate, harvestDate]
    );

    const [rows] = await db.query(
      `SELECT dcp.id, dcp.device_id, dcp.crop_profile_id, dcp.planted_at, dcp.harvest_expected_at, dcp.is_active, dcp.created_at,
              cp.crop_name, cp.crop_category,
              cp.min_temperature, cp.max_temperature,
              cp.min_humidity, cp.max_humidity,
              cp.min_moisture, cp.max_moisture,
              cp.description, cp.image_url, cp.reference_url
       FROM device_crop_profiles dcp
       JOIN crop_profiles cp ON cp.crop_profile_id = dcp.crop_profile_id
       WHERE dcp.id = ?`,
      [linkId]
    );

    const created = rows[0];
    const maxTemp = created.max_temperature != null ? Number(created.max_temperature) : 32;
    const maxMois = created.max_moisture != null ? Number(created.max_moisture) : 2000;

    const [devRows] = await db.query(
      "SELECT device_uid FROM greenhouse_devices WHERE device_id = ?",
      [deviceId]
    );
    if (devRows.length > 0 && devRows[0].device_uid) {
      const deviceUid = devRows[0].device_uid;
      console.log("[deviceCropProfiles] Sending MQTT automation config for device_uid:", deviceUid);
      try {
        await publishAutomationConfig(deviceUid, {
          max_temperature: maxTemp,
          max_moisture: maxMois,
          temp_off_offset: 3,
          pump_duration_sec: 12,
        });
        await waitForAutomationConfirm(deviceUid);
      } catch (err) {
        console.error("[deviceCropProfiles] MQTT publish or confirm failed:", err.message);
        await db.query("DELETE FROM device_crop_profiles WHERE id = ?", [linkId]);
        if (createdCustomCropProfileId) {
          await db.query("DELETE FROM crop_profiles WHERE crop_profile_id = ?", [createdCustomCropProfileId]);
        }
        return res.status(503).json({
          error: "Crop failed to get added. Device did not confirm. Please check the device is on and connected.",
        });
      }
    } else {
      console.log("[deviceCropProfiles] No device_uid for device_id " + deviceId + ", skipping MQTT");
    }

    res.status(201).json(created);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "device_crop_profiles or crop_profiles table missing. Run schema first.",
      });
    }
    if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED" || err.code === "ER_CHECK_CONSTRAINT") {
      return res.status(400).json({ error: "Invalid min/max values" });
    }
    console.error("Device crop profile link error:", err);
    res.status(500).json({ error: "Failed to link device to crop" });
  }
});

/**
 * DELETE /api/devices/:deviceId/crop-profiles/:linkId
 * Remove (delete) a device–crop link. Device must belong to user.
 * Auth required.
 */
router.delete("/devices/:deviceId/crop-profiles/:linkId", verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const deviceId = (req.params.deviceId || "").trim();
    const linkId = (req.params.linkId || "").trim();

    if (!deviceId || !linkId) {
      return res.status(400).json({ error: "device_id and link_id are required" });
    }

    const device = await getDeviceForUser(deviceId, userId);
    if (!device) {
      return res.status(404).json({ error: "Device not found" });
    }

    let deleted = false;
    const [rows] = await db.query(
      "SELECT id FROM device_crop_profiles WHERE id = ? AND device_id = ?",
      [linkId, deviceId]
    );
    if (rows.length > 0) {
      const [result] = await db.query("DELETE FROM device_crop_profiles WHERE id = ? AND device_id = ?", [
        linkId,
        deviceId,
      ]);
      deleted = result.affectedRows > 0;
    }
    // Fallback: if linkId didn't match (e.g. frontend sent wrong id), delete the active link for this device
    if (!deleted) {
      const [result] = await db.query(
        "DELETE FROM device_crop_profiles WHERE device_id = ? LIMIT 1",
        [deviceId]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "Crop link not found" });
      }
    }

    // Tell ESP to use default max_temp and max_moisture (no crop linked)
    const [devRows] = await db.query(
      "SELECT device_uid FROM greenhouse_devices WHERE device_id = ?",
      [deviceId]
    );
    if (devRows.length > 0 && devRows[0].device_uid) {
      publishAutomationConfig(devRows[0].device_uid, { max_moisture: 3400 }).catch((err) => {
        console.error("[deviceCropProfiles] MQTT default config after remove crop:", err.message);
      });
    }

    res.status(204).send();
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "device_crop_profiles table missing. Run schema first.",
      });
    }
    console.error("Device crop profile delete error:", err);
    res.status(500).json({ error: "Failed to remove crop" });
  }
});

module.exports = router;
