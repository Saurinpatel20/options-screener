'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Star,
  TrendingUp,
  TrendingDown,
  Activity,
  Clock,
} from 'lucide-react';
import { GreeksCard } from '@/components/data/GreeksCard';
import { MetricBadge } from '@/components/data/MetricBadge';
import { VolatilityChart } from '@/components/charts/VolatilityChart';
import { TermStructureChart } from '@/components/charts/TermStructureChart';
import { PageLoader } from '@/components/common/LoadingSpinner';
import { useContract } from '@/hooks/useContracts';
import {
  formatCurrency,
  formatPercent,
  formatCompact,
  formatDate,
  daysUntilExpiry,
  cn,
} from '@/lib/utils';
import type { OptionsContract, Greeks } from '@/types';

// Mock data for charts
const mockVolatilityHistory = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0],
  iv: 0.3 + Math.random() * 0.2,
  hv: 0.25 + Math.random() * 0.15,
}));

const mockTermStructure = [
  { days_to_expiry: 7, atm_iv: 0.35 },
  { days_to_expiry: 14, atm_iv: 0.32 },
  { days_to_expiry: 30, atm_iv: 0.30 },
  { days_to_expiry: 60, atm_iv: 0.28 },
  { days_to_expiry: 90, atm_iv: 0.27 },
];

export default function ContractDetailPage() {
  const params = useParams();
  const router = useRouter();
  const ticker = decodeURIComponent(params.id as string);
  const { contract, isLoading, error } = useContract(ticker);
  const [isWatchlisted, setIsWatchlisted] = useState(false);

  if (isLoading) {
    return <PageLoader />;
  }

  if (error || !contract) {
    return (
      <div className="flex flex-col items-center justify-center h-[400px] space-y-4">
        <p className="text-text-muted">Contract not found</p>
        <button
          onClick={() => router.back()}
          className="btn btn-secondary"
        >
          Go Back
        </button>
      </div>
    );
  }

  const days = daysUntilExpiry(contract.expiration_date);

  const greeks: Greeks = {
    delta: contract.delta || 0,
    gamma: contract.gamma || 0,
    theta: contract.theta || 0,
    vega: contract.vega || 0,
    rho: contract.rho || 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="btn-ghost p-2 rounded-lg"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">
                {contract.underlying_ticker}
              </h1>
              <span
                className={cn(
                  'badge text-sm uppercase',
                  contract.contract_type === 'call' ? 'badge-call' : 'badge-put'
                )}
              >
                {contract.contract_type}
              </span>
            </div>
            <p className="text-sm text-text-muted font-mono mt-1">
              {contract.ticker}
            </p>
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsWatchlisted(!isWatchlisted)}
          className={cn(
            'btn flex items-center gap-2',
            isWatchlisted
              ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/30'
              : 'btn-secondary'
          )}
        >
          <Star
            className={cn('h-4 w-4', isWatchlisted && 'fill-current')}
          />
          {isWatchlisted ? 'Watchlisted' : 'Add to Watchlist'}
        </motion.button>
      </motion.div>

      {/* Key Metrics */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4"
      >
        <MetricBadge
          label="Strike"
          value={formatCurrency(contract.strike_price)}
          size="lg"
        />
        <MetricBadge
          label="Expiration"
          value={formatDate(contract.expiration_date)}
          size="lg"
          variant={days <= 7 ? 'negative' : 'default'}
        />
        <MetricBadge
          label="Last Price"
          value={formatCurrency(contract.last_price)}
          size="lg"
        />
        <MetricBadge
          label="Bid / Ask"
          value={`${formatCurrency(contract.bid)} / ${formatCurrency(contract.ask)}`}
          size="lg"
        />
        <MetricBadge
          label="Volume"
          value={formatCompact(contract.volume)}
          size="lg"
          variant={(contract.volume || 0) >= 1000 ? 'positive' : 'default'}
        />
        <MetricBadge
          label="Open Interest"
          value={formatCompact(contract.open_interest)}
          size="lg"
        />
      </motion.div>

      {/* Greeks and Volatility */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Greeks */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          <GreeksCard
            greeks={greeks}
            contractType={contract.contract_type}
          />
        </motion.div>

        {/* Volatility Metrics */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="card"
        >
          <div className="card-header">
            <h3 className="text-sm font-medium">Volatility</h3>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-xs text-text-muted mb-1">Implied Vol</p>
                <p className="text-xl font-mono font-medium text-accent-red">
                  {formatPercent(contract.implied_volatility)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted mb-1">Historical Vol</p>
                <p className="text-xl font-mono font-medium text-accent-green">
                  {formatPercent(contract.historical_volatility)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted mb-1">IV Rank</p>
                <p className="text-xl font-mono font-medium">
                  {contract.iv_rank?.toFixed(0) || '-'}%
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted mb-1">IV/HV Ratio</p>
                <p className="text-xl font-mono font-medium">
                  {contract.iv_hv_ratio?.toFixed(2) || '-'}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Volatility History */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card"
        >
          <div className="card-header flex items-center gap-2">
            <Activity className="h-4 w-4 text-text-muted" />
            <span className="text-sm font-medium">30-Day IV vs HV</span>
          </div>
          <div className="p-4">
            <VolatilityChart data={mockVolatilityHistory} height={250} />
          </div>
        </motion.div>

        {/* Term Structure */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="card"
        >
          <div className="card-header flex items-center gap-2">
            <Clock className="h-4 w-4 text-text-muted" />
            <span className="text-sm font-medium">IV Term Structure</span>
          </div>
          <div className="p-4">
            <TermStructureChart data={mockTermStructure} height={250} />
          </div>
        </motion.div>
      </div>

      {/* Additional Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="card"
      >
        <div className="card-header">
          <h3 className="text-sm font-medium">Contract Details</h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-text-muted mb-1">Spread</p>
              <p className="font-mono">
                {formatCurrency(contract.spread)} ({formatPercent(contract.spread_pct ? contract.spread_pct / 100 : 0)})
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">Mid Price</p>
              <p className="font-mono">{formatCurrency(contract.mid_price)}</p>
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">Vol/OI Ratio</p>
              <p className="font-mono">
                {contract.volume_oi_ratio?.toFixed(2) || '-'}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">Days to Expiry</p>
              <p
                className={cn(
                  'font-mono',
                  days <= 7 && 'text-accent-red',
                  days > 30 && 'text-accent-green'
                )}
              >
                {days}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">Underlying Price</p>
              <p className="font-mono">
                {formatCurrency(contract.underlying_price)}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">Underlying Change</p>
              <p
                className={cn(
                  'font-mono',
                  (contract.underlying_change_pct || 0) > 0
                    ? 'text-accent-green'
                    : 'text-accent-red'
                )}
              >
                {formatPercent(contract.underlying_change_pct)}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">Unusual Activity</p>
              <div className="flex items-center gap-2">
                <div className="w-16 h-1.5 bg-bg-tertiary rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full',
                      (contract.unusual_activity_score || 0) >= 0.7
                        ? 'bg-accent-green'
                        : 'bg-text-muted'
                    )}
                    style={{
                      width: `${(contract.unusual_activity_score || 0) * 100}%`,
                    }}
                  />
                </div>
                <span className="text-xs">
                  {((contract.unusual_activity_score || 0) * 100).toFixed(0)}%
                </span>
              </div>
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">Last Updated</p>
              <p className="font-mono text-xs">
                {contract.last_updated
                  ? new Date(contract.last_updated).toLocaleString()
                  : '-'}
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
