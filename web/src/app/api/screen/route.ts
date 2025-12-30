import { NextRequest, NextResponse } from 'next/server';
import { MongoClient } from 'mongodb';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/options_screener';

let client: MongoClient | null = null;

async function getClient() {
  if (!client) {
    client = new MongoClient(MONGO_URI);
    await client.connect();
  }
  return client;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      underlying,
      contract_type,
      min_volume,
      max_volume,
      min_oi,
      max_oi,
      min_iv,
      max_iv,
      min_delta,
      max_delta,
      expiry_days_min,
      expiry_days_max,
      sort_by = 'volume',
      sort_order = 'desc',
      limit = 100,
      offset = 0,
    } = body;

    const client = await getClient();
    const db = client.db('options_screener');
    const collection = db.collection('options_contracts');

    // Build filter
    const filter: Record<string, unknown> = {};

    if (underlying) filter.underlying_ticker = underlying.toUpperCase();
    if (contract_type) filter.contract_type = contract_type;

    if (min_volume !== undefined || max_volume !== undefined) {
      filter.volume = {};
      if (min_volume !== undefined && min_volume > 0) {
        (filter.volume as Record<string, number>).$gte = min_volume;
      }
      if (max_volume !== undefined && max_volume > 0) {
        (filter.volume as Record<string, number>).$lte = max_volume;
      }
      if (Object.keys(filter.volume as object).length === 0) delete filter.volume;
    }

    if (min_oi !== undefined || max_oi !== undefined) {
      filter.open_interest = {};
      if (min_oi !== undefined && min_oi > 0) {
        (filter.open_interest as Record<string, number>).$gte = min_oi;
      }
      if (max_oi !== undefined && max_oi > 0) {
        (filter.open_interest as Record<string, number>).$lte = max_oi;
      }
      if (Object.keys(filter.open_interest as object).length === 0) {
        delete filter.open_interest;
      }
    }

    if (min_iv !== undefined || max_iv !== undefined) {
      filter.implied_volatility = {};
      if (min_iv !== undefined && min_iv > 0) {
        (filter.implied_volatility as Record<string, number>).$gte = min_iv;
      }
      if (max_iv !== undefined && max_iv > 0) {
        (filter.implied_volatility as Record<string, number>).$lte = max_iv;
      }
      if (Object.keys(filter.implied_volatility as object).length === 0) {
        delete filter.implied_volatility;
      }
    }

    if (min_delta !== undefined || max_delta !== undefined) {
      filter.delta = {};
      if (min_delta !== undefined && min_delta > -1) {
        (filter.delta as Record<string, number>).$gte = min_delta;
      }
      if (max_delta !== undefined && max_delta < 1) {
        (filter.delta as Record<string, number>).$lte = max_delta;
      }
      if (Object.keys(filter.delta as object).length === 0) delete filter.delta;
    }

    if (expiry_days_min !== undefined || expiry_days_max !== undefined) {
      const now = new Date();
      filter.expiration_date = {};
      if (expiry_days_min !== undefined && expiry_days_min > 0) {
        const minDate = new Date(now.getTime() + expiry_days_min * 24 * 60 * 60 * 1000);
        (filter.expiration_date as Record<string, Date>).$gte = minDate;
      }
      if (expiry_days_max !== undefined && expiry_days_max < 365) {
        const maxDate = new Date(now.getTime() + expiry_days_max * 24 * 60 * 60 * 1000);
        (filter.expiration_date as Record<string, Date>).$lte = maxDate;
      }
      if (Object.keys(filter.expiration_date as object).length === 0) {
        delete filter.expiration_date;
      }
    }

    // Build sort
    const sortDir = sort_order === 'asc' ? 1 : -1;
    const sort: Record<string, 1 | -1> = { [sort_by]: sortDir };

    const [contracts, total] = await Promise.all([
      collection.find(filter).sort(sort).skip(offset).limit(limit).toArray(),
      collection.countDocuments(filter),
    ]);

    const formattedContracts = contracts.map((c) => ({
      ...c,
      _id: c._id.toString(),
    }));

    return NextResponse.json({
      contracts: formattedContracts,
      total,
      page: Math.floor(offset / limit) + 1,
      limit,
    });
  } catch (error) {
    console.error('Error screening contracts:', error);
    return NextResponse.json(
      { error: 'Failed to screen contracts' },
      { status: 500 }
    );
  }
}
