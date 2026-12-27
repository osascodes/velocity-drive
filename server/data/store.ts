import { Car, Booking, User } from '../../types';
import { INITIAL_CARS } from '../../data/cars';
import { hashPassword } from '../../lib/server/auth';

export const usersStore: (User & { passwordHash: string })[] = [
  {
    id: 'user-live-admin',
    email: 'admin@velocitydrive.com',
    passwordHash: hashPassword(process.env.ADMIN_SEED_PASSWORD || 'VelocityAdmin#2026'),
    name: 'Marcus Vance',
    role: 'ADMIN',
    environment: 'LIVE',
    isDemo: false,
    phone: '+1 (310) 555-0100',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'demo-customer',
    email: 'member@velocitydrive.com',
    passwordHash: hashPassword('QuickCustomer#2026'),
    name: 'Guest Member',
    role: 'CUSTOMER',
    environment: 'DEMO',
    isDemo: true,
    phone: '+1 (310) 555-0148',
    createdAt: new Date().toISOString(),
  },
];

export let carsStore: Car[] = INITIAL_CARS.map((c) => ({ ...c }));
export let bookingsStore: Booking[] = [];

export const findUserByEmail = (email: string) => {
  return usersStore.find((u) => u.email.toLowerCase() === email.toLowerCase());
};

export const findUserById = (id: string) => {
  return usersStore.find((u) => u.id === id);
};

export const addUser = (user: User & { passwordHash: string }) => {
  usersStore.push(user);
  return user;
};

export const checkCarAvailability = (
  carId: string,
  startDateStr: string,
  endDateStr: string,
  excludeBookingId?: string
): boolean => {
  const car = carsStore.find((c) => c.id === carId);
  if (!car || car.status !== 'AVAILABLE') return false;

  const conflict = bookingsStore.find((b) => {
    if (b.carId !== carId) return false;
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (b.status === 'CANCELLED' || b.status === 'COMPLETED' || b.status === 'REJECTED') {
      return false;
    }
    return startDateStr < b.endDate && endDateStr > b.startDate;
  });

  return !conflict;
};
