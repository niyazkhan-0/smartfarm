"use client";

import { useState } from "react";

export interface ConnectDeviceForm {
  device_uid: string;
  device_name: string;
  device_type: string;
  firmware_version?: string;
  location: string;
}

interface ConnectDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (form: ConnectDeviceForm) => Promise<void>;
}

const initialForm: ConnectDeviceForm = {
  device_uid: "",
  device_name: "",
  device_type: "greenhouse",
  firmware_version: "",
  location: "",
};

export default function ConnectDeviceModal({
  isOpen,
  onClose,
  onSubmit,
}: ConnectDeviceModalProps) {
  const [form, setForm] = useState<ConnectDeviceForm>(initialForm);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await onSubmit({
        ...form,
        device_uid: form.device_uid.trim(),
        device_name: form.device_name.trim(),
        firmware_version: form.firmware_version?.trim() || undefined,
        location: form.location.trim(),
      });
      setForm(initialForm);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setForm(initialForm);
      setError(null);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={handleClose}
        aria-hidden
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-xl border border-emerald-100">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">
            Connect a device
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            Enter the device ID from your ESP32 and a friendly name. The device must be registered first (ESP connected to WiFi and backend). After connecting, you can turn fan, pump, and window on/off from the dashboard via MQTT (HiveMQ).
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">
                {error}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Device UID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.device_uid}
                onChange={(e) => setForm((f) => ({ ...f, device_uid: e.target.value }))}
                required
                maxLength={100}
                placeholder="e.g. A1B2C3D4E5F6 (from ESP setup page)"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Device name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.device_name}
                onChange={(e) => setForm((f) => ({ ...f, device_name: e.target.value }))}
                required
                maxLength={100}
                placeholder="e.g. Main greenhouse"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Location <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                required
                maxLength={255}
                placeholder="e.g. Building A"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Firmware version <span className="text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                value={form.firmware_version}
                onChange={(e) => setForm((f) => ({ ...f, firmware_version: e.target.value }))}
                maxLength={50}
                placeholder="e.g. 1.0.0"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="flex-1 py-2.5 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
              >
                {loading ? "Connecting..." : "Connect device"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
