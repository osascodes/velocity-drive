import { Response } from 'express';
import crypto from 'crypto';
import { AuthRequest } from '../middleware/auth.middleware';
import { bookingsStore, carsStore, checkCarAvailability } from '../data/store';
import { Booking, BookingStatus } from '../../types';
import {
  calculateAuthoritativePricing,
  calculateRentalDays,
  computeAdminStats,
} from '../../lib/server/booking-engine';

export const createBooking = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res
        .status(401)
        .json({ success: false, message: 'Authentication required to book a vehicle.' });
    }

    const {
      carId,
      startDate,
      endDate,
      pickupLocation,
      dropoffLocation,
      insuranceTier = 'Standard',
      extras = [],
      deliveryType = 'HUB_PICKUP',
    } = req.body;

    if (!carId || !startDate || !endDate) {
      return res
        .status(400)
        .json({ success: false, message: 'Car, start date, and end date are required.' });
    }

    const car = carsStore.find((c) => c.id === carId);
    if (!car) {
      return res
        .status(404)
        .json({ success: false, message: 'Requested car does not exist.' });
    }

    const totalDays = calculateRentalDays(startDate, endDate);
    if (totalDays <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Return date must be later than pick-up date.',
      });
    }

    const isAvailable = checkCarAvailability(carId, startDate, endDate);
    if (!isAvailable) {
      return res.status(409).json({
        success: false,
        message:
          'This vehicle is already reserved or unavailable for the selected dates.',
      });
    }

    const pricing = calculateAuthoritativePricing({
      car,
      totalDays,
      insuranceTier,
      extras,
      deliveryType,
    });

    const bookingNumber = `VD-${Math.floor(1000 + Math.random() * 9000)}-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`;
    const now = new Date().toISOString();

    const newBooking: Booking = {
      id: `book-${crypto.randomUUID().slice(0, 8)}`,
      bookingNumber,
      environment: 'LIVE',
      userId: req.user.id,
      userName: req.user.name,
      userEmail: req.user.email,
      carId: car.id,
      car,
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
      status: 'CONFIRMED',
      pickupLocation: pickupLocation || car.location,
      dropoffLocation: dropoffLocation || pickupLocation || car.location,
      deliveryType,
      insuranceTier,
      extras: pricing.cleanExtras,
      requiresManualReview: false,
      paymentSimulation: {
        isSimulated: true,
        status: 'AUTHORIZED_SIMULATED',
        transactionId: `SIM-TXN-${Math.floor(100000 + Math.random() * 900000)}`,
        cardLast4: '4242',
        paymentMethodLabel: 'Simulated Card ending in 4242',
        authorizedAt: now,
      },
      confirmationEmailSimulated: {
        isSimulated: true,
        recipient: req.user.email,
        subject: `Velocity Drive Simulated Confirmation — ${bookingNumber}`,
        sentAt: now,
        previewText: `Simulated confirmation for ${car.make} ${car.model}.`,
      },
      statusHistory: [
        {
          id: `hist-${crypto.randomUUID().slice(0, 8)}`,
          toStatus: 'CONFIRMED',
          changedBy: 'Booking Engine',
          changedByRole: 'SYSTEM',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    bookingsStore.unshift(newBooking);

    return res.status(201).json({
      success: true,
      message: 'Reservation confirmed successfully!',
      data: newBooking,
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: 'Failed to complete reservation.' });
  }
};

export const getUserBookings = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const userBookings = bookingsStore.filter((b) => b.userId === req.user?.id);

    return res.status(200).json({
      success: true,
      count: userBookings.length,
      data: userBookings,
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: 'Failed to retrieve your bookings.' });
  }
};

export const getAllBookings = async (_req: AuthRequest, res: Response) => {
  try {
    const stats = computeAdminStats(carsStore, bookingsStore);
    return res.status(200).json({
      success: true,
      count: bookingsStore.length,
      stats,
      data: bookingsStore,
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: 'Failed to fetch admin bookings.' });
  }
};

export const cancelBooking = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const booking = bookingsStore.find((b) => b.id === id);

    if (!booking) {
      return res
        .status(404)
        .json({ success: false, message: 'Reservation not found.' });
    }

    if (booking.userId !== req.user?.id && req.user?.role !== 'ADMIN') {
      return res
        .status(403)
        .json({ success: false, message: 'Unauthorized to cancel this reservation.' });
    }

    booking.status = 'CANCELLED';
    booking.updatedAt = new Date().toISOString();

    return res.status(200).json({
      success: true,
      message: 'Reservation cancelled successfully.',
      data: booking,
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: 'Failed to cancel reservation.' });
  }
};

export const updateBookingStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const booking = bookingsStore.find((b) => b.id === id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    booking.status = status as BookingStatus;
    booking.updatedAt = new Date().toISOString();

    return res.status(200).json({
      success: true,
      message: `Booking status updated to ${status}.`,
      data: booking,
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: 'Failed to update booking status.' });
  }
};
