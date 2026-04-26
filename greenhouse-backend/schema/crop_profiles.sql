-- Run after users table exists.
-- Crop profiles: predefined or user-defined crop types with environmental ranges.

CREATE TABLE IF NOT EXISTS crop_profiles (
  crop_profile_id CHAR(36) PRIMARY KEY,
  crop_name VARCHAR(100) NOT NULL,
  crop_category VARCHAR(100) NULL,
  min_temperature DECIMAL(5,2) NOT NULL,
  max_temperature DECIMAL(5,2) NOT NULL,
  min_humidity DECIMAL(5,2) NOT NULL,
  max_humidity DECIMAL(5,2) NOT NULL,
  min_moisture INT NOT NULL,
  max_moisture INT NOT NULL,
  description TEXT NULL,
  image_url VARCHAR(500) NULL,
  reference_url VARCHAR(500) NULL,
  created_by CHAR(36) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT chk_crop_temp CHECK (min_temperature <= max_temperature),
  CONSTRAINT chk_crop_humidity CHECK (min_humidity <= max_humidity),
  CONSTRAINT chk_crop_moisture CHECK (min_moisture <= max_moisture),
  CONSTRAINT fk_crop_created_by
    FOREIGN KEY (created_by)
    REFERENCES users(user_id)
    ON DELETE SET NULL
);
