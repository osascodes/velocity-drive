import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../lib/server/context';
import { readDatabase, withDatabaseLock } from '../../../lib/server/db';
import {
  calculateRentalDays,
  checkCarAvailability,
  isValidIsoDate,
  todayIsoDate,
} from '../../../lib/server/booking-engine';
import { isValidRentalLocation, normalizeRentalLocation } from '../../../data/locations';
import { Car, CarStatus, FuelType, Transmission } from '../../../types';
import { withApi } from '../../../lib/server/request-store';

async function handleGet(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  const db = readDatabase();
  const scoped = getScopedData(db, session);

  const { searchParams } = req.nextUrl;
  const category = searchParams.get('category') || 'All';
  const search = searchParams.get('search') || '';
  const locationParam = searchParams.get('location') || '';
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';
  const onlyAvailable = searchParams.get('onlyAvailable') === 'true';
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');
  const transmission = searchParams.get('transmission') || 'ALL';
  const fuelType = searchParams.get('fuelType') || 'ALL';
  const seats = searchParams.get('seats');
  const status = searchParams.get('status');
  const sortBy = searchParams.get('sortBy') || 'recommended';

  const hasDateRange =
    Boolean(startDate && endDate) &&
    isValidIsoDate(startDate) &&
    isValidIsoDate(endDate) &&
    calculateRentalDays(startDate, endDate) > 0 &&
    startDate >= todayIsoDate();

  let results = scoped.cars.map((car) => {
    let isAvailableForDates = car.status === 'AVAILABLE';
    let availabilityReason: string | undefined =
      car.status === 'MAINTENANCE'
        ? car.maintenanceNote || 'Scheduled maintenance'
        : car.status === 'RENTED'
          ? 'Currently out on rental'
          : undefined;

    if (hasDateRange) {
      const check = checkCarAvailability(car, scoped.bookings, startDate, endDate);
      isAvailableForDates = check.available;
      availabilityReason = check.reason;
    }

    return {
      ...car,
      isAvailableForDates,
      availabilityReason,
    };
  });

  if (status) {
    results = results.filter((c) => c.status.toUpperCase() === status.toUpperCase());
  }

  if (locationParam && locationParam !== 'All') {
    const normalized = normalizeRentalLocation(locationParam);
    if (!normalized) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unsupported rental location selected.',
          data: [],
        },
        { status: 400 }
      );
    }
    results = results.filter(
      (c) => c.location.toLowerCase() === normalized.toLowerCase()
    );
  }

  if (onlyAvailable) {
    results = results.filter((c) => c.isAvailableForDates);
  }

  if (category && category !== 'All') {
    results = results.filter(
      (c) => c.category.toLowerCase() === category.toLowerCase()
    );
  }

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (c) =>
        c.make.toLowerCase().includes(q) ||
        c.model.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        `${c.make} ${c.model}`.toLowerCase().includes(q)
    );
  }

  if (minPrice) {
    results = results.filter((c) => c.pricePerDay >= Number(minPrice));
  }
  if (maxPrice) {
    results = results.filter((c) => c.pricePerDay <= Number(maxPrice));
  }

  if (transmission && transmission !== 'ALL') {
    results = results.filter((c) => c.transmission === transmission);
  }

  if (fuelType && fuelType !== 'ALL') {
    results = results.filter((c) => c.fuelType === fuelType);
  }

  if (seats && Number(seats) > 0) {
    results = results.filter((c) => c.seats >= Number(seats));
  }

  if (sortBy === 'price-asc') {
    results.sort((a, b) => a.pricePerDay - b.pricePerDay);
  } else if (sortBy === 'price-desc') {
    results.sort((a, b) => b.pricePerDay - a.pricePerDay);
  } else if (sortBy === 'rating') {
    results.sort((a, b) => b.rating - a.rating);
  }

  return NextResponse.json({
    success: true,
    environment: scoped.environment,
    count: results.length,
    data: results,
  });
}

async function handlePost(req: NextRequest) {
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
    const make = typeof body.make === 'string' ? body.make.trim() : '';
    const model = typeof body.model === 'string' ? body.model.trim() : '';
    const pricePerDay = Number(body.pricePerDay);
    const location =
      typeof body.location === 'string' ? body.location.trim() : 'Beverly Hills, CA';

    if (!make || !model || Number.isNaN(pricePerDay) || pricePerDay <= 0) {
      return NextResponse.json(
        { success: false, message: 'Make, model, and valid daily rate are required.' },
        { status: 400 }
      );
    }

    if (!isValidRentalLocation(location)) {
      return NextResponse.json(
        { success: false, message: 'Please choose a supported US rental hub.' },
        { status: 400 }
      );
    }

    const imageUrl =
      typeof body.imageUrl === 'string' && body.imageUrl.trim().startsWith('http')
        ? body.imageUrl.trim()
        : 'https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?auto=format&fit=crop&w=1200&q=80';

    const extraImages = Array.isArray(body.images)
      ? body.images.filter((u: unknown) => typeof u === 'string' && u.startsWith('http'))
      : [];

    const now = new Date().toISOString();
    const newCar: Car = {
      id: `car-${crypto.randomUUID().slice(0, 8)}`,
      make,
      model,
      year: Number(body.year) || 2024,
      category: typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'Sports',
      pricePerDay,
      status: (['AVAILABLE', 'RENTED', 'MAINTENANCE'].includes(body.status)
        ? body.status
        : 'AVAILABLE') as CarStatus,
      transmission: (body.transmission === 'MANUAL' ? 'MANUAL' : 'AUTOMATIC') as Exclude<Transmission, 'ALL'>,
      fuelType: (['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC'].includes(body.fuelType)
        ? body.fuelType
        : 'PETROL') as Exclude<FuelType, 'ALL'>,
      seats: Math.max(2, Math.min(8, Number(body.seats) || 4)),
      horsepower: Math.max(100, Number(body.horsepower) || 450),
      acceleration:
        typeof body.acceleration === 'string' && body.acceleration.trim()
          ? body.acceleration.trim()
          : '3.6s (0-60 mph)',
      mileageLimit:
        typeof body.mileageLimit === 'string' && body.mileageLimit.trim()
          ? body.mileageLimit.trim()
          : '200 mi/day included',
      rating: 5.0,
      reviewCount: 0,
      isDemoRating: true,
      imageUrl,
      images: extraImages.length > 0 ? Array.from(new Set([imageUrl, ...extraImages])) : [imageUrl],
      features:
        Array.isArray(body.features) && body.features.length > 0
          ? body.features.filter((f: unknown) => typeof f === 'string' && f.trim())
          : ['Apple CarPlay', 'Premium Audio', 'Performance Package'],
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim()
          : `Immaculately maintained ${Number(body.year) || 2024} ${make} ${model} available at ${location}.`,
      location: normalizeRentalLocation(location) || location,
      requiresApproval: Boolean(body.requiresApproval),
      securityDeposit: Math.max(500, Number(body.securityDeposit) || 1500),
      maintenanceNote:
        typeof body.maintenanceNote === 'string' ? body.maintenanceNote.trim() : undefined,
      maintenanceWindows: [],
      createdAt: now,
      updatedAt: now,
    };

    await withDatabaseLock((db) => {
      const scoped = getScopedData(db, session);
      scoped.cars.unshift(newCar);
      if (scoped.workspace) scoped.workspace.updatedAt = now;
    });

    return NextResponse.json(
      {
        success: true,
        message: `${newCar.make} ${newCar.model} added to ${session.environment.toLowerCase()} fleet.`,
        data: newCar,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to create vehicle.' },
      { status: 400 }
    );
  }
}

export const GET = withApi(handleGet);
export const POST = withApi(handlePost);
