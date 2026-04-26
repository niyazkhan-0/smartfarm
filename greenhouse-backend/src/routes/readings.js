const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/verifyToken");

const router = express.Router();

/** Day of week 0–6 (Sunday=0, Saturday=6) from YYYY-MM-DD string. */
function getLogDay(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return 0;
  const d = new Date(dateStr + "T12:00:00");
  return d.getDay();
}

/** Resolve device_uid (ESP id) to device_id (UUID) from greenhouse_devices. */
function resolveDeviceIdFromUid(deviceUid) {
  return db
    .query("SELECT device_id FROM greenhouse_devices WHERE device_uid = ?", [deviceUid])
    .then(([rows]) => (rows.length > 0 ? rows[0].device_id : null));
}

/**
 * Resolve to device_id (UUID) from either device_id or device_uid.
 * - device_id: use if it exists in greenhouse_devices.
 * - device_uid: resolve via greenhouse_devices (ESP chip id).
 */
async function resolveToDeviceId(deviceIdParam, deviceUidParam) {
  if (deviceIdParam != null && typeof deviceIdParam === "string") {
    const idTrim = deviceIdParam.trim();
    if (idTrim.length > 0 && idTrim.length <= 36) {
      const [rows] = await db.query("SELECT device_id FROM greenhouse_devices WHERE device_id = ?", [idTrim]);
      if (rows.length > 0) return rows[0].device_id;
    }
  }
  if (deviceUidParam != null && typeof deviceUidParam === "string") {
    const uidTrim = deviceUidParam.trim();
    if (uidTrim.length > 0 && uidTrim.length <= 100) {
      return resolveDeviceIdFromUid(uidTrim);
    }
  }
  return null;
}

/**
 * POST /api/write-readings
 * Body: device_id (UUID from greenhouse_devices) OR device_uid (ESP chip id), plus temperature, humidity, moisture.
 * No auth. Prefer device_id for consistency with hourly logs; ESP can keep sending device_uid.
 * - log_date = today, log_hour = 0–23. When log_hour === 0: flush yesterday to daily_summary, delete hourly logs, then store.
 */
router.post("/write-readings", async (req, res) => {
  try {
    const { device_id: bodyDeviceId, device_uid, temperature, humidity, moisture } = req.body || {};

    const hasId = bodyDeviceId != null && String(bodyDeviceId).trim().length > 0;
    const hasUid = device_uid != null && String(device_uid).trim().length > 0;
    if (!hasId && !hasUid) {
      return res.status(400).json({
        error: "device_id or device_uid is required.",
      });
    }
    const deviceId = await resolveToDeviceId(bodyDeviceId, device_uid);
    if (!deviceId) {
      return res.status(404).json({
        error: "Device not found. Link the device from the dashboard first.",
      });
    }

    const t = parseFloat(temperature);
    const h = parseFloat(humidity);
    const m = parseFloat(moisture);
    if (Number.isNaN(t) || Number.isNaN(h) || Number.isNaN(m)) {
      return res.status(400).json({
        error: "temperature, humidity, and moisture must be valid numbers",
      });
    }

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const logDate = `${year}-${month}-${day}`;
    const logHour = now.getHours(); // 0–23: 12am=0, 4am=4, 1pm=13

    // When hour is 0 = new day: flush yesterday's hourly logs to daily_summary, then delete all hourly logs
    if (logHour === 0) {
      const yesterdayDate = new Date(year, now.getMonth(), now.getDate() - 1);
      const yesterdayStr = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, "0")}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;

      const [yesterdayAgg] = await db.query(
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
        [deviceId, yesterdayStr]
      );
      const ya = yesterdayAgg[0];
      const logDayYesterday = getLogDay(yesterdayStr);
      if (logDayYesterday === 0) {
        await db.query("DELETE FROM device_daily_summary WHERE device_id = ?", [deviceId]);
      }
      if (ya && (ya.min_temperature != null || ya.avg_temperature != null)) {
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
            yesterdayStr,
            logDayYesterday,
            ya.min_temperature,
            ya.max_temperature,
            ya.avg_temperature,
            ya.min_humidity,
            ya.max_humidity,
            ya.avg_humidity,
            ya.min_moisture,
            ya.max_moisture,
            ya.avg_moisture,
          ]
        );
      }
      await db.query("DELETE FROM device_hourly_logs WHERE device_id = ?", [deviceId]);
    }

    // Upsert current (log_date, log_hour) with running average
    await db.query(
      `INSERT INTO device_hourly_logs
       (device_id, log_date, log_hour, avg_temperature, avg_humidity, avg_moisture, sample_count)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         avg_temperature = (avg_temperature * sample_count + ?) / (sample_count + 1),
         avg_humidity    = (avg_humidity * sample_count + ?) / (sample_count + 1),
         avg_moisture    = (avg_moisture * sample_count + ?) / (sample_count + 1),
         sample_count    = sample_count + 1,
         created_at      = CURRENT_TIMESTAMP`,
      [deviceId, logDate, logHour, t, h, m, t, h, m]
    );

    // Update today's daily summary from today's hourly logs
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
      [deviceId, logDate]
    );
    const a = agg[0];
    const logDayToday = getLogDay(logDate);
    if (logDayToday === 0) {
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
        logDate,
        logDayToday,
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

    res.status(204).send();
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "device_hourly_logs or device_daily_summary missing. Run schema SQL.",
      });
    }
    console.error("Write readings error:", err);
    res.status(500).json({ error: "Failed to store readings" });
  }
});

/** Normalize DB date to YYYY-MM-DD so slot keys match (mysql2 may return Date objects). */
function toDateKey(val) {
  if (val == null) return "";
  if (typeof val === "string") return val.slice(0, 10);
  const d = new Date(val);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * GET /api/hourly-reading
 * Query: device_id (required) – UUID from greenhouse_devices. Returns data if device_id exists; no user_id or device_uid check.
 * Returns today's hourly logs: only rows with log_date = today; exactly 24 slots by log_hour (0–23). Missing hours: temp/hum 0, moisture 4000.
 */
router.get("/hourly-reading", verifyToken, async (req, res) => {
  try {
    const deviceIdParam = req.query.device_id;
    if (!deviceIdParam || typeof deviceIdParam !== "string" || deviceIdParam.trim().length === 0) {
      return res.status(400).json({ error: "device_id query parameter is required" });
    }
    const deviceId = deviceIdParam.trim();

    const [inGreenhouse] = await db.query(
      "SELECT 1 FROM greenhouse_devices WHERE device_id = ? LIMIT 1",
      [deviceId]
    );
    const [hasHourly] = await db.query(
      "SELECT 1 FROM device_hourly_logs WHERE device_id = ? LIMIT 1",
      [deviceId]
    );
    if (inGreenhouse.length === 0 && hasHourly.length === 0) {
      return res.status(404).json({ error: "Device not found." });
    }

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    // Only fetch hourly logs for the current day (exclude previous/old days)
    const [rows] = await db.query(
      `SELECT log_id, device_id, log_date, log_hour,
              avg_temperature, avg_humidity, avg_moisture, created_at
       FROM device_hourly_logs
       WHERE device_id = ? AND log_date = ?
       ORDER BY log_hour ASC`,
      [deviceId, today]
    );

    const byHour = new Map();
    for (const r of rows) {
      const hour = Number(r.log_hour);
      if (!Number.isNaN(hour) && hour >= 0 && hour <= 23) {
        byHour.set(hour, r);
      }
    }

    const data = [];
    for (let logHour = 0; logHour <= 23; logHour++) {
      const row = byHour.get(logHour);
      if (row) {
        data.push({
          log_id: row.log_id,
          device_id: row.device_id,
          log_date: toDateKey(row.log_date) || today,
          log_hour: Number(row.log_hour),
          avg_temperature: row.avg_temperature,
          avg_humidity: row.avg_humidity,
          avg_moisture: row.avg_moisture,
          created_at: row.created_at,
        });
      } else {
        data.push({
          log_id: null,
          device_id: deviceId,
          log_date: today,
          log_hour: logHour,
          avg_temperature: 0,
          avg_humidity: 0,
          avg_moisture: 4000,
          created_at: null,
        });
      }
    }
    return res.json(data);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "device_hourly_logs table missing. Run schema SQL." });
    }
    console.error("Hourly reading error:", err);
    res.status(500).json({ error: "Failed to fetch hourly readings" });
  }
});

/**
 * GET /api/daily-readings
 * Query: device_id (required). Returns the current week only (Sun–Sat containing today). Missing days filled with 0/null and moisture 4095.
 * Each row includes log_day (0=Sun .. 6=Sat).
 */
router.get("/daily-readings", verifyToken, async (req, res) => {
  try {
    const deviceIdParam = req.query.device_id;
    if (!deviceIdParam || typeof deviceIdParam !== "string" || deviceIdParam.trim().length === 0) {
      return res.status(400).json({ error: "device_id query parameter is required" });
    }
    const deviceId = deviceIdParam.trim();

    const [inGreenhouse] = await db.query(
      "SELECT 1 FROM greenhouse_devices WHERE device_id = ? LIMIT 1",
      [deviceId]
    );
    const [hasDaily] = await db.query(
      "SELECT 1 FROM device_daily_summary WHERE device_id = ? LIMIT 1",
      [deviceId]
    );
    if (inGreenhouse.length === 0 && hasDaily.length === 0) {
      return res.status(404).json({ error: "Device not found." });
    }

    // Build the 7 dates of the current week (Sunday .. Saturday containing today)
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Sunday, 6 = Saturday
    const sevenDates = [];
    for (let i = 0; i <= 6; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - dayOfWeek + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      sevenDates.push(`${y}-${m}-${day}`);
    }

    const placeholders = sevenDates.map(() => "?").join(", ");
    const [rows] = await db.query(
      `SELECT summary_id, device_id, summary_date, log_day,
              min_temperature, max_temperature, avg_temperature,
              min_humidity, max_humidity, avg_humidity,
              min_moisture, max_moisture, avg_moisture,
              created_at
       FROM device_daily_summary
       WHERE device_id = ?
         AND summary_date IN (${placeholders})`,
      [deviceId, ...sevenDates]
    );

    const byDate = new Map();
    for (const r of rows) {
      const key = toDateKey(r.summary_date);
      if (key) byDate.set(key, r);
    }

    const MISSING_MOISTURE = 4095;
    const data = sevenDates.map((summaryDate) => {
      const row = byDate.get(summaryDate);
      const logDay = getLogDay(summaryDate);
      if (row) {
        return {
          summary_id: row.summary_id,
          device_id: row.device_id,
          summary_date: summaryDate,
          log_day: row.log_day != null ? Number(row.log_day) : logDay,
          min_temperature: row.min_temperature,
          max_temperature: row.max_temperature,
          avg_temperature: row.avg_temperature,
          min_humidity: row.min_humidity,
          max_humidity: row.max_humidity,
          avg_humidity: row.avg_humidity,
          min_moisture: row.min_moisture,
          max_moisture: row.max_moisture,
          avg_moisture: row.avg_moisture,
          created_at: row.created_at,
        };
      }
      return {
        summary_id: null,
        device_id: deviceId,
        summary_date: summaryDate,
        log_day: logDay,
        min_temperature: 0,
        max_temperature: 0,
        avg_temperature: 0,
        min_humidity: 0,
        max_humidity: 0,
        avg_humidity: 0,
        min_moisture: MISSING_MOISTURE,
        max_moisture: MISSING_MOISTURE,
        avg_moisture: MISSING_MOISTURE,
        created_at: null,
      };
    });
    return res.json(data);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({ error: "device_daily_summary table missing. Run schema SQL." });
    }
    console.error("Daily readings error:", err);
    res.status(500).json({ error: "Failed to fetch daily readings" });
  }
});

module.exports = router;
