import { NextResponse } from 'next/server';
import { readDatabase } from '../../../lib/server/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = readDatabase();
  return NextResponse.json({
    status: 'online',
    platform: 'Velocity Drive',
    version: '2.0.0',
    liveFleetCount: db.liveCars.length,
    timestamp: new Date().toISOString(),
  });
}
