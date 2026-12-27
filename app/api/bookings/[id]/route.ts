import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../lib/server/context';
import { readDatabase, withDatabaseLock } from '../../../../lib/server/db';
import {
  calculateAuthoritativePricing,
  calculateRentalDays,
  checkCarAvailability,
  isValidIsoDate,
} from '../../../../lib/server/booking-engine';
import {
  isValidRentalLocation,
  normalizeRentalLocation,
} from '../../../../data/locations';
import { withApi } from '../../../../lib/server/request-store';

async function handleGet(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }

  const db = readDatabase();
  const scoped = getScopedData(db, session);
  const booking = scoped.bookings.find((b) => b.id === context.params.id);

  if (!booking) {
    return NextResponse.json(
      { success: false, message: 'Reservation not found.' },
      { status: 404 }
    );
  }

  if (session.role !== 'ADMIN' && booking.userId !== session.userId) {
    return NextResponse.json(
      { success: false, message: 'You do not have permission to view this reservation.' },
      { status: 403 }
    );
  }

  const liveCar = scoped.cars.find((c) => c.id === booking.carId);
  return NextResponse.json({
    success: true,
    data: liveCar ? { ...booking, car: liveCar } : booking,
  });
}

async function handlePatch(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }
  if (session.role !== 'ADMIN') {
    return NextResponse.json(
      { success: false, message: 'Administrator privileges required to modify reservations.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    const outcome = await withDatabaseLock((db) => {
      const scoped = getScopedData(db, session);
      const index = scoped.bookings.findIndex((b) => b.id === context.params.id);
      if (index === -1) {
        return { status: 404 as const, message: 'Reservation not found.' };
      }

      const booking = scoped.bookings[index];
      if (
        booking.status === 'COMPLETED' ||
        booking.status === 'CANCELLED' ||
        booking.status === 'REJECTED'
      ) {
        return {
          status: 409 as const,
          message: `Cannot modify a reservation that is already ${booking.status}.`,
        };
      }

      const startDate =
        typeof body.startDate === 'string' ? body.startDate.trim() : booking.startDate;
      const endDate =
        typeof body.endDate === 'string' ? body.endDate.trim() : booking.endDate;

      if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
        return { status: 400 as const, message: 'Invalid date format.' };
      }

      const totalDays = calculateRentalDays(startDate, endDate);
      if (totalDays <= 0 || totalDays > 60) {
        return {
          status: 400 as const,
          message: 'Return date must be 1 to 60 days after pick-up date.',
        };
      }

      const car = scoped.cars.find((c) => c.id === booking.carId);
      if (!car) {
        return { status: 404 as const, message: 'Associated vehicle not found.' };
      }

      const availability = checkCarAvailability(
        car,
        scoped.bookings,
        startDate,
        endDate,
        booking.id
      );
      if (!availability.available) {
        return {
          status: 409 as const,
          message: availability.reason || 'Updated dates conflict with another reservation.',
        };
      }

      const pickupLocation =
        typeof body.pickupLocation === 'string' && isValidRentalLocation(body.pickupLocation)
          ? normalizeRentalLocation(body.pickupLocation)!
          : booking.pickupLocation;
      const dropoffLocation =
        typeof body.dropoffLocation === 'string' && isValidRentalLocation(body.dropoffLocation)
          ? normalizeRentalLocation(body.dropoffLocation)!
          : booking.dropoffLocation;
      const insuranceTier = (['Basic', 'Standard', 'Premium'].includes(body.insuranceTier)
        ? body.insuranceTier
        : booking.insuranceTier) as 'Basic' | 'Standard' | 'Premium';
      const deliveryType =
        body.deliveryType === 'CONCIERGE_DELIVERY' || body.deliveryType === 'HUB_PICKUP'
          ? body.deliveryType
          : booking.deliveryType;
      const extras = Array.isArray(body.extras)
        ? body.extras.filter((x: unknown): x is string => typeof x === 'string')
        : booking.extras;

      const pricing = calculateAuthoritativePricing({
        car,
        totalDays,
        insuranceTier,
        extras,
        deliveryType,
      });

      const now = new Date().toISOString();
      const updated = {
        ...booking,
        startDate,
        endDate,
        totalDays,
        pricePerDay: car.pricePerDay,
        insuranceFee: pricing.insuranceFee,
        extrasFee: pricing.extrasFee,
        deliveryFee: pricing.deliveryFee,
        taxFee: pricing.taxFee,
        totalAmount: pricing.totalAmount,
        pickupLocation,
        dropoffLocation,
        insuranceTier,
        deliveryType,
        deliveryAddress:
          typeof body.deliveryAddress === 'string'
            ? body.deliveryAddress.trim()
            : booking.deliveryAddress,
        extras: pricing.cleanExtras,
        adminNotes:
          typeof body.adminNotes === 'string'
            ? body.adminNotes.trim()
            : booking.adminNotes,
        statusHistory: [
          ...booking.statusHistory,
          {
            id: `hist-${crypto.randomUUID().slice(0, 8)}`,
            fromStatus: booking.status,
            toStatus: booking.status,
            changedBy: session.name,
            changedByRole: 'ADMIN' as const,
            reason:
              typeof body.modificationReason === 'string' &&
              body.modificationReason.trim()
                ? body.modificationReason.trim()
                : 'Reservation dates, location, or options updated by administrator.',
            timestamp: now,
          },
        ],
        updatedAt: now,
      };

      scoped.bookings[index] = updated;
      scoped.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        userId: booking.userId,
        environment: scoped.environment,
        workspaceId: scoped.workspaceId,
        bookingId: booking.id,
        bookingNumber: booking.bookingNumber,
        type: 'BOOKING_MODIFIED',
        title: `Reservation Updated: ${booking.bookingNumber}`,
        message: `Updated schedule: ${startDate} to ${endDate} (${totalDays} days) at ${pickupLocation}. New total: $${pricing.totalAmount.toLocaleString()}.`,
        read: false,
        createdAt: now,
      });

      if (scoped.workspace) scoped.workspace.updatedAt = now;
      return { status: 200 as const, booking: updated };
    });

    if ('message' in outcome) {
      return NextResponse.json(
        { success: false, message: outcome.message },
        { status: outcome.status }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Reservation modified and pricing recalculated.',
      data: outcome.booking,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to modify reservation.' },
      { status: 400 }
    );
  }
}

export const GET = withApi(handleGet);
export const PATCH = withApi(handlePatch);
