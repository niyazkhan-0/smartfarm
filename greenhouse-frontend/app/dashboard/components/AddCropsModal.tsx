"use client";

import { useState, useEffect } from "react";
import type { CropProfile } from "../../../services/cropService";
import * as cropService from "../../../services/cropService";

type Mode = "select" | "create";

interface AddCropsModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  deviceId: string;
  onSuccess: () => void;
}

const today = () => {
  const d = new Date();
  return d.toISOString().slice(0, 10);
};

export default function AddCropsModal({
  isOpen,
  onClose,
  token,
  deviceId,
  onSuccess,
}: AddCropsModalProps) {
  const [mode, setMode] = useState<Mode>("select");
  const [cropList, setCropList] = useState<CropProfile[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Select form
  const [selectedCropId, setSelectedCropId] = useState("");
  const [plantedAt, setPlantedAt] = useState(today());
  const [harvestExpectedAt, setHarvestExpectedAt] = useState("");

  // Create form
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [minTemp, setMinTemp] = useState("");
  const [maxTemp, setMaxTemp] = useState("");
  const [minHumidity, setMinHumidity] = useState("");
  const [maxHumidity, setMaxHumidity] = useState("");
  const [minMoisture, setMinMoisture] = useState("");
  const [maxMoisture, setMaxMoisture] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [customReferenceUrl, setCustomReferenceUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !token) return;
    setError(null);
    setLoadingList(true);
    cropService
      .getCropProfiles(token)
      .then(setCropList)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load crops"))
      .finally(() => setLoadingList(false));
  }, [isOpen, token]);

  const resetForms = () => {
    setSelectedCropId("");
    setPlantedAt(today());
    setHarvestExpectedAt("");
    setCustomName("");
    setCustomCategory("");
    setMinTemp("");
    setMaxTemp("");
    setMinHumidity("");
    setMaxHumidity("");
    setMinMoisture("");
    setMaxMoisture("");
    setCustomDescription("");
    setCustomReferenceUrl("");
    setImageFile(null);
    setImagePreviewUrl(null);
    setError(null);
    setSuccessMessage(null);
  };

  const handleClose = () => {
    if (!saving) {
      resetForms();
      onClose();
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const url = URL.createObjectURL(file);
      setImagePreviewUrl(url);
    } else {
      setImageFile(null);
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
  };

  const handleSubmitSelect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCropId.trim()) {
      setError("Please select a crop");
      return;
    }
    setError(null);
    setSuccessMessage(null);
    setSaving(true);
    try {
      await cropService.linkDeviceToCrop(token, deviceId, {
        crop_profile_id: selectedCropId.trim(),
        planted_at: plantedAt,
        harvest_expected_at: harvestExpectedAt.trim() || undefined,
      });
      setSuccessMessage("Crop added");
      onSuccess();
      setTimeout(() => {
        handleClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Crop failed to get added");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    if (!name) {
      setError("Crop name is required");
      return;
    }
    const minT = parseFloat(minTemp);
    const maxT = parseFloat(maxTemp);
    const minH = parseFloat(minHumidity);
    const maxH = parseFloat(maxHumidity);
    const minM = parseInt(minMoisture, 10);
    const maxM = parseInt(maxMoisture, 10);
    if (
      Number.isNaN(minT) ||
      Number.isNaN(maxT) ||
      Number.isNaN(minH) ||
      Number.isNaN(maxH) ||
      Number.isNaN(minM) ||
      Number.isNaN(maxM)
    ) {
      setError("Please enter valid numbers for temperature, humidity, and moisture");
      return;
    }
    if (minT > maxT || minH > maxH) {
      setError("Min values must be less than or equal to max for temperature and humidity");
      return;
    }
    if (minM > maxM) {
      setError("Wettest moisture (sensor value) must be less than or equal to driest");
      return;
    }
    setError(null);
    setSuccessMessage(null);
    setSaving(true);
    try {
      let imageUrl: string | undefined;
      if (imageFile) {
        imageUrl = await cropService.uploadCropImage(token, imageFile);
      }
      await cropService.linkDeviceToCrop(token, deviceId, {
        crop_profile: {
          crop_name: name,
          crop_category: customCategory.trim() || undefined,
          min_temperature: minT,
          max_temperature: maxT,
          min_humidity: minH,
          max_humidity: maxH,
          min_moisture: minM,
          max_moisture: maxM,
          description: customDescription.trim() || undefined,
          image_url: imageUrl,
          reference_url: customReferenceUrl.trim() || undefined,
        },
        planted_at: plantedAt,
        harvest_expected_at: harvestExpectedAt.trim() || undefined,
      });
      setSuccessMessage("Crop added");
      onSuccess();
      setTimeout(() => {
        handleClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Crop failed to get added");
    } finally {
      setSaving(false);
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
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-xl border border-emerald-100">
        {/* Loader overlay when waiting for device */}
        {saving && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/95 backdrop-blur-sm add-crop-loader-fade-in"
            aria-live="polite"
            aria-busy="true"
          >
            <div className="flex flex-col items-center max-w-[280px] text-center px-6">
              <div className="relative flex items-center justify-center mb-5">
                <div className="absolute h-16 w-16 rounded-full border-4 border-emerald-100 border-t-emerald-500 animate-spin" />
                <div className="h-11 w-11 rounded-full border-2 border-emerald-200 border-b-emerald-400 add-crop-loader-spin-reverse" />
                <div className="absolute h-6 w-6 rounded-full bg-emerald-500/20 animate-pulse" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">Adding crop</h3>
              <p className="text-sm text-gray-500 flex items-center justify-center gap-0.5">
                Waiting for device to confirm
                <span className="inline-flex gap-0.5 ml-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:300ms]" />
                </span>
              </p>
              <div className="mt-5 w-full h-1.5 rounded-full bg-emerald-100 overflow-hidden">
                <div className="h-full w-full min-w-[120%] rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent add-crop-loader-shimmer" />
              </div>
            </div>
          </div>
        )}
        <div className="p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">
            Add crops to your greenhouse
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            Choose an existing crop or create your own with ideal temperature, humidity, and moisture ranges.
          </p>

          <div className="flex rounded-lg border border-gray-200 p-1 mb-6 bg-gray-50">
            <button
              type="button"
              onClick={() => setMode("select")}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                mode === "select"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Select a crop
            </button>
            <button
              type="button"
              onClick={() => setMode("create")}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                mode === "create"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Create custom crop
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">
              {successMessage}
            </div>
          )}

          {mode === "select" && (
            <form onSubmit={handleSubmitSelect} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Crop <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedCropId}
                  onChange={(e) => setSelectedCropId(e.target.value)}
                  required
                  disabled={loadingList}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none disabled:bg-gray-100"
                >
                  <option value="">{loadingList ? "Loading..." : "Choose a crop"}</option>
                  {cropList.map((c) => (
                    <option key={c.crop_profile_id} value={c.crop_profile_id}>
                      {c.crop_name}
                      {c.crop_category ? ` (${c.crop_category})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Planted date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={plantedAt}
                  onChange={(e) => setPlantedAt(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Expected harvest <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  type="date"
                  value={harvestExpectedAt}
                  onChange={(e) => setHarvestExpectedAt(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || loadingList || !selectedCropId}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
                >
                  Add crop
                </button>
              </div>
            </form>
          )}

          {mode === "create" && (
            <form onSubmit={handleSubmitCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Crop name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  required
                  maxLength={100}
                  placeholder="e.g. My Basil"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  maxLength={100}
                  placeholder="e.g. Herb, Vegetable"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Min temp (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={minTemp}
                    onChange={(e) => setMinTemp(e.target.value)}
                    placeholder="15"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Max temp (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={maxTemp}
                    onChange={(e) => setMaxTemp(e.target.value)}
                    placeholder="28"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Min humidity (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={minHumidity}
                    onChange={(e) => setMinHumidity(e.target.value)}
                    placeholder="40"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Max humidity (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={maxHumidity}
                    onChange={(e) => setMaxHumidity(e.target.value)}
                    placeholder="70"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Moisture (wettest)</label>
                  <input
                    type="number"
                    value={minMoisture}
                    onChange={(e) => setMinMoisture(e.target.value)}
                    placeholder="1000"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <p className="text-xs text-gray-500 mt-0.5">Lower sensor value</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Moisture (driest)</label>
                  <input
                    type="number"
                    value={maxMoisture}
                    onChange={(e) => setMaxMoisture(e.target.value)}
                    placeholder="2000"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <p className="text-xs text-gray-500 mt-0.5">Higher sensor value</p>
                </div>
              </div>
              <p className="text-xs text-gray-500 -mt-1">More sensor reading = drier soil, less = wetter. Ideal range e.g. 1000 (wet) – 2000 (dry).</p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description <span className="text-gray-400">(optional)</span>
                </label>
                <textarea
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  rows={2}
                  placeholder="e.g. Indoor basil"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reference link <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  type="url"
                  value={customReferenceUrl}
                  onChange={(e) => setCustomReferenceUrl(e.target.value)}
                  placeholder="https://... (how to grow this crop)"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Image <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleImageChange}
                  className="w-full text-sm text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700"
                />
                {imagePreviewUrl && (
                  <div className="mt-2">
                    <img
                      src={imagePreviewUrl}
                      alt="Preview"
                      className="h-24 w-24 object-cover rounded-lg border border-gray-200"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Planted date <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  value={plantedAt}
                  onChange={(e) => setPlantedAt(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expected harvest <span className="text-gray-400">(optional)</span></label>
                <input
                  type="date"
                  value={harvestExpectedAt}
                  onChange={(e) => setHarvestExpectedAt(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
                >
                  Add crop
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
