'use client';

import { memo } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MetricBadgeProps {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'positive' | 'negative' | 'neutral';
  className?: string;
}

export const MetricBadge = memo(function MetricBadge({
  label,
  value,
  change,
  changeLabel,
  size = 'md',
  variant = 'default',
  className,
}: MetricBadgeProps) {
  const sizeClasses = {
    sm: 'px-2 py-1',
    md: 'px-3 py-2',
    lg: 'px-4 py-3',
  };

  const textSizes = {
    sm: { label: 'text-2xs', value: 'text-sm' },
    md: { label: 'text-xs', value: 'text-base' },
    lg: { label: 'text-sm', value: 'text-xl' },
  };

  const variantClasses = {
    default: 'bg-bg-tertiary',
    positive: 'bg-accent-green-bg border border-accent-green/30',
    negative: 'bg-accent-red-bg border border-accent-red/30',
    neutral: 'bg-bg-tertiary border border-border',
  };

  const changeColor =
    change === undefined
      ? 'text-text-muted'
      : change > 0
      ? 'text-accent-green'
      : change < 0
      ? 'text-accent-red'
      : 'text-text-muted';

  const ChangeIcon =
    change === undefined
      ? null
      : change > 0
      ? TrendingUp
      : change < 0
      ? TrendingDown
      : Minus;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        'rounded-lg',
        sizeClasses[size],
        variantClasses[variant],
        className
      )}
    >
      <div className={cn('text-text-muted mb-0.5', textSizes[size].label)}>
        {label}
      </div>
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'font-mono font-medium',
            textSizes[size].value,
            variant === 'positive' && 'text-accent-green',
            variant === 'negative' && 'text-accent-red'
          )}
        >
          {value}
        </span>

        {change !== undefined && (
          <div className={cn('flex items-center gap-0.5 text-xs', changeColor)}>
            {ChangeIcon && <ChangeIcon className="w-3 h-3" />}
            <span>
              {change > 0 ? '+' : ''}
              {typeof change === 'number' ? change.toFixed(2) : change}
              {changeLabel ? ` ${changeLabel}` : '%'}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
});
