# Postman API Testing Guide – Greenhouse Backend (ESP32 APIs)

This guide explains how to test the backend APIs that the **greenhouse_esp32.ino** sketch uses, so you can verify the server without the ESP32.

---

## 1. ESP32 → Backend Summary

From **greenhouse_esp32.ino** the ESP32 calls these HTTP endpoints:

| API | When | Purpose |
|-----|------|--------|
| `POST /api/register_devices` | Once after WiFi connects | Register device in `registered_devices` |
| `POST /api/heartbeat` | Every 5 seconds | Mark device online, update `last_seen_at` in `greenhouse_devices` |
| `POST /api/write-readings` | Every 1 minute | Store temperature, humidity, moisture (hourly logs + daily summary) |

**Base URL:** In the .ino it’s set to `http://192.168.0.164:5000`. For Postman, use your backend URL (e.g. `http://localhost:5000` or your machine’s IP and port).

---

## 2. Prerequisites

- Backend running (e.g. `npm start` in `greenhouse-backend`, usually port **5000**).
- Postman installed.

---

## 3. Test 1: Register Device (no auth)

Simulates the ESP32 registering after WiFi connect.

- **Method:** `POST`
- **URL:** `http://localhost:5000/api/register_devices`  
  (or `http://192.168.0.164:5000/api/register_devices` if testing from another machine)

**Headers:**

| Key | Value |
|-----|--------|
| `Content-Type` | `application/json` |

**Body (raw JSON):**

```json
{
  "device_id": "A1B2C3D4E5F67890"
}
```

You can use any string (e.g. your ESP32’s real ID from Serial: `Device ID: XXXXXXXX`). Max 100 chars.

**Expected:**

- **201** – first time (device registered).
- **200** – already registered (idempotent).

Body is empty. If you get **400**, check that `device_id` is a non-empty string.

---

## 4. Test 2: Heartbeat (no auth)

Simulates the ESP32 sending “I’m online” every 5 seconds.

**Important:** The heartbeat endpoint updates **`greenhouse_devices`**, not `registered_devices`. So the device must be **linked to a user** (see Test 4) before heartbeat returns success. If the device is only registered (Test 1) and not yet in `greenhouse_devices`, you’ll get **404**.

- **Method:** `POST`
- **URL:** `http://localhost:5000/api/heartbeat`

**Headers:**

| Key | Value |
|-----|--------|
| `Content-Type` | `application/json` |

**Body (raw JSON):**

```json
{
  "device_uid": "A1B2C3D4E5F67890"
}
```

Use the **same** value you used for `device_id` in register_devices (backend treats it as `device_uid`).

**Expected:**

- **204** – OK (device found in `greenhouse_devices`, `last_seen_at` updated).
- **404** – Device not in `greenhouse_devices` (register first, then link via Test 4).
- **400** – Missing or invalid `device_uid`.

---

## 5. Test 3: Write Readings (no auth)

Simulates the ESP32 sending sensor data every minute.

Again, the device must exist in **`greenhouse_devices`** (linked to a user). Otherwise you get **404**.

- **Method:** `POST`
- **URL:** `http://localhost:5000/api/write-readings`

**Headers:**

| Key | Value |
|-----|--------|
| `Content-Type` | `application/json` |

**Body (raw JSON):**

```json
{
  "device_uid": "A1B2C3D4E5F67890",
  "temperature": 25.5,
  "humidity": 62.0,
  "moisture": 1800
}
```

- `temperature` – float (°C).
- `humidity` – float (%).
- `moisture` – number (raw ADC, e.g. 0–4095 on ESP32).

**Expected:**

- **200** or **204** – Readings stored (hourly log / daily summary).
- **404** – Device not in `greenhouse_devices` (link device first).
- **400** – Missing `device_uid`/`device_id` or invalid temperature/humidity/moisture.

---

## 6. Linking Device to a User (so Heartbeat & Write-Readings work)

Heartbeat and write-readings only succeed when the device is in **`greenhouse_devices`**. Flow:

1. **Register device** (Test 1) → device is in `registered_devices`.
2. **Login** (get JWT).
3. **Create greenhouse device** with the same `device_uid` → device is in `greenhouse_devices`.

### 6.1 Login (get token)

- **Method:** `POST`
- **URL:** `http://localhost:5000/api/auth/login`

**Body (raw JSON):**

```json
{
  "email": "your@email.com",
  "password": "yourpassword"
}
```

**Expected:** **200** with JSON like:

```json
{
  "user": { "user_id": "...", "user_name": "...", "email": "...", "role": "user" },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

Copy the **`token`** value.

### 6.2 Create greenhouse device (link ESP to your user)

- **Method:** `POST`
- **URL:** `http://localhost:5000/api/greenhouse-devices`

**Headers:**

| Key | Value |
|-----|--------|
| `Content-Type` | `application/json` |
| `Authorization` | `Bearer <paste_token_here>` |

**Body (raw JSON):**

```json
{
  "device_uid": "A1B2C3D4E5F67890",
  "device_name": "My Greenhouse ESP32"
}
```

Use the **same** `device_uid` you used in register_devices and will use in heartbeat/write-readings.

**Expected:** **201** with the created device object. After this, **heartbeat** and **write-readings** with that `device_uid` will return 204/200.

---

## 7. Suggested Postman Order

1. **POST** `/api/register_devices` with `{"device_id": "A1B2C3D4E5F67890"}` → 201/200.
2. **POST** `/api/auth/login` with your email/password → copy `token`.
3. **POST** `/api/greenhouse-devices` with `Authorization: Bearer <token>` and body `{"device_uid": "A1B2C3D4E5F67890", "device_name": "Test Greenhouse"}` → 201.
4. **POST** `/api/heartbeat` with `{"device_uid": "A1B2C3D4E5F67890"}` → 204.
5. **POST** `/api/write-readings` with `{"device_uid": "A1B2C3D4E5F67890", "temperature": 25.5, "humidity": 60, "moisture": 2000}` → 200/204.

---

## 8. Quick Reference – ESP32 APIs

| Endpoint | Method | Auth | Body |
|----------|--------|------|------|
| `/api/register_devices` | POST | No | `{ "device_id": "..." }` |
| `/api/heartbeat` | POST | No | `{ "device_uid": "..." }` |
| `/api/write-readings` | POST | No | `{ "device_uid": "...", "temperature": number, "humidity": number, "moisture": number }` |

Replace `localhost` with your server host (e.g. `192.168.0.164`) if you’re not running Postman on the same machine as the backend.
