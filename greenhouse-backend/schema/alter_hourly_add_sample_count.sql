-- Add sample_count for running hourly average. Run once on existing DB.
-- New tables get this from device_hourly_logs.sql; existing tables need this ALTER.

ALTER TABLE device_hourly_logs
  ADD COLUMN sample_count INT UNSIGNED NOT NULL DEFAULT 1
  AFTER avg_moisture;
