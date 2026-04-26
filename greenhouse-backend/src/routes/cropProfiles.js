const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/verifyToken");
const crypto = require("crypto");

const router = express.Router();

/**
 * GET /api/crop-profiles
 * List all crop profiles (for dropdown when adding crop to device).
 * Auth required.
 */
router.get("/crop-profiles", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT crop_profile_id, crop_name, crop_category,
              min_temperature, max_temperature,
              min_humidity, max_humidity,
              min_moisture, max_moisture,
              description, image_url, reference_url,
              created_at
       FROM crop_profiles
       ORDER BY crop_name ASC`
    );
    res.json(rows);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "crop_profiles table missing. Run schema/crop_profiles.sql first." });
    }
    console.error("Crop profiles list error:", err);
    res.status(500).json({ error: "Failed to fetch crop profiles" });
  }
});

/**
 * GET /api/crop-profiles/:cropProfileId
 * Get one crop profile by id (e.g. to show min/max for user confirmation).
 * Auth required.
 */
router.get("/crop-profiles/:cropProfileId", verifyToken, async (req, res) => {
  try {
    const id = (req.params.cropProfileId || "").trim();
    if (!id) return res.status(400).json({ error: "crop_profile_id is required" });

    const [rows] = await db.query(
      `SELECT crop_profile_id, crop_name, crop_category,
              min_temperature, max_temperature,
              min_humidity, max_humidity,
              min_moisture, max_moisture,
              description, image_url, reference_url,
              created_at
       FROM crop_profiles
       WHERE crop_profile_id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Crop profile not found" });
    }
    res.json(rows[0]);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "crop_profiles table missing." });
    }
    console.error("Crop profile get error:", err);
    res.status(500).json({ error: "Failed to fetch crop profile" });
  }
});

/**
 * POST /api/crop-profiles
 * Create a custom crop profile (user-defined). Optional image_url.
 * Auth required. created_by set from token.
 * Body: crop_name, crop_category?, min_temperature, max_temperature,
 *       min_humidity, max_humidity, min_moisture, max_moisture,
 *       description?, image_url?, reference_url?
 */
router.post("/crop-profiles", verifyToken, async (req, res) => {
  try {
    const userId = req.user.user_id;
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
    } = req.body || {};

    if (!crop_name || typeof crop_name !== "string") {
      return res.status(400).json({ error: "crop_name is required" });
    }
    const name = crop_name.trim();
    if (name.length === 0) return res.status(400).json({ error: "crop_name cannot be empty" });
    if (name.length > 100) return res.status(400).json({ error: "crop_name must be at most 100 characters" });

    const minT = parseFloat(min_temperature);
    const maxT = parseFloat(max_temperature);
    const minH = parseFloat(min_humidity);
    const maxH = parseFloat(max_humidity);
    const minM = parseInt(min_moisture, 10);
    const maxM = parseInt(max_moisture, 10);

    if (Number.isNaN(minT) || Number.isNaN(maxT)) {
      return res.status(400).json({ error: "min_temperature and max_temperature must be numbers" });
    }
    if (Number.isNaN(minH) || Number.isNaN(maxH)) {
      return res.status(400).json({ error: "min_humidity and max_humidity must be numbers" });
    }
    if (Number.isNaN(minM) || Number.isNaN(maxM)) {
      return res.status(400).json({ error: "min_moisture and max_moisture must be integers" });
    }
    if (minT > maxT) return res.status(400).json({ error: "min_temperature must be <= max_temperature" });
    if (minH > maxH) return res.status(400).json({ error: "min_humidity must be <= max_humidity" });
    if (minM > maxM) return res.status(400).json({ error: "min_moisture must be <= max_moisture" });

    const category = crop_category != null ? String(crop_category).trim().slice(0, 100) || null : null;
    const desc = description != null ? String(description).trim().slice(0, 65535) || null : null;
    const imgUrl = image_url != null ? String(image_url).trim().slice(0, 500) || null : null;
    const refUrl = reference_url != null ? String(reference_url).trim().slice(0, 500) || null : null;

    const cropProfileId = crypto.randomUUID();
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

    const [rows] = await db.query(
      `SELECT crop_profile_id, crop_name, crop_category,
              min_temperature, max_temperature,
              min_humidity, max_humidity,
              min_moisture, max_moisture,
              description, image_url, reference_url,
              created_at
       FROM crop_profiles
       WHERE crop_profile_id = ?`,
      [cropProfileId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "crop_profiles table missing. Run schema first." });
    }
    if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED" || err.code === "ER_CHECK_CONSTRAINT") {
      return res.status(400).json({ error: "Invalid min/max values (min must be <= max)" });
    }
    console.error("Crop profile create error:", err);
    res.status(500).json({ error: "Failed to create crop profile" });
  }
});

module.exports = router;
