use serde::{Deserialize, Serialize};

/// Polygon.io WebSocket message types
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "ev")]
pub enum PolygonMessage {
    /// Status messages (connection, auth, subscription)
    #[serde(rename = "status")]
    Status(StatusMessage),

    /// Options aggregate (per-second)
    #[serde(rename = "A")]
    OptionsAggregate(OptionsAggregateMessage),

    /// Options trade
    #[serde(rename = "T")]
    OptionsTrade(OptionsTradeMessage),

    /// Options quote
    #[serde(rename = "Q")]
    OptionsQuote(OptionsQuoteMessage),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StatusMessage {
    pub status: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OptionsAggregateMessage {
    /// Options ticker
    pub sym: String,

    /// Volume weighted average price
    pub vw: Option<f64>,

    /// Open price
    pub o: Option<f64>,

    /// High price
    pub h: Option<f64>,

    /// Low price
    pub l: Option<f64>,

    /// Close price
    pub c: Option<f64>,

    /// Volume
    pub v: Option<i64>,

    /// Aggregate start timestamp (Unix ms)
    pub s: Option<i64>,

    /// Aggregate end timestamp (Unix ms)
    pub e: Option<i64>,

    /// Average trade size
    pub z: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OptionsTradeMessage {
    /// Options ticker
    pub sym: String,

    /// Exchange ID
    pub x: Option<i32>,

    /// Trade price
    pub p: Option<f64>,

    /// Trade size
    pub s: Option<i32>,

    /// Trade conditions
    pub c: Option<Vec<i32>>,

    /// Trade timestamp (Unix ns)
    pub t: Option<i64>,

    /// Sequence number
    pub q: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OptionsQuoteMessage {
    /// Options ticker
    pub sym: String,

    /// Bid exchange
    pub bx: Option<i32>,

    /// Bid price
    pub bp: Option<f64>,

    /// Bid size
    pub bs: Option<i32>,

    /// Ask exchange
    pub ax: Option<i32>,

    /// Ask price
    pub ap: Option<f64>,

    /// Ask size
    #[serde(rename = "as")]
    pub ask_size: Option<i32>,

    /// Quote timestamp (Unix ns)
    pub t: Option<i64>,
}

/// Authentication message to send
#[derive(Debug, Serialize)]
pub struct AuthMessage {
    pub action: String,
    pub params: String,
}

impl AuthMessage {
    pub fn new(api_key: &str) -> Self {
        Self {
            action: "auth".to_string(),
            params: api_key.to_string(),
        }
    }
}

/// Subscription message
#[derive(Debug, Serialize)]
pub struct SubscribeMessage {
    pub action: String,
    pub params: String,
}

impl SubscribeMessage {
    pub fn new(channels: Vec<&str>) -> Self {
        Self {
            action: "subscribe".to_string(),
            params: channels.join(","),
        }
    }

    /// Subscribe to all options data
    pub fn all_options() -> Self {
        Self::new(vec!["A.*", "T.*", "Q.*"])
    }

    /// Subscribe to specific underlying's options
    pub fn for_underlying(underlying: &str) -> Self {
        Self::new(vec![
            &format!("A.O:{}*", underlying),
            &format!("T.O:{}*", underlying),
            &format!("Q.O:{}*", underlying),
        ])
    }
}

/// Parsed message wrapper for internal processing
#[derive(Debug, Clone)]
pub struct ParsedOptionsData {
    pub ticker: String,
    pub last_price: Option<f64>,
    pub bid: Option<f64>,
    pub ask: Option<f64>,
    pub bid_size: Option<i32>,
    pub ask_size: Option<i32>,
    pub volume: Option<i32>,
    pub vwap: Option<f64>,
    pub timestamp: Option<i64>,
}

impl From<&OptionsAggregateMessage> for ParsedOptionsData {
    fn from(msg: &OptionsAggregateMessage) -> Self {
        Self {
            ticker: msg.sym.clone(),
            last_price: msg.c,
            bid: None,
            ask: None,
            bid_size: None,
            ask_size: None,
            volume: msg.v.map(|v| v as i32),
            vwap: msg.vw,
            timestamp: msg.e,
        }
    }
}

impl From<&OptionsTradeMessage> for ParsedOptionsData {
    fn from(msg: &OptionsTradeMessage) -> Self {
        Self {
            ticker: msg.sym.clone(),
            last_price: msg.p,
            bid: None,
            ask: None,
            bid_size: None,
            ask_size: None,
            volume: msg.s,
            vwap: None,
            timestamp: msg.t.map(|t| t / 1_000_000), // Convert ns to ms
        }
    }
}

impl From<&OptionsQuoteMessage> for ParsedOptionsData {
    fn from(msg: &OptionsQuoteMessage) -> Self {
        Self {
            ticker: msg.sym.clone(),
            last_price: None,
            bid: msg.bp,
            ask: msg.ap,
            bid_size: msg.bs,
            ask_size: msg.ask_size,
            volume: None,
            vwap: None,
            timestamp: msg.t.map(|t| t / 1_000_000),
        }
    }
}
