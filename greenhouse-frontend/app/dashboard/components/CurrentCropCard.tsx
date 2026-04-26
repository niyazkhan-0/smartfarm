"use client";

import { useState } from "react";
import type { DeviceCropProfile } from "../../../services/cropService";

interface CurrentCropCardProps {
  crop: DeviceCropProfile;
  onRemove: () => void | Promise<void>;
  onChangeCrop: () => void;
  /** Shrunk layout: right of daily readings, above weekly summary */
  compact?: boolean;
}

function formatDate(d: string) {
  try {
    return new Date(d + "T12:00:00").toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return d;
  }
}

/** Sensor raw 0–4000 → display % (same as CurrentReadings): 4000 → 0%, 0 → 100% */
function moistureSensorToPercent(raw: number): number {
  const p = Math.round(((4000 - Number(raw)) / 4000) * 100);
  return Math.max(0, Math.min(100, p));
}

function StatRow({
  label,
  min,
  max,
  unit,
  compact,
}: {
  label: string;
  min: string | number;
  max: string | number;
  unit?: string;
  compact?: boolean;
}) {
  const u = unit ?? "";
  return (
    <div className={`flex items-center justify-between gap-2 ${compact ? "py-0.5" : "py-1.5"} border-b border-emerald-100/60 last:border-0`}>
      <span className={`text-gray-500 font-medium ${compact ? "text-xs" : "text-sm"}`}>{label}</span>
      <span className={`text-gray-900 tabular-nums ${compact ? "text-xs" : "text-sm"}`}>
        {min}{u} – {max}{u}
      </span>
    </div>
  );
}

export default function CurrentCropCard({ crop, onRemove, onChangeCrop, compact }: CurrentCropCardProps) {
  const [removing, setRemoving] = useState(false);
  const hasImage = crop.image_url && crop.image_url.trim() !== "";
  const hasReference = crop.reference_url && crop.reference_url.trim() !== "";

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await onRemove();
    } finally {
      setRemoving(false);
    }
  };

  if (compact) {
    return (
      <div className="rounded-xl border border-emerald-100 bg-white shadow-sm overflow-hidden p-4">
        <div className="flex flex-row items-start gap-3">
          {hasImage && (
            <div className="w-14 h-14 flex-shrink-0 rounded-full overflow-hidden bg-emerald-50 ring-2 ring-emerald-100 flex items-center justify-center">
              <img
                src={crop.image_url!}
                alt={crop.crop_name}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="flex-1 min-w-0 flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <h3 className="text-sm font-semibold text-gray-900 truncate">
                {crop.crop_name}
              </h3>
              {crop.crop_category && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800">
                  {crop.crop_category}
                </span>
              )}
            </div>
            {crop.description && (
              <p className="text-xs text-gray-500 mb-2 line-clamp-1">
                {crop.description}
              </p>
            )}
            <div className="space-y-0 mb-2">
              <StatRow compact label="Temp" min={crop.min_temperature} max={crop.max_temperature} unit="°C" />
              <StatRow compact label="Humidity" min={crop.min_humidity} max={crop.max_humidity} unit="%" />
              <StatRow compact label="Moisture" min={moistureSensorToPercent(crop.min_moisture)} max={moistureSensorToPercent(crop.max_moisture)} unit="%" />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-gray-500 mb-2">
              <span>Planted {formatDate(crop.planted_at)}</span>
              {crop.harvest_expected_at && (
                <span>Harvest {formatDate(crop.harvest_expected_at)}</span>
              )}
            </div>
            {hasReference && (
              <a
                href={crop.reference_url!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:underline mb-2"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                How to grow
              </a>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-emerald-100">
              <button
                type="button"
                onClick={onChangeCrop}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Change
              </button>
              <button
                type="button"
                onClick={handleRemove}
                disabled={removing}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-50"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                {removing ? "…" : "Remove"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-100 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-col sm:flex-row">
        {hasImage && (
          <div className="sm:w-40 flex-shrink-0 bg-emerald-50 flex items-center justify-center min-h-[140px] sm:min-h-[200px] p-2">
            <img
              src={crop.image_url!}
              alt={crop.crop_name}
              className="w-full h-full max-h-[180px] sm:max-h-[220px] object-contain"
            />
          </div>
        )}
        <div className="flex-1 p-5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <h3 className="text-lg font-semibold text-gray-900 truncate">
              {crop.crop_name}
            </h3>
            {crop.crop_category && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                {crop.crop_category}
              </span>
            )}
          </div>
          {crop.description && (
            <p className="text-sm text-gray-500 mb-3 line-clamp-2">
              {crop.description}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0 mb-3">
            <div className="space-y-0">
              <StatRow
                label="Temperature"
                min={crop.min_temperature}
                max={crop.max_temperature}
                unit="°C"
              />
              <StatRow
                label="Humidity"
                min={crop.min_humidity}
                max={crop.max_humidity}
                unit="%"
              />
              <StatRow
                label="Moisture"
                min={moistureSensorToPercent(crop.min_moisture)}
                max={moistureSensorToPercent(crop.max_moisture)}
                unit="%"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-gray-500 mb-3">
            <span className="inline-flex items-center gap-1">
              <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Planted {formatDate(crop.planted_at)}
            </span>
            {crop.harvest_expected_at && (
              <span className="inline-flex items-center gap-1">
                <svg className="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Harvest by {formatDate(crop.harvest_expected_at)}
              </span>
            )}
          </div>
          {hasReference && (
            <a
              href={crop.reference_url!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-emerald-600 hover:text-emerald-700 hover:underline mb-4"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              How to grow (reference)
            </a>
          )}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-100">
            <button
              type="button"
              onClick={onChangeCrop}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Change crop
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={removing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 focus:ring-2 focus:ring-red-500 focus:ring-offset-1 transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              {removing ? "Removing..." : "Remove crop"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
