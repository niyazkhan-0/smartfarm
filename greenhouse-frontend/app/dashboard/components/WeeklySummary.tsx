'use client';

import { useEffect, useState } from 'react';
import { getDailyReadings, DailySummaryReading } from '../../../services/readingsService';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';

interface WeeklySummaryProps {
  token: string;
  deviceId: string;
}

type TabType = 'temperature' | 'humidity' | 'moisture';

export default function WeeklySummary({ token, deviceId }: WeeklySummaryProps) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('temperature');

  useEffect(() => {
    async function fetchData() {
      try {
        const rawData = await getDailyReadings(token, deviceId);
        
        const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        
        const formattedData = rawData.map((d: DailySummaryReading) => {
          // Parse strings to floats, default to 0
          const minTemp = parseFloat(d.min_temperature as any) || 0;
          const maxTemp = parseFloat(d.max_temperature as any) || 0;
          const avgTemp = parseFloat(d.avg_temperature as any) || 0;

          const minHum = parseFloat(d.min_humidity as any) || 0;
          const maxHum = parseFloat(d.max_humidity as any) || 0;
          const avgHum = parseFloat(d.avg_humidity as any) || 0;

          // Moisture Logic (Max ESP32 analog value is 4095)
          // Note: raw min_moisture = highest wetness = Maximum Moisture %
          // raw max_moisture = lowest wetness = Minimum Moisture %
          const rawMinMoist = parseFloat(d.min_moisture as any) || 4095;
          const rawMaxMoist = parseFloat(d.max_moisture as any) || 4095;
          const rawAvgMoist = parseFloat(d.avg_moisture as any) || 4095;

          const maxMoistPercent = Math.max(0, Math.min(100, Math.round(((4095 - rawMinMoist) / 4095) * 100)));
          const minMoistPercent = Math.max(0, Math.min(100, Math.round(((4095 - rawMaxMoist) / 4095) * 100)));
          const avgMoistPercent = Math.max(0, Math.min(100, Math.round(((4095 - rawAvgMoist) / 4095) * 100)));

          return {
            day: daysOfWeek[d.log_day],
            fullDate: d.summary_date,
            
            // Temperature Data
            minTemp, maxTemp, avgTemp,
            
            // Humidity Data
            minHum, maxHum, avgHum,
            
            // Moisture Data (Inverted & Percentage)
            minMoist: minMoistPercent, maxMoist: maxMoistPercent, avgMoist: avgMoistPercent
          };
        });

        setData(formattedData);
      } catch (error) {
        console.error("Error fetching daily readings:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [token, deviceId]);

  // Dynamic configuration based on the selected tab
  const chartConfig = {
    temperature: {
      keys: { max: 'maxTemp', avg: 'avgTemp', min: 'minTemp' },
      colors: { max: '#059669', avg: '#34d399', min: '#a7f3d0' }, // Emerald theme
      unit: '°C',
      label: 'Temperature'
    },
    humidity: {
      keys: { max: 'maxHum', avg: 'avgHum', min: 'minHum' },
      colors: { max: '#2563eb', avg: '#60a5fa', min: '#bfdbfe' }, // Blue theme
      unit: '%',
      label: 'Humidity'
    },
    moisture: {
      keys: { max: 'maxMoist', avg: 'avgMoist', min: 'minMoist' },
      colors: { max: '#d97706', avg: '#fbbf24', min: '#fde68a' }, // Amber theme
      unit: '%',
      label: 'Soil Moisture'
    }
  };

  const activeConfig = chartConfig[activeTab];

  if (loading) {
    return <div className="w-full h-80 bg-white border border-gray-100 rounded-xl shadow-sm animate-pulse"></div>;
  }

  return (
    <div className="w-full bg-white border border-gray-100 rounded-xl shadow-sm p-4 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-3 gap-2">
        <div>
          <h3 className="text-gray-800 text-sm font-semibold">Weekly Overview</h3>
          <p className="text-gray-500 text-xs">7-day highs, lows, averages</p>
        </div>

        {/* Custom Tab Selector */}
        <div className="flex bg-gray-100 p-1 rounded-lg">
          {(Object.keys(chartConfig) as TabType[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all duration-200 ${
                activeTab === tab 
                  ? 'bg-white text-gray-800 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {chartConfig[tab].label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[320px] w-full mt-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
            <XAxis 
              dataKey="day" 
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: '#6b7280', fontSize: 12 }} 
              dy={10}
            />
            <YAxis 
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: '#9ca3af', fontSize: 12 }}
              tickFormatter={(value) => `${value}${activeConfig.unit}`}
            />
            <Tooltip 
              cursor={{ fill: 'rgba(0, 0, 0, 0.02)' }}
              contentStyle={{ 
                backgroundColor: '#ffffff', 
                border: '1px solid #e5e7eb', 
                borderRadius: '8px', 
                color: '#374151',
                fontSize: '13px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
              }}
              formatter={(value: any, name?: string) => [
                `${value}${activeConfig.unit}`,
                name ?? ''
              ]}
              labelStyle={{ color: '#9ca3af', marginBottom: '4px' }}
            />
            <Legend 
              iconType="circle" 
              wrapperStyle={{ paddingTop: '20px', fontSize: '13px', color: '#4b5563' }}
            />
            {/* The Bars are rendered in order of Max, Avg, Min. The 'radius' rounds the top corners */}
            <Bar dataKey={activeConfig.keys.max} name="Maximum" fill={activeConfig.colors.max} radius={[4, 4, 0, 0]} />
            <Bar dataKey={activeConfig.keys.avg} name="Average" fill={activeConfig.colors.avg} radius={[4, 4, 0, 0]} />
            <Bar dataKey={activeConfig.keys.min} name="Minimum" fill={activeConfig.colors.min} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}