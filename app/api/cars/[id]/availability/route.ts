import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../../lib/server/context';
import { readDatabase } from '../../../../../lib/server/db';
import {
  calculateAuthoritativePricing,
  calculateRentalDays,
  checkCarAvailability,
  isValidIsoDate,
  todayIsoDate,
} from '../../../../../lib/server/booking-engine';
import { withApi } from '../../../../../lib/server/request-store';

async function handleGet(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const { searchParams } = req.nextUrl;
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';
  const excludeBookingId = searchParams.get('excludeBookingId') || undefined;

  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return NextResponse.json(
      { success: false, message: 'Valid ISO startDate and endDate are required.' },
      { status: 400 }
    );
  }

  if (startDate < todayIsoDate()) {
    return NextResponse.json(
      {
        success: true,
        isAvailable: false,
        reason: 'Pick-up date cannot be in the past.',
      },
      { status: 200 }
    );
  }

  const totalDays = calculateRentalDays(startDate, endDate);
  if (totalDays <= 0) {
    return NextResponse.json(
      {
        success: true,
        isAvailable: false,
        reason: 'Return date must be at least 1 day after pick-up date.',
      },
      { status: 200 }
    );
  }

  const session = resolveSessionAndVerifyUser(req);
  const db = readDatabase();
  const scoped = getScopedData(db, session);
  const car = scoped.cars.find((c) => c.id === context.params.id);

  if (!car) {
    return NextResponse.json(
      { success: false, message: 'Vehicle not found.' },
      { status: 404 }
    );
  }

  const check = checkCarAvailability(
    car,
    scoped.bookings,
    startDate,
    endDate,
    excludeBookingId
  );

  const pricing = calculateAuthoritativePricing({
    car,
    totalDays,
    insuranceTier: 'Standard',
    extras: [],
    deliveryType: 'HUB_PICKUP',
  });

  return NextResponse.json({
    success: true,
    carId: car.id,
    startDate,
    endDate,
    totalDays,
    isAvailable: check.available,
    reason: check.reason,
    carStatus: car.status,
    requiresApproval: Boolean(car.requiresApproval),
    pricingPreview: pricing,
  });
}

export const GET = withApi(handleGet);
