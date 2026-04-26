"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState } from "../../store/store";
import * as deviceService from "../../services/deviceService";
import * as cropService from "../../services/cropService";
import type { ConnectDeviceForm } from "./components/ConnectDeviceModal";
import ConnectDeviceModal from "./components/ConnectDeviceModal";
import DeviceSelectorPanel from "./components/DeviceSelectorPanel";
import CurrentReadings from "./components/CurrentReadings";
import WeeklySummary from "./components/WeeklySummary";
import EmptyState from "./components/EmptyState";
import NoCropsInGreenhouse from "./components/NoCropsInGreenhouse";
import CurrentCropCard from "./components/CurrentCropCard";
import AddCropsModal from "./components/AddCropsModal";
import DashboardToast from "./components/DashboardToast";

const TOAST_DURATION_MS = 4000;
const ONLINE_THRESHOLD_MS = 20000; // If no heartbeat for 20 sec, show offline
const POLL_INTERVAL_MS = 5000;     // Refresh device list (and status) every 5 sec
const SELECTED_DEVICE_STORAGE_KEY = "smartfarm_selected_device_id";

function statusFromLastSeen(lastSeenAt: string | null): "online" | "offline" | "warning" {
  if (!lastSeenAt) return "offline";
  const t = new Date(lastSeenAt).getTime();
  const age = Date.now() - t;
  if (age <= ONLINE_THRESHOLD_MS) return "online";
  if (age <= ONLINE_THRESHOLD_MS * 2) return "warning";
  return "offline";
}

export default function DashboardPage() {
  const router = useRouter();
  const { token, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [devices, setDevices] = useState<deviceService.GreenhouseDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [addCropsModalOpen, setAddCropsModalOpen] = useState(false);
  const [deviceCrops, setDeviceCrops] = useState<cropService.DeviceCropProfile[]>([]);
  const [loadingCrops, setLoadingCrops] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedDeviceId, setSelectedDeviceIdState] = useState<string | null>(() =>
    typeof window !== "undefined" ? localStorage.getItem(SELECTED_DEVICE_STORAGE_KEY) : null
  );

  const setSelectedDeviceId = useCallback((deviceId: string | null) => {
    setSelectedDeviceIdState(deviceId);
    if (typeof window !== "undefined") {
      if (deviceId) localStorage.setItem(SELECTED_DEVICE_STORAGE_KEY, deviceId);
      else localStorage.removeItem(SELECTED_DEVICE_STORAGE_KEY);
    }
  }, []);

  const deviceStatus: Record<string, "online" | "offline" | "warning"> = {};
  devices.forEach((d) => {
    deviceStatus[d.device_id] = statusFromLastSeen(d.last_seen_at ?? null);
  });

  const fetchDevices = useCallback(async (): Promise<deviceService.GreenhouseDevice[]> => {
    if (!token) return [];
    try {
      const list = await deviceService.getDevices(token);
      setDevices(list);
      setSelectedDeviceIdState((prev) => {
        const stored =
          typeof window !== "undefined" ? localStorage.getItem(SELECTED_DEVICE_STORAGE_KEY) : null;
        const candidate = stored ?? prev ?? list[0]?.device_id ?? null;
        return candidate && list.some((d) => d.device_id === candidate) ? candidate : list[0]?.device_id ?? null;
      });
      return list;
    } catch {
      setDevices([]);
      return [];
    }
  }, [token]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      router.replace("/auth");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await fetchDevices();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isAuthenticated, token, router, fetchDevices]);

  useEffect(() => {
    if (!isAuthenticated || !token || devices.length === 0) return;
    const interval = setInterval(fetchDevices, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, token, devices.length, fetchDevices]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const showToast = (message: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast(message);
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, TOAST_DURATION_MS);
  };

  const handleConnectSubmit = async (form: ConnectDeviceForm) => {
    if (!token) return;
    const created = await deviceService.createDevice(token, {
      device_uid: form.device_uid,
      device_name: form.device_name,
      device_type: form.device_type || "greenhouse",
      firmware_version: form.firmware_version || undefined,
      location: form.location || undefined,
    });
    setDevices((prev) => [created, ...prev]);
    setSelectedDeviceId(created.device_id);
    showToast("Device connected successfully");
  };

  const handleDeleteDevice = async (deviceId: string) => {
    if (!token) return;
    try {
      await deviceService.deleteDevice(token, deviceId);
      const list = await fetchDevices();
      setSelectedDeviceId(list[0]?.device_id ?? null);
      showToast("Device removed");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to remove device");
    }
  };

  const selectedDevice = selectedDeviceId
    ? devices.find((d) => d.device_id === selectedDeviceId)
    : null;

  const fetchDeviceCrops = useCallback(async () => {
    if (!token || !selectedDeviceId) {
      setDeviceCrops([]);
      return;
    }
    setLoadingCrops(true);
    try {
      const list = await cropService.getDeviceCropProfiles(token, selectedDeviceId, true);
      setDeviceCrops(list);
    } catch {
      setDeviceCrops([]);
    } finally {
      setLoadingCrops(false);
    }
  }, [token, selectedDeviceId]);

  useEffect(() => {
    if (!token || !selectedDeviceId) {
      setDeviceCrops([]);
      setLoadingCrops(false);
      return;
    }
    fetchDeviceCrops();
  }, [token, selectedDeviceId, fetchDeviceCrops]);

  if (!isAuthenticated || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] py-4">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {devices.length === 0 ? (
          <EmptyState onConnectDevice={() => setModalOpen(true)} />
        ) : (
          <div className="w-full flex flex-row flex-nowrap gap-3 items-stretch">
            <aside className="w-72 flex-shrink-0">
              <DeviceSelectorPanel
                devices={devices}
                selectedDeviceId={selectedDeviceId}
                onSelectDevice={setSelectedDeviceId}
                onAddDevice={() => setModalOpen(true)}
                onDeleteDevice={handleDeleteDevice}
                deviceStatus={deviceStatus}
                onCommandResult={(success, message) => showToast(success ? message : `Error: ${message}`)}
              />
            </aside>
            {token && selectedDeviceId && (
              <div className="flex flex-row flex-nowrap gap-3 items-start flex-1 min-w-0">
                {/* Left: daily readings - fixed height to content, no stretch */}
                <div className="self-start">
                  <CurrentReadings
                    token={token}
                    deviceId={selectedDeviceId}
                    deviceUid={selectedDevice?.device_uid ?? undefined}
                  />
                </div>
                {/* Right: crop card on top, weekly summary below */}
                <div className="flex flex-col gap-3 w-[36rem] min-w-[28rem] flex-shrink-0">
                  {/* Crop slot: shrunk, above weekly */}
                  {loadingCrops ? (
                    <div className="rounded-xl border border-emerald-100 bg-white p-3 text-center text-gray-500 text-xs">
                      Loading crop...
                    </div>
                  ) : deviceCrops.length === 0 ? (
                    <NoCropsInGreenhouse
                      compact
                      onAddCrops={() => setAddCropsModalOpen(true)}
                    />
                  ) : (
                    <div>
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Current crop</p>
                      <CurrentCropCard
                        compact
                        crop={deviceCrops[0]}
                        onRemove={async () => {
                          if (!token || !selectedDeviceId) return;
                          try {
                            await cropService.deleteDeviceCropProfile(token, selectedDeviceId, deviceCrops[0].id);
                            fetchDeviceCrops();
                            showToast("Crop removed");
                          } catch (e) {
                            showToast(e instanceof Error ? e.message : "Failed to remove crop");
                          }
                        }}
                        onChangeCrop={() => setAddCropsModalOpen(true)}
                      />
                    </div>
                  )}
                  <WeeklySummary token={token} deviceId={selectedDeviceId} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConnectDeviceModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleConnectSubmit}
      />

      {token && selectedDeviceId && (
        <AddCropsModal
          isOpen={addCropsModalOpen}
          onClose={() => setAddCropsModalOpen(false)}
          token={token}
          deviceId={selectedDeviceId}
          onSuccess={() => {
            fetchDeviceCrops();
            setAddCropsModalOpen(false);
            showToast("Crop added");
          }}
        />
      )}

      <DashboardToast message={toast} />
    </div>
  );
}
