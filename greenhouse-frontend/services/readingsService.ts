import { getApiUrl } from "./api";

export interface HourlyReading {
  log_id: number | null;
  device_id: string;
  log_date: string;
  log_hour: number;
  avg_temperature: number;
  avg_humidity: number;
  avg_moisture: number;
  created_at: string | null;
}

export interface DailySummaryReading {
  summary_id: number | null;
  device_id: string;
  summary_date: string;
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
  log_day: number;
  min_temperature: number;
  max_temperature: number;
  avg_temperature: number;
  min_humidity: number;
  max_humidity: number;
  avg_humidity: number;
  min_moisture: number;
  max_moisture: number;
  avg_moisture: number;
  created_at: string | null;
}

/**
 * GET /api/hourly-reading?device_id=...
 * Returns last 24 hours of hourly logs (array of 24 entries). Auth required.
 */
export async function getHourlyReading(
  token: string,
  deviceId: string
): Promise<HourlyReading[]> {
  const params = new URLSearchParams({ device_id: deviceId });
  const res = await fetch(getApiUrl(`hourly-reading?${params}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch hourly readings");
  }
  return res.json();
}

/**
 * GET /api/daily-readings?device_id=...
 * Returns the current week (Sun–Sat) daily summary. Missing days have 0/null and moisture 4095. Auth required.
 */
export async function getDailyReadings(
  token: string,
  deviceId: string
): Promise<DailySummaryReading[]> {
  const params = new URLSearchParams({ device_id: deviceId });
  const res = await fetch(getApiUrl(`daily-readings?${params}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch daily readings");
  }
  return res.json();
}
