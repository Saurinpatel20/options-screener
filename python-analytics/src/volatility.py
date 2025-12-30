"""
Volatility calculations: Implied Volatility, Historical Volatility, IV Rank.
"""
import math
from typing import List, Optional, Tuple
import numpy as np
from scipy.optimize import brentq
from scipy.stats import norm

from .models import ContractType
from .greeks import black_scholes_price


def calculate_implied_volatility(
    S: float,
    K: float,
    T: float,
    r: float,
    market_price: float,
    contract_type: ContractType = ContractType.CALL,
    precision: float = 1e-6,
    max_iterations: int = 100
) -> Tuple[Optional[float], int]:
    """
    Calculate implied volatility using Brent's method.

    Args:
        S: Current underlying price
        K: Strike price
        T: Time to expiration (in years)
        r: Risk-free interest rate
        market_price: Current market price of the option
        contract_type: Call or Put
        precision: Desired precision
        max_iterations: Maximum iterations

    Returns:
        Tuple of (implied_volatility, iterations)
    """
    if T <= 0:
        return None, 0

    # Define bounds for volatility search
    vol_low = 0.001
    vol_high = 5.0

    def objective(sigma):
        return black_scholes_price(S, K, T, r, sigma, contract_type) - market_price

    try:
        # Check if solution exists in bounds
        low_price = black_scholes_price(S, K, T, r, vol_low, contract_type)
        high_price = black_scholes_price(S, K, T, r, vol_high, contract_type)

        if market_price < low_price or market_price > high_price:
            # Market price outside theoretical bounds
            return None, 0

        # Use Brent's method for root finding
        iv = brentq(objective, vol_low, vol_high, xtol=precision, maxiter=max_iterations)
        return iv, max_iterations  # brentq doesn't return iteration count

    except (ValueError, RuntimeError):
        return None, max_iterations


def calculate_implied_volatility_newton(
    S: float,
    K: float,
    T: float,
    r: float,
    market_price: float,
    contract_type: ContractType = ContractType.CALL,
    precision: float = 1e-6,
    max_iterations: int = 100
) -> Tuple[Optional[float], int]:
    """
    Calculate implied volatility using Newton-Raphson method.
    Faster but may not converge for all cases.
    """
    if T <= 0:
        return None, 0

    # Initial guess using Brenner-Subrahmanyam approximation
    sigma = math.sqrt(2 * math.pi / T) * market_price / S
    sigma = max(0.1, min(sigma, 2.0))  # Clamp to reasonable range

    for i in range(max_iterations):
        price = black_scholes_price(S, K, T, r, sigma, contract_type)
        diff = price - market_price

        if abs(diff) < precision:
            return sigma, i + 1

        # Calculate vega for Newton step
        d1 = (math.log(S / K) + (r + 0.5 * sigma ** 2) * T) / (sigma * math.sqrt(T))
        vega = S * norm.pdf(d1) * math.sqrt(T)

        if vega < 1e-10:
            return None, i + 1

        sigma = sigma - diff / vega

        # Keep sigma in reasonable bounds
        sigma = max(0.001, min(sigma, 5.0))

    return sigma, max_iterations


def calculate_historical_volatility(
    prices: List[float],
    period: int = 20,
    annualization_factor: int = 252
) -> float:
    """
    Calculate historical volatility from price series.

    Args:
        prices: List of closing prices (oldest to newest)
        period: Number of periods for calculation
        annualization_factor: Trading days per year (252 for daily)

    Returns:
        Annualized historical volatility
    """
    if len(prices) < period + 1:
        return 0.0

    # Use the most recent prices
    recent_prices = prices[-(period + 1):]

    # Calculate log returns
    log_returns = np.diff(np.log(recent_prices))

    # Calculate standard deviation of log returns
    std = np.std(log_returns, ddof=1)

    # Annualize
    return std * math.sqrt(annualization_factor)


def calculate_iv_rank(
    current_iv: float,
    iv_history: List[float],
    period: int = 252  # 1 year of trading days
) -> float:
    """
    Calculate IV Rank (percentile of current IV vs historical range).

    IV Rank = (Current IV - 52-week Low IV) / (52-week High IV - 52-week Low IV)

    Args:
        current_iv: Current implied volatility
        iv_history: Historical IV values (oldest to newest)
        period: Number of periods to consider

    Returns:
        IV Rank as a percentage (0-100)
    """
    if not iv_history or len(iv_history) < 2:
        return 50.0  # Default to middle

    # Use the specified period
    history = iv_history[-period:] if len(iv_history) > period else iv_history

    iv_high = max(history)
    iv_low = min(history)

    if iv_high == iv_low:
        return 50.0

    rank = (current_iv - iv_low) / (iv_high - iv_low) * 100
    return max(0.0, min(100.0, rank))


def calculate_iv_percentile(
    current_iv: float,
    iv_history: List[float],
    period: int = 252
) -> float:
    """
    Calculate IV Percentile (percentage of time IV was lower than current).

    Args:
        current_iv: Current implied volatility
        iv_history: Historical IV values
        period: Number of periods to consider

    Returns:
        IV Percentile as a percentage (0-100)
    """
    if not iv_history:
        return 50.0

    # Use the specified period
    history = iv_history[-period:] if len(iv_history) > period else iv_history

    count_lower = sum(1 for iv in history if iv < current_iv)
    percentile = (count_lower / len(history)) * 100

    return percentile


def calculate_iv_hv_ratio(iv: float, hv: float) -> Optional[float]:
    """
    Calculate IV/HV ratio.

    A ratio > 1 suggests options are expensive relative to realized volatility.
    A ratio < 1 suggests options are cheap.

    Args:
        iv: Implied volatility
        hv: Historical volatility

    Returns:
        IV/HV ratio
    """
    if hv is None or hv <= 0:
        return None
    return iv / hv


def calculate_term_structure(
    contracts: List[dict],
    underlying_price: float
) -> List[dict]:
    """
    Calculate volatility term structure from options at different expirations.

    Args:
        contracts: List of contracts with IV and expiration data
        underlying_price: Current underlying price

    Returns:
        List of {days_to_expiry, atm_iv} dictionaries
    """
    from datetime import datetime
    from collections import defaultdict

    now = datetime.utcnow()
    term_structure = defaultdict(list)

    for contract in contracts:
        if not contract.get('implied_volatility') or not contract.get('expiration_date'):
            continue

        strike = contract.get('strike_price', 0)

        # Only consider near-ATM options (within 5% of underlying)
        if abs(strike - underlying_price) / underlying_price > 0.05:
            continue

        exp_date = contract['expiration_date']
        if isinstance(exp_date, str):
            exp_date = datetime.fromisoformat(exp_date.replace('Z', '+00:00'))

        days = (exp_date - now).days
        if days <= 0:
            continue

        term_structure[days].append(contract['implied_volatility'])

    # Average IVs for each expiration
    result = []
    for days, ivs in sorted(term_structure.items()):
        result.append({
            'days_to_expiry': days,
            'atm_iv': sum(ivs) / len(ivs)
        })

    return result


def calculate_volatility_smile(
    contracts: List[dict],
    underlying_price: float,
    target_expiry_days: int = 30
) -> List[dict]:
    """
    Calculate volatility smile/skew for a given expiration.

    Args:
        contracts: List of contracts with IV and strike data
        underlying_price: Current underlying price
        target_expiry_days: Target days to expiration (find nearest)

    Returns:
        List of {strike, moneyness, iv} dictionaries
    """
    from datetime import datetime

    now = datetime.utcnow()

    # Filter to contracts near target expiry
    valid_contracts = []
    for contract in contracts:
        if not contract.get('implied_volatility') or not contract.get('strike_price'):
            continue

        exp_date = contract.get('expiration_date')
        if isinstance(exp_date, str):
            exp_date = datetime.fromisoformat(exp_date.replace('Z', '+00:00'))

        days = (exp_date - now).days
        # Allow contracts within 7 days of target
        if abs(days - target_expiry_days) <= 7:
            valid_contracts.append({
                'strike': contract['strike_price'],
                'iv': contract['implied_volatility'],
                'days': days
            })

    if not valid_contracts:
        return []

    # Sort by strike and calculate moneyness
    result = []
    for c in sorted(valid_contracts, key=lambda x: x['strike']):
        moneyness = c['strike'] / underlying_price
        result.append({
            'strike': c['strike'],
            'moneyness': moneyness,
            'iv': c['iv']
        })

    return result
