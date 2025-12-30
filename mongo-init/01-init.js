// MongoDB Initialization Script for Options Screener

db = db.getSiblingDB('options_screener');

// Create collections with schema validation
db.createCollection('options_contracts', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['ticker', 'underlying_ticker', 'contract_type', 'strike_price', 'expiration_date'],
      properties: {
        ticker: { bsonType: 'string', description: 'Options contract ticker (e.g., O:AAPL230120C00150000)' },
        underlying_ticker: { bsonType: 'string', description: 'Underlying stock ticker' },
        contract_type: { enum: ['call', 'put'], description: 'Call or Put' },
        strike_price: { bsonType: 'double', description: 'Strike price' },
        expiration_date: { bsonType: 'date', description: 'Contract expiration date' },

        // Price data
        last_price: { bsonType: 'double' },
        bid: { bsonType: 'double' },
        ask: { bsonType: 'double' },
        bid_size: { bsonType: 'int' },
        ask_size: { bsonType: 'int' },
        mid_price: { bsonType: 'double' },
        spread: { bsonType: 'double' },
        spread_pct: { bsonType: 'double' },

        // Volume metrics
        volume: { bsonType: 'int' },
        open_interest: { bsonType: 'int' },
        volume_oi_ratio: { bsonType: 'double' },

        // Greeks
        delta: { bsonType: 'double' },
        gamma: { bsonType: 'double' },
        theta: { bsonType: 'double' },
        vega: { bsonType: 'double' },
        rho: { bsonType: 'double' },

        // Volatility
        implied_volatility: { bsonType: 'double' },
        historical_volatility: { bsonType: 'double' },
        iv_rank: { bsonType: 'double' },
        iv_hv_ratio: { bsonType: 'double' },

        // Underlying data
        underlying_price: { bsonType: 'double' },
        underlying_change: { bsonType: 'double' },
        underlying_change_pct: { bsonType: 'double' },

        // Metadata
        unusual_activity_score: { bsonType: 'double' },
        last_updated: { bsonType: 'date' },
        created_at: { bsonType: 'date' }
      }
    }
  }
});

db.createCollection('underlying_assets', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['ticker'],
      properties: {
        ticker: { bsonType: 'string' },
        name: { bsonType: 'string' },
        market_cap: { bsonType: 'double' },
        sector: { bsonType: 'string' },
        industry: { bsonType: 'string' },
        last_price: { bsonType: 'double' },
        change_pct: { bsonType: 'double' },
        volume: { bsonType: 'long' },
        avg_volume: { bsonType: 'long' },
        historical_volatility: { bsonType: 'double' },
        iv_rank_52w: { bsonType: 'double' },
        last_updated: { bsonType: 'date' }
      }
    }
  }
});

db.createCollection('screening_presets', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'filters'],
      properties: {
        name: { bsonType: 'string' },
        description: { bsonType: 'string' },
        filters: { bsonType: 'object' },
        is_default: { bsonType: 'bool' },
        created_at: { bsonType: 'date' },
        updated_at: { bsonType: 'date' }
      }
    }
  }
});

db.createCollection('market_snapshots', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['timestamp'],
      properties: {
        timestamp: { bsonType: 'date' },
        total_contracts: { bsonType: 'int' },
        total_volume: { bsonType: 'long' },
        total_open_interest: { bsonType: 'long' },
        avg_iv: { bsonType: 'double' },
        put_call_ratio: { bsonType: 'double' },
        most_active: { bsonType: 'array' },
        unusual_activity: { bsonType: 'array' }
      }
    }
  }
});

// Create indexes for options_contracts
db.options_contracts.createIndex({ ticker: 1 }, { unique: true });
db.options_contracts.createIndex({ underlying_ticker: 1 });
db.options_contracts.createIndex({ expiration_date: 1 });
db.options_contracts.createIndex({ strike_price: 1 });
db.options_contracts.createIndex({ contract_type: 1 });
db.options_contracts.createIndex({ volume: -1 });
db.options_contracts.createIndex({ open_interest: -1 });
db.options_contracts.createIndex({ implied_volatility: -1 });
db.options_contracts.createIndex({ unusual_activity_score: -1 });
db.options_contracts.createIndex({ last_updated: -1 });

// Compound indexes for common queries
db.options_contracts.createIndex({ underlying_ticker: 1, expiration_date: 1, strike_price: 1 });
db.options_contracts.createIndex({ underlying_ticker: 1, contract_type: 1, volume: -1 });
db.options_contracts.createIndex({ implied_volatility: -1, volume: -1 });

// Indexes for underlying_assets
db.underlying_assets.createIndex({ ticker: 1 }, { unique: true });
db.underlying_assets.createIndex({ sector: 1 });
db.underlying_assets.createIndex({ market_cap: -1 });

// Indexes for screening_presets
db.screening_presets.createIndex({ name: 1 }, { unique: true });
db.screening_presets.createIndex({ is_default: 1 });

// Indexes for market_snapshots
db.market_snapshots.createIndex({ timestamp: -1 });

// Insert default screening presets
db.screening_presets.insertMany([
  {
    name: 'High Volume',
    description: 'Contracts with unusually high trading volume',
    filters: {
      volume: { $gte: 1000 },
      volume_oi_ratio: { $gte: 0.5 }
    },
    is_default: true,
    created_at: new Date(),
    updated_at: new Date()
  },
  {
    name: 'High IV',
    description: 'Contracts with elevated implied volatility',
    filters: {
      implied_volatility: { $gte: 0.5 },
      volume: { $gte: 100 }
    },
    is_default: true,
    created_at: new Date(),
    updated_at: new Date()
  },
  {
    name: 'Unusual Activity',
    description: 'Contracts flagged for unusual trading patterns',
    filters: {
      unusual_activity_score: { $gte: 0.7 },
      volume: { $gte: 500 }
    },
    is_default: true,
    created_at: new Date(),
    updated_at: new Date()
  },
  {
    name: 'Near Expiration',
    description: 'Contracts expiring within 7 days',
    filters: {
      expiration_date: {
        $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      volume: { $gte: 100 }
    },
    is_default: true,
    created_at: new Date(),
    updated_at: new Date()
  },
  {
    name: 'Deep ITM Calls',
    description: 'In-the-money calls with high delta',
    filters: {
      contract_type: 'call',
      delta: { $gte: 0.7 },
      volume: { $gte: 50 }
    },
    is_default: true,
    created_at: new Date(),
    updated_at: new Date()
  }
]);

print('Options Screener database initialized successfully!');
