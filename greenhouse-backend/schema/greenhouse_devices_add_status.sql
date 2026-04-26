-- Add status column to greenhouse_devices (run if table already exists without it).
ALTER TABLE greenhouse_devices
  ADD COLUMN status VARCHAR(50) DEFAULT 'active' AFTER location;
