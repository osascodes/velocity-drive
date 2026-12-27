import { NextResponse } from 'next/server';
import { readDatabase } from '../../../lib/server/db';
import { withApi } from '../../../lib/server/request-store';

export const dynamic = 'force-dynamic';

async function handleGet() {
  const db = readDatabase();
  return NextResponse.json({
    status: 'online',
    platform: 'Velocity Drive',
    version: '2.0.0',
    liveFleetCount: db.liveCars.length,
    timestamp: new Date().toISOString(),
  });
}

export const GET = withApi(handleGet);
