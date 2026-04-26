/**
 * MQTT service for HiveMQ Cloud.
 * - Motor commands: smartfarm/{device_uid}/motor/command
 * - Sensor readings (subscribe): smartfarm/{device_uid}/temperature, /humidity, /moisture
 * - Device state (subscribe): smartfarm/{device_uid}/state/fan, state/window, state/pump ("on" | "off")
 */

import mqtt, { MqttClient } from "mqtt";

const BROKER_URL =
  process.env.NEXT_PUBLIC_MQTT_BROKER_URL ||
  "wss://cc16e50fcbcc48a8a6c7acc3e42f0300.s1.eu.hivemq.cloud:8884/mqtt";
const USERNAME = process.env.NEXT_PUBLIC_MQTT_USERNAME || "niyazkhan";
const PASSWORD = process.env.NEXT_PUBLIC_MQTT_PASSWORD || "";

export type MotorCommand =
  | "fan:on"
  | "fan:off"
  | "pump:on"
  | "pump:off"
  | "window:on"
  | "window:off";

export interface LiveReadings {
  temperature: number | null;
  humidity: number | null;
  moisture: number | null;
  updatedAt: number;
}

let client: MqttClient | null = null;
let connectPromise: Promise<MqttClient> | null = null;

function getMotorTopic(deviceUid: string): string {
  return `smartfarm/${deviceUid}/motor/command`;
}

function getReadingsTopics(deviceUid: string): string[] {
  return [
    `smartfarm/${deviceUid}/temperature`,
    `smartfarm/${deviceUid}/humidity`,
    `smartfarm/${deviceUid}/moisture`,
  ];
}

function getStateTopics(deviceUid: string): string[] {
  return [
    `smartfarm/${deviceUid}/state/fan`,
    `smartfarm/${deviceUid}/state/window`,
    `smartfarm/${deviceUid}/state/pump`,
  ];
}

export interface DeviceState {
  fan: "on" | "off" | null;
  window: "on" | "off" | null;
  pump: "on" | "off" | null;
}

type DeviceStateCallback = (state: Partial<DeviceState>) => void;

const stateSubs: Map<string, { state: DeviceState; callback: DeviceStateCallback; unsub: () => void }> = new Map();

/**
 * Get or create a shared MQTT client (browser WebSocket). Connects with TLS and credentials.
 */
export function getMqttClient(): Promise<MqttClient> {
  if (client?.connected) {
    return Promise.resolve(client);
  }
  if (connectPromise) {
    return connectPromise;
  }
  connectPromise = new Promise((resolve, reject) => {
    const c = mqtt.connect(BROKER_URL, {
      username: USERNAME,
      password: PASSWORD,
      protocol: "wss",
      port: 8884,
      clientId: `smartfarm-web-${Math.random().toString(16).slice(2, 10)}`,
      clean: true,
      reconnectPeriod: 5000,
      connectTimeout: 10000,
    });
    c.on("connect", () => {
      client = c;
      resolve(c);
    });
    c.on("error", (err) => {
      if (!client) reject(err);
    });
  });
  return connectPromise;
}

/**
 * Publish a motor command to the given device. Uses device_uid in topic.
 */
export async function publishMotorCommand(
  deviceUid: string,
  command: MotorCommand
): Promise<void> {
  const c = await getMqttClient();
  const topic = getMotorTopic(deviceUid);
  return new Promise((resolve, reject) => {
    c.publish(topic, command, { qos: 1 }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

type ReadingsCallback = (readings: Partial<LiveReadings>) => void;

const readingsSubs: Map<string, { callback: ReadingsCallback; unsub: () => void }> = new Map();

/**
 * Subscribe to live sensor readings for a device. Topics: smartfarm/{device_uid}/temperature, /humidity, /moisture.
 * Callback is invoked when any reading is received. Returns an unsubscribe function.
 */
export async function subscribeToReadings(
  deviceUid: string,
  callback: ReadingsCallback
): Promise<() => void> {
  const existing = readingsSubs.get(deviceUid);
  if (existing) {
    existing.callback = callback;
    return existing.unsub;
  }

  const c = await getMqttClient();
  const topics = getReadingsTopics(deviceUid);

  const handler = (topic: string, payload: Buffer) => {
    const raw = payload.toString();
    const value = parseFloat(raw);
    if (Number.isNaN(value)) return;
    const partial: Partial<LiveReadings> = { updatedAt: Date.now() };
    if (topic.endsWith("/temperature")) partial.temperature = value;
    else if (topic.endsWith("/humidity")) partial.humidity = value;
    else if (topic.endsWith("/moisture")) partial.moisture = value;
    callback(partial);
  };

  topics.forEach((t) => c.subscribe(t, { qos: 0 }));
  const messageHandler = (t: string, payload: Buffer) => {
    if (topics.includes(t)) handler(t, payload);
  };
  c.on("message", messageHandler);

  const unsub = () => {
    topics.forEach((t) => c.unsubscribe(t));
    c.off("message", messageHandler);
    readingsSubs.delete(deviceUid);
  };

  readingsSubs.set(deviceUid, { callback, unsub });
  return unsub;
}

/**
 * Unsubscribe from readings for a device (e.g. when switching device).
 */
export function unsubscribeFromReadings(deviceUid: string): void {
  const existing = readingsSubs.get(deviceUid);
  if (existing) {
    existing.unsub();
    readingsSubs.delete(deviceUid);
  }
}

/**
 * Subscribe to fan/window/pump state for a device. Topics: smartfarm/{device_uid}/state/fan, state/window, state/pump.
 * Callback is invoked with partial state when any message is received. Returns an unsubscribe function.
 */
export async function subscribeToDeviceState(
  deviceUid: string,
  callback: DeviceStateCallback
): Promise<() => void> {
  const existing = stateSubs.get(deviceUid);
  if (existing) {
    existing.callback = callback;
    callback(existing.state);
    return existing.unsub;
  }

  const c = await getMqttClient();
  const topics = getStateTopics(deviceUid);
  const state: DeviceState = { fan: null, window: null, pump: null };

  const handler = (topic: string, payload: Buffer) => {
    const raw = payload.toString().trim().toLowerCase();
    const value = raw === "on" || raw === "off" ? raw : null;
    if (value === null) return;
    const partial: Partial<DeviceState> = {};
    if (topic.endsWith("/state/fan")) {
      state.fan = value;
      partial.fan = value;
    } else if (topic.endsWith("/state/window")) {
      state.window = value;
      partial.window = value;
    } else if (topic.endsWith("/state/pump")) {
      state.pump = value;
      partial.pump = value;
    }
    if (Object.keys(partial).length > 0) callback(partial);
  };

  topics.forEach((t) => c.subscribe(t, { qos: 0 }));
  const messageHandler = (t: string, payload: Buffer) => {
    if (topics.includes(t)) handler(t, payload);
  };
  c.on("message", messageHandler);

  const unsub = () => {
    topics.forEach((t) => c.unsubscribe(t));
    c.off("message", messageHandler);
    stateSubs.delete(deviceUid);
  };

  stateSubs.set(deviceUid, { state, callback, unsub });
  return unsub;
}

/**
 * Unsubscribe from device state (e.g. when switching device).
 */
export function unsubscribeFromDeviceState(deviceUid: string): void {
  const existing = stateSubs.get(deviceUid);
  if (existing) {
    existing.unsub();
    stateSubs.delete(deviceUid);
  }
}
