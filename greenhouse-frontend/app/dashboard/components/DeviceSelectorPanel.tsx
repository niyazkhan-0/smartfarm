"use client";

import { useState, useRef, useEffect } from "react";
import type { GreenhouseDevice } from "../../../services/deviceService";
import * as mqttService from "../../../services/mqttService";

export type DeviceStatus = "online" | "offline" | "warning";

interface DeviceSelectorPanelProps {
  devices: GreenhouseDevice[];
  selectedDeviceId: string | null;
  onSelectDevice: (deviceId: string) => void;
  onAddDevice: () => void;
  /** Called when the current device is deleted. Receives device_id. May be async. */
  onDeleteDevice?: (deviceId: string) => void | Promise<void>;
  /** Placeholder: will be driven by MQTT later. Map device_id -> status. */
  deviceStatus?: Record<string, DeviceStatus>;
  /** Called when a motor command is sent (success or error) for toast. */
  onCommandResult?: (success: boolean, message: string) => void;
}

function DeviceIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className ?? "w-10 h-10 text-gray-400"}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"
      />
    </svg>
  );
}

function StatusDot({ status }: { status: DeviceStatus }) {
  const colors =
    status === "online"
      ? "bg-emerald-500"
      : status === "warning"
        ? "bg-amber-500"
        : "bg-red-500";
  return <span className={`inline-block w-2 h-2 rounded-full ${colors}`} aria-hidden />;
}

function statusLabel(status: DeviceStatus): string {
  return status === "online" ? "Online" : status === "warning" ? "Warning" : "Offline";
}

/** Line on top of a button pair: green = on, red = off (default when unknown). */
function StateLine({ state }: { state: "on" | "off" | null }) {
  const isOn = state === "on";
  return (
    <div
      className={`h-1.5 w-full rounded-full transition-colors ${
        isOn ? "bg-emerald-500" : "bg-red-400"
      }`}
      title={isOn ? "On" : "Off"}
      aria-label={isOn ? "On" : "Off"}
      role="status"
    />
  );
}

export default function DeviceSelectorPanel({
  devices,
  selectedDeviceId,
  onSelectDevice,
  onAddDevice,
  onDeleteDevice,
  deviceStatus = {},
  onCommandResult,
}: DeviceSelectorPanelProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [sendingCommand, setSendingCommand] = useState<string | null>(null);
  const [deletingDeviceId, setDeletingDeviceId] = useState<string | null>(null);
  /** Last commanded state for each control (on/off) so user can see which is "active" */
  const [fanState, setFanState] = useState<"on" | "off" | null>(null);
  const [windowState, setWindowState] = useState<"on" | "off" | null>(null);
  const [pumpState, setPumpState] = useState<"on" | "off" | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const selectedDevice = selectedDeviceId
    ? devices.find((d) => d.device_id === selectedDeviceId)
    : null;
  const deviceUid = selectedDevice?.device_uid ?? null;

  const sendCommand = async (command: mqttService.MotorCommand, label: string) => {
    if (!deviceUid) return;
    setSendingCommand(command);
    try {
      await mqttService.publishMotorCommand(deviceUid, command);
      onCommandResult?.(true, `${label} command sent`);
    } catch (err) {
      onCommandResult?.(false, err instanceof Error ? err.message : "Command failed");
    } finally {
      setSendingCommand(null);
    }
  };

  /** Subscribe to fan/window/pump state from ESP (smartfarm/{device_uid}/state/fan, state/window, state/pump) */
  useEffect(() => {
    if (!deviceUid) {
      setFanState(null);
      setWindowState(null);
      setPumpState(null);
      return;
    }
    let unsub: (() => void) | null = null;
    mqttService
      .subscribeToDeviceState(deviceUid, (partial) => {
        if (partial.fan !== undefined) setFanState(partial.fan);
        if (partial.window !== undefined) setWindowState(partial.window);
        if (partial.pump !== undefined) setPumpState(partial.pump);
      })
      .then((fn) => {
        unsub = fn;
      })
      .catch(() => {});
    return () => {
      if (unsub) unsub();
      mqttService.unsubscribeFromDeviceState(deviceUid);
      setFanState(null);
      setWindowState(null);
      setPumpState(null);
    };
  }, [deviceUid]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const effectiveSelected = selectedDevice ?? devices[0] ?? null;
  const status: DeviceStatus = effectiveSelected
    ? deviceStatus[effectiveSelected.device_id] ?? "offline"
    : "offline";

  return (
    <div className="w-full min-w-0 flex flex-col gap-4 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => devices.length > 0 && setDropdownOpen((o) => !o)}
          disabled={devices.length === 0}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-left text-sm font-medium text-gray-700 hover:bg-gray-100 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          <span>Switch ESP Device</span>
          <svg
            className={`w-5 h-5 text-gray-500 transition-transform ${dropdownOpen ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {dropdownOpen && devices.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 py-1 rounded-xl border border-gray-200 bg-white shadow-lg z-10 max-h-60 overflow-auto">
            {devices.map((d) => (
              <button
                key={d.device_id}
                type="button"
                onClick={() => {
                  onSelectDevice(d.device_id);
                  setDropdownOpen(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-emerald-50 transition-colors"
              >
                <DeviceIcon className="w-8 h-8 text-gray-400" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">
                    {d.device_name}
                    {d.location && <span className="text-gray-500 font-normal ml-1">({d.location})</span>}
                  </p>
                  <p className="text-xs text-gray-500 font-mono truncate">{d.device_uid}</p>
                </div>
                <StatusDot status={deviceStatus[d.device_id] ?? "offline"} />
              </button>
            ))}
          </div>
        )}
      </div>

      {effectiveSelected && (
        <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50/50 p-4">
          <div className="flex items-center gap-3">
            <DeviceIcon className="w-10 h-10 text-emerald-600" />
            <button 
              type="button" 
              onClick={() => setShowDetailsModal(true)}
              className="flex-1 min-w-0 text-left hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded p-1"
              title="Click to view details"
            >
              <p className="font-semibold text-gray-900 truncate">
                {effectiveSelected.device_name}
                {effectiveSelected.location && <span className="text-gray-500 font-normal ml-1">({effectiveSelected.location})</span>}
              </p>
              <p className="flex items-center gap-1.5 text-sm mt-0.5">
                <StatusDot status={status} />
                <span
                  className={
                    status === "online"
                      ? "text-emerald-600"
                      : status === "warning"
                        ? "text-amber-600"
                        : "text-red-600"
                  }
                >
                  {statusLabel(status)}
                </span>
              </p>
            </button>
            {onDeleteDevice && (
              <button
                type="button"
                disabled={deletingDeviceId === effectiveSelected.device_id}
                onClick={async () => {
                  if (
                    typeof window !== "undefined" &&
                    !window.confirm(
                      `Remove device "${effectiveSelected.device_name}"? This will delete the device and its stored data.`
                    )
                  )
                    return;
                  const id = effectiveSelected.device_id;
                  setDeletingDeviceId(id);
                  try {
                    await onDeleteDevice(id);
                  } finally {
                    setDeletingDeviceId(null);
                  }
                }}
                className="flex-shrink-0 p-2 rounded-lg text-red-600 hover:bg-red-100 focus:ring-2 focus:ring-red-500 disabled:opacity-50 transition-colors"
                title="Delete device"
                aria-label="Delete device"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 pt-2">
        <div className="flex flex-col gap-1.5">
          <StateLine state={fanState} />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!deviceUid || sendingCommand !== null}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-emerald-50 hover:border-emerald-200 focus:ring-2 focus:ring-emerald-500 disabled:opacity-50 transition-colors"
              onClick={() => sendCommand("fan:on", "Turn on fan")}
            >
              <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-gray-100">
                <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
              Turn on fan
            </button>
            <button
              type="button"
              disabled={!deviceUid || sendingCommand !== null}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-red-50 hover:border-red-200 focus:ring-2 focus:ring-red-500 disabled:opacity-50 transition-colors"
              onClick={() => sendCommand("fan:off", "Turn off fan")}
            >
              <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-gray-100">
                <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
              Turn off fan
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <StateLine state={windowState} />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!deviceUid || sendingCommand !== null}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-emerald-50 hover:border-emerald-200 focus:ring-2 focus:ring-emerald-500 disabled:opacity-50 transition-colors"
              onClick={() => sendCommand("window:on", "Open window")}
            >
              <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-gray-100">
                <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
                </svg>
              </span>
              Open window
            </button>
            <button
              type="button"
              disabled={!deviceUid || sendingCommand !== null}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-red-50 hover:border-red-200 focus:ring-2 focus:ring-red-500 disabled:opacity-50 transition-colors"
              onClick={() => sendCommand("window:off", "Close window")}
            >
              <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-gray-100">
                <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16" />
                </svg>
              </span>
              Close window
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <StateLine state={pumpState} />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!deviceUid || sendingCommand !== null}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-emerald-50 hover:border-emerald-200 focus:ring-2 focus:ring-emerald-500 disabled:opacity-50 transition-colors"
              onClick={() => sendCommand("pump:on", "Turn on pump")}
            >
              <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-gray-100">
                <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
              </span>
              Turn on pump
            </button>
            <button
              type="button"
              disabled={!deviceUid || sendingCommand !== null}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-red-50 hover:border-red-200 focus:ring-2 focus:ring-red-500 disabled:opacity-50 transition-colors"
              onClick={() => sendCommand("pump:off", "Turn off pump")}
            >
              <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-gray-100">
                <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
              </span>
              Turn off pump
            </button>
          </div>
        </div>
      </div>

      {showDetailsModal && effectiveSelected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">Device Details</h3>
              <button onClick={() => setShowDetailsModal(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">Name</span>
                <span className="text-sm text-gray-900 col-span-2 font-semibold">{effectiveSelected.device_name}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">Location</span>
                <span className="text-sm text-gray-900 col-span-2">{effectiveSelected.location || "N/A"}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">Device UID</span>
                <span className="text-sm text-gray-900 col-span-2 font-mono bg-gray-50 p-1 rounded inline-block w-fit">{effectiveSelected.device_uid}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">Type</span>
                <span className="text-sm text-gray-900 col-span-2 capitalize">{effectiveSelected.device_type}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">Firmware</span>
                <span className="text-sm text-gray-900 col-span-2">{effectiveSelected.firmware_version || "N/A"}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">Status</span>
                <span className="text-sm text-gray-900 col-span-2">{statusLabel(status)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2">
                <span className="text-sm text-gray-500 font-medium">Registered</span>
                <span className="text-sm text-gray-900 col-span-2">{new Date(effectiveSelected.created_at).toLocaleDateString()}</span>
              </div>
            </div>
            
            <div className="pt-4 flex justify-end">
              <button
                onClick={() => setShowDetailsModal(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onAddDevice}
        className="mt-auto w-full py-2.5 rounded-xl border border-dashed border-emerald-300 text-emerald-700 text-sm font-medium hover:bg-emerald-50 transition-colors"
      >
        + Add device
      </button>
    </div>
  );
}
