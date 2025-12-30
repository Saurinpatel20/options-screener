"""
Options Greeks calculations using Black-Scholes model.
"""
import math
from typing import Tuple
from scipy.stats import norm
import numpy as np

from .models import ContractType, Greeks


def d1(S: float, K: float, T: float, r: float, sigma: float) -> float:
    """Calculate d1 parameter for Black-Scholes"""
    if T <= 0 or sigma <= 0:
        return 0.0
    return (math.log(S / K) + (r + 0.5 * sigma ** 2) * T) / (sigma * math.sqrt(T))


def d2(S: float, K: float, T: float, r: float, sigma: float) -> float:
    """Calculate d2 parameter for Black-Scholes"""
    if T <= 0 or sigma <= 0:
        return 0.0
    return d1(S, K, T, r, sigma) - sigma * math.sqrt(T)


def black_scholes_price(
    S: float,
    K: float,
    T: float,
    r: float,
    sigma: float,
    contract_type: ContractType = ContractType.CALL
) -> float:
    """
    Calculate Black-Scholes option price.

    Args:
        S: Current underlying price
        K: Strike price
        T: Time to expiration (in years)
        r: Risk-free interest rate
        sigma: Volatility (annualized)
        contract_type: Call or Put

    Returns:
        Option price
    """
    if T <= 0:
        # At expiration
        if contract_type == ContractType.CALL:
            return max(S - K, 0)
        else:
            return max(K - S, 0)

    if sigma <= 0:
        return 0.0

    d_1 = d1(S, K, T, r, sigma)
    d_2 = d2(S, K, T, r, sigma)

    if contract_type == ContractType.CALL:
        price = S * norm.cdf(d_1) - K * math.exp(-r * T) * norm.cdf(d_2)
    else:
        price = K * math.exp(-r * T) * norm.cdf(-d_2) - S * norm.cdf(-d_1)

    return max(price, 0)


def calculate_delta(
    S: float,
    K: float,
    T: float,
    r: float,
    sigma: float,
    contract_type: ContractType = ContractType.CALL
) -> float:
    """
    Calculate option delta.

    Delta measures the rate of change of option price with respect to
    changes in the underlying asset's price.
    """
    if T <= 0 or sigma <= 0:
        if contract_type == ContractType.CALL:
            return 1.0 if S > K else 0.0
        else:
            return -1.0 if S < K else 0.0

    d_1 = d1(S, K, T, r, sigma)

    if contract_type == ContractType.CALL:
        return norm.cdf(d_1)
    else:
        return norm.cdf(d_1) - 1


def calculate_gamma(
    S: float,
    K: float,
    T: float,
    r: float,
    sigma: float
) -> float:
    """
    Calculate option gamma.

    Gamma measures the rate of change of delta with respect to
    changes in the underlying price.
    """
    if T <= 0 or sigma <= 0 or S <= 0:
        return 0.0

    d_1 = d1(S, K, T, r, sigma)
    return norm.pdf(d_1) / (S * sigma * math.sqrt(T))


def calculate_theta(
    S: float,
    K: float,
    T: float,
    r: float,
    sigma: float,
    contract_type: ContractType = ContractType.CALL
) -> float:
    """
    Calculate option theta (per day).

    Theta measures the rate of change of option price with respect to time.
    Returns daily theta (negative value indicates time decay).
    """
    if T <= 0 or sigma <= 0:
        return 0.0

    d_1 = d1(S, K, T, r, sigma)
    d_2 = d2(S, K, T, r, sigma)

    term1 = -(S * norm.pdf(d_1) * sigma) / (2 * math.sqrt(T))

    if contract_type == ContractType.CALL:
        term2 = -r * K * math.exp(-r * T) * norm.cdf(d_2)
    else:
        term2 = r * K * math.exp(-r * T) * norm.cdf(-d_2)

    # Convert to daily theta (divide by 365)
    return (term1 + term2) / 365


def calculate_vega(
    S: float,
    K: float,
    T: float,
    r: float,
    sigma: float
) -> float:
    """
    Calculate option vega (per 1% change in volatility).

    Vega measures the rate of change of option price with respect to volatility.
    """
    if T <= 0 or sigma <= 0:
        return 0.0

    d_1 = d1(S, K, T, r, sigma)
    # Return vega per 1% change in volatility
    return (S * norm.pdf(d_1) * math.sqrt(T)) / 100


def calculate_rho(
    S: float,
    K: float,
    T: float,
    r: float,
    sigma: float,
    contract_type: ContractType = ContractType.CALL
) -> float:
    """
    Calculate option rho (per 1% change in interest rate).

    Rho measures the rate of change of option price with respect to interest rates.
    """
    if T <= 0 or sigma <= 0:
        return 0.0

    d_2 = d2(S, K, T, r, sigma)

    if contract_type == ContractType.CALL:
        rho = K * T * math.exp(-r * T) * norm.cdf(d_2)
    else:
        rho = -K * T * math.exp(-r * T) * norm.cdf(-d_2)

    # Return rho per 1% change in interest rate
    return rho / 100


def calculate_all_greeks(
    S: float,
    K: float,
    T: float,
    r: float,
    sigma: float,
    contract_type: ContractType = ContractType.CALL
) -> Tuple[Greeks, float]:
    """
    Calculate all Greeks and option price.

    Args:
        S: Current underlying price
        K: Strike price
        T: Time to expiration (in years)
        r: Risk-free interest rate
        sigma: Volatility (annualized)
        contract_type: Call or Put

    Returns:
        Tuple of (Greeks, option_price)
    """
    price = black_scholes_price(S, K, T, r, sigma, contract_type)

    greeks = Greeks(
        delta=calculate_delta(S, K, T, r, sigma, contract_type),
        gamma=calculate_gamma(S, K, T, r, sigma),
        theta=calculate_theta(S, K, T, r, sigma, contract_type),
        vega=calculate_vega(S, K, T, r, sigma),
        rho=calculate_rho(S, K, T, r, sigma, contract_type)
    )

    return greeks, price


def calculate_greeks_batch(
    contracts: list,
    underlying_prices: dict,
    risk_free_rate: float = 0.05
) -> list:
    """
    Calculate Greeks for a batch of contracts.

    Args:
        contracts: List of OptionsContract objects
        underlying_prices: Dict mapping underlying ticker to current price
        risk_free_rate: Risk-free rate to use

    Returns:
        List of contracts with Greeks populated
    """
    from datetime import datetime

    for contract in contracts:
        underlying_price = underlying_prices.get(
            contract.underlying_ticker,
            contract.underlying_price
        )

        if not underlying_price or not contract.implied_volatility:
            continue

        # Calculate time to expiry in years
        now = datetime.utcnow()
        if contract.expiration_date <= now:
            continue

        T = (contract.expiration_date - now).total_seconds() / (365.25 * 24 * 60 * 60)

        contract_type = ContractType(contract.contract_type)

        greeks, _ = calculate_all_greeks(
            S=underlying_price,
            K=contract.strike_price,
            T=T,
            r=risk_free_rate,
            sigma=contract.implied_volatility,
            contract_type=contract_type
        )

        contract.delta = greeks.delta
        contract.gamma = greeks.gamma
        contract.theta = greeks.theta
        contract.vega = greeks.vega
        contract.rho = greeks.rho

    return contracts
