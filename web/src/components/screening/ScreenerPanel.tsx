'use client';

import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Filter, X, RotateCcw, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FilterSlider } from './FilterSlider';
import { FilterDropdown } from './FilterDropdown';
import { ActiveFilters } from './ActiveFilters';
import type { SortField } from '@/types';

interface ScreenerPanelProps {
  filters: {
    underlying: string;
    contractType: string;
    minVolume: number;
    maxVolume: number;
    minOI: number;
    maxOI: number;
    minIV: number;
    maxIV: number;
    minDelta: number;
    maxDelta: number;
    expiryDaysMin: number;
    expiryDaysMax: number;
    sortBy: SortField;
    sortOrder: 'asc' | 'desc';
  };
  updateFilter: <K extends keyof typeof filters>(
    key: K,
    value: (typeof filters)[K]
  ) => void;
  resetFilters: () => void;
  activeFilterCount: number;
  isOpen?: boolean;
  onToggle?: () => void;
}

const sortOptions: { value: SortField; label: string }[] = [
  { value: 'volume', label: 'Volume' },
  { value: 'open_interest', label: 'Open Interest' },
  { value: 'implied_volatility', label: 'IV' },
  { value: 'delta', label: 'Delta' },
  { value: 'unusual_activity_score', label: 'Unusual Activity' },
  { value: 'expiration_date', label: 'Expiration' },
];

export const ScreenerPanel = memo(function ScreenerPanel({
  filters,
  updateFilter,
  resetFilters,
  activeFilterCount,
  isOpen = true,
  onToggle,
}: ScreenerPanelProps) {
  return (
    <div className="card">
      {/* Header */}
      <div
        className="card-header flex items-center justify-between cursor-pointer"
        onClick={onToggle}
      >
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-text-muted" />
          <span className="font-medium">Filters</span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 text-xs bg-white text-black rounded-full">
              {activeFilterCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {activeFilterCount > 0 && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={(e) => {
                e.stopPropagation();
                resetFilters();
              }}
              className="btn-ghost p-1.5 text-text-muted hover:text-text-primary"
              title="Reset filters"
            >
              <RotateCcw className="h-4 w-4" />
            </motion.button>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-text-muted transition-transform',
              isOpen && 'rotate-180'
            )}
          />
        </div>
      </div>

      {/* Collapsible content */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="card-body space-y-6">
              {/* Active filters */}
              {activeFilterCount > 0 && (
                <ActiveFilters filters={filters} onRemove={updateFilter} />
              )}

              {/* Symbol search */}
              <div>
                <label className="block text-xs text-text-muted mb-2">
                  Underlying Symbol
                </label>
                <input
                  type="text"
                  value={filters.underlying}
                  onChange={(e) =>
                    updateFilter('underlying', e.target.value.toUpperCase())
                  }
                  placeholder="e.g., AAPL, TSLA"
                  className="input"
                />
              </div>

              {/* Contract type */}
              <div>
                <label className="block text-xs text-text-muted mb-2">
                  Contract Type
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateFilter('contractType', '')}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-sm font-medium transition-colors',
                      filters.contractType === ''
                        ? 'bg-white text-black'
                        : 'bg-bg-tertiary text-text-secondary hover:text-text-primary'
                    )}
                  >
                    All
                  </button>
                  <button
                    onClick={() => updateFilter('contractType', 'call')}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-sm font-medium transition-colors',
                      filters.contractType === 'call'
                        ? 'bg-accent-green text-white'
                        : 'bg-bg-tertiary text-text-secondary hover:text-accent-green'
                    )}
                  >
                    Calls
                  </button>
                  <button
                    onClick={() => updateFilter('contractType', 'put')}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-sm font-medium transition-colors',
                      filters.contractType === 'put'
                        ? 'bg-accent-red text-white'
                        : 'bg-bg-tertiary text-text-secondary hover:text-accent-red'
                    )}
                  >
                    Puts
                  </button>
                </div>
              </div>

              {/* Volume range */}
              <FilterSlider
                label="Volume"
                minValue={filters.minVolume}
                maxValue={filters.maxVolume}
                onMinChange={(v) => updateFilter('minVolume', v)}
                onMaxChange={(v) => updateFilter('maxVolume', v)}
                min={0}
                max={100000}
                step={100}
                formatValue={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v)}
              />

              {/* Open Interest range */}
              <FilterSlider
                label="Open Interest"
                minValue={filters.minOI}
                maxValue={filters.maxOI}
                onMinChange={(v) => updateFilter('minOI', v)}
                onMaxChange={(v) => updateFilter('maxOI', v)}
                min={0}
                max={500000}
                step={1000}
                formatValue={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v)}
              />

              {/* IV range */}
              <FilterSlider
                label="Implied Volatility"
                minValue={filters.minIV}
                maxValue={filters.maxIV}
                onMinChange={(v) => updateFilter('minIV', v)}
                onMaxChange={(v) => updateFilter('maxIV', v)}
                min={0}
                max={3}
                step={0.01}
                formatValue={(v) => `${(v * 100).toFixed(0)}%`}
              />

              {/* Delta range */}
              <FilterSlider
                label="Delta"
                minValue={filters.minDelta}
                maxValue={filters.maxDelta}
                onMinChange={(v) => updateFilter('minDelta', v)}
                onMaxChange={(v) => updateFilter('maxDelta', v)}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => v.toFixed(2)}
              />

              {/* Expiry range */}
              <FilterSlider
                label="Days to Expiry"
                minValue={filters.expiryDaysMin}
                maxValue={filters.expiryDaysMax}
                onMinChange={(v) => updateFilter('expiryDaysMin', v)}
                onMaxChange={(v) => updateFilter('expiryDaysMax', v)}
                min={0}
                max={365}
                step={1}
                formatValue={(v) => `${v}d`}
              />

              {/* Sort */}
              <div className="grid grid-cols-2 gap-4">
                <FilterDropdown
                  label="Sort By"
                  value={filters.sortBy}
                  options={sortOptions}
                  onChange={(v) => updateFilter('sortBy', v as SortField)}
                />
                <FilterDropdown
                  label="Order"
                  value={filters.sortOrder}
                  options={[
                    { value: 'desc', label: 'Descending' },
                    { value: 'asc', label: 'Ascending' },
                  ]}
                  onChange={(v) => updateFilter('sortOrder', v as 'asc' | 'desc')}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
