'use client';

import { memo, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  formatCurrency,
  formatNumber,
  formatCompact,
  formatPercent,
  formatDelta,
  formatDate,
  daysUntilExpiry,
  getExpiryColor,
  getChangeColor,
  getIVColor,
} from '@/lib/utils';
import type { OptionsContract, TableColumn } from '@/types';

interface ContractRowProps {
  contract: OptionsContract;
  columns: TableColumn[];
  onClick?: () => void;
  isUpdated?: boolean;
}

export const ContractRow = memo(function ContractRow({
  contract,
  columns,
  onClick,
  isUpdated = false,
}: ContractRowProps) {
  const [flashClass, setFlashClass] = useState('');

  useEffect(() => {
    if (isUpdated) {
      setFlashClass('animate-flash-green');
      const timer = setTimeout(() => setFlashClass(''), 500);
      return () => clearTimeout(timer);
    }
  }, [isUpdated]);

  const renderCell = (column: TableColumn) => {
    const value = contract[column.key as keyof OptionsContract];

    switch (column.key) {
      case 'ticker':
        return (
          <div className="flex flex-col">
            <span className="font-mono text-sm text-text-primary truncate">
              {contract.underlying_ticker}
            </span>
            <span className="text-2xs text-text-muted truncate">
              {contract.ticker.replace('O:', '')}
            </span>
          </div>
        );

      case 'contract_type':
        return (
          <span
            className={cn(
              'badge text-xs uppercase',
              contract.contract_type === 'call' ? 'badge-call' : 'badge-put'
            )}
          >
            {contract.contract_type}
          </span>
        );

      case 'strike_price':
        return (
          <span className="font-mono">{formatCurrency(contract.strike_price)}</span>
        );

      case 'expiration_date':
        const days = daysUntilExpiry(contract.expiration_date);
        return (
          <div className="flex flex-col">
            <span className="font-mono text-sm">
              {formatDate(contract.expiration_date)}
            </span>
            <span className={cn('text-2xs', getExpiryColor(days))}>{days}d</span>
          </div>
        );

      case 'last_price':
        return (
          <span className="font-mono">{formatCurrency(contract.last_price)}</span>
        );

      case 'bid':
        return <span className="font-mono">{formatCurrency(contract.bid)}</span>;

      case 'ask':
        return <span className="font-mono">{formatCurrency(contract.ask)}</span>;

      case 'volume':
        return (
          <span
            className={cn(
              'font-mono',
              (contract.volume || 0) >= 1000 && 'text-accent-green'
            )}
          >
            {formatCompact(contract.volume)}
          </span>
        );

      case 'open_interest':
        return (
          <span className="font-mono">{formatCompact(contract.open_interest)}</span>
        );

      case 'implied_volatility':
        return (
          <span
            className={cn('font-mono', getIVColor(contract.implied_volatility))}
          >
            {formatPercent(contract.implied_volatility)}
          </span>
        );

      case 'delta':
        return (
          <span
            className={cn(
              'font-mono',
              contract.contract_type === 'call'
                ? 'text-accent-green'
                : 'text-accent-red'
            )}
          >
            {formatDelta(contract.delta)}
          </span>
        );

      case 'gamma':
        return (
          <span className="font-mono text-text-secondary">
            {formatDelta(contract.gamma)}
          </span>
        );

      case 'theta':
        return (
          <span className="font-mono text-accent-red">
            {formatDelta(contract.theta)}
          </span>
        );

      case 'unusual_activity_score':
        const score = contract.unusual_activity_score || 0;
        return (
          <div className="flex items-center gap-2">
            <div className="w-12 h-1.5 bg-bg-tertiary rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${score * 100}%` }}
                className={cn(
                  'h-full rounded-full',
                  score >= 0.7
                    ? 'bg-accent-green'
                    : score >= 0.4
                    ? 'bg-yellow-500'
                    : 'bg-text-muted'
                )}
              />
            </div>
            <span className="text-2xs text-text-muted">
              {(score * 100).toFixed(0)}
            </span>
          </div>
        );

      default:
        if (typeof value === 'number') {
          return <span className="font-mono">{formatNumber(value)}</span>;
        }
        return <span className="text-text-secondary">{String(value || '-')}</span>;
    }
  };

  return (
    <motion.div
      className={cn(
        'flex items-center h-full border-b border-border/30 hover:bg-bg-tertiary cursor-pointer transition-colors',
        flashClass
      )}
      onClick={onClick}
      whileHover={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}
    >
      {columns.map((column) => (
        <div
          key={column.key}
          className="px-3 py-2"
          style={{ width: column.width, minWidth: column.width }}
        >
          {renderCell(column)}
        </div>
      ))}
    </motion.div>
  );
});
