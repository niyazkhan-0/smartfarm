const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/verifyToken");

const router = express.Router();

/** GET /api/sensor-data - so the route is reachable; use POST to send data */
router.get("/sensor-data", (req, res) => {
  res.json({ message: "Use POST with body: { device_uid, temperature, humidity, moisture }" });
});

/** Day of week 0–6 (Sunday=0, Saturday=6) from YYYY-MM-DD string. */
function getLogDay(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return 0;
  const d = new Date(dateStr + "T12:00:00");
  return d.getDay();
}

/**
 * Resolve device_uid to device_id (greenhouse_devices). Returns null if not found.
 */
async function resolveDeviceId(deviceUid) {
  const [rows] = await db.query(
    "SELECT device_id FROM greenhouse_devices WHERE device_uid = ?",
    [deviceUid]
  );
  return rows.length > 0 ? rows[0].device_id : null;
}

/**
 * POST /api/sensor-data
 * ESP posts current readings. No auth.
 * Body: { device_uid, temperature, humidity, moisture }
 * - Upserts current hour in device_hourly_logs (one row per hour = 1h between entries)
 * - Recomputes today's device_daily_summary from hourly logs (one row per day = 1 day between entries)
 * - Prunes hourly logs older than 24 hours for this device
 */
router.post("/sensor-data", async (req, res) => {
  try {
    const { device_uid, temperature, humidity, moisture } = req.body || {};

    if (device_uid == null || typeof device_uid !== "string") {
      return res.status(400).json({ error: "device_uid is required" });
    }
    const uid = String(device_uid).trim();
    if (uid.length === 0) return res.status(400).json({ error: "device_uid cannot be empty" });
    if (uid.length > 100) return res.status(400).json({ error: "device_uid too long" });

    const t = parseFloat(temperature);
    const h = parseFloat(humidity);
    const m = parseFloat(moisture);
    if (Number.isNaN(t) || Number.isNaN(h) || Number.isNaN(m)) {
      return res.status(400).json({
        error: "temperature, humidity, and moisture must be valid numbers",
      });
    }

    const deviceId = await resolveDeviceId(uid);
    if (!deviceId) {
      return res.status(404).json({
        error: "Device not found. Link this device from the dashboard first.",
      });
    }

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const logDate = `${year}-${month}-${day}`;
    const logHour = now.getHours();

    await db.query(
      `INSERT INTO device_hourly_logs
       (device_id, log_date, log_hour, avg_temperature, avg_humidity, avg_moisture)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         avg_temperature = VALUES(avg_temperature),
         avg_humidity = VALUES(avg_humidity),
         avg_moisture = VALUES(avg_moisture),
         created_at = CURRENT_TIMESTAMP`,
      [deviceId, logDate, logHour, t, h, m]
    );

    const summaryDate = logDate;
    const [agg] = await db.query(
      `SELECT
         MIN(avg_temperature) AS min_temperature,
         MAX(avg_temperature) AS max_temperature,
         AVG(avg_temperature) AS avg_temperature,
         MIN(avg_humidity) AS min_humidity,
         MAX(avg_humidity) AS max_humidity,
         AVG(avg_humidity) AS avg_humidity,
         MIN(avg_moisture) AS min_moisture,
         MAX(avg_moisture) AS max_moisture,
         AVG(avg_moisture) AS avg_moisture
       FROM device_hourly_logs
       WHERE device_id = ? AND log_date = ?`,
      [deviceId, summaryDate]
    );
    const a = agg[0];
    const logDay = getLogDay(summaryDate);
    if (logDay === 0) {
      await db.query("DELETE FROM device_daily_summary WHERE device_id = ?", [deviceId]);
    }
    await db.query(
      `INSERT INTO device_daily_summary
       (device_id, summary_date, log_day,
        min_temperature, max_temperature, avg_temperature,
        min_humidity, max_humidity, avg_humidity,
        min_moisture, max_moisture, avg_moisture)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         log_day = VALUES(log_day),
         min_temperature = VALUES(min_temperature),
         max_temperature = VALUES(max_temperature),
         avg_temperature = VALUES(avg_temperature),
         min_humidity = VALUES(min_humidity),
         max_humidity = VALUES(max_humidity),
         avg_humidity = VALUES(avg_humidity),
         min_moisture = VALUES(min_moisture),
         max_moisture = VALUES(max_moisture),
         avg_moisture = VALUES(avg_moisture)`,
      [
        deviceId,
        summaryDate,
        logDay,
        a.min_temperature,
        a.max_temperature,
        a.avg_temperature,
        a.min_humidity,
        a.max_humidity,
        a.avg_humidity,
        a.min_moisture,
        a.max_moisture,
        a.avg_moisture,
      ]
    );

    await db.query(
      `DELETE FROM device_hourly_logs
       WHERE device_id = ?
         AND TIMESTAMP(log_date, MAKETIME(log_hour, 0, 0)) < NOW() - INTERVAL 24 HOUR`,
      [deviceId]
    );

    res.status(204).send();
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "device_hourly_logs or device_daily_summary missing. Run schema SQL.",
      });
    }
    console.error("Sensor data error:", err);
    res.status(500).json({ error: "Failed to store sensor data" });
  }
});

/**
 * GET /api/greenhouse-devices/:deviceId/hourly-logs
 * Returns last 24 hours of hourly logs for charts. Auth required.
 * Each row is one hour: exactly 1 hour between consecutive entries.
 */
router.get(
  "/greenhouse-devices/:deviceId/hourly-logs",
  verifyToken,
  async (req, res) => {
    try {
      const { deviceId } = req.params;
      const [devices] = await db.query(
        "SELECT device_id FROM greenhouse_devices WHERE device_id = ? AND user_id = ?",
        [deviceId, req.user.user_id]
      );
      if (devices.length === 0) {
        return res.status(404).json({ error: "Device not found" });
      }

      const [rows] = await db.query(
        `SELECT log_id, device_id, log_date, log_hour,
                avg_temperature, avg_humidity, avg_moisture, created_at
         FROM device_hourly_logs
         WHERE device_id = ?
           AND TIMESTAMP(log_date, MAKETIME(log_hour, 0, 0)) >= NOW() - INTERVAL 24 HOUR
         ORDER BY log_date ASC, log_hour ASC`,
        [deviceId]
      );
      res.json(rows);
    } catch (err) {
      if (err.code === "ER_NO_SUCH_TABLE") {
        return res.status(503).json({ error: "device_hourly_logs table missing." });
      }
      console.error("Hourly logs error:", err);
      res.status(500).json({ error: "Failed to fetch hourly logs" });
    }
  }
);

/**
 * GET /api/greenhouse-devices/:deviceId/daily-summary
 * Returns daily summary rows for "7 Days" charts. Auth required.
 * Each row is one day: exactly 1 day between consecutive entries.
 * Query: ?days=7 (default 7)
 */
router.get(
  "/greenhouse-devices/:deviceId/daily-summary",
  verifyToken,
  async (req, res) => {
    try {
      const { deviceId } = req.params;
      const days = Math.min( Math.max(1, parseInt(req.query.days, 10) || 7), 90 );

      const [devices] = await db.query(
        "SELECT device_id FROM greenhouse_devices WHERE device_id = ? AND user_id = ?",
        [deviceId, req.user.user_id]
      );
      if (devices.length === 0) {
        return res.status(404).json({ error: "Device not found" });
      }

      const [rows] = await db.query(
        `SELECT summary_id, device_id, summary_date,
                min_temperature, max_temperature, avg_temperature,
                min_humidity, max_humidity, avg_humidity,
                min_moisture, max_moisture, avg_moisture,
                created_at
         FROM device_daily_summary
         WHERE device_id = ?
           AND summary_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         ORDER BY summary_date ASC`,
        [deviceId, days]
      );
      res.json(rows);
    } catch (err) {
      if (err.code === "ER_NO_SUCH_TABLE") {
        return res.status(503).json({ error: "device_daily_summary table missing." });
      }
      console.error("Daily summary error:", err);
      res.status(500).json({ error: "Failed to fetch daily summary" });
    }
  }
);

module.exports = router;
