'use client';

import { memo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { formatDelta } from '@/lib/utils';
import type { Greeks } from '@/types';

interface GreeksCardProps {
  greeks: Greeks;
  contractType?: 'call' | 'put';
  className?: string;
}

interface GreekGaugeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  color: string;
  format?: (v: number) => string;
}

export const GreeksCard = memo(function GreeksCard({
  greeks,
  contractType = 'call',
  className,
}: GreeksCardProps) {
  return (
    <div className={cn('card', className)}>
      <div className="card-header">
        <h3 className="text-sm font-medium">Greeks</h3>
      </div>
      <div className="card-body grid grid-cols-2 lg:grid-cols-5 gap-4">
        <GreekGauge
          label="Delta"
          value={greeks.delta}
          min={contractType === 'call' ? 0 : -1}
          max={contractType === 'call' ? 1 : 0}
          color={contractType === 'call' ? 'bg-accent-green' : 'bg-accent-red'}
        />
        <GreekGauge
          label="Gamma"
          value={greeks.gamma}
          min={0}
          max={0.1}
          color="bg-purple-500"
        />
        <GreekGauge
          label="Theta"
          value={greeks.theta}
          min={-0.5}
          max={0}
          color="bg-accent-red"
        />
        <GreekGauge
          label="Vega"
          value={greeks.vega}
          min={0}
          max={1}
          color="bg-blue-500"
        />
        <GreekGauge
          label="Rho"
          value={greeks.rho}
          min={-0.5}
          max={0.5}
          color="bg-yellow-500"
        />
      </div>
    </div>
  );
});

function GreekGauge({
  label,
  value,
  min,
  max,
  color,
  format = formatDelta,
}: GreekGaugeProps) {
  const percentage = ((value - min) / (max - min)) * 100;
  const clampedPercentage = Math.max(0, Math.min(100, percentage));

  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-xs text-text-muted uppercase tracking-wide">
        {label}
      </span>

      {/* Circular gauge */}
      <div className="relative w-16 h-16">
        <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
          {/* Background circle */}
          <circle
            cx="18"
            cy="18"
            r="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-bg-tertiary"
          />
          {/* Value arc */}
          <motion.circle
            cx="18"
            cy="18"
            r="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            className={color.replace('bg-', 'text-')}
            strokeDasharray={`${clampedPercentage * 0.88} 88`}
            initial={{ strokeDasharray: '0 88' }}
            animate={{ strokeDasharray: `${clampedPercentage * 0.88} 88` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </svg>

        {/* Center value */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-mono text-sm font-medium">{format(value)}</span>
        </div>
      </div>
    </div>
  );
}
