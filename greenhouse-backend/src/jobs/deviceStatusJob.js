/**
 * Periodic job: set status = 'inactive' for devices that haven't sent a heartbeat
 * within the threshold (default 2 minutes). ESP sends heartbeat every ~5 sec when
 * connected to WiFi, so no heartbeat for 2 min means device is offline.
 */

const db = require("../config/db");

const INACTIVE_THRESHOLD_MINUTES = 2;
const INTERVAL_MS = 60 * 1000; // run every 1 minute

async function markStaleDevicesInactive() {
  try {
    const [result] = await db.query(
      `UPDATE greenhouse_devices
       SET status = 'inactive'
       WHERE status = 'active'
         AND (last_seen_at IS NULL OR last_seen_at < DATE_SUB(NOW(), INTERVAL ? MINUTE))`,
      [INACTIVE_THRESHOLD_MINUTES]
    );
    if (result.affectedRows > 0) {
      console.log(`[deviceStatusJob] Marked ${result.affectedRows} device(s) inactive (no heartbeat).`);
    }
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") return;
    console.error("[deviceStatusJob] Error marking stale devices inactive:", err.message);
  }
}

let intervalId = null;

function start() {
  if (intervalId) return;
  intervalId = setInterval(markStaleDevicesInactive, INTERVAL_MS);
  console.log(`[deviceStatusJob] Started: marking devices inactive after ${INACTIVE_THRESHOLD_MINUTES} min without heartbeat.`);
}

function stop() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log("[deviceStatusJob] Stopped.");
  }
}

module.exports = { start, stop, markStaleDevicesInactive };
