-- Run after crop_profiles and greenhouse_devices exist.
-- Links a device to a crop profile (planting period). One active link per device;
-- when adding a new link, previous active is set inactive in the API.

CREATE TABLE IF NOT EXISTS device_crop_profiles (
  id CHAR(36) PRIMARY KEY,
  device_id CHAR(36) NOT NULL,
  crop_profile_id CHAR(36) NOT NULL,
  planted_at DATE NOT NULL,
  harvest_expected_at DATE NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_device_crop_device
    FOREIGN KEY (device_id)
    REFERENCES greenhouse_devices(device_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_device_crop_profile
    FOREIGN KEY (crop_profile_id)
    REFERENCES crop_profiles(crop_profile_id)
    ON DELETE CASCADE
);

-- One active crop per device: enforce in app by setting previous to is_active = 0
-- when inserting a new active link.
