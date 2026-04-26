/*
 * ESP32 Greenhouse - Setup + backend registration + MQTT motor control + automation
 * - Every reset: AP + web server (WiFi setup). User enters SSID/password.
 * - When WiFi connected: POST device_id to backend once; connect to HiveMQ and subscribe to motor commands
 *   and to smartfarm/{device_id}/automated for crop-based automation thresholds.
 * - Fan via relay (G25), Pump via relay (G26). Servo (window) on G32.
 * - Automation: when user adds a crop in dashboard, backend publishes to smartfarm/{device_id}/automated
 *   (JSON: max_temperature, max_moisture, temp_off_offset, pump_duration_sec). ESP must publish to
 *   smartfarm/{device_id}/automated/confirm with payload "true" or "received" so the app can show "Crop added".
 *   If current temp > max_temp → fan + window ON until temp <= max_temp - offset.
 *   If current moisture > max_moisture (soil too dry) → pump ON for pump_duration_sec, then cooldown.
 *
 * Required libraries (install via Arduino Library Manager):
 *   - PubSubClient by Nick O'Leary (MQTT)
 *   - DHT sensor library by Adafruit (for DHT22 temp/humidity)
 * Servo is built-in with the ESP32 board package.
 */

#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <Servo.h>
#include <DHT.h>

// ---------- CONSTANTS ----------
#define SOIL_PIN 34
#define DHT_PIN 4
#define DHT_TYPE DHT22

// Relay: G26→IN1 (fan), G25→IN2 (pump). COM-NO: HIGH=on, LOW=off.
#define PUMP_PIN 26  // IN1 – exhaust fan relay
#define FAN_PIN 25   // IN2 – water pump relay
// Servo (window) – direct to G32, NOT through relay (avoids relay malfunction when servo moves)
#define SERVO_PIN 32

// HiveMQ Cloud (TLS port 8883)
#define MQTT_BROKER "cc16e50fcbcc48a8a6c7acc3e42f0300.s1.eu.hivemq.cloud"
#define MQTT_PORT 8883
#define MQTT_USER "niyazkhan"
#define MQTT_PASS "#Niyazkhan8275097876"

// Backend (set your server IP/host). Heartbeat every 5 sec; write-readings every 1 min.
#define BACKEND_BASE "http://192.168.0.164:5000"
#define DEFAULT_BACKEND_URL BACKEND_BASE "/api/register_devices"
#define HEARTBEAT_URL BACKEND_BASE "/api/heartbeat"
#define WRITE_READINGS_URL BACKEND_BASE "/api/write-readings"
#define CONFIG_URL BACKEND_BASE "/api/device-config/"
#define HEARTBEAT_INTERVAL_MS 5000
#define WRITE_READINGS_INTERVAL_MS 60000  // 1 minute (backend)
#define MQTT_READINGS_INTERVAL_MS 15000   // 15 sec – publish to MQTT so dashboard updates in real time

// ---------- OBJECTS ----------
WebServer server(80);
Preferences prefs;
WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);
Servo windowServo;
DHT dht(DHT_PIN, DHT_TYPE);

// ---------- GLOBALS ----------
String device_id;
bool registrationSent = false;            // send POST to backend once after connect
bool configFetched = false;               // fetch crop config once after connect
unsigned long wifiAttemptStart = 0;       // when we started connecting from form (0 = not in progress)
unsigned long lastHeartbeatTime = 0;      // last time we sent heartbeat (0 = not yet)
unsigned long lastWriteReadingsTime = 0;  // last time we sent sensor readings to backend
unsigned long lastMqttReadingsTime = 0;   // last time we read sensors for MQTT check
bool wifiConnectFailed = false;

// Last values published to MQTT – only publish again when something changes (avoids spam)
float lastMqttTemp = 0;
float lastMqttHum = 0;
int lastMqttMoisture = -1;
bool lastMqttValid = false;         // false = never published yet, so next publish is allowed
#define MQTT_TEMP_THRESHOLD 0.2f    // °C – ignore tiny jitter
#define MQTT_HUM_THRESHOLD 1.0f     // % – ignore tiny jitter
#define MQTT_MOISTURE_THRESHOLD 10  // raw ADC – ignore tiny jitter
#define WIFI_TIMEOUT_MS 20000       // show "failed" in browser after 20 sec

// Automation (from smartfarm/{device_id}/automated). Defaults: 35°C, 3400 moisture.
float autoMaxTemp = 35.0f;
int autoMaxMois = 3400;
int autoTempOffOffset = 3;
int autoPumpDurationSec = 12;
bool automationEnabled = false;   // true after first config received from backend
unsigned long pumpOnAt = 0;       // millis() when pump was turned on by automation (0 = not running)
unsigned long lastPumpOffAt = 0;  // cooldown: don't trigger pump again for 60s after it goes off
#define PUMP_COOLDOWN_MS 30000    // 30 sec between pump runs
bool automationFanOn = false;     // true if fan was turned on by automation (so we can turn off when temp drops)
bool automationWindowOn = false;  // same for window

// Servo: open = 90°, close = rest/original (0°). Change if your servo rest position differs.
#define SERVO_OPEN 90   // Open window
#define SERVO_CLOSED 0  // Close window (rest position)

// ---------- DEVICE ID ----------
String getDeviceID() {
  uint64_t chipid = ESP.getEfuseMac();
  char id[18];
  sprintf(id, "%04X%08X", (uint16_t)(chipid >> 32), (uint32_t)chipid);
  return String(id);
}

// Parse a number from JSON string after key. E.g. find "\"max_temperature\":" then read number.
float parseJsonFloat(String& s, const char* key) {
  String search = String("\"") + key + "\":";
  int i = s.indexOf(search);
  if (i < 0) return 0.0f;
  i += search.length();
  int j = i;
  while (j < (int)s.length() && (isdigit(s.charAt(j)) || s.charAt(j) == '.' || s.charAt(j) == '-')) j++;
  return s.substring(i, j).toFloat();
}
int parseJsonInt(String& s, const char* key) {
  String search = String("\"") + key + "\":";
  int i = s.indexOf(search);
  if (i < 0) return 0;
  i += search.length();
  int j = i;
  while (j < (int)s.length() && (isdigit(s.charAt(j)) || s.charAt(j) == '-')) j++;
  return s.substring(i, j).toInt();
}

// Publish fan/window/pump state so dashboard can show live on/off. Topics: smartfarm/{device_id}/state/fan, state/window, state/pump
void publishState(const char* key, const char* value) {
  if (!mqttClient.connected()) return;
  String topic = "smartfarm/" + device_id + "/state/" + String(key);
  mqttClient.publish(topic.c_str(), value, false);
}

// ---------- MQTT ----------
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String topicStr = String(topic);
  String payloadStr;
  for (unsigned int i = 0; i < length && i < 256; i++) {
    payloadStr += (char)payload[i];
  }

  // Automation config from backend when user adds a crop
  if (topicStr.endsWith("/automated")) {
    autoMaxTemp = parseJsonFloat(payloadStr, "max_temperature");
    if (autoMaxTemp <= 0) autoMaxTemp = 35.0f;
    autoMaxMois = parseJsonInt(payloadStr, "max_moisture");
    if (autoMaxMois <= 0) autoMaxMois = 3400;
    autoTempOffOffset = parseJsonInt(payloadStr, "temp_off_offset");
    if (autoTempOffOffset <= 0) autoTempOffOffset = 3;
    autoPumpDurationSec = parseJsonInt(payloadStr, "pump_duration_sec");
    if (autoPumpDurationSec <= 0) autoPumpDurationSec = 12;
    automationEnabled = true;
    Serial.println("[AUTO] Config: maxTemp=" + String(autoMaxTemp, 1) + " maxMois=" + String(autoMaxMois) + " offOffset=" + String(autoTempOffOffset) + " pumpSec=" + String(autoPumpDurationSec));

    // Apply new config immediately: turn off fan/window/pump so they re-evaluate against new max values
    // (e.g. remove crop → defaults: fan was on for old crop, now turn off; will turn on again only if temp > new max)
    if (automationFanOn) {
      digitalWrite(FAN_PIN, HIGH);
      automationFanOn = false;
      publishState("fan", "off");
      Serial.println("[AUTO] Fan OFF (config updated)");
    }
    if (automationWindowOn) {
      windowServo.write(SERVO_CLOSED);
      automationWindowOn = false;
      publishState("window", "off");
      Serial.println("[AUTO] Window OFF (config updated)");
    }
    if (pumpOnAt != 0) {
      digitalWrite(PUMP_PIN, HIGH);
      pumpOnAt = 0;
      lastPumpOffAt = millis();
      publishState("pump", "off");
      Serial.println("[AUTO] Pump OFF (config updated)");
    }

    // Backend waits for this before returning "Crop added" to the app. Payload "true" or "received".
    String confirmTopic = "smartfarm/" + device_id + "/automated/confirm";
    if (mqttClient.publish(confirmTopic.c_str(), "true")) {
      Serial.println("[AUTO] Confirmed to backend (crop added on device)");
    } else {
      Serial.println("[AUTO] WARN: confirm publish failed, app may show crop failed");
    }
    return;
  }

  // Motor commands from dashboard
  String cmd = payloadStr;
  cmd.trim();
  if (cmd == "fan:on") {
    digitalWrite(FAN_PIN, LOW);
    publishState("fan", "on");
    Serial.println("[MQTT] Fan ON");
  } else if (cmd == "fan:off") {
    digitalWrite(FAN_PIN, HIGH);
    automationFanOn = false;
    publishState("fan", "off");
    Serial.println("[MQTT] Fan OFF");
  } else if (cmd == "pump:on") {
    digitalWrite(PUMP_PIN, LOW);
    publishState("pump", "on");
    Serial.println("[MQTT] Pump ON");
  } else if (cmd == "pump:off") {
    digitalWrite(PUMP_PIN, HIGH);
    pumpOnAt = 0;
    publishState("pump", "off");
    Serial.println("[MQTT] Pump OFF");
  } else if (cmd == "window:on") {
    windowServo.write(SERVO_OPEN);
    publishState("window", "on");
    Serial.println("[MQTT] Window OPEN");
  } else if (cmd == "window:off") {
    windowServo.write(SERVO_CLOSED);
    automationWindowOn = false;
    publishState("window", "off");
    Serial.println("[MQTT] Window CLOSED");
  }
}

void mqttConnect() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (mqttClient.connected()) return;

  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);

  String clientId = "esp32-" + device_id;
  if (mqttClient.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)) {
    Serial.println("[MQTT] Connected to broker");
    String motorTopic = "smartfarm/" + device_id + "/motor/command";
    if (mqttClient.subscribe(motorTopic.c_str())) {
      Serial.println("[MQTT] Subscribed: " + motorTopic);
    }
    String autoTopic = "smartfarm/" + device_id + "/automated";
    if (mqttClient.subscribe(autoTopic.c_str())) {
      Serial.println("[MQTT] Subscribed: " + autoTopic);
    }
    // Publish current fan/window/pump state so dashboard shows correct on/off (at boot: all off)
    publishState("fan", "off");
    publishState("window", "off");
    publishState("pump", "off");
  } else {
    Serial.print("[MQTT] Failed, rc=");
    Serial.println(mqttClient.state());
  }
}

// ---------- BACKEND POST ----------
void sendRegistrationPost() {
  HTTPClient http;
  http.begin(DEFAULT_BACKEND_URL);
  http.setTimeout(2500);
  http.setConnectTimeout(2500);
  http.addHeader("Content-Type", "application/json");
  String body = "{\"device_id\":\"" + device_id + "\"}";
  int code = http.POST(body);
  if (code == HTTP_CODE_OK || code == HTTP_CODE_CREATED || (code >= 200 && code < 300)) {
    Serial.println("[REG] CONFIRMED: Device registered with backend (HTTP " + String(code) + ")");
    registrationSent = true;
  } else {
    Serial.println("[REG] FAILED: Backend returned HTTP " + String(code));
  }
  http.end();
}

void fetchDeviceConfig() {
  HTTPClient http;
  String url = String(CONFIG_URL) + device_id;
  http.begin(url);
  http.setTimeout(2500);
  http.setConnectTimeout(2500);
  int code = http.GET();
  if (code == 200 || code == 204 || (code >= 200 && code < 300)) {
    String payloadStr = http.getString();
    autoMaxTemp = parseJsonFloat(payloadStr, "max_temperature");
    if (autoMaxTemp <= 0) autoMaxTemp = 35.0f;
    autoMaxMois = parseJsonInt(payloadStr, "max_moisture");
    if (autoMaxMois <= 0) autoMaxMois = 3400;
    autoTempOffOffset = parseJsonInt(payloadStr, "temp_off_offset");
    if (autoTempOffOffset <= 0) autoTempOffOffset = 3;
    autoPumpDurationSec = parseJsonInt(payloadStr, "pump_duration_sec");
    if (autoPumpDurationSec <= 0) autoPumpDurationSec = 12;
    automationEnabled = true;
    configFetched = true;
    Serial.println("[CONFIG] Fetched from backend: maxTemp=" + String(autoMaxTemp, 1) + " maxMois=" + String(autoMaxMois) + " offOffset=" + String(autoTempOffOffset) + " pumpSec=" + String(autoPumpDurationSec));
  } else {
    Serial.println("[CONFIG] Failed to fetch config HTTP " + String(code));
  }
  http.end();
}

// POST heartbeat so dashboard shows device online. Call every HEARTBEAT_INTERVAL_MS when WiFi up.
// Short timeouts so we don't block MQTT (servo/window commands) for too long.
void sendHeartbeat() {
  HTTPClient http;
  http.begin(HEARTBEAT_URL);
  http.setTimeout(2500);
  http.setConnectTimeout(2500);
  http.addHeader("Content-Type", "application/json");
  String body = "{\"device_uid\":\"" + device_id + "\"}";
  int code = http.POST(body);
  if (code == 204 || code == HTTP_CODE_OK || (code >= 200 && code < 300)) {
    // OK – dashboard will show online
  } else {
    Serial.println("[HB] Heartbeat HTTP " + String(code));
  }
  http.end();
}

// POST sensor readings to backend (hourly logs + daily summary). Call every WRITE_READINGS_INTERVAL_MS when WiFi up.
void sendWriteReadings() {
  float temp = dht.readTemperature();
  float hum = dht.readHumidity();
  int moisture = analogRead(SOIL_PIN);  // 0–4095 on ESP32 ADC

  if (isnan(temp) || isnan(hum)) {
    Serial.println("[READINGS] DHT read failed, skip this cycle");
    return;
  }

  HTTPClient http;
  http.begin(WRITE_READINGS_URL);
  http.setTimeout(2500);
  http.setConnectTimeout(2500);
  http.addHeader("Content-Type", "application/json");
  // device_uid = same as device_id (backend expects device_uid)
  String body = "{\"device_uid\":\"" + device_id + "\",\"temperature\":" + String(temp, 1) + ",\"humidity\":" + String(hum, 1) + ",\"moisture\":" + String(moisture) + "}";
  int code = http.POST(body);
  if (code == 204 || (code >= 200 && code < 300)) {
    Serial.println("[READINGS] Sent temp=" + String(temp, 1) + " hum=" + String(hum, 1) + " moisture=" + String(moisture));
  } else {
    Serial.println("[READINGS] HTTP " + String(code));
  }
  http.end();

  // Publish to MQTT only when a reading has changed (saves traffic, still real-time on change)
  tryPublishReadingsIfChanged(temp, hum, moisture);
}

// Publish only the sensor readings that changed. Topics: smartfarm/{device_uid}/temperature, /humidity, /moisture
void tryPublishReadingsIfChanged(float temp, float hum, int moisture) {
  if (!mqttClient.connected()) return;

  String base = "smartfarm/" + device_id + "/";
  bool anyChanged = false;

  if (!lastMqttValid || fabs(temp - lastMqttTemp) >= MQTT_TEMP_THRESHOLD) {
    mqttClient.publish((base + "temperature").c_str(), String(temp, 1).c_str(), false);
    lastMqttTemp = temp;
    anyChanged = true;
  }
  if (!lastMqttValid || fabs(hum - lastMqttHum) >= MQTT_HUM_THRESHOLD) {
    mqttClient.publish((base + "humidity").c_str(), String(hum, 1).c_str(), false);
    lastMqttHum = hum;
    anyChanged = true;
  }
  if (!lastMqttValid || abs(moisture - lastMqttMoisture) >= MQTT_MOISTURE_THRESHOLD) {
    mqttClient.publish((base + "moisture").c_str(), String(moisture).c_str(), false);
    lastMqttMoisture = moisture;
    anyChanged = true;
  }

  if (anyChanged) lastMqttValid = true;
}

// Run automation: temp → fan+window until temp drops; moisture → pump for N sec.
// Call periodically with current sensor readings (e.g. from loop when we have fresh readings).
void runAutomation(float currentTemp, int currentMoisture) {
  if (!automationEnabled || isnan(currentTemp)) return;

  // Temperature: turn fan + window ON when temp > max; OFF when temp <= max - offset
  if (currentTemp > autoMaxTemp) {
    if (!automationFanOn) {
      digitalWrite(FAN_PIN, LOW);
      publishState("fan", "on");
      automationFanOn = true;
      Serial.println("[AUTO] Fan ON (high temp)");
    }
    if (!automationWindowOn) {
      windowServo.write(SERVO_OPEN);
      publishState("window", "on");
      automationWindowOn = true;
      Serial.println("[AUTO] Window OPEN (high temp)");
    }
  } else if (currentTemp <= autoMaxTemp - (float)autoTempOffOffset) {
    if (automationFanOn) {
      digitalWrite(FAN_PIN, HIGH);
      publishState("fan", "off");
      automationFanOn = false;
      Serial.println("[AUTO] Fan OFF (temp normal)");
    }
    if (automationWindowOn) {
      windowServo.write(SERVO_CLOSED);
      publishState("window", "off");
      automationWindowOn = false;
      Serial.println("[AUTO] Window CLOSED (temp normal)");
    }
  }

  // Moisture: higher reading = drier. If current > max → run pump for pump_duration_sec (then cooldown)
  if (pumpOnAt != 0 && (millis() - pumpOnAt >= (unsigned long)autoPumpDurationSec * 1000)) {
    digitalWrite(PUMP_PIN, HIGH);
    publishState("pump", "off");
    pumpOnAt = 0;
    lastPumpOffAt = millis();
    Serial.println("[AUTO] Pump OFF after " + String(autoPumpDurationSec) + "s");
  } else if (currentMoisture > autoMaxMois && pumpOnAt == 0 && (lastPumpOffAt == 0 || (millis() - lastPumpOffAt > PUMP_COOLDOWN_MS))) {
    pumpOnAt = millis();
    digitalWrite(PUMP_PIN, LOW);
    publishState("pump", "on");
    Serial.println("[AUTO] Pump ON (soil dry)");
  }
}

// ---------- HTML ----------
String htmlPage() {
  return R"rawliteral(
<!DOCTYPE html>
<html>
<head>
  <title>Greenhouse Setup</title>
</head>
<body>
  <h2>ESP32 Greenhouse Setup</h2>
  <p><b>Device ID:</b> )rawliteral"
         + device_id + R"rawliteral(</p>

  <form action="/save" method="POST" autocomplete="off">
    WiFi SSID:<br>
    <input type="text" name="ssid" maxlength="32" autocomplete="off"><br><br>
    WiFi Password:<br>
    <input type="password" name="password" maxlength="63" autocomplete="off"><br><br>
    <input type="submit" value="Connect">
  </form>
</body>
</html>
)rawliteral";
}

// ---------- HANDLERS ----------
void handleRoot() {
  server.send(200, "text/html", htmlPage());
}

// For browser: poll this to get connection + registration status
void handleStatus() {
  String json;
  if (WiFi.status() == WL_CONNECTED) {
    json = "{\"wifi\":\"connected\",\"registered\":" + String(registrationSent ? "true" : "false") + "}";
  } else if (wifiConnectFailed) {
    json = "{\"wifi\":\"failed\"}";
  } else {
    json = "{\"wifi\":\"connecting\"}";
  }
  server.send(200, "application/json", json);
}

// HTML page after submit: polls /status and shows confirmation
String getConnectingPage() {
  return R"rawliteral(
<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>Connecting</title></head>
<body>
  <h2>WiFi connection</h2>
  <p id="msg">Connecting to WiFi...</p>
  <p id="detail"></p>
  <script>
    function check() {
      fetch('/status').then(function(r){ return r.json(); }).then(function(d) {
        var msg = document.getElementById('msg');
        var detail = document.getElementById('detail');
        if (d.wifi === 'connected') {
          msg.innerHTML = '<strong style="color:green;">Connected!</strong>';
          if (d.registered)
            detail.innerHTML = 'Device registered with backend. <a href="/">Back to setup</a>';
          else
            detail.innerHTML = 'Registering device...';
          return;
        }
        if (d.wifi === 'failed') {
          msg.innerHTML = '<strong style="color:red;">Connection failed.</strong> Check SSID and password.';
          detail.innerHTML = '<a href="/">Try again</a>';
          return;
        }
        setTimeout(check, 1500);
      }).catch(function(){ setTimeout(check, 1500); });
    }
    setTimeout(check, 1500);
  </script>
</body></html>
)rawliteral";
}

void handleSave() {
  String ssid = server.arg("ssid");
  String password = server.arg("password");

  // Trim whitespace/newlines (common cause of "invalid password" when it's correct)
  ssid.trim();
  password.trim();

  if (ssid.length() == 0) {
    server.send(200, "text/html", "<h3>Please enter SSID.</h3><a href='/'>Back</a>");
    return;
  }

  prefs.begin("wifi", false);
  prefs.putString("ssid", ssid);
  prefs.putString("password", password);
  prefs.end();

  wifiAttemptStart = millis();
  wifiConnectFailed = false;
  server.send(200, "text/html", getConnectingPage());

  // Connect in place (keep AP + server so user can still use the page)
  WiFi.mode(WIFI_AP_STA);
  WiFi.begin(ssid.c_str(), password.c_str());
  Serial.println("Connecting to: " + ssid + " (SSID len=" + String(ssid.length()) + ", Pass len=" + String(password.length()) + ")");
}

// ---------- SETUP ----------
void setup() {
  // Set relay and servo to rest FIRST (before any delay), so fan/pump stay off at boot
  pinMode(FAN_PIN, OUTPUT);
  pinMode(PUMP_PIN, OUTPUT);
  digitalWrite(FAN_PIN, HIGH);   // OFF
  digitalWrite(PUMP_PIN, HIGH);  // OFF 
  windowServo.attach(SERVO_PIN);
  windowServo.write(SERVO_CLOSED);

  pinMode(SOIL_PIN, INPUT);
  dht.begin();

  Serial.begin(115200);
  delay(1000);

  device_id = getDeviceID();
  Serial.println("Device ID: " + device_id);

  // MQTT TLS: skip certificate verification (use setInsecure for HiveMQ Cloud)
  wifiClient.setInsecure();

  // Every reset: start in WiFi setup mode (AP + web server)
  WiFi.softAP(("Greenhouse_" + device_id).c_str(), "12345678");
  Serial.println("AP Mode Started");
  Serial.print("AP IP: ");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.on("/status", handleStatus);
  server.on("/save", HTTP_POST, handleSave);
  server.begin();
  Serial.println("Web server started. Connect to AP and open http://192.168.4.1");
}

// ---------- LOOP ----------
void loop() {
  server.handleClient();

  // When connected: clear attempt state, send registration once, heartbeat every 5s, maintain MQTT
  if (WiFi.status() == WL_CONNECTED) {
    if (wifiAttemptStart != 0) {
      wifiAttemptStart = 0;
      wifiConnectFailed = false;
      Serial.println("WiFi CONNECTED. IP: " + WiFi.localIP().toString());
    }
    // Process MQTT first so servo/fan/pump commands from frontend are handled immediately
    mqttConnect();
    mqttClient.loop();
    // Run automation every loop (uses last sensor values; pump timer needs frequent checks)
    if (lastMqttValid) {
      runAutomation(lastMqttTemp, lastMqttMoisture);
    }
    if (!registrationSent) {
      sendRegistrationPost();
    }
    if (!configFetched) {
      fetchDeviceConfig();
    }
    if (millis() - lastHeartbeatTime >= HEARTBEAT_INTERVAL_MS) {
      lastHeartbeatTime = millis();
      sendHeartbeat();
    }
    if (millis() - lastWriteReadingsTime >= WRITE_READINGS_INTERVAL_MS) {
      lastWriteReadingsTime = millis();
      sendWriteReadings();
    }
    // Publish readings to MQTT more often (15 s) and run automation
    if (millis() - lastMqttReadingsTime >= MQTT_READINGS_INTERVAL_MS) {
      lastMqttReadingsTime = millis();
      float t = dht.readTemperature();
      float h = dht.readHumidity();
      int m = analogRead(SOIL_PIN);
      if (!isnan(t) && !isnan(h)) {
        tryPublishReadingsIfChanged(t, h, m);
      }
    }
  } else {
    // Connection attempt timeout: show "failed" in browser
    if (wifiAttemptStart > 0 && (millis() - wifiAttemptStart > WIFI_TIMEOUT_MS)) {
      wifiConnectFailed = true;
      wifiAttemptStart = 0;
      Serial.println("WiFi CONNECTION FAILED (timeout). Check SSID and password.");
    }
  }
}
