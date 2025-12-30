'use client';

import { memo, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { motion } from 'framer-motion';

interface VolatilityChartProps {
  data: {
    date: string;
    iv: number;
    hv?: number;
  }[];
  height?: number;
  showHV?: boolean;
  className?: string;
}

export const VolatilityChart = memo(function VolatilityChart({
  data,
  height = 200,
  showHV = true,
  className,
}: VolatilityChartProps) {
  const formattedData = useMemo(
    () =>
      data.map((d) => ({
        ...d,
        iv: d.iv * 100,
        hv: d.hv ? d.hv * 100 : undefined,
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
        <LineChart data={formattedData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis
            dataKey="date"
            tick={{ fill: '#6b6b6b', fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: '#2a2a2a' }}
          />
          <YAxis
            tick={{ fill: '#6b6b6b', fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: '#2a2a2a' }}
            tickFormatter={(value) => `${value}%`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#141414',
              border: '1px solid #2a2a2a',
              borderRadius: '8px',
              fontSize: '12px',
            }}
            labelStyle={{ color: '#a1a1a1' }}
            formatter={(value: number) => [`${value.toFixed(1)}%`]}
          />
          <Legend
            wrapperStyle={{ fontSize: '10px', color: '#a1a1a1' }}
          />
          <Line
            type="monotone"
            dataKey="iv"
            name="IV"
            stroke="#ef4444"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: '#ef4444' }}
          />
          {showHV && (
            <Line
              type="monotone"
              dataKey="hv"
              name="HV"
              stroke="#22c55e"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#22c55e' }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </motion.div>
  );
});
