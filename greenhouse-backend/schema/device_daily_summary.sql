-- Daily aggregated stats per device for "7 Days" charts.
-- One row per (device, date): exactly 1 DAY between consecutive summary entries.
-- Run after greenhouse_devices table exists.

CREATE TABLE IF NOT EXISTS device_daily_summary (
  summary_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  device_id CHAR(36) NOT NULL,
  summary_date DATE NOT NULL,
  log_day TINYINT UNSIGNED NULL COMMENT '0=Sun, 1=Mon, ..., 6=Sat',

  min_temperature DECIMAL(5,2),
  max_temperature DECIMAL(5,2),
  avg_temperature DECIMAL(5,2),

  min_humidity DECIMAL(5,2),
  max_humidity DECIMAL(5,2),
  avg_humidity DECIMAL(5,2),

  min_moisture DECIMAL(6,2),
  max_moisture DECIMAL(6,2),
  avg_moisture DECIMAL(6,2),  -- ESP32 ADC 0-4095

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_daily_device
    FOREIGN KEY (device_id)
    REFERENCES greenhouse_devices(device_id)
    ON DELETE CASCADE,

  CONSTRAINT unique_device_day
    UNIQUE (device_id, summary_date),

  INDEX idx_device_summary_date (device_id, summary_date)
);
