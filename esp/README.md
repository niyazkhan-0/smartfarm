# Greenhouse ESP32 firmware

## What it does

1. **First boot (no WiFi saved):** ESP starts its own WiFi AP (e.g. `Greenhouse_A1B2C3`). Connect to it, open `http://192.168.4.1`.
2. **Web page shows:** Device ID and a form to enter WiFi SSID, password, and optional backend URL.
3. **After saving:** ESP keeps the AP on, connects to your WiFi in the background, then sends a **POST** request with the device ID to your backend.
4. **Next boots:** If saved WiFi is available, ESP connects and sends the registration POST again (backend can treat as idempotent).

## Build & upload

- **Arduino IDE:** Install “ESP32 by Espressif” from Board Manager. Open `greenhouse_esp32/greenhouse_esp32.ino`, select your ESP32 board and port, then Upload.
- **PlatformIO:** Create a project for “esp32dev” and replace `src/main.cpp` with the logic from the `.ino` (or add the `.ino` as a source).

## Configuration (in code)

- `AP_PASSWORD` – default AP password (min 8 characters).
- `DEFAULT_BACKEND_URL` – URL used for registration if the user leaves “Backend URL” empty on the web form.

## Backend (your server)

- **Endpoint:** e.g. `POST /api/register_devices` (or whatever URL you set).
- **Body (JSON):** `{ "device_id": "A1B2C3D4E5F6" }`  
  Store `device_id` in your `register_devices` table.

## Device ID

- Derived from the ESP32 MAC address (12 hex chars). Shown on the web page and sent in the POST body.
