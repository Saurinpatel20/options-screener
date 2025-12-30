'use client';

import { useRef, useMemo, memo, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OptionsContract, SortField, TableColumn } from '@/types';
import { ContractRow } from './ContractRow';

interface ContractTableProps {
  contracts: OptionsContract[];
  isLoading?: boolean;
  sortBy?: SortField;
  sortOrder?: 'asc' | 'desc';
  onSort?: (field: SortField) => void;
  onRowClick?: (contract: OptionsContract) => void;
  updatedTickers?: Set<string>;
}

const columns: TableColumn[] = [
  { key: 'ticker', label: 'Contract', width: 200, sortable: false },
  { key: 'contract_type', label: 'Type', width: 70, sortable: false },
  { key: 'strike_price', label: 'Strike', width: 90, sortable: false },
  { key: 'expiration_date', label: 'Exp', width: 90, sortable: true },
  { key: 'last_price', label: 'Last', width: 80, sortable: false },
  { key: 'bid', label: 'Bid', width: 70, sortable: false },
  { key: 'ask', label: 'Ask', width: 70, sortable: false },
  { key: 'volume', label: 'Volume', width: 90, sortable: true },
  { key: 'open_interest', label: 'OI', width: 90, sortable: true },
  { key: 'implied_volatility', label: 'IV', width: 80, sortable: true },
  { key: 'delta', label: 'Delta', width: 80, sortable: true },
  { key: 'gamma', label: 'Gamma', width: 80, sortable: false },
  { key: 'theta', label: 'Theta', width: 80, sortable: false },
  { key: 'unusual_activity_score', label: 'Unusual', width: 80, sortable: true },
];

const ROW_HEIGHT = 44;

export const ContractTable = memo(function ContractTable({
  contracts,
  isLoading = false,
  sortBy = 'volume',
  sortOrder = 'desc',
  onSort,
  onRowClick,
  updatedTickers = new Set(),
}: ContractTableProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: contracts.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  });

  const handleSort = useCallback(
    (field: string) => {
      if (onSort && columns.find((c) => c.key === field)?.sortable) {
        onSort(field as SortField);
      }
    },
    [onSort]
  );

  const totalWidth = useMemo(
    () => columns.reduce((sum, col) => sum + (col.width || 100), 0),
    []
  );

  if (isLoading) {
    return <TableSkeleton />;
  }

  return (
    <div className="flex flex-col h-full border border-border rounded-lg overflow-hidden bg-bg-secondary">
      {/* Header */}
      <div
        className="flex bg-bg-tertiary border-b border-border sticky top-0 z-10"
        style={{ minWidth: totalWidth }}
      >
        {columns.map((column) => (
          <div
            key={column.key}
            className={cn(
              'flex items-center gap-1 px-3 py-3 text-xs font-medium text-text-secondary',
              column.sortable && 'cursor-pointer hover:text-text-primary'
            )}
            style={{ width: column.width, minWidth: column.width }}
            onClick={() => handleSort(column.key)}
          >
            <span>{column.label}</span>
            {column.sortable && (
              <span className="ml-1">
                {sortBy === column.key ? (
                  sortOrder === 'asc' ? (
                    <ArrowUp className="h-3 w-3" />
                  ) : (
                    <ArrowDown className="h-3 w-3" />
                  )
                ) : (
                  <ArrowUpDown className="h-3 w-3 opacity-30" />
                )}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Virtual scrolling body */}
      <div ref={parentRef} className="flex-1 overflow-auto">
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
            minWidth: totalWidth,
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const contract = contracts[virtualRow.index];
            const isUpdated = updatedTickers.has(contract.ticker);

            return (
              <div
                key={contract.ticker}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <ContractRow
                  contract={contract}
                  columns={columns}
                  onClick={() => onRowClick?.(contract)}
                  isUpdated={isUpdated}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-border bg-bg-tertiary text-xs text-text-muted">
        Showing {contracts.length.toLocaleString()} contracts
      </div>
    </div>
  );
});

function TableSkeleton() {
  return (
    <div className="flex flex-col h-full border border-border rounded-lg overflow-hidden bg-bg-secondary">
      <div className="flex bg-bg-tertiary border-b border-border">
        {columns.map((column) => (
          <div
            key={column.key}
            className="px-3 py-3"
            style={{ width: column.width }}
          >
            <div className="h-4 skeleton w-16" />
          </div>
        ))}
      </div>
      <div className="flex-1 p-2 space-y-2">
        {Array.from({ length: 15 }).map((_, i) => (
          <div key={i} className="h-10 skeleton rounded" />
        ))}
      </div>
    </div>
  );
}
