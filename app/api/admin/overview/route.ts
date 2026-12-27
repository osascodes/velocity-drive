import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../lib/server/context';
import { readDatabase } from '../../../../lib/server/db';
import { computeAdminStats } from '../../../../lib/server/booking-engine';
import { withApi } from '../../../../lib/server/request-store';

async function handleGet(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }
  if (session.role !== 'ADMIN') {
    return NextResponse.json(
      { success: false, message: 'Administrator privileges required.' },
      { status: 403 }
    );
  }

  const db = readDatabase();
  const scoped = getScopedData(db, session);

  const enrichedBookings = scoped.bookings.map((b) => {
    const car = scoped.cars.find((c) => c.id === b.carId);
    return car ? { ...b, car } : b;
  });

  const stats = computeAdminStats(scoped.cars, enrichedBookings);

  return NextResponse.json({
    success: true,
    environment: scoped.environment,
    isQuickAccess: scoped.environment === 'DEMO',
    stats,
    cars: scoped.cars,
    bookings: enrichedBookings,
    approvalSettings: scoped.approvalSettings,
  });
}

export const GET = withApi(handleGet);
