"""
FastAPI Analytics Service for Options Screener.
"""
import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import List, Optional

from bson import ObjectId
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import Field

from .models import (
    ContractType,
    Greeks,
    GreeksRequest,
    GreeksResponse,
    IVRequest,
    IVResponse,
    IVRankResponse,
    MarketSnapshot,
    OptionsContract,
    ScreenerRequest,
    ScreenerResponse,
    UnusualActivityResponse,
)
from .greeks import calculate_all_greeks, calculate_greeks_batch
from .volatility import (
    calculate_implied_volatility,
    calculate_historical_volatility,
    calculate_iv_rank,
    calculate_iv_percentile,
    calculate_term_structure,
    calculate_volatility_smile,
)
from .screener import (
    build_mongo_filter,
    build_sort_spec,
    detect_unusual_activity,
    get_market_summary,
    get_most_active,
)

# Load environment variables
load_dotenv()

# MongoDB connection
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/options_screener")

# Global database client
db_client: Optional[AsyncIOMotorClient] = None
db = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifecycle"""
    global db_client, db

    # Startup
    db_client = AsyncIOMotorClient(MONGO_URI)
    db = db_client.options_screener
    print(f"Connected to MongoDB: {MONGO_URI}")

    yield

    # Shutdown
    if db_client:
        db_client.close()
        print("MongoDB connection closed")


app = FastAPI(
    title="Options Screener Analytics API",
    description="Real-time options analytics, Greeks calculations, and screening",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Health check
@app.get("/health")
async def health_check():
    """Health check endpoint"""
    try:
        await db.command("ping")
        return {"status": "healthy", "database": "connected"}
    except Exception as e:
        return {"status": "unhealthy", "error": str(e)}


# Greeks endpoints
@app.post("/analytics/greeks", response_model=GreeksResponse)
async def calculate_greeks(request: GreeksRequest):
    """Calculate all Greeks for given parameters"""
    greeks, price = calculate_all_greeks(
        S=request.underlying_price,
        K=request.strike_price,
        T=request.time_to_expiry,
        r=request.risk_free_rate,
        sigma=request.volatility,
        contract_type=request.contract_type,
    )
    return GreeksResponse(greeks=greeks, option_price=price)


@app.get("/analytics/greeks/{contract_ticker}")
async def get_contract_greeks(contract_ticker: str):
    """Get Greeks for a specific contract"""
    contract = await db.options_contracts.find_one({"ticker": contract_ticker})
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")

    # Check if Greeks are already calculated
    if all(
        contract.get(g) is not None
        for g in ["delta", "gamma", "theta", "vega", "rho"]
    ):
        return {
            "ticker": contract_ticker,
            "greeks": {
                "delta": contract["delta"],
                "gamma": contract["gamma"],
                "theta": contract["theta"],
                "vega": contract["vega"],
                "rho": contract["rho"],
            },
            "last_updated": contract.get("last_updated"),
        }

    # Calculate Greeks if missing
    if not contract.get("implied_volatility") or not contract.get("underlying_price"):
        raise HTTPException(
            status_code=400, detail="Missing data for Greeks calculation"
        )

    now = datetime.utcnow()
    exp = contract["expiration_date"]
    T = (exp - now).total_seconds() / (365.25 * 24 * 60 * 60)

    if T <= 0:
        raise HTTPException(status_code=400, detail="Contract has expired")

    contract_type = ContractType(contract["contract_type"])
    greeks, price = calculate_all_greeks(
        S=contract["underlying_price"],
        K=contract["strike_price"],
        T=T,
        r=0.05,
        sigma=contract["implied_volatility"],
        contract_type=contract_type,
    )

    # Update contract in database
    await db.options_contracts.update_one(
        {"ticker": contract_ticker},
        {
            "$set": {
                "delta": greeks.delta,
                "gamma": greeks.gamma,
                "theta": greeks.theta,
                "vega": greeks.vega,
                "rho": greeks.rho,
                "last_updated": datetime.utcnow(),
            }
        },
    )

    return {
        "ticker": contract_ticker,
        "greeks": greeks.model_dump(),
        "option_price": price,
    }


# Volatility endpoints
@app.post("/analytics/iv", response_model=IVResponse)
async def calculate_iv(request: IVRequest):
    """Calculate implied volatility from market price"""
    iv, iterations = calculate_implied_volatility(
        S=request.underlying_price,
        K=request.strike_price,
        T=request.time_to_expiry,
        r=request.risk_free_rate,
        market_price=request.option_price,
        contract_type=request.contract_type,
    )
    if iv is None:
        raise HTTPException(status_code=400, detail="Could not calculate IV")
    return IVResponse(implied_volatility=iv, iterations=iterations)


@app.get("/analytics/iv-rank/{symbol}", response_model=IVRankResponse)
async def get_iv_rank(symbol: str):
    """Get IV rank and related metrics for an underlying"""
    # Get current ATM options
    underlying = await db.underlying_assets.find_one({"ticker": symbol.upper()})
    if not underlying:
        raise HTTPException(status_code=404, detail="Underlying not found")

    current_price = underlying.get("last_price", 0)

    # Find ATM options
    pipeline = [
        {"$match": {"underlying_ticker": symbol.upper()}},
        {"$addFields": {"strike_diff": {"$abs": {"$subtract": ["$strike_price", current_price]}}}},
        {"$sort": {"strike_diff": 1}},
        {"$limit": 10},
    ]

    cursor = db.options_contracts.aggregate(pipeline)
    contracts = await cursor.to_list(length=10)

    if not contracts:
        raise HTTPException(status_code=404, detail="No options found for symbol")

    # Calculate average IV from ATM options
    ivs = [c["implied_volatility"] for c in contracts if c.get("implied_volatility")]
    if not ivs:
        raise HTTPException(status_code=400, detail="No IV data available")

    current_iv = sum(ivs) / len(ivs)

    # Get historical IV data (would need to be stored separately in production)
    # For now, use placeholder values
    iv_high = underlying.get("iv_high_52w", current_iv * 1.5)
    iv_low = underlying.get("iv_low_52w", current_iv * 0.5)

    iv_rank = (current_iv - iv_low) / (iv_high - iv_low) * 100 if iv_high != iv_low else 50

    return IVRankResponse(
        symbol=symbol.upper(),
        current_iv=current_iv,
        iv_rank=iv_rank,
        iv_percentile=iv_rank,  # Simplified, would need historical data
        iv_high_52w=iv_high,
        iv_low_52w=iv_low,
    )


@app.get("/analytics/term-structure/{symbol}")
async def get_term_structure(symbol: str):
    """Get volatility term structure for an underlying"""
    underlying = await db.underlying_assets.find_one({"ticker": symbol.upper()})
    underlying_price = underlying.get("last_price", 100) if underlying else 100

    cursor = db.options_contracts.find({"underlying_ticker": symbol.upper()})
    contracts = await cursor.to_list(length=1000)

    if not contracts:
        raise HTTPException(status_code=404, detail="No options found")

    term_structure = calculate_term_structure(contracts, underlying_price)
    return {"symbol": symbol.upper(), "term_structure": term_structure}


@app.get("/analytics/volatility-smile/{symbol}")
async def get_volatility_smile(symbol: str, days: int = Query(30, ge=1, le=365)):
    """Get volatility smile for an underlying at specified expiry"""
    underlying = await db.underlying_assets.find_one({"ticker": symbol.upper()})
    underlying_price = underlying.get("last_price", 100) if underlying else 100

    cursor = db.options_contracts.find({"underlying_ticker": symbol.upper()})
    contracts = await cursor.to_list(length=1000)

    if not contracts:
        raise HTTPException(status_code=404, detail="No options found")

    smile = calculate_volatility_smile(contracts, underlying_price, days)
    return {"symbol": symbol.upper(), "days_to_expiry": days, "smile": smile}


# Screening endpoints
@app.post("/analytics/screen", response_model=ScreenerResponse)
async def screen_contracts(request: ScreenerRequest):
    """Screen contracts based on filters"""
    mongo_filter = build_mongo_filter(request)
    sort_spec = build_sort_spec(request)

    # Count total matches
    total = await db.options_contracts.count_documents(mongo_filter)

    # Get paginated results
    cursor = (
        db.options_contracts.find(mongo_filter)
        .sort(sort_spec)
        .skip(request.offset)
        .limit(request.limit)
    )
    contracts = await cursor.to_list(length=request.limit)

    # Convert ObjectId to string
    for c in contracts:
        if "_id" in c:
            c["_id"] = str(c["_id"])

    return ScreenerResponse(
        contracts=[OptionsContract(**c) for c in contracts],
        total=total,
        page=request.offset // request.limit + 1,
        limit=request.limit,
    )


@app.get("/analytics/unusual-activity", response_model=UnusualActivityResponse)
async def get_unusual_activity(
    min_volume: int = Query(500, ge=0),
    min_score: float = Query(0.5, ge=0, le=1),
    limit: int = Query(100, ge=1, le=500),
):
    """Get contracts with unusual trading activity"""
    contracts = await detect_unusual_activity(
        db.options_contracts, min_volume, min_score, limit
    )

    for c in contracts:
        if "_id" in c:
            c["_id"] = str(c["_id"])

    return UnusualActivityResponse(
        contracts=[OptionsContract(**c) for c in contracts], total=len(contracts)
    )


@app.get("/analytics/most-active")
async def get_most_active_contracts(
    limit: int = Query(20, ge=1, le=100),
    contract_type: Optional[str] = Query(None, regex="^(call|put)$"),
):
    """Get most actively traded contracts"""
    contracts = await get_most_active(db.options_contracts, limit, contract_type)

    for c in contracts:
        if "_id" in c:
            c["_id"] = str(c["_id"])

    return {"contracts": contracts, "total": len(contracts)}


@app.get("/analytics/market-summary")
async def get_market_summary_endpoint():
    """Get market-wide summary statistics"""
    summary = await get_market_summary(db.options_contracts)
    return {
        "timestamp": datetime.utcnow().isoformat(),
        **summary,
    }


# Contract data endpoints
@app.get("/contracts/{ticker}")
async def get_contract(ticker: str):
    """Get a single contract by ticker"""
    contract = await db.options_contracts.find_one({"ticker": ticker})
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")

    contract["_id"] = str(contract["_id"])
    return contract


@app.get("/contracts")
async def list_contracts(
    underlying: Optional[str] = None,
    contract_type: Optional[str] = None,
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
):
    """List contracts with optional filters"""
    filter_doc = {}
    if underlying:
        filter_doc["underlying_ticker"] = underlying.upper()
    if contract_type:
        filter_doc["contract_type"] = contract_type.lower()

    total = await db.options_contracts.count_documents(filter_doc)
    cursor = (
        db.options_contracts.find(filter_doc)
        .sort("volume", -1)
        .skip(offset)
        .limit(limit)
    )
    contracts = await cursor.to_list(length=limit)

    for c in contracts:
        c["_id"] = str(c["_id"])

    return {"contracts": contracts, "total": total, "limit": limit, "offset": offset}


@app.get("/underlyings")
async def list_underlyings(limit: int = Query(100, ge=1, le=500)):
    """List underlying assets"""
    cursor = db.underlying_assets.find().sort("ticker", 1).limit(limit)
    underlyings = await cursor.to_list(length=limit)

    for u in underlyings:
        u["_id"] = str(u["_id"])

    return {"underlyings": underlyings}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8001)
