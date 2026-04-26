-- Fix: allow moisture up to 4095 (ESP32 ADC). Run once on existing DB.
-- DECIMAL(5,2) max is 999.99; DECIMAL(6,2) max is 9999.99.

ALTER TABLE device_hourly_logs
  MODIFY COLUMN avg_moisture DECIMAL(6,2) NOT NULL;

ALTER TABLE device_daily_summary
  MODIFY COLUMN min_moisture DECIMAL(6,2),
  MODIFY COLUMN max_moisture DECIMAL(6,2),
  MODIFY COLUMN avg_moisture DECIMAL(6,2);
