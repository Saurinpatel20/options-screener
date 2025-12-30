'use client';

import { useState, useCallback, useMemo } from 'react';
import type { ScreenerRequest, ContractType, SortField } from '@/types';

interface ScreenerState {
  underlying: string;
  contractType: ContractType | '';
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
}

const defaultState: ScreenerState = {
  underlying: '',
  contractType: '',
  minVolume: 0,
  maxVolume: 0,
  minOI: 0,
  maxOI: 0,
  minIV: 0,
  maxIV: 0,
  minDelta: -1,
  maxDelta: 1,
  expiryDaysMin: 0,
  expiryDaysMax: 365,
  sortBy: 'volume',
  sortOrder: 'desc',
};

export function useScreenerFilters() {
  const [filters, setFilters] = useState<ScreenerState>(defaultState);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(100);

  const updateFilter = useCallback(
    <K extends keyof ScreenerState>(key: K, value: ScreenerState[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
      setPage(0); // Reset to first page when filters change
    },
    []
  );

  const resetFilters = useCallback(() => {
    setFilters(defaultState);
    setPage(0);
  }, []);

  const request = useMemo((): ScreenerRequest => {
    const req: ScreenerRequest = {
      sort_by: filters.sortBy,
      sort_order: filters.sortOrder,
      limit,
      offset: page * limit,
    };

    if (filters.underlying) req.underlying = filters.underlying;
    if (filters.contractType) req.contract_type = filters.contractType as ContractType;
    if (filters.minVolume > 0) req.min_volume = filters.minVolume;
    if (filters.maxVolume > 0) req.max_volume = filters.maxVolume;
    if (filters.minOI > 0) req.min_oi = filters.minOI;
    if (filters.maxOI > 0) req.max_oi = filters.maxOI;
    if (filters.minIV > 0) req.min_iv = filters.minIV;
    if (filters.maxIV > 0) req.max_iv = filters.maxIV;
    if (filters.minDelta > -1) req.min_delta = filters.minDelta;
    if (filters.maxDelta < 1) req.max_delta = filters.maxDelta;
    if (filters.expiryDaysMin > 0) req.expiry_days_min = filters.expiryDaysMin;
    if (filters.expiryDaysMax < 365) req.expiry_days_max = filters.expiryDaysMax;

    return req;
  }, [filters, page, limit]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.underlying) count++;
    if (filters.contractType) count++;
    if (filters.minVolume > 0 || filters.maxVolume > 0) count++;
    if (filters.minOI > 0 || filters.maxOI > 0) count++;
    if (filters.minIV > 0 || filters.maxIV > 0) count++;
    if (filters.minDelta > -1 || filters.maxDelta < 1) count++;
    if (filters.expiryDaysMin > 0 || filters.expiryDaysMax < 365) count++;
    return count;
  }, [filters]);

  return {
    filters,
    updateFilter,
    resetFilters,
    request,
    activeFilterCount,
    page,
    setPage,
    limit,
    setLimit,
  };
}
