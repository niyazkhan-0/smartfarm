import { getApiUrl } from "./api";

export interface CropProfile {
  crop_profile_id: string;
  crop_name: string;
  crop_category: string | null;
  min_temperature: string;
  max_temperature: string;
  min_humidity: string;
  max_humidity: string;
  min_moisture: number;
  max_moisture: number;
  description: string | null;
  image_url: string | null;
  reference_url: string | null;
  created_at?: string;
}

export interface DeviceCropProfile extends CropProfile {
  id: string;
  device_id: string;
  crop_profile_id: string;
  planted_at: string;
  harvest_expected_at: string | null;
  is_active: number;
  created_at: string;
}

/** GET /api/crop-profiles */
export async function getCropProfiles(token: string): Promise<CropProfile[]> {
  const res = await fetch(getApiUrl("crop-profiles"), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch crops");
  }
  return res.json();
}

/** GET /api/crop-profiles/:id */
export async function getCropProfile(
  token: string,
  cropProfileId: string
): Promise<CropProfile> {
  const res = await fetch(getApiUrl(`crop-profiles/${encodeURIComponent(cropProfileId)}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch crop");
  }
  return res.json();
}

/** GET /api/devices/:deviceId/crop-profiles */
export async function getDeviceCropProfiles(
  token: string,
  deviceId: string,
  activeOnly = true
): Promise<DeviceCropProfile[]> {
  const url = getApiUrl(`devices/${encodeURIComponent(deviceId)}/crop-profiles`);
  const res = await fetch(`${url}${activeOnly ? "" : "?active_only=false"}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to fetch device crops");
  }
  return res.json();
}

export interface LinkDeviceToCropBody {
  crop_profile_id?: string;
  crop_profile?: {
    crop_name: string;
    crop_category?: string;
    min_temperature: number;
    max_temperature: number;
    min_humidity: number;
    max_humidity: number;
    min_moisture: number;
    max_moisture: number;
    description?: string;
    image_url?: string;
    reference_url?: string;
  };
  planted_at: string;
  harvest_expected_at?: string;
}

/** POST /api/devices/:deviceId/crop-profiles */
export async function linkDeviceToCrop(
  token: string,
  deviceId: string,
  body: LinkDeviceToCropBody
): Promise<DeviceCropProfile> {
  const res = await fetch(getApiUrl(`devices/${encodeURIComponent(deviceId)}/crop-profiles`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? "Failed to link crop");
  }
  return data as DeviceCropProfile;
}

/** DELETE /api/devices/:deviceId/crop-profiles/:linkId – remove crop link */
export async function deleteDeviceCropProfile(
  token: string,
  deviceId: string,
  linkId: string
): Promise<void> {
  const res = await fetch(
    getApiUrl(`devices/${encodeURIComponent(deviceId)}/crop-profiles/${encodeURIComponent(linkId)}`),
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? "Failed to remove crop");
  }
}

/** POST /api/upload/image – multipart, returns { url } */
export async function uploadCropImage(token: string, file: File): Promise<string> {
  const form = new FormData();
  form.append("image", file);
  const res = await fetch(getApiUrl("upload/image"), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? "Upload failed");
  }
  return (data as { url: string }).url;
}
