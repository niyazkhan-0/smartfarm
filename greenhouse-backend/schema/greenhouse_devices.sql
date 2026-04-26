-- Run this in your MySQL database after users table exists.
-- Links a registered device (device_uid) to a user and stores metadata.

CREATE TABLE IF NOT EXISTS greenhouse_devices (
  device_id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  device_name VARCHAR(100) NOT NULL,
  device_uid VARCHAR(100) NOT NULL UNIQUE,
  device_type VARCHAR(50) DEFAULT 'greenhouse',
  firmware_version VARCHAR(50),
  location VARCHAR(255),
  status VARCHAR(50) DEFAULT 'active',
  last_seen_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_user_device
    FOREIGN KEY (user_id)
    REFERENCES users(user_id)
    ON DELETE CASCADE
);
