import {
  AdminStats,
  ApprovalSettings,
  Booking,
  Car,
} from '../../types';

const INSURANCE_DAILY_RATES: Record<'Basic' | 'Standard' | 'Premium', number> = {
  Basic: 0,
  Standard: 18,
  Premium: 32,
};

const VALID_EXTRAS = new Set([
  'Additional Driver',
  'Child Safety Seat',
  'Full GPS Navigation',
]);

export function todayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function calculateRentalDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00.000Z`).getTime();
  const end = new Date(`${endDate}T00:00:00.000Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return 0;
  }
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA < endB && endA > startB;
}

export function checkCarAvailability(
  car: Car | undefined,
  bookings: Booking[],
  startDate: string,
  endDate: string,
  excludeBookingId?: string
): { available: boolean; reason?: string } {
  if (!car) {
    return { available: false, reason: 'Vehicle not found in active fleet.' };
  }
  if (car.status === 'MAINTENANCE') {
    return {
      available: false,
      reason: car.maintenanceNote || 'Vehicle is currently undergoing scheduled maintenance.',
    };
  }
  if (car.status === 'RENTED') {
    return {
      available: false,
      reason: 'Vehicle is currently marked as rented out by fleet operations.',
    };
  }

  if (car.maintenanceWindows && car.maintenanceWindows.length > 0) {
    const maintConflict = car.maintenanceWindows.find((win) =>
      intervalsOverlap(startDate, endDate, win.startDate, win.endDate)
    );
    if (maintConflict) {
      return {
        available: false,
        reason: `Vehicle has scheduled maintenance (${maintConflict.startDate} to ${maintConflict.endDate}): ${maintConflict.reason}`,
      };
    }
  }

  const bookingConflict = bookings.find((b) => {
    if (b.carId !== car.id) return false;
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (b.status === 'CANCELLED' || b.status === 'COMPLETED' || b.status === 'REJECTED') {
      return false;
    }
    return intervalsOverlap(startDate, endDate, b.startDate, b.endDate);
  });

  if (bookingConflict) {
    return {
      available: false,
      reason: `Vehicle is already reserved from ${bookingConflict.startDate} to ${bookingConflict.endDate}.`,
    };
  }

  return { available: true };
}

export function calculateAuthoritativePricing(params: {
  car: Car;
  totalDays: number;
  insuranceTier: 'Basic' | 'Standard' | 'Premium';
  extras: string[];
  deliveryType: 'HUB_PICKUP' | 'CONCIERGE_DELIVERY';
}) {
  const { car, totalDays, insuranceTier, extras, deliveryType } = params;
  const cleanExtras = Array.from(new Set(extras.filter((e) => VALID_EXTRAS.has(e))));
  const basePrice = Number((car.pricePerDay * totalDays).toFixed(2));
  const insuranceRate = INSURANCE_DAILY_RATES[insuranceTier] ?? 18;
  const insuranceFee = Number((insuranceRate * totalDays).toFixed(2));
  const extrasFee = Number((cleanExtras.length * 15 * totalDays).toFixed(2));
  const deliveryFee = deliveryType === 'CONCIERGE_DELIVERY' ? 95 : 0;
  const subtotal = basePrice + insuranceFee + extrasFee + deliveryFee;
  const taxFee = Number((subtotal * 0.1).toFixed(2));
  const totalAmount = Number((subtotal + taxFee).toFixed(2));

  return {
    cleanExtras,
    basePrice,
    insuranceFee,
    extrasFee,
    deliveryFee,
    taxFee,
    totalAmount,
    securityDepositHold: car.securityDeposit ?? 1500,
  };
}

export function evaluateHybridApproval(params: {
  car: Car;
  totalDays: number;
  totalAmount: number;
  deliveryType: 'HUB_PICKUP' | 'CONCIERGE_DELIVERY';
  settings: ApprovalSettings;
}): {
  requiresManualReview: boolean;
  initialStatus: 'CONFIRMED' | 'PENDING';
  approvalReason?: string;
} {
  const { car, totalDays, totalAmount, deliveryType, settings } = params;

  if (settings.approvalMode === 'MANUAL_ALL') {
    return {
      requiresManualReview: true,
      initialStatus: 'PENDING',
      approvalReason: 'Manual review policy is enabled for all reservations',
    };
  }

  if (settings.approvalMode === 'AUTO_ALL') {
    return {
      requiresManualReview: false,
      initialStatus: 'CONFIRMED',
    };
  }

  const reasons: string[] = [];
  if (car.requiresApproval) {
    reasons.push('Vehicle flagged for concierge pre-dispatch verification');
  }
  if (totalDays > settings.autoApproveMaxDays) {
    reasons.push(
      `Extended duration (${totalDays} days exceeds ${settings.autoApproveMaxDays}-day auto-approval limit)`
    );
  }
  if (totalAmount > settings.autoApproveMaxAmount) {
    reasons.push(
      `High-value booking ($${totalAmount.toLocaleString()} exceeds $${settings.autoApproveMaxAmount.toLocaleString()} auto-approval limit)`
    );
  }
  if (
    settings.requireReviewForConciergeDelivery &&
    deliveryType === 'CONCIERGE_DELIVERY'
  ) {
    reasons.push('White-glove doorstep delivery requires route & handover verification');
  }

  if (reasons.length > 0) {
    return {
      requiresManualReview: true,
      initialStatus: 'PENDING',
      approvalReason: reasons.join('; '),
    };
  }

  return {
    requiresManualReview: false,
    initialStatus: 'CONFIRMED',
  };
}

export function computeAdminStats(cars: Car[], bookings: Booking[]): AdminStats {
  const today = todayIsoDate();
  const nextWeekDate = new Date();
  nextWeekDate.setUTCDate(nextWeekDate.getUTCDate() + 7);
  const nextWeek = nextWeekDate.toISOString().split('T')[0];

  let completedRevenue = 0;
  let confirmedBookingValue = 0;
  let pendingReviewValue = 0;
  let cancelledValue = 0;

  let confirmedCount = 0;
  let pendingCount = 0;
  let activeCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  let rejectedCount = 0;

  let upcomingPickups = 0;
  let upcomingReturns = 0;
  let overdueRentals = 0;

  const monthlyMap = new Map<
    string,
    { label: string; completedRevenue: number; confirmedValue: number; bookingsCount: number }
  >();

  for (const b of bookings) {
    switch (b.status) {
      case 'COMPLETED':
        completedRevenue += b.totalAmount;
        completedCount += 1;
        break;
      case 'CONFIRMED':
        confirmedBookingValue += b.totalAmount;
        confirmedCount += 1;
        if (b.startDate >= today && b.startDate <= nextWeek) {
          upcomingPickups += 1;
        }
        if (b.endDate < today) {
          overdueRentals += 1;
        }
        break;
      case 'ACTIVE':
        confirmedBookingValue += b.totalAmount;
        activeCount += 1;
        if (b.endDate >= today && b.endDate <= nextWeek) {
          upcomingReturns += 1;
        }
        if (b.endDate < today) {
          overdueRentals += 1;
        }
        break;
      case 'PENDING':
        pendingReviewValue += b.totalAmount;
        pendingCount += 1;
        break;
      case 'CANCELLED':
        cancelledValue += b.totalAmount;
        cancelledCount += 1;
        break;
      case 'REJECTED':
        cancelledValue += b.totalAmount;
        rejectedCount += 1;
        break;
    }

    const monthKey = b.startDate.slice(0, 7);
    if (!monthlyMap.has(monthKey)) {
      const [yr, mo] = monthKey.split('-');
      const d = new Date(Number(yr), Number(mo) - 1, 1);
      const label = Number.isNaN(d.getTime())
        ? monthKey
        : d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      monthlyMap.set(monthKey, {
        label,
        completedRevenue: 0,
        confirmedValue: 0,
        bookingsCount: 0,
      });
    }
    const bucket = monthlyMap.get(monthKey)!;
    bucket.bookingsCount += 1;
    if (b.status === 'COMPLETED') {
      bucket.completedRevenue = Number((bucket.completedRevenue + b.totalAmount).toFixed(2));
    } else if (b.status === 'CONFIRMED' || b.status === 'ACTIVE') {
      bucket.confirmedValue = Number((bucket.confirmedValue + b.totalAmount).toFixed(2));
    }
  }

  const availableVehicles = cars.filter((c) => c.status === 'AVAILABLE').length;
  const rentedVehicles = cars.filter((c) => c.status === 'RENTED').length;
  const maintenanceVehicles = cars.filter((c) => c.status === 'MAINTENANCE').length;
  const totalCars = cars.length;

  const activeCarsFromBookings = new Set(
    bookings
      .filter(
        (b) =>
          (b.status === 'ACTIVE' || b.status === 'CONFIRMED') &&
          b.startDate <= today &&
          b.endDate >= today
      )
      .map((b) => b.carId)
  );
  const utilizedCount = new Set([
    ...cars.filter((c) => c.status === 'RENTED').map((c) => c.id),
    ...Array.from(activeCarsFromBookings),
  ]).size;

  const fleetUtilization =
    totalCars > 0 ? Math.min(100, Math.round((utilizedCount / totalCars) * 100)) : 0;

  const monthlyBreakdown = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);

  return {
    totalReservations: bookings.length,
    completedRevenue: Number(completedRevenue.toFixed(2)),
    confirmedBookingValue: Number(confirmedBookingValue.toFixed(2)),
    pendingReviewValue: Number(pendingReviewValue.toFixed(2)),
    cancelledValue: Number(cancelledValue.toFixed(2)),
    confirmedCount,
    pendingCount,
    activeCount,
    completedCount,
    cancelledCount,
    rejectedCount,
    availableVehicles,
    rentedVehicles,
    maintenanceVehicles,
    totalCars,
    fleetUtilization,
    upcomingPickups,
    upcomingReturns,
    overdueRentals,
    attentionRequiredCount: pendingCount + overdueRentals + maintenanceVehicles,
    monthlyBreakdown,
  };
}
