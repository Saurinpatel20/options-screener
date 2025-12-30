'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, Trash2, Bell, Plus, Search } from 'lucide-react';
import { ContractTable } from '@/components/data/ContractTable';
import { MetricBadge } from '@/components/data/MetricBadge';
import type { OptionsContract, SortField } from '@/types';

// Mock watchlist data
const mockWatchlist: OptionsContract[] = [
  {
    _id: '1',
    ticker: 'O:AAPL240119C00190000',
    underlying_ticker: 'AAPL',
    contract_type: 'call',
    strike_price: 190,
    expiration_date: '2024-01-19T21:00:00Z',
    last_price: 5.25,
    bid: 5.20,
    ask: 5.30,
    volume: 15420,
    open_interest: 45000,
    implied_volatility: 0.28,
    delta: 0.55,
    gamma: 0.045,
    theta: -0.08,
    vega: 0.12,
    rho: 0.03,
  },
  {
    _id: '2',
    ticker: 'O:TSLA240126P00250000',
    underlying_ticker: 'TSLA',
    contract_type: 'put',
    strike_price: 250,
    expiration_date: '2024-01-26T21:00:00Z',
    last_price: 8.75,
    bid: 8.70,
    ask: 8.80,
    volume: 8920,
    open_interest: 32000,
    implied_volatility: 0.52,
    delta: -0.42,
    gamma: 0.032,
    theta: -0.15,
    vega: 0.28,
    rho: -0.05,
  },
];

export default function WatchlistPage() {
  const [watchlist, setWatchlist] = useState(mockWatchlist);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('volume');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const handleSort = useCallback(
    (field: SortField) => {
      if (sortBy === field) {
        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
      } else {
        setSortBy(field);
        setSortOrder('desc');
      }
    },
    [sortBy, sortOrder]
  );

  const handleRemove = useCallback((ticker: string) => {
    setWatchlist((prev) => prev.filter((c) => c.ticker !== ticker));
  }, []);

  const handleRowClick = useCallback((contract: OptionsContract) => {
    window.location.href = `/contract/${encodeURIComponent(contract.ticker)}`;
  }, []);

  const filteredWatchlist = watchlist.filter(
    (c) =>
      c.ticker.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.underlying_ticker.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Star className="h-6 w-6 text-yellow-500 fill-current" />
            Watchlist
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Track your favorite options contracts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="btn btn-secondary flex items-center gap-2"
          >
            <Bell className="h-4 w-4" />
            Set Alerts
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="btn btn-primary flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Contract
          </motion.button>
        </div>
      </motion.div>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4"
      >
        <MetricBadge
          label="Contracts"
          value={watchlist.length.toString()}
          size="lg"
        />
        <MetricBadge
          label="Total Volume"
          value={`${(watchlist.reduce((sum, c) => sum + (c.volume || 0), 0) / 1000).toFixed(1)}K`}
          size="lg"
          variant="positive"
        />
        <MetricBadge
          label="Avg IV"
          value={`${(
            (watchlist.reduce((sum, c) => sum + (c.implied_volatility || 0), 0) /
              watchlist.length) *
            100
          ).toFixed(1)}%`}
          size="lg"
        />
        <MetricBadge
          label="Expiring Soon"
          value={watchlist.filter((c) => {
            const days = Math.ceil(
              (new Date(c.expiration_date).getTime() - Date.now()) /
                (1000 * 60 * 60 * 24)
            );
            return days <= 7;
          }).length.toString()}
          size="lg"
          variant="negative"
        />
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="relative max-w-md"
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search watchlist..."
          className="input pl-10"
        />
      </motion.div>

      {/* Watchlist Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        {filteredWatchlist.length === 0 ? (
          <div className="card">
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Star className="h-12 w-12 text-text-muted mb-4" />
              <h3 className="text-lg font-medium mb-2">No contracts in watchlist</h3>
              <p className="text-sm text-text-muted mb-4">
                Add contracts to your watchlist to track them here
              </p>
              <button className="btn btn-primary">
                <Plus className="h-4 w-4 mr-2" />
                Add Contract
              </button>
            </div>
          </div>
        ) : (
          <div className="h-[calc(100vh-400px)]">
            <ContractTable
              contracts={filteredWatchlist}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={handleSort}
              onRowClick={handleRowClick}
            />
          </div>
        )}
      </motion.div>

      {/* Quick Actions */}
      {filteredWatchlist.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex items-center gap-4"
        >
          <button className="btn-ghost text-sm text-text-muted hover:text-accent-red flex items-center gap-1">
            <Trash2 className="h-4 w-4" />
            Clear All
          </button>
        </motion.div>
      )}
    </div>
  );
}
