import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../../lib/server/context';
import { readDatabase, withDatabaseLock } from '../../../../lib/server/db';
import { isValidRentalLocation, normalizeRentalLocation } from '../../../../data/locations';
import { withApi } from '../../../../lib/server/request-store';

async function handleGet(
  req: NextRequest,
  context: { params: { id: string } }
) {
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

  // Expose only anonymized reserved date intervals (no customer PII)
  const blockedRanges = scoped.bookings
    .filter(
      (b) =>
        b.carId === car.id &&
        (b.status === 'PENDING' || b.status === 'CONFIRMED' || b.status === 'ACTIVE')
    )
    .map((b) => ({
      startDate: b.startDate,
      endDate: b.endDate,
      status: b.status,
    }));

  return NextResponse.json({
    success: true,
    data: car,
    blockedRanges,
  });
}

async function handlePut(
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

    if (body.location !== undefined && !isValidRentalLocation(String(body.location))) {
      return NextResponse.json(
        { success: false, message: 'Unsupported rental location.' },
        { status: 400 }
      );
    }

    if (
      body.pricePerDay !== undefined &&
      (Number.isNaN(Number(body.pricePerDay)) || Number(body.pricePerDay) <= 0)
    ) {
      return NextResponse.json(
        { success: false, message: 'Daily rate must be greater than $0.' },
        { status: 400 }
      );
    }

    const result = await withDatabaseLock((db) => {
      const scoped = getScopedData(db, session);
      const index = scoped.cars.findIndex((c) => c.id === context.params.id);
      if (index === -1) {
        return null;
      }

      const existing = scoped.cars[index];
      const nextImageUrl =
        typeof body.imageUrl === 'string' && body.imageUrl.trim().startsWith('http')
          ? body.imageUrl.trim()
          : existing.imageUrl;

      const nextImages = Array.isArray(body.images)
        ? Array.from(
            new Set(
              [nextImageUrl, ...body.images].filter(
                (u): u is string => typeof u === 'string' && u.startsWith('http')
              )
            )
          )
        : existing.images.includes(nextImageUrl)
          ? existing.images
          : [nextImageUrl, ...existing.images];

      const updated = {
        ...existing,
        make: typeof body.make === 'string' && body.make.trim() ? body.make.trim() : existing.make,
        model: typeof body.model === 'string' && body.model.trim() ? body.model.trim() : existing.model,
        year: body.year ? Number(body.year) : existing.year,
        category:
          typeof body.category === 'string' && body.category.trim()
            ? body.category.trim()
            : existing.category,
        pricePerDay:
          body.pricePerDay !== undefined ? Number(body.pricePerDay) : existing.pricePerDay,
        status: ['AVAILABLE', 'RENTED', 'MAINTENANCE'].includes(body.status)
          ? body.status
          : existing.status,
        transmission:
          body.transmission === 'MANUAL' || body.transmission === 'AUTOMATIC'
            ? body.transmission
            : existing.transmission,
        fuelType: ['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC'].includes(body.fuelType)
          ? body.fuelType
          : existing.fuelType,
        seats: body.seats ? Number(body.seats) : existing.seats,
        horsepower: body.horsepower ? Number(body.horsepower) : existing.horsepower,
        acceleration:
          typeof body.acceleration === 'string' && body.acceleration.trim()
            ? body.acceleration.trim()
            : existing.acceleration,
        mileageLimit:
          typeof body.mileageLimit === 'string' && body.mileageLimit.trim()
            ? body.mileageLimit.trim()
            : existing.mileageLimit,
        imageUrl: nextImageUrl,
        images: nextImages,
        features: Array.isArray(body.features) ? body.features : existing.features,
        description:
          typeof body.description === 'string' ? body.description.trim() : existing.description,
        location:
          typeof body.location === 'string'
            ? normalizeRentalLocation(body.location) || existing.location
            : existing.location,
        requiresApproval:
          body.requiresApproval !== undefined
            ? Boolean(body.requiresApproval)
            : existing.requiresApproval,
        securityDeposit:
          body.securityDeposit !== undefined
            ? Math.max(0, Number(body.securityDeposit))
            : existing.securityDeposit,
        maintenanceNote:
          body.maintenanceNote !== undefined
            ? String(body.maintenanceNote).trim()
            : existing.maintenanceNote,
        maintenanceWindows: Array.isArray(body.maintenanceWindows)
          ? body.maintenanceWindows
          : existing.maintenanceWindows,
        updatedAt: new Date().toISOString(),
      };

      scoped.cars[index] = updated;
      if (scoped.workspace) scoped.workspace.updatedAt = new Date().toISOString();
      return updated;
    });

    if (!result) {
      return NextResponse.json(
        { success: false, message: 'Vehicle not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Vehicle updated successfully.',
      data: result,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to update vehicle.' },
      { status: 400 }
    );
  }
}

async function handleDelete(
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

  const outcome = await withDatabaseLock((db) => {
    const scoped = getScopedData(db, session);
    const index = scoped.cars.findIndex((c) => c.id === context.params.id);
    if (index === -1) {
      return { status: 404 as const, message: 'Vehicle not found.' };
    }

    const activeBooking = scoped.bookings.find(
      (b) =>
        b.carId === context.params.id &&
        (b.status === 'PENDING' || b.status === 'CONFIRMED' || b.status === 'ACTIVE')
    );

    if (activeBooking) {
      return {
        status: 409 as const,
        message: `Cannot remove vehicle while reservation ${activeBooking.bookingNumber} is ${activeBooking.status}. Cancel or complete associated reservations first.`,
      };
    }

    const removed = scoped.cars.splice(index, 1)[0];
    if (scoped.workspace) scoped.workspace.updatedAt = new Date().toISOString();
    return { status: 200 as const, removed };
  });

  if (outcome.status !== 200) {
    return NextResponse.json(
      { success: false, message: outcome.message },
      { status: outcome.status }
    );
  }

  return NextResponse.json({
    success: true,
    message: 'Vehicle removed from fleet.',
    data: outcome.removed,
  });
}

export const GET = withApi(handleGet);
export const PUT = withApi(handlePut);
export const DELETE = withApi(handleDelete);
