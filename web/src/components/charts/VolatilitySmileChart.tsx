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
  ReferenceLine,
} from 'recharts';
import { motion } from 'framer-motion';
import type { VolatilitySmilePoint } from '@/types';

interface VolatilitySmileChartProps {
  data: VolatilitySmilePoint[];
  underlyingPrice?: number;
  height?: number;
  className?: string;
}

export const VolatilitySmileChart = memo(function VolatilitySmileChart({
  data,
  underlyingPrice,
  height = 200,
  className,
}: VolatilitySmileChartProps) {
  const formattedData = useMemo(
    () =>
      data.map((d) => ({
        strike: d.strike,
        moneyness: d.moneyness,
        iv: d.iv * 100,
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
        <LineChart
          data={formattedData}
          margin={{ top: 5, right: 5, left: -20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis
            dataKey="strike"
            tick={{ fill: '#6b6b6b', fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: '#2a2a2a' }}
            tickFormatter={(value) => `$${value}`}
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
            formatter={(value: number) => [`${value.toFixed(1)}%`, 'IV']}
            labelFormatter={(strike) => `Strike: $${strike}`}
          />
          {underlyingPrice && (
            <ReferenceLine
              x={underlyingPrice}
              stroke="#fafafa"
              strokeDasharray="3 3"
              label={{
                value: 'ATM',
                fill: '#6b6b6b',
                fontSize: 10,
                position: 'top',
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="iv"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={{ fill: '#3b82f6', r: 3 }}
            activeDot={{ r: 5, fill: '#3b82f6' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </motion.div>
  );
});
