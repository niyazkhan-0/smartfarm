'use client';

import { MapPin } from 'lucide-react';

// Define the data structure for a device
export interface DeviceInfo {
  id: string;
  name: string;
  addedTime: string;
  farmer: string;
  status: 'Online' | 'Offline' | 'Maintenance';
  address: string;
}

interface DeviceRegistryProps {
  devices: DeviceInfo[];
  loading?: boolean;
}

export default function DeviceRegistry({ devices, loading = false }: DeviceRegistryProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col h-[450px] overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-100 bg-white">
        <h3 className="text-lg font-bold text-gray-800">Device Registry</h3>
      </div>

      {/* Scrollable Table Area */}
      <div className="flex-1 overflow-y-auto bg-white custom-scrollbar">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-gray-50/95 backdrop-blur-sm z-10 shadow-sm">
            <tr>
              <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Device ID</th>
              <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Farmer</th>
              <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
              <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr>
                <td colSpan={4} className="py-12 text-center text-gray-400">
                  Loading devices…
                </td>
              </tr>
            ) : (
            devices.map((device) => (
              <tr 
                key={device.id} 
                className="hover:bg-gray-50/50 transition-colors duration-150 group"
              >
                <td className="py-4 px-6">
                  <div className="font-semibold text-gray-800">{device.id}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{device.addedTime}</div>
                </td>
                <td className="py-4 px-6 text-sm text-gray-600 font-medium">
                  {device.farmer}
                </td>
                <td className="py-4 px-6">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                    device.status === 'Online' 
                      ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                      : device.status === 'Offline'
                      ? 'bg-red-50 text-red-600 border-red-100'
                      : 'bg-amber-50 text-amber-600 border-amber-100'
                  }`}>
                    {/* Tiny dot indicator */}
                    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                      device.status === 'Online' ? 'bg-emerald-500' : device.status === 'Offline' ? 'bg-red-500' : 'bg-amber-500'
                    }`}></span>
                    {device.status}
                  </span>
                </td>
                <td className="py-4 px-6 text-sm text-gray-500">
                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-gray-400 mt-0.5 shrink-0 group-hover:text-emerald-500 transition-colors" />
                    <span className="line-clamp-2 max-w-[200px]">{device.address}</span>
                  </div>
                </td>
              </tr>
            ))
            )}
            {!loading && devices.length === 0 && (
              <tr>
                <td colSpan={4} className="py-12 text-center text-gray-400">
                  No devices found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}