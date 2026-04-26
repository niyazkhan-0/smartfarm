import { getApiUrl } from "./api";

export interface AdminStats {
  totalUsers: number;
  totalDevices: number;
  activeDevices: number;
  inactiveDevices: number;
  criticalAlerts: number;
}

export interface AdminDeviceRow {
  device_id: string;
  device_uid: string;
  device_name: string;
  user_id: string;
  location: string | null;
  status: string;
  created_at: string;
  last_seen_at: string | null;
  farmer_name: string | null;
}

/**
 * GET /api/admin/stats – admin overview counts.
 */
export async function getAdminStats(token: string): Promise<AdminStats> {
  const res = await fetch(getApiUrl("admin/stats"), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch admin stats");
  }
  return res.json();
}

/**
 * GET /api/admin/devices – all devices for admin registry.
 */
export async function getAdminDevices(token: string): Promise<AdminDeviceRow[]> {
  const res = await fetch(getApiUrl("admin/devices"), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch devices");
  }
  return res.json();
}

export interface ContactMessage {
  message_id: string;
  name: string | null;
  user_email: string;
  subject: string | null;
  message: string;
  created_at: string;
}

/**
 * GET /api/admin/messages – all contact-us messages for admin inbox.
 */
export async function getAdminMessages(token: string): Promise<ContactMessage[]> {
  const res = await fetch(getApiUrl("admin/messages"), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch messages");
  }
  return res.json();
}

/**
 * DELETE /api/admin/messages/:messageId
 */
export async function deleteAdminMessage(token: string, messageId: string): Promise<void> {
  const url = getApiUrl(`admin/messages/${encodeURIComponent(messageId)}`);
  const res = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 204) return;
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const msg = (data as { error?: string }).error ?? `Delete failed (${res.status})`;
    throw new Error(msg);
  }
}
