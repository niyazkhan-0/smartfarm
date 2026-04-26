-- Sample data for device_id 8b6937c8-8aea-4924-8b4d-2c6dd34c16ca
-- Prerequisite: This device must exist in greenhouse_devices (link it from the dashboard first).
-- To re-run: DELETE FROM device_hourly_logs WHERE device_id = '8b6937c8-8aea-4924-8b4d-2c6dd34c16ca';
--            DELETE FROM device_daily_summary WHERE device_id = '8b6937c8-8aea-4924-8b4d-2c6dd34c16ca';

SET @device_id = '8b6937c8-8aea-4924-8b4d-2c6dd34c16ca';

-- ---------- 24 hourly logs (last 24 hours, so GET /api/get-readings?range=24h returns them) ----------
INSERT INTO device_hourly_logs (device_id, log_date, log_hour, avg_temperature, avg_humidity, avg_moisture, sample_count)
SELECT
  @device_id,
  DATE(NOW() - INTERVAL (23 - n.i) HOUR),
  HOUR(NOW() - INTERVAL (23 - n.i) HOUR),
  ROUND(21 + (n.i * 0.35) + (n.i % 3) * 0.5, 2),
  ROUND(58 + (n.i * 0.4) + (n.i % 4) * 2, 2),
  ROUND(280 + (n.i * 6) + (n.i % 5) * 15, 2),
  30 + (n.i % 25)
FROM (
  SELECT 0 AS i UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9
  UNION SELECT 10 UNION SELECT 11 UNION SELECT 12 UNION SELECT 13 UNION SELECT 14 UNION SELECT 15 UNION SELECT 16 UNION SELECT 17 UNION SELECT 18 UNION SELECT 19
  UNION SELECT 20 UNION SELECT 21 UNION SELECT 22 UNION SELECT 23
) n
ON DUPLICATE KEY UPDATE
  avg_temperature = VALUES(avg_temperature),
  avg_humidity    = VALUES(avg_humidity),
  avg_moisture    = VALUES(avg_moisture),
  sample_count    = VALUES(sample_count),
  created_at     = CURRENT_TIMESTAMP;

-- ---------- 7 daily summaries (last 7 days); log_day 0=Sun..6=Sat ----------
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
