'use client';

import useSWR from 'swr';
import { fetchContracts, screenContracts } from '@/lib/api';
import type { OptionsContract, ScreenerRequest, ScreenerResponse } from '@/types';

interface UseContractsOptions {
  underlying?: string;
  contract_type?: 'call' | 'put';
  limit?: number;
  offset?: number;
}

export function useContracts(options: UseContractsOptions = {}) {
  const { underlying, contract_type, limit = 100, offset = 0 } = options;

  const key = ['contracts', underlying, contract_type, limit, offset].join('-');

  const { data, error, isLoading, mutate } = useSWR(
    key,
    () => fetchContracts({ underlying, contract_type, limit, offset }),
    {
      refreshInterval: 30000, // Refresh every 30 seconds
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  return {
    contracts: data?.contracts || [],
    total: data?.total || 0,
    isLoading,
    error,
    mutate,
  };
}

export function useScreener(request: ScreenerRequest | null) {
  const key = request ? ['screen', JSON.stringify(request)] : null;

  const { data, error, isLoading, mutate } = useSWR<ScreenerResponse>(
    key,
    () => (request ? screenContracts(request) : Promise.reject('No request')),
    {
      refreshInterval: 30000,
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  return {
    contracts: data?.contracts || [],
    total: data?.total || 0,
    page: data?.page || 1,
    limit: data?.limit || 100,
    isLoading,
    error,
    mutate,
  };
}

export function useContract(ticker: string | null) {
  const { data, error, isLoading, mutate } = useSWR(
    ticker ? ['contract', ticker] : null,
    async () => {
      const res = await fetch(`/api/contracts/${encodeURIComponent(ticker!)}`);
      if (!res.ok) throw new Error('Failed to fetch contract');
      return res.json() as Promise<OptionsContract>;
    },
    {
      refreshInterval: 10000,
      revalidateOnFocus: false,
    }
  );

  return {
    contract: data,
    isLoading,
    error,
    mutate,
  };
}
