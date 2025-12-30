'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart3,
  Zap,
  PieChart,
} from 'lucide-react';
import { ContractTable } from '@/components/data/ContractTable';
import { MetricBadge } from '@/components/data/MetricBadge';
import { ScreenerPanel } from '@/components/screening/ScreenerPanel';
import { VolumeChart } from '@/components/charts/VolumeChart';
import { PageLoader } from '@/components/common/LoadingSpinner';
import { useScreenerFilters } from '@/hooks/useScreener';
import { useScreener } from '@/hooks/useContracts';
import { useWebSocket } from '@/hooks/useWebSocket';
import type { OptionsContract, SortField } from '@/types';

// Mock data for demo (when no backend is connected)
const mockMarketData = {
  totalContracts: 2147832,
  totalVolume: 12547892,
  avgIV: 0.342,
  putCallRatio: 0.72,
  ivChange: 2.3,
  volumeChange: 15.7,
};

const mockVolumeData = [
  { label: 'AAPL', volume: 125000, openInterest: 450000, type: 'call' as const },
  { label: 'TSLA', volume: 98000, openInterest: 320000, type: 'call' as const },
  { label: 'SPY', volume: 89000, openInterest: 1200000, type: 'put' as const },
  { label: 'NVDA', volume: 76000, openInterest: 280000, type: 'call' as const },
  { label: 'QQQ', volume: 65000, openInterest: 890000, type: 'put' as const },
];

export default function DashboardPage() {
  const [isFilterOpen, setIsFilterOpen] = useState(true);
  const { filters, updateFilter, resetFilters, request, activeFilterCount } =
    useScreenerFilters();
  const { contracts, total, isLoading } = useScreener(request);
  const { updates, isConnected } = useWebSocket();

  // Track which contracts have been updated
  const [updatedTickers, setUpdatedTickers] = useState<Set<string>>(new Set());

  // Merge live updates with fetched data
  const mergedContracts = useMemo(() => {
    const contractMap = new Map(contracts.map((c) => [c.ticker, c]));
    updates.forEach((update, ticker) => {
      contractMap.set(ticker, { ...contractMap.get(ticker), ...update });
    });
    return Array.from(contractMap.values());
  }, [contracts, updates]);

  // Flash updated rows
  useEffect(() => {
    if (updates.size > 0) {
      setUpdatedTickers(new Set(updates.keys()));
      const timer = setTimeout(() => setUpdatedTickers(new Set()), 500);
      return () => clearTimeout(timer);
    }
  }, [updates]);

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
    // Navigate to contract detail page
    window.location.href = `/contract/${encodeURIComponent(contract.ticker)}`;
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4"
      >
        <MetricBadge
          label="Total Contracts"
          value={mockMarketData.totalContracts.toLocaleString()}
          variant="neutral"
        />
        <MetricBadge
          label="Today's Volume"
          value={`${(mockMarketData.totalVolume / 1000000).toFixed(1)}M`}
          change={mockMarketData.volumeChange}
          variant="positive"
        />
        <MetricBadge
          label="Average IV"
          value={`${(mockMarketData.avgIV * 100).toFixed(1)}%`}
          change={mockMarketData.ivChange}
          variant="default"
        />
        <MetricBadge
          label="Put/Call Ratio"
          value={mockMarketData.putCallRatio.toFixed(2)}
          variant="default"
        />
        <MetricBadge
          label="Connection"
          value={isConnected ? 'Live' : 'Offline'}
          variant={isConnected ? 'positive' : 'negative'}
        />
        <MetricBadge
          label="Screened"
          value={total.toLocaleString()}
          variant="neutral"
        />
      </motion.div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Screener Panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="lg:col-span-1"
        >
          <ScreenerPanel
            filters={filters}
            updateFilter={updateFilter}
            resetFilters={resetFilters}
            activeFilterCount={activeFilterCount}
            isOpen={isFilterOpen}
            onToggle={() => setIsFilterOpen(!isFilterOpen)}
          />

          {/* Quick Stats Card */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="card mt-4"
          >
            <div className="card-header flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-text-muted" />
              <span className="text-sm font-medium">Top Volume</span>
            </div>
            <div className="p-4">
              <VolumeChart data={mockVolumeData} height={180} showOI={false} />
            </div>
          </motion.div>
        </motion.div>

        {/* Contract Table */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="lg:col-span-3"
        >
          <div className="h-[calc(100vh-280px)]">
            {isLoading ? (
              <PageLoader />
            ) : (
              <ContractTable
                contracts={mergedContracts}
                sortBy={filters.sortBy}
                sortOrder={filters.sortOrder}
                onSort={handleSort}
                onRowClick={handleRowClick}
                updatedTickers={updatedTickers}
              />
            )}
          </div>
        </motion.div>
      </div>

      {/* Bottom Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.3 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {/* Unusual Activity */}
        <div className="card">
          <div className="card-header flex items-center gap-2">
            <Zap className="h-4 w-4 text-yellow-500" />
            <span className="text-sm font-medium">Unusual Activity</span>
          </div>
          <div className="p-4 space-y-2">
            {[
              { ticker: 'AAPL 150C 1/20', score: 0.92, volume: '12.5K' },
              { ticker: 'TSLA 200P 1/27', score: 0.87, volume: '8.2K' },
              { ticker: 'NVDA 500C 2/16', score: 0.85, volume: '6.8K' },
            ].map((item, i) => (
              <motion.div
                key={item.ticker}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.1 }}
                className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
              >
                <span className="text-sm font-mono">{item.ticker}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-text-muted">{item.volume}</span>
                  <div className="w-12 h-1.5 bg-bg-tertiary rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${item.score * 100}%` }}
                      transition={{ delay: 0.5 + i * 0.1, duration: 0.5 }}
                      className="h-full bg-yellow-500 rounded-full"
                    />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Market Movers */}
        <div className="card">
          <div className="card-header flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-accent-green" />
            <span className="text-sm font-medium">IV Gainers</span>
          </div>
          <div className="p-4 space-y-2">
            {[
              { ticker: 'GME', iv: 0.85, change: 15.2 },
              { ticker: 'AMC', iv: 0.72, change: 12.8 },
              { ticker: 'COIN', iv: 0.68, change: 8.5 },
            ].map((item, i) => (
              <motion.div
                key={item.ticker}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.1 }}
                className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
              >
                <span className="text-sm font-medium">{item.ticker}</span>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-mono">
                    {(item.iv * 100).toFixed(0)}%
                  </span>
                  <span className="text-xs text-accent-green">
                    +{item.change.toFixed(1)}%
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Put/Call Distribution */}
        <div className="card">
          <div className="card-header flex items-center gap-2">
            <PieChart className="h-4 w-4 text-text-muted" />
            <span className="text-sm font-medium">P/C Distribution</span>
          </div>
          <div className="p-4">
            <div className="flex items-center gap-4 mb-4">
              <div className="flex-1">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-text-muted">Calls</span>
                  <span className="text-accent-green">58%</span>
                </div>
                <div className="h-2 bg-bg-tertiary rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: '58%' }}
                    transition={{ delay: 0.5, duration: 0.5 }}
                    className="h-full bg-accent-green rounded-full"
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-text-muted">Puts</span>
                  <span className="text-accent-red">42%</span>
                </div>
                <div className="h-2 bg-bg-tertiary rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: '42%' }}
                    transition={{ delay: 0.6, duration: 0.5 }}
                    className="h-full bg-accent-red rounded-full"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
