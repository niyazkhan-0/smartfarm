-- Optional: seed a few crop profiles for dropdown testing.
-- Run after crop_profiles table exists. Uses UUIDs for crop_profile_id.
--
-- Moisture ranges match sensor: fully submerged in water ≈ 1000–1100,
-- fully wet mud ≈ 1300–1450. Target = moist but not waterlogged (below ~1000).

INSERT IGNORE INTO crop_profiles (
  crop_profile_id, crop_name, crop_category,
  min_temperature, max_temperature, min_humidity, max_humidity,
  min_moisture, max_moisture, description, image_url, reference_url, created_by
) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Tomato', 'Vegetable', 18.00, 28.00, 60.00, 80.00, 400, 900, 'Common tomato', NULL, NULL, NULL),
  ('11111111-1111-1111-1111-111111111102', 'Basil', 'Herb', 15.00, 28.00, 40.00, 70.00, 350, 850, 'Sweet basil', NULL, NULL, NULL),
  ('11111111-1111-1111-1111-111111111103', 'Lettuce', 'Vegetable', 10.00, 24.00, 50.00, 75.00, 450, 950, 'Leaf lettuce', NULL, NULL, NULL),
  ('11111111-1111-1111-1111-111111111104', 'Strawberry', 'Fruit', 15.00, 26.00, 60.00, 85.00, 400, 900, 'Strawberry', NULL, NULL, NULL);
