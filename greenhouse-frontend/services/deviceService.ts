import { getApiUrl } from "./api";

export interface GreenhouseDevice {
  device_id: string;
  user_id: string;
  device_name: string;
  device_uid: string;
  device_type: string;
  firmware_version: string | null;
  location: string | null;
  status: string;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateDeviceBody {
  device_uid: string;
  device_name: string;
  device_type?: string;
  firmware_version?: string;
  location: string;
  status?: string;
}

/**
 * GET /api/greenhouse-devices – list devices for current user.
 * Requires Authorization: Bearer <token>.
 */
export async function getDevices(token: string): Promise<GreenhouseDevice[]> {
  const res = await fetch(getApiUrl("greenhouse-devices"), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch devices");
  }
  return res.json();
}

/**
 * POST /api/greenhouse-devices – add a device.
 * Requires device_uid in registered_devices and not already in greenhouse_devices.
 */
export async function createDevice(
  token: string,
  body: CreateDeviceBody
): Promise<GreenhouseDevice> {
  const res = await fetch(getApiUrl("greenhouse-devices"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? "Failed to add device");
  }
  return data as GreenhouseDevice;
}

/**
 * PATCH /api/greenhouse-devices/:deviceId – update device (e.g. status).
 */
export async function updateDeviceStatus(
  token: string,
  deviceId: string,
  status: string
): Promise<GreenhouseDevice> {
  const res = await fetch(getApiUrl(`greenhouse-devices/${encodeURIComponent(deviceId)}`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? "Failed to update device status");
  }
  return data as GreenhouseDevice;
}

/**
 * DELETE /api/greenhouse-devices/:deviceId – remove a device for the current user.
 */
export async function deleteDevice(token: string, deviceId: string): Promise<void> {
  const res = await fetch(getApiUrl(`greenhouse-devices/${encodeURIComponent(deviceId)}`), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to delete device");
  }
}
