"""
Options screening engine with customizable filters.
"""
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from bson import ObjectId

from .models import (
    ScreenerRequest,
    ScreenerFilter,
    OptionsContract,
    ContractType
)


def build_mongo_filter(request: ScreenerRequest) -> Dict[str, Any]:
    """
    Build MongoDB filter from screening request.

    Args:
        request: ScreenerRequest with filter parameters

    Returns:
        MongoDB query filter document
    """
    mongo_filter: Dict[str, Any] = {}

    # Add underlying filter
    if request.underlying:
        mongo_filter["underlying_ticker"] = request.underlying.upper()

    # Add contract type filter
    if request.contract_type:
        mongo_filter["contract_type"] = request.contract_type.value

    # Volume filters
    if request.min_volume is not None or request.max_volume is not None:
        mongo_filter["volume"] = {}
        if request.min_volume is not None:
            mongo_filter["volume"]["$gte"] = request.min_volume
        if request.max_volume is not None:
            mongo_filter["volume"]["$lte"] = request.max_volume
        if not mongo_filter["volume"]:
            del mongo_filter["volume"]

    # Open interest filters
    if request.min_oi is not None or request.max_oi is not None:
        mongo_filter["open_interest"] = {}
        if request.min_oi is not None:
            mongo_filter["open_interest"]["$gte"] = request.min_oi
        if request.max_oi is not None:
            mongo_filter["open_interest"]["$lte"] = request.max_oi
        if not mongo_filter["open_interest"]:
            del mongo_filter["open_interest"]

    # IV filters
    if request.min_iv is not None or request.max_iv is not None:
        mongo_filter["implied_volatility"] = {}
        if request.min_iv is not None:
            mongo_filter["implied_volatility"]["$gte"] = request.min_iv
        if request.max_iv is not None:
            mongo_filter["implied_volatility"]["$lte"] = request.max_iv
        if not mongo_filter["implied_volatility"]:
            del mongo_filter["implied_volatility"]

    # Delta filters
    if request.min_delta is not None or request.max_delta is not None:
        mongo_filter["delta"] = {}
        if request.min_delta is not None:
            mongo_filter["delta"]["$gte"] = request.min_delta
        if request.max_delta is not None:
            mongo_filter["delta"]["$lte"] = request.max_delta
        if not mongo_filter["delta"]:
            del mongo_filter["delta"]

    # Expiry date filters
    now = datetime.utcnow()
    if request.expiry_days_min is not None or request.expiry_days_max is not None:
        mongo_filter["expiration_date"] = {}
        if request.expiry_days_min is not None:
            min_date = now + timedelta(days=request.expiry_days_min)
            mongo_filter["expiration_date"]["$gte"] = min_date
        if request.expiry_days_max is not None:
            max_date = now + timedelta(days=request.expiry_days_max)
            mongo_filter["expiration_date"]["$lte"] = max_date
        if not mongo_filter["expiration_date"]:
            del mongo_filter["expiration_date"]

    # Process custom filters
    for f in request.filters:
        mongo_op = _operator_to_mongo(f.operator)
        if mongo_op:
            if f.field not in mongo_filter:
                mongo_filter[f.field] = {}
            mongo_filter[f.field][mongo_op] = f.value

    return mongo_filter


def _operator_to_mongo(op: str) -> Optional[str]:
    """Convert operator string to MongoDB operator"""
    mapping = {
        "gt": "$gt",
        "gte": "$gte",
        "lt": "$lt",
        "lte": "$lte",
        "eq": "$eq",
        "ne": "$ne",
        "in": "$in",
        "nin": "$nin"
    }
    return mapping.get(op.lower())


def build_sort_spec(request: ScreenerRequest) -> List[tuple]:
    """Build MongoDB sort specification"""
    direction = -1 if request.sort_order.lower() == "desc" else 1
    return [(request.sort_by, direction)]


def calculate_unusual_activity_score(contract: Dict[str, Any]) -> float:
    """
    Calculate unusual activity score based on multiple factors.

    Factors considered:
    - Volume/OI ratio (higher = more unusual)
    - Volume percentile vs historical
    - IV percentile
    - Bid-ask spread (tighter = more institutional interest)

    Returns:
        Score from 0.0 to 1.0
    """
    score = 0.0
    weights_sum = 0.0

    # Volume/OI ratio contribution (weight: 0.4)
    vol_oi = contract.get("volume_oi_ratio", 0) or 0
    if vol_oi > 0:
        # Score higher for vol/oi > 1
        vol_oi_score = min(vol_oi / 2, 1.0)  # Cap at 1.0 when ratio = 2
        score += 0.4 * vol_oi_score
        weights_sum += 0.4

    # High volume contribution (weight: 0.3)
    volume = contract.get("volume", 0) or 0
    if volume > 0:
        # Score based on volume thresholds
        if volume >= 10000:
            vol_score = 1.0
        elif volume >= 5000:
            vol_score = 0.8
        elif volume >= 1000:
            vol_score = 0.6
        elif volume >= 500:
            vol_score = 0.4
        else:
            vol_score = volume / 500 * 0.4
        score += 0.3 * vol_score
        weights_sum += 0.3

    # IV rank contribution (weight: 0.2)
    iv_rank = contract.get("iv_rank", 50) or 50
    # Extreme IV (very high or very low) is more unusual
    iv_deviation = abs(iv_rank - 50) / 50
    score += 0.2 * iv_deviation
    weights_sum += 0.2

    # Tight spread contribution (weight: 0.1)
    spread_pct = contract.get("spread_pct", 100) or 100
    if spread_pct > 0:
        # Tighter spread = more institutional interest
        spread_score = max(0, 1 - (spread_pct / 20))  # Cap at 20% spread
        score += 0.1 * spread_score
        weights_sum += 0.1

    # Normalize by weights that were actually applied
    if weights_sum > 0:
        score = score / weights_sum

    return min(max(score, 0.0), 1.0)


async def detect_unusual_activity(
    collection,
    min_volume: int = 500,
    min_score: float = 0.5,
    limit: int = 100
) -> List[Dict[str, Any]]:
    """
    Detect contracts with unusual trading activity.

    Args:
        collection: MongoDB collection
        min_volume: Minimum volume threshold
        min_score: Minimum unusual activity score
        limit: Maximum results to return

    Returns:
        List of contracts with unusual activity
    """
    # First, get high volume contracts
    pipeline = [
        {"$match": {"volume": {"$gte": min_volume}}},
        {"$sort": {"volume": -1}},
        {"$limit": limit * 2}  # Get extra to filter by score
    ]

    cursor = collection.aggregate(pipeline)
    contracts = await cursor.to_list(length=limit * 2)

    # Calculate unusual activity score for each
    scored_contracts = []
    for contract in contracts:
        score = calculate_unusual_activity_score(contract)
        if score >= min_score:
            contract["unusual_activity_score"] = score
            scored_contracts.append(contract)

    # Sort by score and limit
    scored_contracts.sort(key=lambda x: x["unusual_activity_score"], reverse=True)
    return scored_contracts[:limit]


async def get_market_summary(collection) -> Dict[str, Any]:
    """
    Get market-wide summary statistics.

    Args:
        collection: MongoDB collection

    Returns:
        Dictionary with market summary
    """
    pipeline = [
        {"$group": {
            "_id": None,
            "total_contracts": {"$sum": 1},
            "total_volume": {"$sum": "$volume"},
            "total_oi": {"$sum": "$open_interest"},
            "avg_iv": {"$avg": "$implied_volatility"},
            "call_volume": {
                "$sum": {"$cond": [{"$eq": ["$contract_type", "call"]}, "$volume", 0]}
            },
            "put_volume": {
                "$sum": {"$cond": [{"$eq": ["$contract_type", "put"]}, "$volume", 0]}
            }
        }}
    ]

    cursor = collection.aggregate(pipeline)
    results = await cursor.to_list(length=1)

    if not results:
        return {
            "total_contracts": 0,
            "total_volume": 0,
            "total_oi": 0,
            "avg_iv": 0,
            "put_call_ratio": 0
        }

    result = results[0]
    call_vol = result.get("call_volume", 0) or 1
    put_vol = result.get("put_volume", 0) or 0

    return {
        "total_contracts": result.get("total_contracts", 0),
        "total_volume": result.get("total_volume", 0),
        "total_oi": result.get("total_oi", 0),
        "avg_iv": result.get("avg_iv", 0),
        "put_call_ratio": put_vol / call_vol if call_vol > 0 else 0
    }


async def get_most_active(
    collection,
    limit: int = 20,
    contract_type: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Get most actively traded contracts.

    Args:
        collection: MongoDB collection
        limit: Number of results
        contract_type: Filter by call/put

    Returns:
        List of most active contracts
    """
    match_filter = {}
    if contract_type:
        match_filter["contract_type"] = contract_type

    pipeline = [
        {"$match": match_filter} if match_filter else {"$match": {}},
        {"$sort": {"volume": -1}},
        {"$limit": limit}
    ]

    cursor = collection.aggregate(pipeline)
    return await cursor.to_list(length=limit)
