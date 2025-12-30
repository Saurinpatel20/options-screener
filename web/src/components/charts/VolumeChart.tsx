'use client';

import { memo, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { motion } from 'framer-motion';

interface VolumeChartProps {
  data: {
    label: string;
    volume: number;
    openInterest?: number;
    type?: 'call' | 'put';
  }[];
  height?: number;
  showOI?: boolean;
  className?: string;
}

export const VolumeChart = memo(function VolumeChart({
  data,
  height = 200,
  showOI = true,
  className,
}: VolumeChartProps) {
  const formattedData = useMemo(
    () =>
      data.map((d) => ({
        ...d,
        volume: d.volume / 1000, // Convert to thousands
        openInterest: d.openInterest ? d.openInterest / 1000 : undefined,
      })),
    [data]
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={className}
      style={{ height }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={formattedData}
          margin={{ top: 5, right: 5, left: -20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#6b6b6b', fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: '#2a2a2a' }}
          />
          <YAxis
            tick={{ fill: '#6b6b6b', fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: '#2a2a2a' }}
            tickFormatter={(value) => `${value}K`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#141414',
              border: '1px solid #2a2a2a',
              borderRadius: '8px',
              fontSize: '12px',
            }}
            labelStyle={{ color: '#a1a1a1' }}
            formatter={(value: number, name: string) => [
              `${(value * 1000).toLocaleString()}`,
              name === 'volume' ? 'Volume' : 'Open Interest',
            ]}
          />
          <Bar dataKey="volume" name="volume" radius={[4, 4, 0, 0]}>
            {formattedData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.type === 'put' ? '#ef4444' : '#22c55e'}
                fillOpacity={0.8}
              />
            ))}
          </Bar>
          {showOI && (
            <Bar
              dataKey="openInterest"
              name="openInterest"
              fill="#a1a1a1"
              fillOpacity={0.5}
              radius={[4, 4, 0, 0]}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </motion.div>
  );
});
