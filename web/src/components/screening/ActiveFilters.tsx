'use client';

import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface ActiveFiltersProps {
  filters: Record<string, unknown>;
  onRemove: (key: string, value: unknown) => void;
}

export const ActiveFilters = memo(function ActiveFilters({
  filters,
  onRemove,
}: ActiveFiltersProps) {
  const chips = getActiveFilterChips(filters);

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <AnimatePresence mode="popLayout">
        {chips.map((chip) => (
          <motion.div
            key={chip.key}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            layout
            className="inline-flex items-center gap-1.5 px-2 py-1 bg-bg-tertiary border border-border rounded-full text-xs"
          >
            <span className="text-text-muted">{chip.label}:</span>
            <span className="text-text-primary">{chip.value}</span>
            <button
              onClick={() => onRemove(chip.resetKey, chip.resetValue)}
              className="p-0.5 rounded-full hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
});

interface FilterChip {
  key: string;
  label: string;
  value: string;
  resetKey: string;
  resetValue: unknown;
}

function getActiveFilterChips(
  filters: Record<string, unknown>
): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.underlying) {
    chips.push({
      key: 'underlying',
      label: 'Symbol',
      value: String(filters.underlying),
      resetKey: 'underlying',
      resetValue: '',
    });
  }

  if (filters.contractType) {
    chips.push({
      key: 'contractType',
      label: 'Type',
      value: String(filters.contractType).toUpperCase(),
      resetKey: 'contractType',
      resetValue: '',
    });
  }

  if ((filters.minVolume as number) > 0) {
    const val = filters.minVolume as number;
    chips.push({
      key: 'minVolume',
      label: 'Min Vol',
      value: val >= 1000 ? `${(val / 1000).toFixed(0)}K` : String(val),
      resetKey: 'minVolume',
      resetValue: 0,
    });
  }

  if ((filters.maxVolume as number) > 0) {
    const val = filters.maxVolume as number;
    chips.push({
      key: 'maxVolume',
      label: 'Max Vol',
      value: val >= 1000 ? `${(val / 1000).toFixed(0)}K` : String(val),
      resetKey: 'maxVolume',
      resetValue: 0,
    });
  }

  if ((filters.minOI as number) > 0) {
    const val = filters.minOI as number;
    chips.push({
      key: 'minOI',
      label: 'Min OI',
      value: val >= 1000 ? `${(val / 1000).toFixed(0)}K` : String(val),
      resetKey: 'minOI',
      resetValue: 0,
    });
  }

  if ((filters.minIV as number) > 0) {
    chips.push({
      key: 'minIV',
      label: 'Min IV',
      value: `${((filters.minIV as number) * 100).toFixed(0)}%`,
      resetKey: 'minIV',
      resetValue: 0,
    });
  }

  if ((filters.maxIV as number) > 0) {
    chips.push({
      key: 'maxIV',
      label: 'Max IV',
      value: `${((filters.maxIV as number) * 100).toFixed(0)}%`,
      resetKey: 'maxIV',
      resetValue: 0,
    });
  }

  if ((filters.minDelta as number) > -1) {
    chips.push({
      key: 'minDelta',
      label: 'Min Delta',
      value: (filters.minDelta as number).toFixed(2),
      resetKey: 'minDelta',
      resetValue: -1,
    });
  }

  if ((filters.maxDelta as number) < 1) {
    chips.push({
      key: 'maxDelta',
      label: 'Max Delta',
      value: (filters.maxDelta as number).toFixed(2),
      resetKey: 'maxDelta',
      resetValue: 1,
    });
  }

  if ((filters.expiryDaysMin as number) > 0) {
    chips.push({
      key: 'expiryDaysMin',
      label: 'Min Exp',
      value: `${filters.expiryDaysMin}d`,
      resetKey: 'expiryDaysMin',
      resetValue: 0,
    });
  }

  if ((filters.expiryDaysMax as number) < 365) {
    chips.push({
      key: 'expiryDaysMax',
      label: 'Max Exp',
      value: `${filters.expiryDaysMax}d`,
      resetKey: 'expiryDaysMax',
      resetValue: 365,
    });
  }

  return chips;
}
