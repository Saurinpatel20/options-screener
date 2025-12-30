'use client';

import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Filter, Download, Save } from 'lucide-react';
import { ContractTable } from '@/components/data/ContractTable';
import { ScreenerPanel } from '@/components/screening/ScreenerPanel';
import { PageLoader } from '@/components/common/LoadingSpinner';
import { useScreenerFilters } from '@/hooks/useScreener';
import { useScreener } from '@/hooks/useContracts';
import type { OptionsContract, SortField } from '@/types';

export default function ScreenerPage() {
  const [isFilterOpen, setIsFilterOpen] = useState(true);
  const { filters, updateFilter, resetFilters, request, activeFilterCount, page, setPage } =
    useScreenerFilters();
  const { contracts, total, isLoading } = useScreener(request);

  const handleSort = useCallback(
    (field: SortField) => {
      if (filters.sortBy === field) {
        updateFilter('sortOrder', filters.sortOrder === 'asc' ? 'desc' : 'asc');
      } else {
        updateFilter('sortBy', field);
        updateFilter('sortOrder', 'desc');
      }
    },
    [filters.sortBy, filters.sortOrder, updateFilter]
  );

  const handleRowClick = useCallback((contract: OptionsContract) => {
    window.location.href = `/contract/${encodeURIComponent(contract.ticker)}`;
  }, []);

  const handleExport = useCallback(() => {
    // Export to CSV
    const headers = [
      'Ticker',
      'Underlying',
      'Type',
      'Strike',
      'Expiration',
      'Last',
      'Bid',
      'Ask',
      'Volume',
      'OI',
      'IV',
      'Delta',
    ];

    const rows = contracts.map((c) => [
      c.ticker,
      c.underlying_ticker,
      c.contract_type,
      c.strike_price,
      c.expiration_date,
      c.last_price,
      c.bid,
      c.ask,
      c.volume,
      c.open_interest,
      c.implied_volatility,
      c.delta,
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `options-screen-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  }, [contracts]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold">Options Screener</h1>
          <p className="text-sm text-text-muted mt-1">
            Filter and discover options contracts across 15+ metrics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleExport}
            className="btn btn-secondary flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Export
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="btn btn-secondary flex items-center gap-2"
          >
            <Save className="h-4 w-4" />
            Save Preset
          </motion.button>
        </div>
      </motion.div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Filters Panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-1 space-y-4"
        >
          <ScreenerPanel
            filters={filters}
            updateFilter={updateFilter}
            resetFilters={resetFilters}
            activeFilterCount={activeFilterCount}
            isOpen={isFilterOpen}
            onToggle={() => setIsFilterOpen(!isFilterOpen)}
          />

          {/* Saved Presets */}
          <div className="card">
            <div className="card-header">
              <span className="text-sm font-medium">Quick Presets</span>
            </div>
            <div className="p-3 space-y-2">
              {[
                { name: 'High Volume', desc: 'Vol > 1K, OI > 10K' },
                { name: 'High IV', desc: 'IV > 60%' },
                { name: 'Near Expiry', desc: 'Exp < 7 days' },
                { name: 'Deep ITM', desc: 'Delta > 0.7' },
                { name: 'Weekly Options', desc: 'Exp < 7 days, Vol > 500' },
              ].map((preset) => (
                <button
                  key={preset.name}
                  className="w-full text-left px-3 py-2 rounded-lg bg-bg-tertiary hover:bg-bg-hover transition-colors"
                >
                  <div className="text-sm font-medium">{preset.name}</div>
                  <div className="text-xs text-text-muted">{preset.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Results */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-3"
        >
          {/* Results Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <span className="text-sm text-text-muted">
                {total.toLocaleString()} contracts found
              </span>
              {activeFilterCount > 0 && (
                <span className="text-xs px-2 py-1 bg-bg-tertiary rounded-full">
                  {activeFilterCount} filters active
                </span>
              )}
            </div>

            {/* Pagination */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
                className="btn-ghost px-3 py-1 text-sm disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-text-muted">
                Page {page + 1} of {Math.ceil(total / 100)}
              </span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={(page + 1) * 100 >= total}
                className="btn-ghost px-3 py-1 text-sm disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="h-[calc(100vh-320px)]">
            {isLoading ? (
              <PageLoader />
            ) : (
              <ContractTable
                contracts={contracts}
                sortBy={filters.sortBy}
                sortOrder={filters.sortOrder}
                onSort={handleSort}
                onRowClick={handleRowClick}
              />
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
