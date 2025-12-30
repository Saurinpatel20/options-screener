import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(
  value: number | undefined | null,
  decimals: number = 2
): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCurrency(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPercent(
  value: number | undefined | null,
  decimals: number = 2
): string {
  if (value === undefined || value === null) return '-';
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatCompact(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return value.toString();
}

export function formatDelta(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toFixed(3);
}

export function formatGreek(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toFixed(4);
}

export function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: '2-digit',
  });
}

export function daysUntilExpiry(expirationDate: string): number {
  const expiry = new Date(expirationDate);
  const now = new Date();
  const diffTime = expiry.getTime() - now.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function getExpiryColor(days: number): string {
  if (days <= 0) return 'text-text-muted';
  if (days <= 7) return 'text-accent-red';
  if (days <= 14) return 'text-yellow-500';
  if (days <= 30) return 'text-accent-green';
  return 'text-text-secondary';
}

export function getChangeColor(value: number | undefined | null): string {
  if (value === undefined || value === null) return 'text-text-secondary';
  if (value > 0) return 'text-accent-green';
  if (value < 0) return 'text-accent-red';
  return 'text-text-secondary';
}

export function getDeltaColor(
  delta: number | undefined | null,
  contractType: 'call' | 'put'
): string {
  if (delta === undefined || delta === null) return 'text-text-secondary';
  const absDelta = Math.abs(delta);
  if (absDelta >= 0.7) return 'text-accent-green';
  if (absDelta >= 0.3) return 'text-yellow-500';
  return 'text-accent-red';
}

export function getIVColor(iv: number | undefined | null): string {
  if (iv === undefined || iv === null) return 'text-text-secondary';
  if (iv >= 0.6) return 'text-accent-red';
  if (iv >= 0.4) return 'text-yellow-500';
  if (iv >= 0.2) return 'text-accent-green';
  return 'text-text-secondary';
}

export function getVolumeColor(
  volume: number | undefined | null,
  avgVolume?: number
): string {
  if (volume === undefined || volume === null) return 'text-text-secondary';
  if (avgVolume && volume > avgVolume * 2) return 'text-accent-green';
  if (volume >= 10000) return 'text-accent-green';
  if (volume >= 1000) return 'text-yellow-500';
  return 'text-text-secondary';
}

export function parseOptionsTicker(ticker: string): {
  underlying: string;
  expiration: Date;
  contractType: 'call' | 'put';
  strike: number;
} | null {
  // Format: O:AAPL230120C00150000
  const cleanTicker = ticker.replace('O:', '');

  // Find where date starts (first digit)
  const dateStart = cleanTicker.search(/\d/);
  if (dateStart === -1) return null;

  const underlying = cleanTicker.substring(0, dateStart);
  const dateStr = cleanTicker.substring(dateStart, dateStart + 6);
  const typeChar = cleanTicker.charAt(dateStart + 6);
  const strikeStr = cleanTicker.substring(dateStart + 7);

  const year = 2000 + parseInt(dateStr.substring(0, 2), 10);
  const month = parseInt(dateStr.substring(2, 4), 10) - 1;
  const day = parseInt(dateStr.substring(4, 6), 10);

  return {
    underlying,
    expiration: new Date(year, month, day, 16, 0, 0),
    contractType: typeChar === 'C' ? 'call' : 'put',
    strike: parseInt(strikeStr, 10) / 1000,
  };
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}
