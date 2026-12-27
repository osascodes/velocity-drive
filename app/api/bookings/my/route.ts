import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../lib/server/context';
import { readDatabase } from '../../../../lib/server/db';
import { withApi } from '../../../../lib/server/request-store';

async function handleGet(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }

  const db = readDatabase();
  const scoped = getScopedData(db, session);

  // Strict ownership + environment enforcement
  const myBookings = scoped.bookings
    .filter(
      (b) =>
        b.userId === session.userId &&
        b.environment === scoped.environment &&
        (scoped.environment === 'LIVE' || b.workspaceId === scoped.workspaceId)
    )
    .map((b) => {
      const liveCar = scoped.cars.find((c) => c.id === b.carId);
      return liveCar ? { ...b, car: liveCar } : b;
    });

  return NextResponse.json({
    success: true,
    environment: scoped.environment,
    count: myBookings.length,
    data: myBookings,
  });
}

export const GET = withApi(handleGet);
