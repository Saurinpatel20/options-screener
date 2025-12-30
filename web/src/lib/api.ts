import type {
  OptionsContract,
  ScreenerRequest,
  ScreenerResponse,
  MarketSummary,
  IVRankData,
  TermStructurePoint,
  VolatilitySmilePoint,
  Greeks,
} from '@/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const PYTHON_API = process.env.PYTHON_ANALYTICS_URL || 'http://localhost:8001';

// Contracts API
export async function fetchContracts(
  params: {
    underlying?: string;
    contract_type?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{ contracts: OptionsContract[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params.underlying) searchParams.set('underlying', params.underlying);
  if (params.contract_type) searchParams.set('contract_type', params.contract_type);
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.offset) searchParams.set('offset', params.offset.toString());

  const res = await fetch(`${API_BASE}/api/contracts?${searchParams}`);
  if (!res.ok) throw new Error('Failed to fetch contracts');
  return res.json();
}

export async function fetchContract(ticker: string): Promise<OptionsContract> {
  const res = await fetch(`${API_BASE}/api/contracts/${encodeURIComponent(ticker)}`);
  if (!res.ok) throw new Error('Failed to fetch contract');
  return res.json();
}

// Screener API
export async function screenContracts(
  request: ScreenerRequest
): Promise<ScreenerResponse> {
  const res = await fetch(`${API_BASE}/api/screen`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  if (!res.ok) throw new Error('Failed to screen contracts');
  return res.json();
}

// Analytics API (Python service)
export async function fetchGreeks(contractTicker: string): Promise<{
  ticker: string;
  greeks: Greeks;
  option_price?: number;
}> {
  const res = await fetch(
    `${PYTHON_API}/analytics/greeks/${encodeURIComponent(contractTicker)}`
  );
  if (!res.ok) throw new Error('Failed to fetch Greeks');
  return res.json();
}

export async function fetchIVRank(symbol: string): Promise<IVRankData> {
  const res = await fetch(`${PYTHON_API}/analytics/iv-rank/${symbol}`);
  if (!res.ok) throw new Error('Failed to fetch IV rank');
  return res.json();
}

export async function fetchTermStructure(symbol: string): Promise<{
  symbol: string;
  term_structure: TermStructurePoint[];
}> {
  const res = await fetch(`${PYTHON_API}/analytics/term-structure/${symbol}`);
  if (!res.ok) throw new Error('Failed to fetch term structure');
  return res.json();
}

export async function fetchVolatilitySmile(
  symbol: string,
  days: number = 30
): Promise<{
  symbol: string;
  days_to_expiry: number;
  smile: VolatilitySmilePoint[];
}> {
  const res = await fetch(`${PYTHON_API}/analytics/volatility-smile/${symbol}?days=${days}`);
  if (!res.ok) throw new Error('Failed to fetch volatility smile');
  return res.json();
}

export async function fetchUnusualActivity(params: {
  min_volume?: number;
  min_score?: number;
  limit?: number;
}): Promise<{ contracts: OptionsContract[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params.min_volume) searchParams.set('min_volume', params.min_volume.toString());
  if (params.min_score) searchParams.set('min_score', params.min_score.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());

  const res = await fetch(`${PYTHON_API}/analytics/unusual-activity?${searchParams}`);
  if (!res.ok) throw new Error('Failed to fetch unusual activity');
  return res.json();
}

export async function fetchMostActive(params: {
  limit?: number;
  contract_type?: string;
}): Promise<{ contracts: OptionsContract[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.contract_type) searchParams.set('contract_type', params.contract_type);

  const res = await fetch(`${PYTHON_API}/analytics/most-active?${searchParams}`);
  if (!res.ok) throw new Error('Failed to fetch most active');
  return res.json();
}

export async function fetchMarketSummary(): Promise<MarketSummary> {
  const res = await fetch(`${PYTHON_API}/analytics/market-summary`);
  if (!res.ok) throw new Error('Failed to fetch market summary');
  return res.json();
}
