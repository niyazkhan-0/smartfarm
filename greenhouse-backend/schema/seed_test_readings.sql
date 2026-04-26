-- Test data for device_id 8b6937c8-8aea-4924-8b4d-2c6dd34c16ca
-- Prerequisite: device must exist in greenhouse_devices.
-- To re-run: DELETE FROM device_hourly_logs WHERE device_id = '8b6937c8-8aea-4924-8b4d-2c6dd34c16ca';
--            DELETE FROM device_daily_summary WHERE device_id = '8b6937c8-8aea-4924-8b4d-2c6dd34c16ca';

SET @device_id = '8b6937c8-8aea-4924-8b4d-2c6dd34c16ca';

-- ---------- Hourly logs: today, hours 0–23 (GET /api/hourly-reading returns these) ----------
INSERT INTO device_hourly_logs (device_id, log_date, log_hour, avg_temperature, avg_humidity, avg_moisture, sample_count)
VALUES
  (@device_id, CURDATE(), 0,  20.5, 62.0, 320.0, 1),
  (@device_id, CURDATE(), 1,  20.2, 63.0, 315.0, 1),
  (@device_id, CURDATE(), 2,  19.8, 64.0, 310.0, 1),
  (@device_id, CURDATE(), 3,  19.5, 65.0, 305.0, 1),
  (@device_id, CURDATE(), 4,  19.2, 66.0, 300.0, 1),
  (@device_id, CURDATE(), 5,  19.0, 67.0, 298.0, 1),
  (@device_id, CURDATE(), 6,  20.0, 65.0, 310.0, 1),
  (@device_id, CURDATE(), 7,  21.5, 62.0, 330.0, 1),
  (@device_id, CURDATE(), 8,  23.0, 58.0, 350.0, 1),
  (@device_id, CURDATE(), 9,  24.5, 55.0, 380.0, 1),
  (@device_id, CURDATE(), 10, 26.0, 52.0, 420.0, 1),
  (@device_id, CURDATE(), 11, 27.2, 50.0, 450.0, 1),
  (@device_id, CURDATE(), 12, 28.0, 48.0, 480.0, 1),
  (@device_id, CURDATE(), 13, 28.5, 47.0, 500.0, 1),
  (@device_id, CURDATE(), 14, 29.0, 46.0, 520.0, 1),
  (@device_id, CURDATE(), 15, 28.8, 47.0, 510.0, 1),
  (@device_id, CURDATE(), 16, 28.0, 50.0, 490.0, 1),
  (@device_id, CURDATE(), 17, 27.0, 52.0, 460.0, 1),
  (@device_id, CURDATE(), 18, 25.5, 55.0, 420.0, 1),
  (@device_id, CURDATE(), 19, 24.0, 58.0, 390.0, 1),
  (@device_id, CURDATE(), 20, 23.0, 60.0, 370.0, 1),
  (@device_id, CURDATE(), 21, 22.0, 62.0, 350.0, 1),
  (@device_id, CURDATE(), 22, 21.5, 63.0, 340.0, 1),
  (@device_id, CURDATE(), 23, 21.0, 64.0, 330.0, 1)
ON DUPLICATE KEY UPDATE
  avg_temperature = VALUES(avg_temperature),
  avg_humidity    = VALUES(avg_humidity),
  avg_moisture    = VALUES(avg_moisture),
  sample_count    = VALUES(sample_count),
  created_at      = CURRENT_TIMESTAMP;

-- ---------- Daily summary: last 7 days (GET /api/daily-readings returns these); log_day 0=Sun..6=Sat ----------
INSERT INTO device_daily_summary (device_id, summary_date, log_day, min_temperature, max_temperature, avg_temperature, min_humidity, max_humidity, avg_humidity, min_moisture, max_moisture, avg_moisture)
VALUES
  (@device_id, DATE_SUB(CURDATE(), INTERVAL 6 DAY), DAYOFWEEK(DATE_SUB(CURDATE(), INTERVAL 6 DAY)) - 1, 20.5, 29.2, 24.8, 52.0, 78.0, 64.0, 240.0, 420.0, 330.0),
  (@device_id, DATE_SUB(CURDATE(), INTERVAL 5 DAY), DAYOFWEEK(DATE_SUB(CURDATE(), INTERVAL 5 DAY)) - 1, 21.0, 30.1, 25.2, 54.0, 80.0, 65.0, 260.0, 440.0, 350.0),
  (@device_id, DATE_SUB(CURDATE(), INTERVAL 4 DAY), DAYOFWEEK(DATE_SUB(CURDATE(), INTERVAL 4 DAY)) - 1, 19.8, 28.5, 24.0, 50.0, 76.0, 62.0, 220.0, 400.0, 310.0),
  (@device_id, DATE_SUB(CURDATE(), INTERVAL 3 DAY), DAYOFWEEK(DATE_SUB(CURDATE(), INTERVAL 3 DAY)) - 1, 22.2, 31.0, 26.1, 56.0, 82.0, 68.0, 280.0, 460.0, 370.0),
  (@device_id, DATE_SUB(CURDATE(), INTERVAL 2 DAY), DAYOFWEEK(DATE_SUB(CURDATE(), INTERVAL 2 DAY)) - 1, 20.0, 27.8, 23.9, 51.0, 75.0, 63.0, 250.0, 410.0, 330.0),
  (@device_id, DATE_SUB(CURDATE(), INTERVAL 1 DAY), DAYOFWEEK(DATE_SUB(CURDATE(), INTERVAL 1 DAY)) - 1, 21.5, 29.5, 25.0, 55.0, 79.0, 66.0, 270.0, 450.0, 360.0),
  (@device_id, CURDATE(), DAYOFWEEK(CURDATE()) - 1, 22.0, 30.0, 25.8, 57.0, 81.0, 67.0, 290.0, 470.0, 380.0)
ON DUPLICATE KEY UPDATE
  log_day         = VALUES(log_day),
  min_temperature = VALUES(min_temperature),
  max_temperature = VALUES(max_temperature),
  avg_temperature = VALUES(avg_temperature),
  min_humidity    = VALUES(min_humidity),
  max_humidity    = VALUES(max_humidity),
  avg_humidity    = VALUES(avg_humidity),
  min_moisture    = VALUES(min_moisture),
  max_moisture    = VALUES(max_moisture),
  avg_moisture    = VALUES(avg_moisture);
