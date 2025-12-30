use bson::oid::ObjectId;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ContractType {
    Call,
    Put,
}

impl ContractType {
    pub fn from_char(c: char) -> Option<Self> {
        match c {
            'C' => Some(ContractType::Call),
            'P' => Some(ContractType::Put),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OptionsContract {
    #[serde(rename = "_id", skip_serializing_if = "Option::is_none")]
    pub id: Option<ObjectId>,

    pub ticker: String,
    pub underlying_ticker: String,
    pub contract_type: ContractType,
    pub strike_price: f64,
    pub expiration_date: DateTime<Utc>,

    // Price data
    pub last_price: Option<f64>,
    pub bid: Option<f64>,
    pub ask: Option<f64>,
    pub bid_size: Option<i32>,
    pub ask_size: Option<i32>,
    pub mid_price: Option<f64>,
    pub spread: Option<f64>,
    pub spread_pct: Option<f64>,

    // Volume metrics
    pub volume: Option<i32>,
    pub open_interest: Option<i32>,
    pub volume_oi_ratio: Option<f64>,

    // Greeks
    pub delta: Option<f64>,
    pub gamma: Option<f64>,
    pub theta: Option<f64>,
    pub vega: Option<f64>,
    pub rho: Option<f64>,

    // Volatility
    pub implied_volatility: Option<f64>,
    pub historical_volatility: Option<f64>,
    pub iv_rank: Option<f64>,
    pub iv_hv_ratio: Option<f64>,

    // Underlying data
    pub underlying_price: Option<f64>,
    pub underlying_change: Option<f64>,
    pub underlying_change_pct: Option<f64>,

    // Metadata
    pub unusual_activity_score: Option<f64>,
    pub last_updated: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
}

impl OptionsContract {
    pub fn new(
        ticker: String,
        underlying_ticker: String,
        contract_type: ContractType,
        strike_price: f64,
        expiration_date: DateTime<Utc>,
    ) -> Self {
        let now = Utc::now();
        Self {
            id: None,
            ticker,
            underlying_ticker,
            contract_type,
            strike_price,
            expiration_date,
            last_price: None,
            bid: None,
            ask: None,
            bid_size: None,
            ask_size: None,
            mid_price: None,
            spread: None,
            spread_pct: None,
            volume: None,
            open_interest: None,
            volume_oi_ratio: None,
            delta: None,
            gamma: None,
            theta: None,
            vega: None,
            rho: None,
            implied_volatility: None,
            historical_volatility: None,
            iv_rank: None,
            iv_hv_ratio: None,
            underlying_price: None,
            underlying_change: None,
            underlying_change_pct: None,
            unusual_activity_score: None,
            last_updated: now,
            created_at: now,
        }
    }

    pub fn calculate_derived_metrics(&mut self) {
        // Calculate mid price
        if let (Some(bid), Some(ask)) = (self.bid, self.ask) {
            self.mid_price = Some((bid + ask) / 2.0);
            self.spread = Some(ask - bid);
            if bid > 0.0 {
                self.spread_pct = Some((ask - bid) / bid * 100.0);
            }
        }

        // Calculate volume/OI ratio
        if let (Some(volume), Some(oi)) = (self.volume, self.open_interest) {
            if oi > 0 {
                self.volume_oi_ratio = Some(volume as f64 / oi as f64);
            }
        }

        // Calculate IV/HV ratio
        if let (Some(iv), Some(hv)) = (self.implied_volatility, self.historical_volatility) {
            if hv > 0.0 {
                self.iv_hv_ratio = Some(iv / hv);
            }
        }

        self.last_updated = Utc::now();
    }
}

/// Parse options ticker (OCC format) into components
/// Format: O:UNDERLYING_YYMMDD[C/P]STRIKE
/// Example: O:AAPL230120C00150000 -> AAPL, 2023-01-20, Call, $150.00
pub fn parse_options_ticker(ticker: &str) -> Option<(String, DateTime<Utc>, ContractType, f64)> {
    let ticker = ticker.strip_prefix("O:").unwrap_or(ticker);

    if ticker.len() < 15 {
        return None;
    }

    // Find where the date starts (first digit after underlying)
    let date_start = ticker.chars().position(|c| c.is_ascii_digit())?;
    let underlying = ticker[..date_start].to_string();

    if date_start + 7 > ticker.len() {
        return None;
    }

    // Parse date (YYMMDD)
    let date_str = &ticker[date_start..date_start + 6];
    let year = 2000 + date_str[0..2].parse::<i32>().ok()?;
    let month = date_str[2..4].parse::<u32>().ok()?;
    let day = date_str[4..6].parse::<u32>().ok()?;

    let expiration = chrono::NaiveDate::from_ymd_opt(year, month, day)?
        .and_hms_opt(16, 0, 0)? // 4 PM EST expiration
        .and_utc();

    // Parse contract type (C or P)
    let type_char = ticker.chars().nth(date_start + 6)?;
    let contract_type = ContractType::from_char(type_char)?;

    // Parse strike price (8 digits, implicit 3 decimal places)
    let strike_str = &ticker[date_start + 7..];
    let strike_raw: u64 = strike_str.parse().ok()?;
    let strike_price = strike_raw as f64 / 1000.0;

    Some((underlying, expiration, contract_type, strike_price))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_options_ticker() {
        let result = parse_options_ticker("O:AAPL230120C00150000");
        assert!(result.is_some());

        let (underlying, _, contract_type, strike) = result.unwrap();
        assert_eq!(underlying, "AAPL");
        assert_eq!(contract_type, ContractType::Call);
        assert_eq!(strike, 150.0);
    }

    #[test]
    fn test_parse_options_ticker_put() {
        let result = parse_options_ticker("O:TSLA240315P00200000");
        assert!(result.is_some());

        let (underlying, _, contract_type, strike) = result.unwrap();
        assert_eq!(underlying, "TSLA");
        assert_eq!(contract_type, ContractType::Put);
        assert_eq!(strike, 200.0);
    }
}
