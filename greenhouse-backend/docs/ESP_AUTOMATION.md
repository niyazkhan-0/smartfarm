# ESP automation (MQTT)

When a user links a crop to a device, the backend publishes automation config to the ESP so it can run fan, window, and pump based on sensor readings.

## Topics

- **Subscribe (ESP):** `smartfarm/{device_uid}/automated` – receive automation config from backend.
- **Publish (ESP):** `smartfarm/{device_uid}/automated/confirm` – after applying the config, publish payload `true` or `received` so the backend can confirm the crop was added on the device. The app only shows "Crop added" once this is received (or times out with "Crop failed to get added").
- `device_uid` = the same UID used for motor commands and sensor topics (e.g. ESP chip id).

## Payload (JSON)

```json
{
  "max_temperature": 32,
  "max_moisture": 2000,
  "temp_off_offset": 3,
  "pump_duration_sec": 12
}
```

- **max_temperature** (default 32): If current temp exceeds this, turn fan and window ON. Keep them on until temp ≤ max_temperature − temp_off_offset (e.g. until 29°C when max is 32).
- **max_moisture** (default 2000): Sensor convention: *higher reading = drier soil*. If current moisture (sensor value) exceeds max_moisture, soil is too dry → turn pump ON for pump_duration_sec (e.g. 12 seconds).
- **temp_off_offset** (default 3): Turn fan/window OFF when temp ≤ max_temperature − temp_off_offset.
- **pump_duration_sec** (default 12): How long to run the pump when soil is too dry.

## Automation logic (ESP)

1. **Temperature:**  
   If `current_temp > max_temperature` → set fan ON, window OPEN.  
   When `current_temp ≤ max_temperature - temp_off_offset` → set fan OFF, window CLOSED.

2. **Moisture:**  
   If `current_moisture > max_moisture` → run pump for `pump_duration_sec` seconds (then turn off).

## Manual control (dashboard)

The dashboard also controls fan, window, and pump via `smartfarm/{device_uid}/motor/command` (e.g. `fan:on`, `pump:on`). The ESP should combine automation and manual commands so that:

- Manual commands from the dashboard take effect immediately.
- Automation can run in parallel (e.g. automation turns fan on; user can turn it off from dashboard, or automation turns it off when temp is low enough).

Implement on the ESP so that manual and automated control work together (e.g. automation sets targets; manual commands override until the next automation decision, or use a single source of truth for each output).
