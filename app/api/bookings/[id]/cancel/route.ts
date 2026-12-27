import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../../lib/server/context';
import { withDatabaseLock } from '../../../../../lib/server/db';
import { withApi } from '../../../../../lib/server/request-store';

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

  let reason = 'Cancelled by customer';
  try {
    const body = await req.json();
    if (typeof body?.reason === 'string' && body.reason.trim()) {
      reason = body.reason.trim();
    }
  } catch {
    // Optional body
  }

  const outcome = await withDatabaseLock((db) => {
    const scoped = getScopedData(db, session);
    const booking = scoped.bookings.find((b) => b.id === context.params.id);

    if (!booking) {
      return { status: 404 as const, message: 'Reservation not found.' };
    }

    if (session.role !== 'ADMIN' && booking.userId !== session.userId) {
      return {
        status: 403 as const,
        message: 'You are not authorized to cancel this reservation.',
      };
    }

    if (booking.status === 'COMPLETED') {
      return {
        status: 409 as const,
        message: 'Completed reservations cannot be cancelled.',
      };
    }

    if (booking.status === 'CANCELLED' || booking.status === 'REJECTED') {
      return {
        status: 409 as const,
        message: `Reservation is already ${booking.status.toLowerCase()}.`,
      };
    }

    if (session.role === 'CUSTOMER' && booking.status === 'ACTIVE') {
      return {
        status: 409 as const,
        message:
          'Active rentals cannot be self-cancelled online. Please contact Velocity Concierge.',
      };
    }

    const prevStatus = booking.status;
    const now = new Date().toISOString();
    booking.status = 'CANCELLED';
    booking.paymentSimulation.status = 'VOIDED_SIMULATED';
    booking.updatedAt = now;
    booking.statusHistory.push({
      id: `hist-${crypto.randomUUID().slice(0, 8)}`,
      fromStatus: prevStatus,
      toStatus: 'CANCELLED',
      changedBy: session.name,
      changedByRole: session.role,
      reason: session.role === 'ADMIN' ? reason || 'Cancelled by administrator' : reason,
      timestamp: now,
    });

    const car = scoped.cars.find((c) => c.id === booking.carId);
    if (car && car.status === 'RENTED' && prevStatus === 'ACTIVE') {
      car.status = 'AVAILABLE';
    }

    scoped.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId: booking.userId,
      environment: scoped.environment,
      workspaceId: scoped.workspaceId,
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      type: 'BOOKING_CANCELLED',
      title: `Reservation Cancelled: ${booking.bookingNumber}`,
      message: `Your reservation for ${booking.carSummary.make} ${booking.carSummary.model} has been cancelled and the simulated authorization was voided.`,
      read: false,
      createdAt: now,
    });

    if (scoped.workspace) scoped.workspace.updatedAt = now;
    return { status: 200 as const, booking };
  });

  if ('message' in outcome) {
    return NextResponse.json(
      { success: false, message: outcome.message },
      { status: outcome.status }
    );
  }

  return NextResponse.json({
    success: true,
    message: 'Reservation cancelled successfully.',
    data: outcome.booking,
  });
}

export const PATCH = withApi(handlePatch);
