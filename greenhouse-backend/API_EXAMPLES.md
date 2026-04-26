# Readings API – example requests

- **POST /api/write-readings** – ESP or client sends current sensor data (no auth).
- **GET /api/hourly-reading** – Last 24 hours of hourly logs (auth required).
- **GET /api/daily-readings** – Daily summary for last N days (auth required).

Replace `BASE_URL` (e.g. `http://localhost:5000` or `http://192.168.0.164:5000`), `YOUR_DEVICE_UID`, `YOUR_DEVICE_ID` (UUID from dashboard), and `YOUR_JWT` with real values.

---

## 1. POST /api/write-readings (no auth)

**Use:** ESP or any client posts current temperature, humidity, moisture. Body must include **either** `device_id` (UUID from greenhouse_devices) **or** `device_uid` (ESP chip id). Prefer `device_id` when you have it (e.g. frontend) so it matches hourly logs; ESP typically sends `device_uid`.

**Example with device_uid (ESP):**

```json
{
  "device_uid": "C0B2E1077000",
  "temperature": 28.5,
  "humidity": 62,
  "moisture": 480
}
```

**Example with device_id (UUID):**

```json
{
  "device_id": "8b6937c8-8aea-4924-8b4d-2c6dd34c16ca",
  "temperature": 28.5,
  "humidity": 62,
  "moisture": 480
}
```

**cURL (device_uid):**

```bash
curl -X POST "http://localhost:5000/api/write-readings" \
  -H "Content-Type: application/json" \
  -d "{\"device_uid\":\"C0B2E1077000\",\"temperature\":28.5,\"humidity\":62,\"moisture\":480}"
```

**Success:** `204 No Content`

**Errors:**  
- `404` – Device not linked: `{ "error": "Device not found. Link this device from the dashboard first." }`  
- `400` – Missing identifier: `{ "error": "device_id or device_uid is required." }` or invalid numbers

---

## 2. GET /api/hourly-reading (auth required)

**Use:** Fetch last 24 hours of hourly logs (exactly 24 slots; missing hours = zero readings).  
Query: **device_id** (required) – Device UUID from dashboard.

**Example request:**

```http
GET /api/hourly-reading?device_id=YOUR_DEVICE_ID HTTP/1.1
Host: localhost:5000
Authorization: Bearer YOUR_JWT
```

**cURL:**

```bash
curl -H "Authorization: Bearer YOUR_JWT" \
  "http://localhost:5000/api/hourly-reading?device_id=YOUR_DEVICE_ID"
```

**Example response (200):** array of 24 hourly entries:

```json
[
  {
    "log_id": 1,
    "device_id": "abc-123-uuid",
    "log_date": "2026-02-20",
    "log_hour": 0,
    "avg_temperature": "26.50",
    "avg_humidity": "65.00",
    "avg_moisture": "420.00",
    "created_at": "2026-02-20T00:15:00.000Z"
  }
]
```

---

## 3. GET /api/daily-readings (auth required)

**Use:** Fetch exactly **7 days** of daily summary (last 7 calendar days). Missing days are returned with 0 for temp/humidity and **4095** for moisture; each row includes **log_day** (0=Sunday .. 6=Saturday).  
Query: **device_id** (required).

**Example request:**

```http
GET /api/daily-readings?device_id=YOUR_DEVICE_ID HTTP/1.1
Host: localhost:5000
Authorization: Bearer YOUR_JWT
```

**cURL:**

```bash
curl -H "Authorization: Bearer YOUR_JWT" \
  "http://localhost:5000/api/daily-readings?device_id=YOUR_DEVICE_ID"
```

**Example response (200):** array of exactly 7 daily summary rows (missing days filled):

```json
[
  {
    "summary_id": 1,
    "device_id": "abc-123-uuid",
    "summary_date": "2026-02-15",
    "log_day": 6,
    "min_temperature": "22.00",
    "max_temperature": "30.50",
    "avg_temperature": "26.20",
    "min_humidity": "55.00",
    "max_humidity": "78.00",
    "avg_humidity": "65.00",
    "min_moisture": "380.00",
    "max_moisture": "520.00",
    "avg_moisture": "450.00",
    "created_at": "2026-02-16T00:05:00.000Z"
  },
  {
    "summary_id": null,
    "device_id": "abc-123-uuid",
    "summary_date": "2026-02-16",
    "log_day": 0,
    "min_temperature": 0,
    "max_temperature": 0,
    "avg_temperature": 0,
    "min_humidity": 0,
    "max_humidity": 0,
    "avg_humidity": 0,
    "min_moisture": 4095,
    "max_moisture": 4095,
    "avg_moisture": 4095,
    "created_at": null
  }
]
```

---

# Crop profiles & device–crop linking

- **GET /api/crop-profiles** – List all crop profiles (auth required).
- **GET /api/crop-profiles/:cropProfileId** – Get one profile for confirmation (auth required).
- **POST /api/crop-profiles** – Create custom crop profile with optional image_url (auth required).
- **GET /api/devices/:deviceId/crop-profiles** – Crops linked to device (auth required).
- **POST /api/devices/:deviceId/crop-profiles** – Link device to crop: existing profile or custom (auth required).
- **POST /api/upload/image** – Upload image to Cloudinary; returns `{ url }` for use in `crop_profiles.image_url` (auth required).

Use `YOUR_JWT` and `YOUR_DEVICE_ID` (UUID from greenhouse_devices). Set `CLOUDINARY_URL` in `.env` for image uploads.

---

## 4. GET /api/crop-profiles (auth required)

**Use:** Populate dropdown when user chooses "Add crop to greenhouse" (list of available crops).

**cURL:**

```bash
curl -H "Authorization: Bearer YOUR_JWT" "http://localhost:5000/api/crop-profiles"
```

**Example response (200):** array of crop profiles:

```json
[
  {
    "crop_profile_id": "uuid",
    "crop_name": "Tomato",
    "crop_category": "Vegetable",
    "min_temperature": "18.00",
    "max_temperature": "28.00",
    "min_humidity": "60.00",
    "max_humidity": "80.00",
    "min_moisture": 300,
    "max_moisture": 700,
    "description": "Common tomato",
    "image_url": null,
    "reference_url": null,
    "created_at": "2026-02-20T12:00:00.000Z"
  }
]
```

---

## 5. GET /api/crop-profiles/:cropProfileId (auth required)

**Use:** After user selects a crop from dropdown, fetch min/max temp, humidity, moisture for confirmation.

**cURL:**

```bash
curl -H "Authorization: Bearer YOUR_JWT" "http://localhost:5000/api/crop-profiles/CROP_PROFILE_UUID"
```

**Example response (200):** single crop profile (same shape as one element in list above).

**Errors:** `404` – Crop profile not found.

---

## 6. POST /api/crop-profiles (auth required)

**Use:** Create a user-defined crop profile (optional image_url). Then use its `crop_profile_id` when linking to a device.

**Body:**

```json
{
  "crop_name": "My Basil",
  "crop_category": "Herb",
  "min_temperature": 15,
  "max_temperature": 28,
  "min_humidity": 40,
  "max_humidity": 70,
  "min_moisture": 350,
  "max_moisture": 600,
  "description": "Indoor basil",
  "image_url": "https://example.com/basil.jpg",
  "reference_url": null
}
```

**cURL:**

```bash
curl -X POST "http://localhost:5000/api/crop-profiles" \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d "{\"crop_name\":\"My Basil\",\"min_temperature\":15,\"max_temperature\":28,\"min_humidity\":40,\"max_humidity\":70,\"min_moisture\":350,\"max_moisture\":600}"
```

**Success:** `201` with created crop profile object (includes `crop_profile_id`).

**Errors:** `400` – validation (e.g. min > max, missing crop_name).

---

## 6b. POST /api/upload/image (auth required)

**Use:** Upload a crop image to Cloudinary. Use the returned `url` as `image_url` when creating a crop profile or custom crop. Images are stored in folder `smartfarm/crop-images`. Max size 5MB; allowed types: JPEG, PNG, GIF, WebP.

**Body:** `multipart/form-data` with field name **`image`** (file).

**cURL:**

```bash
curl -X POST "http://localhost:5000/api/upload/image" \
  -H "Authorization: Bearer YOUR_JWT" \
  -F "image=@/path/to/your/crop-photo.jpg"
```

**Success (201):**

```json
{
  "url": "https://res.cloudinary.com/YOUR_CLOUD/image/upload/.../smartfarm/crop-images/xyz.jpg"
}
```

**Errors:** `400` – no file, wrong type, or file too large. `503` – Cloudinary not configured (set `CLOUDINARY_URL` in `.env`).

---

## 7. GET /api/devices/:deviceId/crop-profiles (auth required)

**Use:** Check if device has linked crops; if yes, show crop profile data. Device must belong to the authenticated user.

**Query:** `active_only` – default `true` (only active link); `false` for full history.

**cURL:**

```bash
curl -H "Authorization: Bearer YOUR_JWT" "http://localhost:5000/api/devices/YOUR_DEVICE_ID/crop-profiles"
```

**Example response (200):** array (empty if no crops linked):

```json
[
  {
    "id": "link-uuid",
    "device_id": "device-uuid",
    "crop_profile_id": "crop-uuid",
    "planted_at": "2026-02-01",
    "harvest_expected_at": "2026-05-15",
    "is_active": 1,
    "created_at": "2026-02-20T12:00:00.000Z",
    "crop_name": "Tomato",
    "crop_category": "Vegetable",
    "min_temperature": "18.00",
    "max_temperature": "28.00",
    "min_humidity": "60.00",
    "max_humidity": "80.00",
    "min_moisture": 300,
    "max_moisture": 700,
    "description": "Common tomato",
    "image_url": null,
    "reference_url": null
  }
]
```

**Errors:** `404` – Device not found (or not owned by user).

---

## 8. POST /api/devices/:deviceId/crop-profiles (auth required)

**Use:** Link device to a crop (existing profile or custom). Any previous active link for this device is set inactive; new link is active.

**Option A – existing crop profile:**  
Body: `crop_profile_id`, `planted_at`, optional `harvest_expected_at`.

```json
{
  "crop_profile_id": "existing-crop-profile-uuid",
  "planted_at": "2026-02-20",
  "harvest_expected_at": "2026-06-01"
}
```

**Option B – custom crop (create and link):**  
Body: `crop_profile` object (same as POST /api/crop-profiles), plus `planted_at`, optional `harvest_expected_at`. Use `image_url` for user-defined crop image.

```json
{
  "crop_profile": {
    "crop_name": "Custom Basil",
    "crop_category": "Herb",
    "min_temperature": 15,
    "max_temperature": 28,
    "min_humidity": 40,
    "max_humidity": 70,
    "min_moisture": 350,
    "max_moisture": 600,
    "description": "My basil",
    "image_url": "https://example.com/my-basil.jpg"
  },
  "planted_at": "2026-02-20",
  "harvest_expected_at": "2026-05-20"
}
```

**cURL (existing profile):**

```bash
curl -X POST "http://localhost:5000/api/devices/YOUR_DEVICE_ID/crop-profiles" \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d "{\"crop_profile_id\":\"CROP_UUID\",\"planted_at\":\"2026-02-20\",\"harvest_expected_at\":\"2026-06-01\"}"
```

**Success:** `201` with the new device_crop_profile row plus joined crop profile fields (id, device_id, crop_profile_id, planted_at, harvest_expected_at, is_active, crop_name, min/max temp/humidity/moisture, etc.).

**Errors:** `400` – missing planted_at or invalid date; missing crop_profile_id and crop_profile; or invalid min/max. `404` – device or crop profile not found.
