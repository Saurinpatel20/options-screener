'use client';

import { memo, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface FilterSliderProps {
  label: string;
  minValue: number;
  maxValue: number;
  onMinChange: (value: number) => void;
  onMaxChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  formatValue?: (value: number) => string | number;
  className?: string;
}

export const FilterSlider = memo(function FilterSlider({
  label,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  min,
  max,
  step = 1,
  formatValue = (v) => v,
  className,
}: FilterSliderProps) {
  const handleMinChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = parseFloat(e.target.value);
      onMinChange(Math.min(newValue, maxValue || max));
    },
    [onMinChange, maxValue, max]
  );

  const handleMaxChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = parseFloat(e.target.value);
      onMaxChange(Math.max(newValue, minValue || min));
    },
    [onMaxChange, minValue, min]
  );

  // Calculate percentages for the range track highlight
  const minPercent = ((minValue - min) / (max - min)) * 100;
  const maxPercent = ((maxValue - min) / (max - min)) * 100;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <label className="text-xs text-text-muted">{label}</label>
        <span className="text-xs font-mono text-text-secondary">
          {formatValue(minValue)} - {formatValue(maxValue || max)}
        </span>
      </div>

      <div className="relative h-6">
        {/* Track background */}
        <div className="absolute top-1/2 -translate-y-1/2 w-full h-1.5 bg-bg-tertiary rounded-full" />

        {/* Active range highlight */}
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1.5 bg-white/30 rounded-full"
          style={{
            left: `${minPercent}%`,
            width: `${(maxValue || max) === min ? 100 : maxPercent - minPercent}%`,
          }}
        />

        {/* Min slider */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={minValue}
          onChange={handleMinChange}
          className="absolute top-0 w-full h-6 appearance-none bg-transparent pointer-events-none z-10
            [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:cursor-pointer
            [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:border-2
            [&::-webkit-slider-thumb]:border-bg-primary"
        />

        {/* Max slider */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={maxValue || max}
          onChange={handleMaxChange}
          className="absolute top-0 w-full h-6 appearance-none bg-transparent pointer-events-none z-10
            [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:cursor-pointer
            [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:border-2
            [&::-webkit-slider-thumb]:border-bg-primary"
        />
      </div>

      {/* Quick preset buttons */}
      <div className="flex gap-1 flex-wrap">
        {getPresets(label, min, max).map((preset) => (
          <button
            key={preset.label}
            onClick={() => {
              onMinChange(preset.min);
              onMaxChange(preset.max);
            }}
            className={cn(
              'px-2 py-0.5 text-2xs rounded-md transition-colors',
              minValue === preset.min && maxValue === preset.max
                ? 'bg-white text-black'
                : 'bg-bg-tertiary text-text-muted hover:text-text-primary'
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
});

function getPresets(
  label: string,
  min: number,
  max: number
): { label: string; min: number; max: number }[] {
  switch (label.toLowerCase()) {
    case 'volume':
      return [
        { label: 'Any', min: 0, max: 0 },
        { label: '100+', min: 100, max: 0 },
        { label: '1K+', min: 1000, max: 0 },
        { label: '10K+', min: 10000, max: 0 },
      ];
    case 'open interest':
      return [
        { label: 'Any', min: 0, max: 0 },
        { label: '1K+', min: 1000, max: 0 },
        { label: '10K+', min: 10000, max: 0 },
        { label: '100K+', min: 100000, max: 0 },
      ];
    case 'implied volatility':
      return [
        { label: 'Any', min: 0, max: 0 },
        { label: '<30%', min: 0, max: 0.3 },
        { label: '30-60%', min: 0.3, max: 0.6 },
        { label: '>60%', min: 0.6, max: 0 },
      ];
    case 'delta':
      return [
        { label: 'Any', min: -1, max: 1 },
        { label: 'ITM', min: 0.5, max: 1 },
        { label: 'ATM', min: 0.4, max: 0.6 },
        { label: 'OTM', min: 0, max: 0.3 },
      ];
    case 'days to expiry':
      return [
        { label: 'Any', min: 0, max: 365 },
        { label: 'Weekly', min: 0, max: 7 },
        { label: 'Monthly', min: 0, max: 30 },
        { label: '30-90d', min: 30, max: 90 },
      ];
    default:
      return [];
  }
}
