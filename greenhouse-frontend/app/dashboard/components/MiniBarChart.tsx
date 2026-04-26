'use client';

import { BarChart, Bar, ResponsiveContainer, Tooltip } from 'recharts';

interface MiniBarChartProps {
  data: any[];
  dataKey: string;
  color: string;
  unit?: string;
}

export default function MiniBarChart({ data, dataKey, color, unit = '' }: MiniBarChartProps) {
  return (
    <div className="h-20 w-full mt-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <Tooltip 
            cursor={{ fill: 'rgba(0, 0, 0, 0.04)' }}
            contentStyle={{ 
              backgroundColor: '#ffffff', 
              border: '1px solid #e5e7eb', 
              borderRadius: '8px', 
              color: '#374151',
              fontSize: '12px',
              boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
            }}
            itemStyle={{ color: color, fontWeight: 600 }}
            labelFormatter={(label) => `Hour: ${label}`}
            // CHANGED HERE: Using 'any' to bypass the strict undefined check, 
            // or you could use (value: number | undefined) => [`${value ?? 0}${unit}`, '']
            formatter={(value: any) => [`${value}${unit}`, '']} 
          />
          <Bar dataKey={dataKey} fill={color} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}