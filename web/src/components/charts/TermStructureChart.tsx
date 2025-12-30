'use client';

import { memo, useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { motion } from 'framer-motion';
import type { TermStructurePoint } from '@/types';

interface TermStructureChartProps {
  data: TermStructurePoint[];
  height?: number;
  className?: string;
}

export const TermStructureChart = memo(function TermStructureChart({
  data,
  height = 200,
  className,
}: TermStructureChartProps) {
  const formattedData = useMemo(
    () =>
      data.map((d) => ({
        days: d.days_to_expiry,
        iv: d.atm_iv * 100,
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
        <AreaChart
          data={formattedData}
          margin={{ top: 5, right: 5, left: -20, bottom: 5 }}
        >
          <defs>
            <linearGradient id="ivGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis
            dataKey="days"
            tick={{ fill: '#6b6b6b', fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: '#2a2a2a' }}
            tickFormatter={(value) => `${value}d`}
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
            formatter={(value: number) => [`${value.toFixed(1)}%`, 'ATM IV']}
            labelFormatter={(days) => `${days} days`}
          />
          <Area
            type="monotone"
            dataKey="iv"
            stroke="#a855f7"
            strokeWidth={2}
            fill="url(#ivGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </motion.div>
  );
});
