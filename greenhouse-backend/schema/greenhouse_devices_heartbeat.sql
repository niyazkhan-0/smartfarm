-- Add last_seen_at for online/offline status. Run once on existing DB.
-- ESP sends heartbeat every 5 sec; frontend shows offline if no heartbeat for ~20 sec.

ALTER TABLE greenhouse_devices
  ADD COLUMN last_seen_at TIMESTAMP NULL DEFAULT NULL;
