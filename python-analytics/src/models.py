from datetime import datetime
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class ContractType(str, Enum):
    CALL = "call"
    PUT = "put"


class OptionsContract(BaseModel):
    """Options contract data model"""
    id: Optional[str] = Field(None, alias="_id")
    ticker: str
    underlying_ticker: str
    contract_type: ContractType
    strike_price: float
    expiration_date: datetime

    # Price data
    last_price: Optional[float] = None
    bid: Optional[float] = None
    ask: Optional[float] = None
    bid_size: Optional[int] = None
    ask_size: Optional[int] = None
    mid_price: Optional[float] = None
    spread: Optional[float] = None
    spread_pct: Optional[float] = None

    # Volume metrics
    volume: Optional[int] = None
    open_interest: Optional[int] = None
    volume_oi_ratio: Optional[float] = None

    # Greeks
    delta: Optional[float] = None
    gamma: Optional[float] = None
    theta: Optional[float] = None
    vega: Optional[float] = None
    rho: Optional[float] = None

    # Volatility
    implied_volatility: Optional[float] = None
    historical_volatility: Optional[float] = None
    iv_rank: Optional[float] = None
    iv_hv_ratio: Optional[float] = None

    # Underlying data
    underlying_price: Optional[float] = None
    underlying_change: Optional[float] = None
    underlying_change_pct: Optional[float] = None

    # Metadata
    unusual_activity_score: Optional[float] = None
    last_updated: Optional[datetime] = None
    created_at: Optional[datetime] = None

    class Config:
        populate_by_name = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class Greeks(BaseModel):
    """Options Greeks"""
    delta: float
    gamma: float
    theta: float
    vega: float
    rho: float


class GreeksRequest(BaseModel):
    """Request for Greeks calculation"""
    underlying_price: float
    strike_price: float
    time_to_expiry: float  # In years
    volatility: float  # Annualized
    risk_free_rate: float = 0.05
    contract_type: ContractType = ContractType.CALL


class GreeksResponse(BaseModel):
    """Response with calculated Greeks"""
    greeks: Greeks
    option_price: float


class IVRequest(BaseModel):
    """Request for implied volatility calculation"""
    underlying_price: float
    strike_price: float
    time_to_expiry: float
    option_price: float
    risk_free_rate: float = 0.05
    contract_type: ContractType = ContractType.CALL


class IVResponse(BaseModel):
    """Response with calculated implied volatility"""
    implied_volatility: float
    iterations: int


class ScreenerFilter(BaseModel):
    """Single filter condition"""
    field: str
    operator: str  # gt, gte, lt, lte, eq, ne, in, nin
    value: Any


class ScreenerRequest(BaseModel):
    """Request for screening contracts"""
    filters: List[ScreenerFilter] = []
    underlying: Optional[str] = None
    contract_type: Optional[ContractType] = None
    min_volume: Optional[int] = None
    max_volume: Optional[int] = None
    min_oi: Optional[int] = None
    max_oi: Optional[int] = None
    min_iv: Optional[float] = None
    max_iv: Optional[float] = None
    min_delta: Optional[float] = None
    max_delta: Optional[float] = None
    expiry_days_min: Optional[int] = None
    expiry_days_max: Optional[int] = None
    sort_by: str = "volume"
    sort_order: str = "desc"
    limit: int = 100
    offset: int = 0


class ScreenerResponse(BaseModel):
    """Response with screened contracts"""
    contracts: List[OptionsContract]
    total: int
    page: int
    limit: int


class UnusualActivityResponse(BaseModel):
    """Response with unusual activity detection"""
    contracts: List[OptionsContract]
    total: int


class IVRankResponse(BaseModel):
    """Response with IV rank data"""
    symbol: str
    current_iv: float
    iv_rank: float
    iv_percentile: float
    iv_high_52w: float
    iv_low_52w: float


class MarketSnapshot(BaseModel):
    """Market snapshot data"""
    timestamp: datetime
    total_contracts: int
    total_volume: int
    total_open_interest: int
    avg_iv: float
    put_call_ratio: float
    most_active: List[Dict[str, Any]]
    unusual_activity: List[Dict[str, Any]]
