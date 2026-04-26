/**
 * Publish automation config to ESP via MQTT.
 * Topic: smartfarm/{device_uid}/automated
 * Payload: { max_temperature, max_moisture, temp_off_offset, pump_duration_sec }
 * ESP subscribes and uses: if temp > max_temp → fan+window on until temp <= max_temp - temp_off_offset;
 * if moisture > max_moisture (soil too dry) → pump on for pump_duration_sec.
 */

const mqtt = require("mqtt");

const DEFAULT_MAX_TEMP = 35;
const DEFAULT_MAX_MOISTURE = 3400;
const TEMP_OFF_OFFSET = 3;
const PUMP_DURATION_SEC = 12;

let client = null;
let connectPromise = null;

const CONNECT_TIMEOUT_MS = 12000;

function getBrokerUrl() {
  let url = process.env.MQTT_BROKER_URL || process.env.MQTT_URI;
  if (url) {
    url = url.trim();
    // Node MQTT client needs mqtts:// and port 8883 for TLS. If user has wss:// (browser URL), convert for Node.
    if (url.startsWith("wss://")) {
      const host = url.replace(/^wss:\/\//, "").replace(/:\d+.*$/, "").split("/")[0];
      return `mqtts://${host}:8883`;
    }
    return url;
  }
  const host = process.env.MQTT_HOST || "broker.hivemq.com";
  const port = process.env.MQTT_PORT || 8883;
  const protocol = port === 8883 ? "mqtts" : "mqtt";
  return `${protocol}://${host}:${port}`;
}

function getClient() {
  if (client && client.connected) {
    return Promise.resolve(client);
  }
  if (connectPromise) {
    return connectPromise;
  }
  const url = getBrokerUrl();
  const username = process.env.MQTT_USERNAME || "";
  const password = process.env.MQTT_PASSWORD || "";

  console.log("[MQTT automation] Connecting to broker (URL: " + url.replace(/:[^:@]+@/, ":****@") + ")");

  connectPromise = new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      if (client) return;
      connectPromise = null;
      reject(new Error("MQTT connection timeout after " + CONNECT_TIMEOUT_MS / 1000 + "s"));
    }, CONNECT_TIMEOUT_MS);

    const opts = {
      clientId: `smartfarm-backend-${Math.random().toString(16).slice(2, 10)}`,
      clean: true,
      reconnectPeriod: 5000,
      connectTimeout: 10000,
    };
    if (username) opts.username = username;
    if (password) opts.password = password;

    const c = mqtt.connect(url, opts);
    c.on("connect", () => {
      clearTimeout(timeoutId);
      client = c;
      console.log("[MQTT automation] Connected to broker");
      resolve(c);
    });
    c.on("error", (err) => {
      console.error("[MQTT automation] Error:", err.message);
      clearTimeout(timeoutId);
      connectPromise = null;
      if (!client) reject(err);
    });
    c.on("close", () => {
      client = null;
      connectPromise = null;
    });
  });
  return connectPromise;
}

/**
 * Publish automation config to smartfarm/{device_uid}/automated.
 * @param {string} deviceUid - ESP device UID (e.g. from greenhouse_devices.device_uid)
 * @param {object} options - { max_temperature?, max_moisture?, temp_off_offset?, pump_duration_sec? }
 */
async function publishAutomationConfig(deviceUid, options = {}) {
  const max_temperature = Number(options.max_temperature) || DEFAULT_MAX_TEMP;
  const max_moisture = Number(options.max_moisture) || DEFAULT_MAX_MOISTURE;
  const temp_off_offset = Number(options.temp_off_offset) || TEMP_OFF_OFFSET;
  const pump_duration_sec = Number(options.pump_duration_sec) || PUMP_DURATION_SEC;

  const topic = `smartfarm/${deviceUid}/automated`;
  const payload = JSON.stringify({
    max_temperature,
    max_moisture,
    temp_off_offset,
    pump_duration_sec,
  });

  try {
    const c = await getClient();
    console.log("[MQTT automation] Publishing to " + topic);
    return new Promise((resolve, reject) => {
      c.publish(topic, payload, { qos: 1 }, (err) => {
        if (err) {
          console.error("[MQTT automation] Publish error:", err.message);
          reject(err);
        } else {
          console.log("[MQTT automation] Published to " + topic + " ok");
          resolve();
        }
      });
    });
  } catch (err) {
    console.error("[MQTT automation] Publish failed:", err.message);
    throw err;
  }
}

const CONFIRM_TIMEOUT_MS = 15000;
const CONFIRM_ACCEPT = ["true", "received"];

/**
 * Wait for ESP to publish to smartfarm/{deviceUid}/automated/confirm with payload "true" or "received".
 * Resolves when such a message is received; rejects on timeout or subscribe error.
 */
async function waitForAutomationConfirm(deviceUid, timeoutMs = CONFIRM_TIMEOUT_MS) {
  const topic = `smartfarm/${deviceUid}/automated/confirm`;
  const c = await getClient();
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      c.unsubscribe(topic);
      c.removeListener("message", handler);
      reject(new Error("Device did not confirm within " + timeoutMs / 1000 + "s"));
    }, timeoutMs);

    function handler(recvTopic, payload) {
      if (recvTopic !== topic) return;
      const msg = (payload && payload.toString ? payload.toString() : "").trim().toLowerCase();
      if (CONFIRM_ACCEPT.includes(msg)) {
        clearTimeout(timeoutId);
        c.unsubscribe(topic);
        c.removeListener("message", handler);
        console.log("[MQTT automation] Received confirm from device:", deviceUid);
        resolve();
      }
    }

    c.subscribe(topic, { qos: 1 }, (err) => {
      if (err) {
        clearTimeout(timeoutId);
        reject(err);
        return;
      }
      c.on("message", handler);
    });
  });
}

module.exports = {
  publishAutomationConfig,
  waitForAutomationConfirm,
  DEFAULT_MAX_TEMP,
  DEFAULT_MAX_MOISTURE,
  TEMP_OFF_OFFSET,
  PUMP_DURATION_SEC,
};
