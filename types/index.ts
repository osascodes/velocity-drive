export type Role = 'CUSTOMER' | 'ADMIN';

export type DataEnvironment = 'LIVE' | 'DEMO';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type CarStatus = 'AVAILABLE' | 'RENTED' | 'MAINTENANCE';

export type FuelType = 'PETROL' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'ALL';

export type Transmission = 'AUTOMATIC' | 'MANUAL' | 'ALL';

export type ApprovalMode = 'HYBRID' | 'AUTO_ALL' | 'MANUAL_ALL';

export interface RentalLocation {
  id: string;
  city: string;
  hubName: string;
  address: string;
  airportCode?: string;
  conciergeDelivery: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  environment: DataEnvironment;
  isDemo?: boolean;
  phone?: string;
  driverLicenseNumber?: string;
  driverLicenseState?: string;
  preferredLocation?: string;
  avatar?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MaintenanceWindow {
  id: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface Car {
  id: string;
  make: string;
  model: string;
  year: number;
  category: string;
  pricePerDay: number;
  status: CarStatus;
  transmission: 'AUTOMATIC' | 'MANUAL';
  fuelType: 'PETROL' | 'DIESEL' | 'HYBRID' | 'ELECTRIC';
  seats: number;
  horsepower: number;
  acceleration: string;
  mileageLimit: string;
  rating: number;
  reviewCount: number;
  isDemoRating?: boolean;
  imageUrl: string;
  images: string[];
  features: string[];
  description: string;
  location: string;
  requiresApproval?: boolean;
  securityDeposit?: number;
  maintenanceNote?: string;
  maintenanceWindows?: MaintenanceWindow[];
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingStatusHistoryEntry {
  id: string;
  fromStatus?: BookingStatus;
  toStatus: BookingStatus;
  changedBy: string;
  changedByRole: Role | 'SYSTEM';
  reason?: string;
  timestamp: string;
}

export interface Booking {
  id: string;
  bookingNumber: string;
  environment: DataEnvironment;
  demoScopeId?: string;
  userId: string;
  userName: string;
  userEmail: string;
  carId: string;
  car?: Car;
  carSummary: {
    make: string;
    model: string;
    year: number;
    category: string;
    imageUrl: string;
    location: string;
  };
  startDate: string;
  endDate: string;
  totalDays: number;
  pricePerDay: number;
  insuranceFee: number;
  extrasFee: number;
  deliveryFee: number;
  taxFee: number;
  totalAmount: number;
  securityDepositHold: number;
  status: BookingStatus;
  pickupLocation: string;
  dropoffLocation: string;
  deliveryType: 'HUB_PICKUP' | 'CONCIERGE_DELIVERY';
  deliveryAddress?: string;
  insuranceTier: 'Basic' | 'Standard' | 'Premium';
  extras: string[];
  requiresManualReview: boolean;
  approvalReason?: string;
  rejectionReason?: string;
  adminNotes?: string;
  paymentSimulation: {
    isSimulated: true;
    status:
      | 'AUTHORIZED_SIMULATED'
      | 'VOIDED_SIMULATED'
      | 'RELEASED_SIMULATED'
      | 'AUTHORIZED_DEMO'
      | 'VOIDED_DEMO'
      | 'RELEASED_DEMO';
    transactionId: string;
    cardLast4: string;
    paymentMethodLabel: string;
    authorizedAt: string;
  };
  confirmationEmailSimulated: {
    isSimulated: true;
    recipient: string;
    subject: string;
    sentAt: string;
    previewText: string;
  };
  statusHistory: BookingStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  environment: DataEnvironment;
  demoScopeId?: string;
  bookingId?: string;
  bookingNumber?: string;
  type: 'BOOKING_CONFIRMED' | 'BOOKING_PENDING' | 'BOOKING_APPROVED' | 'BOOKING_REJECTED' | 'BOOKING_MODIFIED' | 'BOOKING_CANCELLED' | 'RENTAL_REMINDER' | 'SYSTEM';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface ApprovalSettings {
  approvalMode: ApprovalMode;
  autoApproveMaxDays: number;
  autoApproveMaxAmount: number;
  requireReviewForConciergeDelivery: boolean;
  updatedAt: string;
}

export interface FilterState {
  searchQuery: string;
  location: string;
  startDate: string;
  endDate: string;
  category: string;
  maxPrice: number;
  transmission: 'AUTOMATIC' | 'MANUAL' | 'ALL';
  fuelType: 'PETROL' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'ALL';
  seats?: number;
  sortBy: 'recommended' | 'price-asc' | 'price-desc' | 'rating';
}

export interface AdminStats {
  totalReservations: number;
  completedRevenue: number;
  confirmedBookingValue: number;
  pendingReviewValue: number;
  cancelledValue: number;
  confirmedCount: number;
  pendingCount: number;
  activeCount: number;
  completedCount: number;
  cancelledCount: number;
  rejectedCount: number;
  availableVehicles: number;
  rentedVehicles: number;
  maintenanceVehicles: number;
  totalCars: number;
  fleetUtilization: number;
  upcomingPickups: number;
  upcomingReturns: number;
  overdueRentals: number;
  attentionRequiredCount: number;
  monthlyBreakdown: Array<{
    label: string;
    completedRevenue: number;
    confirmedValue: number;
    bookingsCount: number;
  }>;
}
