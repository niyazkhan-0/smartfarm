-- Add log_day to device_daily_summary: 0 = Sunday, 6 = Saturday (JavaScript getDay()).
-- When a row with log_day = 0 is written, all previous daily summaries for that device are deleted (week rollover).
-- Run once on existing DB.

ALTER TABLE device_daily_summary
  ADD COLUMN log_day TINYINT UNSIGNED NULL COMMENT '0=Sun, 1=Mon, ..., 6=Sat' AFTER summary_date;

-- Backfill existing rows: set log_day from summary_date (MySQL: 0=Sun)
UPDATE device_daily_summary
SET log_day = DAYOFWEEK(summary_date) - 1
WHERE log_day IS NULL;

-- Make non-null for new inserts (optional; keeps backward compatibility if you prefer NULL for old rows)
-- ALTER TABLE device_daily_summary MODIFY COLUMN log_day TINYINT UNSIGNED NOT NULL;
