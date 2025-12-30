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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const underlying = searchParams.get('underlying');
    const contractType = searchParams.get('contract_type');
    const limit = parseInt(searchParams.get('limit') || '100', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const client = await getClient();
    const db = client.db('options_screener');
    const collection = db.collection('options_contracts');

    const filter: Record<string, unknown> = {};
    if (underlying) filter.underlying_ticker = underlying.toUpperCase();
    if (contractType) filter.contract_type = contractType.toLowerCase();

    const [contracts, total] = await Promise.all([
      collection
        .find(filter)
        .sort({ volume: -1 })
        .skip(offset)
        .limit(limit)
        .toArray(),
      collection.countDocuments(filter),
    ]);

    // Convert ObjectId to string
    const formattedContracts = contracts.map((c) => ({
      ...c,
      _id: c._id.toString(),
    }));

    return NextResponse.json({
      contracts: formattedContracts,
      total,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error fetching contracts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch contracts' },
      { status: 500 }
    );
  }
}
