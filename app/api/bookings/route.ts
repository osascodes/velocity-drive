import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../lib/server/context';
import { withDatabaseLock } from '../../../lib/server/db';
import {
  calculateAuthoritativePricing,
  calculateRentalDays,
  checkCarAvailability,
  evaluateHybridApproval,
  isValidIsoDate,
  todayIsoDate,
} from '../../../lib/server/booking-engine';
import {
  isValidRentalLocation,
  normalizeRentalLocation,
} from '../../../data/locations';
import { AppNotification, Booking } from '../../../types';
import { withApi } from '../../../lib/server/request-store';

async function handlePost(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      {
        success: false,
        message: 'Please sign in or create an account to complete your reservation.',
      },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const carId = typeof body.carId === 'string' ? body.carId.trim() : '';
    const startDate = typeof body.startDate === 'string' ? body.startDate.trim() : '';
    const endDate = typeof body.endDate === 'string' ? body.endDate.trim() : '';
    const pickupRaw =
      typeof body.pickupLocation === 'string' ? body.pickupLocation.trim() : '';
    const dropoffRaw =
      typeof body.dropoffLocation === 'string' ? body.dropoffLocation.trim() : pickupRaw;
    const deliveryType =
      body.deliveryType === 'CONCIERGE_DELIVERY' ? 'CONCIERGE_DELIVERY' : 'HUB_PICKUP';
    const deliveryAddress =
      typeof body.deliveryAddress === 'string' ? body.deliveryAddress.trim() : '';
    const insuranceTier = (['Basic', 'Standard', 'Premium'].includes(body.insuranceTier)
      ? body.insuranceTier
      : 'Standard') as 'Basic' | 'Standard' | 'Premium';
    const extras = Array.isArray(body.extras)
      ? body.extras.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    const cardLast4Raw =
      typeof body.cardLast4 === 'string'
        ? body.cardLast4.replace(/\D/g, '').slice(-4)
        : '4242';
    const cardLast4 = cardLast4Raw.length === 4 ? cardLast4Raw : '4242';
    const idempotencyKey =
      typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';

    if (!carId || !isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
      return NextResponse.json(
        { success: false, message: 'Vehicle, valid pick-up date, and return date are required.' },
        { status: 400 }
      );
    }

    if (startDate < todayIsoDate()) {
      return NextResponse.json(
        { success: false, message: 'Pick-up date cannot be in the past.' },
        { status: 400 }
      );
    }

    const totalDays = calculateRentalDays(startDate, endDate);
    if (totalDays <= 0) {
      return NextResponse.json(
        { success: false, message: 'Return date must be later than pick-up date.' },
        { status: 400 }
      );
    }

    if (totalDays > 60) {
      return NextResponse.json(
        { success: false, message: 'Maximum single reservation duration is 60 days.' },
        { status: 400 }
      );
    }

    if (deliveryType === 'CONCIERGE_DELIVERY' && deliveryAddress.length < 8) {
      return NextResponse.json(
        {
          success: false,
          message: 'Please provide a complete US street address for concierge doorstep delivery.',
        },
        { status: 400 }
      );
    }

    const outcome = await withDatabaseLock((db) => {
      const scoped = getScopedData(db, session);

      // Idempotent duplicate submission protection
      if (idempotencyKey) {
        const scopedIdempKey = `${scoped.environment}:${scoped.workspaceId || session.userId}:${idempotencyKey}`;
        const existingRecord = db.idempotencyRecords[scopedIdempKey];
        if (existingRecord) {
          const existingBooking = scoped.bookings.find(
            (b) => b.id === existingRecord.bookingId
          );
          if (existingBooking) {
            return {
              status: 200 as const,
              duplicate: true,
              booking: existingBooking,
            };
          }
        }
      }

      const car = scoped.cars.find((c) => c.id === carId);
      if (!car) {
        return {
          status: 404 as const,
          message: 'Selected vehicle was not found in the active fleet.',
        };
      }

      const pickupLocation =
        pickupRaw && isValidRentalLocation(pickupRaw)
          ? normalizeRentalLocation(pickupRaw)!
          : car.location;
      const dropoffLocation =
        dropoffRaw && isValidRentalLocation(dropoffRaw)
          ? normalizeRentalLocation(dropoffRaw)!
          : pickupLocation;

      // Atomic availability check under database lock
      const availability = checkCarAvailability(
        car,
        scoped.bookings,
        startDate,
        endDate
      );
      if (!availability.available) {
        return {
          status: 409 as const,
          message:
            availability.reason ||
            'This vehicle is no longer available for the selected dates.',
        };
      }

      // Server-side authoritative pricing
      const pricing = calculateAuthoritativePricing({
        car,
        totalDays,
        insuranceTier,
        extras,
        deliveryType,
      });

      // Hybrid approval evaluation
      const approval = evaluateHybridApproval({
        car,
        totalDays,
        totalAmount: pricing.totalAmount,
        deliveryType,
        settings: scoped.approvalSettings,
      });

      const userRecord = db.users.find((u) => u.id === session.userId);
      const customerName =
        session.environment === 'DEMO'
          ? scoped.workspace?.customerProfile.name || session.name
          : userRecord?.name || session.name;

      const now = new Date().toISOString();
      const randomLetter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
      const bookingNumber = `VD-${Math.floor(1000 + Math.random() * 9000)}-${randomLetter}`;
      const txnPrefix = 'SIM-TXN';
      const txnId = `${txnPrefix}-${Math.floor(100000 + Math.random() * 900000)}`;

      const newBooking: Booking = {
        id: `book-${crypto.randomUUID().slice(0, 10)}`,
        bookingNumber,
        environment: scoped.environment,
        workspaceId: scoped.workspaceId,
        userId: session.userId,
        userName: customerName,
        userEmail: session.email,
        carId: car.id,
        car: { ...car },
        carSummary: {
          make: car.make,
          model: car.model,
          year: car.year,
          category: car.category,
          imageUrl: car.imageUrl,
          location: car.location,
        },
        startDate,
        endDate,
        totalDays,
        pricePerDay: car.pricePerDay,
        insuranceFee: pricing.insuranceFee,
        extrasFee: pricing.extrasFee,
        deliveryFee: pricing.deliveryFee,
        taxFee: pricing.taxFee,
        totalAmount: pricing.totalAmount,
        securityDepositHold: pricing.securityDepositHold,
        status: approval.initialStatus,
        pickupLocation,
        dropoffLocation,
        deliveryType,
        deliveryAddress: deliveryType === 'CONCIERGE_DELIVERY' ? deliveryAddress : undefined,
        insuranceTier,
        extras: pricing.cleanExtras,
        requiresManualReview: approval.requiresManualReview,
        approvalReason: approval.approvalReason,
        paymentSimulation: {
          isSimulated: true,
          status: 'AUTHORIZED_SIMULATED',
          transactionId: txnId,
          cardLast4,
          paymentMethodLabel: `Simulated Card ending in ${cardLast4}`,
          authorizedAt: now,
        },
        confirmationEmailSimulated: {
          isSimulated: true,
          recipient: session.email,
          subject:
            approval.initialStatus === 'CONFIRMED'
              ? `Velocity Drive Simulated Confirmation — ${bookingNumber}`
              : `Velocity Drive Simulated Review Notice — ${bookingNumber}`,
          sentAt: now,
          previewText:
            approval.initialStatus === 'CONFIRMED'
              ? `Simulated booking receipt for ${car.make} ${car.model} (${startDate} to ${endDate}). No external email sent.`
              : `Simulated pending review notification for ${car.make} ${car.model}. No external email sent.`,
        },
        statusHistory: [
          {
            id: `hist-${crypto.randomUUID().slice(0, 8)}`,
            toStatus: approval.initialStatus,
            changedBy:
              approval.initialStatus === 'CONFIRMED'
                ? 'Automated Booking Engine'
                : 'Hybrid Approval Engine',
            changedByRole: 'SYSTEM',
            reason:
              approval.approvalReason ||
              'Reservation validated and auto-confirmed under hybrid rules.',
            timestamp: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      scoped.bookings.unshift(newBooking);

      const notification: AppNotification = {
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        userId: session.userId,
        environment: scoped.environment,
        workspaceId: scoped.workspaceId,
        bookingId: newBooking.id,
        bookingNumber: newBooking.bookingNumber,
        type:
          approval.initialStatus === 'CONFIRMED'
            ? 'BOOKING_CONFIRMED'
            : 'BOOKING_PENDING',
        title:
          approval.initialStatus === 'CONFIRMED'
            ? `Confirmed: ${car.make} ${car.model}`
            : `Pending Concierge Review: ${car.make} ${car.model}`,
        message:
          approval.initialStatus === 'CONFIRMED'
            ? `Reference ${bookingNumber} for ${startDate} to ${endDate} is confirmed.`
            : `Reference ${bookingNumber} is held for your dates while our concierge reviews: ${approval.approvalReason}.`,
        read: false,
        createdAt: now,
      };

      scoped.notifications.unshift(notification);
      if (scoped.workspace) scoped.workspace.updatedAt = now;

      if (idempotencyKey) {
        const scopedIdempKey = `${scoped.environment}:${scoped.workspaceId || session.userId}:${idempotencyKey}`;
        db.idempotencyRecords[scopedIdempKey] = {
          bookingId: newBooking.id,
          environment: scoped.environment,
          createdAt: now,
        };
      }

      return { status: 201 as const, duplicate: false, booking: newBooking };
    });

    if ('message' in outcome) {
      return NextResponse.json(
        { success: false, message: outcome.message },
        { status: outcome.status }
      );
    }

    return NextResponse.json(
      {
        success: true,
        duplicate: outcome.duplicate,
        message:
          outcome.booking.status === 'CONFIRMED'
            ? 'Reservation auto-confirmed with simulated payment authorization.'
            : 'Reservation submitted and placed in pending concierge review.',
        data: outcome.booking,
      },
      { status: outcome.status }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to process reservation request.' },
      { status: 400 }
    );
  }
}

export const POST = withApi(handlePost);
