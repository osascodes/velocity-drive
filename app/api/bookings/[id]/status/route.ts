import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../../lib/server/context';
import { withDatabaseLock } from '../../../../../lib/server/db';
import { checkCarAvailability } from '../../../../../lib/server/booking-engine';
import { BookingStatus } from '../../../../../types';
import { withApi } from '../../../../../lib/server/request-store';

const ALLOWED_ADMIN_STATUSES: BookingStatus[] = [
  'PENDING',
  'CONFIRMED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
];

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
      { success: false, message: 'Administrator privileges required.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const nextStatus = body.status as BookingStatus;
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

    if (!ALLOWED_ADMIN_STATUSES.includes(nextStatus)) {
      return NextResponse.json(
        { success: false, message: 'Invalid reservation status.' },
        { status: 400 }
      );
    }

    const outcome = await withDatabaseLock((db) => {
      const scoped = getScopedData(db, session);
      const booking = scoped.bookings.find((b) => b.id === context.params.id);
      if (!booking) {
        return { status: 404 as const, message: 'Reservation not found.' };
      }

      const prevStatus = booking.status;
      if (prevStatus === nextStatus) {
        return { status: 200 as const, booking };
      }

      const car = scoped.cars.find((c) => c.id === booking.carId);

      // Re-verify availability if approving or activating a reservation
      if (
        (nextStatus === 'CONFIRMED' || nextStatus === 'ACTIVE') &&
        (prevStatus === 'PENDING' || prevStatus === 'CANCELLED' || prevStatus === 'REJECTED')
      ) {
        if (!car) {
          return { status: 404 as const, message: 'Vehicle no longer exists in fleet.' };
        }
        const availability = checkCarAvailability(
          car,
          scoped.bookings,
          booking.startDate,
          booking.endDate,
          booking.id
        );
        if (!availability.available) {
          return {
            status: 409 as const,
            message:
              availability.reason ||
              'Cannot approve reservation due to a scheduling or maintenance conflict.',
          };
        }
      }

      const now = new Date().toISOString();
      booking.status = nextStatus;
      booking.updatedAt = now;

      if (nextStatus === 'REJECTED') {
        booking.rejectionReason =
          reason || 'Declined during concierge operational review.';
        booking.paymentSimulation.status = 'VOIDED_SIMULATED';
      } else if (nextStatus === 'CANCELLED') {
        booking.paymentSimulation.status = 'VOIDED_SIMULATED';
      } else if (nextStatus === 'COMPLETED') {
        booking.paymentSimulation.status = 'RELEASED_SIMULATED';
      } else if (nextStatus === 'CONFIRMED' || nextStatus === 'ACTIVE') {
        booking.paymentSimulation.status = 'AUTHORIZED_SIMULATED';
      }

      if (car) {
        if (nextStatus === 'ACTIVE') {
          car.status = 'RENTED';
        } else if (
          prevStatus === 'ACTIVE' &&
          (nextStatus === 'COMPLETED' ||
            nextStatus === 'CANCELLED' ||
            nextStatus === 'REJECTED')
        ) {
          car.status = 'AVAILABLE';
        }
      }

      booking.statusHistory.push({
        id: `hist-${crypto.randomUUID().slice(0, 8)}`,
        fromStatus: prevStatus,
        toStatus: nextStatus,
        changedBy: session.name,
        changedByRole: 'ADMIN',
        reason:
          reason ||
          (nextStatus === 'CONFIRMED' && prevStatus === 'PENDING'
            ? 'Pending reservation approved by administrator.'
            : `Status updated from ${prevStatus} to ${nextStatus}.`),
        timestamp: now,
      });

      const notifMap: Partial<
        Record<
          BookingStatus,
          {
            type:
              | 'BOOKING_APPROVED'
              | 'BOOKING_REJECTED'
              | 'BOOKING_CANCELLED'
              | 'BOOKING_CONFIRMED'
              | 'BOOKING_MODIFIED';
            title: string;
            message: string;
          }
        >
      > = {
        CONFIRMED: {
          type: 'BOOKING_APPROVED',
          title:
            prevStatus === 'PENDING'
              ? `Approved: ${booking.carSummary.make} ${booking.carSummary.model}`
              : `Confirmed: ${booking.bookingNumber}`,
          message: `Your reservation ${booking.bookingNumber} (${booking.startDate} to ${booking.endDate}) has been approved and confirmed.`,
        },
        REJECTED: {
          type: 'BOOKING_REJECTED',
          title: `Review Declined: ${booking.bookingNumber}`,
          message: `Reservation ${booking.bookingNumber} was not approved. Reason: ${booking.rejectionReason}. Simulated hold released.`,
        },
        ACTIVE: {
          type: 'BOOKING_MODIFIED',
          title: `Rental Active: ${booking.carSummary.make} ${booking.carSummary.model}`,
          message: `Enjoy your drive! Reservation ${booking.bookingNumber} is now marked active until ${booking.endDate}.`,
        },
        COMPLETED: {
          type: 'BOOKING_MODIFIED',
          title: `Trip Completed: ${booking.bookingNumber}`,
          message: `Thank you for driving with Velocity Drive. Your simulated deposit hold for ${booking.bookingNumber} has been released.`,
        },
        CANCELLED: {
          type: 'BOOKING_CANCELLED',
          title: `Reservation Cancelled: ${booking.bookingNumber}`,
          message: `Reservation ${booking.bookingNumber} has been cancelled.${reason ? ` Note: ${reason}` : ''}`,
        },
      };

      const notifSpec = notifMap[nextStatus];
      if (notifSpec) {
        scoped.notifications.unshift({
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          userId: booking.userId,
          environment: scoped.environment,
          workspaceId: scoped.workspaceId,
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          type: notifSpec.type,
          title: notifSpec.title,
          message: notifSpec.message,
          read: false,
          createdAt: now,
        });
      }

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
      message: `Reservation status updated to ${nextStatus}.`,
      data: outcome.booking,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to update reservation status.' },
      { status: 400 }
    );
  }
}

export const PATCH = withApi(handlePatch);
