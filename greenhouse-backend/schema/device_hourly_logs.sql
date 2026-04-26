-- Hourly readings per device for "24hrs" charts. One row per (device, log_date, log_hour).
-- log_hour: 0–23 (12am=0, 4am=4, 1pm=13). log_hour 0 = new day: previous day is flushed to device_daily_summary and all hourly rows for this device are deleted.
-- Run after greenhouse_devices table exists.

CREATE TABLE IF NOT EXISTS device_hourly_logs (
  log_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  device_id CHAR(36) NOT NULL,
  log_date DATE NOT NULL,
  log_hour TINYINT UNSIGNED NOT NULL,

  avg_temperature DECIMAL(5,2) NOT NULL,
  avg_humidity DECIMAL(5,2) NOT NULL,
  avg_moisture DECIMAL(6,2) NOT NULL,  -- ESP32 ADC 0-4095
  sample_count INT UNSIGNED NOT NULL DEFAULT 1,  -- number of readings averaged this hour

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_hourly_device
    FOREIGN KEY (device_id)
    REFERENCES greenhouse_devices(device_id)
    ON DELETE CASCADE,

  CONSTRAINT unique_device_hour
    UNIQUE (device_id, log_date, log_hour),

  INDEX idx_device_date (device_id, log_date)
);
