export type ContractType = 'call' | 'put';

export interface OptionsContract {
  _id?: string;
  ticker: string;
  underlying_ticker: string;
  contract_type: ContractType;
  strike_price: number;
  expiration_date: string;

  // Price data
  last_price?: number;
  bid?: number;
  ask?: number;
  bid_size?: number;
  ask_size?: number;
  mid_price?: number;
  spread?: number;
  spread_pct?: number;

  // Volume metrics
  volume?: number;
  open_interest?: number;
  volume_oi_ratio?: number;

  // Greeks
  delta?: number;
  gamma?: number;
  theta?: number;
  vega?: number;
  rho?: number;

  // Volatility
  implied_volatility?: number;
  historical_volatility?: number;
  iv_rank?: number;
  iv_hv_ratio?: number;

  // Underlying data
  underlying_price?: number;
  underlying_change?: number;
  underlying_change_pct?: number;

  // Metadata
  unusual_activity_score?: number;
  last_updated?: string;
  created_at?: string;
}

export interface Greeks {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

export interface ScreenerFilter {
  field: string;
  operator: 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'ne' | 'in' | 'nin';
  value: number | string | number[] | string[];
}

export interface ScreenerRequest {
  filters?: ScreenerFilter[];
  underlying?: string;
  contract_type?: ContractType;
  min_volume?: number;
  max_volume?: number;
  min_oi?: number;
  max_oi?: number;
  min_iv?: number;
  max_iv?: number;
  min_delta?: number;
  max_delta?: number;
  expiry_days_min?: number;
  expiry_days_max?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface ScreenerResponse {
  contracts: OptionsContract[];
  total: number;
  page: number;
  limit: number;
}

export interface ScreenerPreset {
  _id?: string;
  name: string;
  description?: string;
  filters: Partial<ScreenerRequest>;
  is_default?: boolean;
}

export interface MarketSummary {
  timestamp: string;
  total_contracts: number;
  total_volume: number;
  total_oi: number;
  avg_iv: number;
  put_call_ratio: number;
}

export interface UnderlyingAsset {
  _id?: string;
  ticker: string;
  name?: string;
  market_cap?: number;
  sector?: string;
  industry?: string;
  last_price?: number;
  change_pct?: number;
  volume?: number;
  avg_volume?: number;
  historical_volatility?: number;
  iv_rank_52w?: number;
  last_updated?: string;
}

export interface IVRankData {
  symbol: string;
  current_iv: number;
  iv_rank: number;
  iv_percentile: number;
  iv_high_52w: number;
  iv_low_52w: number;
}

export interface TermStructurePoint {
  days_to_expiry: number;
  atm_iv: number;
}

export interface VolatilitySmilePoint {
  strike: number;
  moneyness: number;
  iv: number;
}

export type SortField =
  | 'volume'
  | 'open_interest'
  | 'implied_volatility'
  | 'delta'
  | 'last_price'
  | 'unusual_activity_score'
  | 'expiration_date';

export interface TableColumn {
  key: string;
  label: string;
  width?: number;
  sortable?: boolean;
  format?: (value: unknown) => string;
}
