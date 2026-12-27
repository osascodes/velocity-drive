import { NextResponse } from 'next/server';
import { readDatabase } from '../../../lib/server/db';

export async function GET() {
  const db = readDatabase();
  return NextResponse.json({
    status: 'online',
    platform: 'VelocityDrive Full-Stack Platform',
    version: '2.0.0',
    liveFleetCount: db.liveCars.length,
    timestamp: new Date().toISOString(),
  });
}
