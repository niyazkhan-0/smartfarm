'use client';

import { useEffect, useState } from 'react';
import MiniBarChart from './MiniBarChart';
import { getHourlyReading, HourlyReading } from '../../../services/readingsService';
import { subscribeToReadings, unsubscribeFromReadings, type LiveReadings } from '../../../services/mqttService';

/** Raw moisture 0–4095 (ESP) → display %: 4000 → 0%, 0 → 100% */
function moistureRawToPercent(raw: number): number {
  const p = Math.round(((4000 - raw) / 4000) * 100);
  return Math.max(0, Math.min(100, p));
}

interface CurrentReadingsProps {
  token: string;
  deviceId: string;
  deviceUid?: string;
}

type HourlyWithDisplay = HourlyReading & { display_moisture: number };

export default function CurrentReadings({ token, deviceId, deviceUid }: CurrentReadingsProps) {
  const [hourlyData, setHourlyData] = useState<HourlyWithDisplay[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState<LiveReadings>({
    temperature: null,
    humidity: null,
    moisture: null,
    updatedAt: 0,
  });

  useEffect(() => {
    async function fetchData() {
      try {
        const data = await getHourlyReading(token, deviceId);
        const formattedData = data.map(log => {
          const moisturePercentage = Math.round(((4000 - log.avg_moisture) / 4000) * 100);
          const clampedPercentage = Math.max(0, Math.min(100, moisturePercentage));
          return {
            ...log,
            hour_label: log.log_hour,
            display_moisture: clampedPercentage
          };
        });
        setHourlyData(formattedData);
      } catch (error) {
        console.error("Error fetching hourly readings:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [token, deviceId]);

  useEffect(() => {
    if (!deviceUid) return;
    setLive({ temperature: null, humidity: null, moisture: null, updatedAt: 0 });
    let unsub: (() => void) | undefined;
    subscribeToReadings(deviceUid, (partial) => {
      setLive(prev => ({
        ...prev,
        ...partial,
        temperature: partial.temperature ?? prev.temperature,
        humidity: partial.humidity ?? prev.humidity,
        moisture: partial.moisture ?? prev.moisture,
        updatedAt: partial.updatedAt ?? prev.updatedAt,
      }));
    }).then((fn) => { unsub = fn; });
    return () => {
      if (unsub) unsub();
      unsubscribeFromReadings(deviceUid);
    };
  }, [deviceUid]);

  if (loading) {
    return <div className="w-[300px] h-80 flex-shrink-0 bg-white border border-gray-100 rounded-xl shadow-sm animate-pulse"></div>;
  }

  const currentHour = new Date().getHours();
  const currentSlot = hourlyData[currentHour];
  const fallbackMoisturePercent = currentSlot != null ? currentSlot.display_moisture : null;

  const displayTemp = live.temperature ?? currentSlot?.avg_temperature ?? null;
  const displayHumidity = live.humidity ?? currentSlot?.avg_humidity ?? null;
  const displayMoisturePercent =
    live.moisture != null ? moistureRawToPercent(live.moisture) : fallbackMoisturePercent;

  return (
    <div className="w-[300px] flex-shrink-0 bg-white border border-gray-100 rounded-xl shadow-sm p-4 font-sans flex flex-col">
      <h3 className="text-gray-500 font-medium text-sm mb-4">Current Readings</h3>

      {/* Temperature Section */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2 text-sm text-gray-500 font-medium">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
          </svg>
          Temperature Reading
        </div>
        <div className="flex items-end gap-3 mb-1">
          <div className="text-emerald-600">
             <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
             </svg>
          </div>
          <h2 className="text-4xl font-bold text-gray-800 leading-none">
            {displayTemp != null ? `${Number(displayTemp).toFixed(1)}°C` : '--'}
          </h2>
        </div>
        <div className="flex items-center gap-1 text-emerald-600 text-xs font-medium ml-11">
          <span>↗</span> Ideal: 20-30°C
        </div>
        <MiniBarChart data={hourlyData} dataKey="avg_temperature" color="#10b981" unit="°C" />
      </div>

      {/* Humidity Section */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2 text-sm text-gray-500 font-medium">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
          </svg>
          Humidity Reading
        </div>
        <div className="flex items-end gap-3 mb-1">
          <div className="text-blue-500">
             <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
             </svg>
          </div>
          <h2 className="text-4xl font-bold text-gray-800 leading-none">
            {displayHumidity != null ? `${Math.round(Number(displayHumidity))}%` : '--'}
          </h2>
        </div>
        <div className="flex items-center gap-1 text-blue-500 text-xs font-medium ml-11">
          <span className="w-2 h-2 rounded-full bg-blue-500 inline-block"></span> Optimal: 60-80%
        </div>
        <MiniBarChart data={hourlyData} dataKey="avg_humidity" color="#3b82f6" unit="%" />
      </div>

      {/* Soil Moisture Section */}
      <div className="mb-0">
        <div className="flex items-center gap-2 mb-2 text-sm text-gray-500 font-medium">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          Soil Moisture Reading
        </div>
        <div className="flex items-end gap-3 mb-1">
          <div className="text-amber-500">
             <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
             </svg>
          </div>
          <h2 className="text-4xl font-bold text-gray-800 leading-none">
            {displayMoisturePercent !== null ? `${displayMoisturePercent}%` : '--'}
          </h2>
        </div>
        <div className="flex items-center gap-1 text-amber-500 text-xs font-medium ml-11">
          <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span> Normal
        </div>
        <MiniBarChart data={hourlyData} dataKey="display_moisture" color="#f59e0b" unit="%" />
      </div>
    </div>
  );
}