import React, { useState, useMemo } from 'react';
import {
  Shield,
  Plus,
  DollarSign,
  Car as CarIcon,
  Trash2,
  ArrowLeft,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Edit3,
  Clock,
  Search,
  Sliders,
  Eye,
  RotateCcw,
  Wrench,
  Calendar,
  X,
} from 'lucide-react';
import {
  AdminStats,
  ApprovalMode,
  ApprovalSettings,
  Booking,
  BookingStatus,
  Car,
  CarStatus,
} from '../types';
import { FLEET_CATEGORIES, RENTAL_LOCATIONS } from '../data/locations';
import { ConfirmDialog } from './ConfirmDialog';

interface AdminDashboardProps {
  isDemoSandbox: boolean;
  cars: Car[];
  bookings: Booking[];
  stats: AdminStats;
  approvalSettings: ApprovalSettings;
  onBackToFleet: () => void;
  onAddCar: (newCar: Partial<Car>) => Promise<{ success: boolean; message?: string }>;
  onUpdateCar: (
    carId: string,
    updates: Partial<Car>
  ) => Promise<{ success: boolean; message?: string }>;
  onDeleteCar: (carId: string) => Promise<{ success: boolean; message?: string }>;
  onUpdateBookingStatus: (
    bookingId: string,
    status: BookingStatus,
    reason?: string
  ) => Promise<{ success: boolean; message?: string }>;
  onModifyBooking: (
    bookingId: string,
    updates: {
      startDate?: string;
      endDate?: string;
      pickupLocation?: string;
      insuranceTier?: 'Basic' | 'Standard' | 'Premium';
      deliveryType?: 'HUB_PICKUP' | 'CONCIERGE_DELIVERY';
      adminNotes?: string;
      modificationReason?: string;
    }
  ) => Promise<{ success: boolean; message?: string }>;
  onUpdateApprovalSettings: (
    settings: Partial<ApprovalSettings>
  ) => Promise<{ success: boolean; message?: string }>;
  onResetDemo?: () => Promise<void>;
}

const CURATED_CAR_PHOTOS = [
  {
    label: 'Porsche 911 Coupe',
    url: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Supercar GT Profile',
    url: 'https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Electric Performance Sedan',
    url: 'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Luxury Executive SUV',
    url: 'https://images.unsplash.com/photo-1520031441872-265e4ff70366?auto=format&fit=crop&w=1200&q=80',
  },
];

function statusPillClasses(status: BookingStatus | string): string {
  switch (status) {
    case 'CONFIRMED':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'PENDING':
      return 'bg-amber-400/15 text-amber-300 border-amber-400/35';
    case 'ACTIVE':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/35';
    case 'COMPLETED':
      return 'bg-white/10 text-zinc-200 border-white/20';
    case 'CANCELLED':
    case 'REJECTED':
      return 'bg-red-500/15 text-red-300 border-red-500/35';
    default:
      return 'bg-white/10 text-zinc-300 border-white/15';
  }
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isDemoSandbox,
  cars,
  bookings,
  stats,
  approvalSettings,
  onBackToFleet,
  onAddCar,
  onUpdateCar,
  onDeleteCar,
  onUpdateBookingStatus,
  onModifyBooking,
  onUpdateApprovalSettings,
  onResetDemo,
}) => {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'fleet' | 'bookings' | 'rules'
  >('overview');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Fleet filters & modals
  const [fleetSearch, setFleetSearch] = useState('');
  const [fleetStatusFilter, setFleetStatusFilter] = useState<'ALL' | CarStatus>('ALL');
  const [fleetLocationFilter, setFleetLocationFilter] = useState('All');
  const [carFormModal, setCarFormModal] = useState<{
    mode: 'add' | 'edit';
    car?: Car;
  } | null>(null);
  const [carReservationsModal, setCarReservationsModal] = useState<Car | null>(null);
  const [deleteCarTarget, setDeleteCarTarget] = useState<Car | null>(null);

  // Car form state
  const [carMake, setCarMake] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carYear, setCarYear] = useState(2024);
  const [carCategory, setCarCategory] = useState('Sports');
  const [carPrice, setCarPrice] = useState(320);
  const [carLocation, setCarLocation] = useState('Beverly Hills, CA');
  const [carStatus, setCarStatus] = useState<CarStatus>('AVAILABLE');
  const [carTransmission, setCarTransmission] = useState<'AUTOMATIC' | 'MANUAL'>('AUTOMATIC');
  const [carFuel, setCarFuel] = useState<'PETROL' | 'ELECTRIC' | 'HYBRID' | 'DIESEL'>('PETROL');
  const [carSeats, setCarSeats] = useState(4);
  const [carHp, setCarHp] = useState(450);
  const [carAccel, setCarAccel] = useState('3.5s (0-60 mph)');
  const [carMileage, setCarMileage] = useState('200 mi/day included');
  const [carDeposit, setCarDeposit] = useState(1500);
  const [carImageUrl, setCarImageUrl] = useState(CURATED_CAR_PHOTOS[0].url);
  const [carExtraImages, setCarExtraImages] = useState('');
  const [carFeatures, setCarFeatures] = useState(
    'Sport Chrono Package, Apple CarPlay, Premium Surround Audio'
  );
  const [carDescription, setCarDescription] = useState('');
  const [carRequiresApproval, setCarRequiresApproval] = useState(false);
  const [carMaintenanceNote, setCarMaintenanceNote] = useState('');
  const [carSaving, setCarSaving] = useState(false);

  // Bookings filters & modals
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'ALL' | BookingStatus>('ALL');
  const [bookingLocationFilter, setBookingLocationFilter] = useState('All');
  const [bookingDateFrom, setBookingDateFrom] = useState('');
  const [bookingDateTo, setBookingDateTo] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [modifyTarget, setModifyTarget] = useState<Booking | null>(null);
  const [modStartDate, setModStartDate] = useState('');
  const [modEndDate, setModEndDate] = useState('');
  const [modLocation, setModLocation] = useState('');
  const [modInsurance, setModInsurance] = useState<'Basic' | 'Standard' | 'Premium'>('Standard');
  const [modDelivery, setModDelivery] = useState<'HUB_PICKUP' | 'CONCIERGE_DELIVERY'>('HUB_PICKUP');
  const [modNotes, setModNotes] = useState('');
  const [modReason, setModReason] = useState('');
  const [modSaving, setModSaving] = useState(false);

  // Action confirmation dialog state
  const [actionConfirm, setActionConfirm] = useState<{
    booking: Booking;
    nextStatus: BookingStatus;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'emerald';
    requireReason?: boolean;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Hybrid Approval Rules form state
  const [ruleMode, setRuleMode] = useState<ApprovalMode>(approvalSettings.approvalMode);
  const [ruleMaxDays, setRuleMaxDays] = useState(approvalSettings.autoApproveMaxDays);
  const [ruleMaxAmount, setRuleMaxAmount] = useState(approvalSettings.autoApproveMaxAmount);
  const [ruleConcierge, setRuleConcierge] = useState(
    approvalSettings.requireReviewForConciergeDelivery
  );
  const [rulesSaving, setRulesSaving] = useState(false);

  const showToast = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const openAddCarModal = () => {
    setCarMake('');
    setCarModel('');
    setCarYear(2025);
    setCarCategory('Sports');
    setCarPrice(340);
    setCarLocation('Beverly Hills, CA');
    setCarStatus('AVAILABLE');
    setCarTransmission('AUTOMATIC');
    setCarFuel('PETROL');
    setCarSeats(4);
    setCarHp(500);
    setCarAccel('3.4s (0-60 mph)');
    setCarMileage('200 mi/day included');
    setCarDeposit(1500);
    setCarImageUrl(CURATED_CAR_PHOTOS[0].url);
    setCarExtraImages('');
    setCarFeatures('Sport Chrono Package, Wireless Apple CarPlay, Premium Audio');
    setCarDescription('');
    setCarRequiresApproval(false);
    setCarMaintenanceNote('');
    setCarFormModal({ mode: 'add' });
  };

  const openEditCarModal = (car: Car) => {
    setCarMake(car.make);
    setCarModel(car.model);
    setCarYear(car.year);
    setCarCategory(car.category);
    setCarPrice(car.pricePerDay);
    setCarLocation(car.location);
    setCarStatus(car.status);
    setCarTransmission(car.transmission);
    setCarFuel(car.fuelType);
    setCarSeats(car.seats);
    setCarHp(car.horsepower);
    setCarAccel(car.acceleration);
    setCarMileage(car.mileageLimit);
    setCarDeposit(car.securityDeposit ?? 1500);
    setCarImageUrl(car.imageUrl);
    setCarExtraImages(
      car.images.filter((u) => u !== car.imageUrl).join(', ')
    );
    setCarFeatures(car.features.join(', '));
    setCarDescription(car.description);
    setCarRequiresApproval(Boolean(car.requiresApproval));
    setCarMaintenanceNote(car.maintenanceNote || '');
    setCarFormModal({ mode: 'edit', car });
  };

  const handleCarFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarSaving(true);
    try {
      const payload: Partial<Car> = {
        make: carMake.trim(),
        model: carModel.trim(),
        year: Number(carYear),
        category: carCategory,
        pricePerDay: Number(carPrice),
        location: carLocation,
        status: carStatus,
        transmission: carTransmission,
        fuelType: carFuel,
        seats: Number(carSeats),
        horsepower: Number(carHp),
        acceleration: carAccel.trim(),
        mileageLimit: carMileage.trim(),
        securityDeposit: Number(carDeposit),
        imageUrl: carImageUrl.trim(),
        images: [
          carImageUrl.trim(),
          ...carExtraImages
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s.startsWith('http')),
        ],
        features: carFeatures
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: carDescription.trim(),
        requiresApproval: carRequiresApproval,
        maintenanceNote: carMaintenanceNote.trim() || undefined,
      };

      const res =
        carFormModal?.mode === 'edit' && carFormModal.car
          ? await onUpdateCar(carFormModal.car.id, payload)
          : await onAddCar(payload);

      if (res.success) {
        showToast(
          'success',
          res.message ||
            (carFormModal?.mode === 'edit'
              ? 'Vehicle updated.'
              : 'Vehicle added to fleet.')
        );
        setCarFormModal(null);
      } else {
        showToast('error', res.message || 'Failed to save vehicle.');
      }
    } finally {
      setCarSaving(false);
    }
  };

  const openModifyBookingModal = (b: Booking) => {
    setModifyTarget(b);
    setModStartDate(b.startDate);
    setModEndDate(b.endDate);
    setModLocation(b.pickupLocation);
    setModInsurance(b.insuranceTier);
    setModDelivery(b.deliveryType);
    setModNotes(b.adminNotes || '');
    setModReason('');
  };

  const handleModifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modifyTarget) return;
    setModSaving(true);
    try {
      const res = await onModifyBooking(modifyTarget.id, {
        startDate: modStartDate,
        endDate: modEndDate,
        pickupLocation: modLocation,
        insuranceTier: modInsurance,
        deliveryType: modDelivery,
        adminNotes: modNotes,
        modificationReason: modReason || 'Updated by operations team',
      });
      if (res.success) {
        showToast('success', res.message || 'Reservation updated.');
        setModifyTarget(null);
      } else {
        showToast('error', res.message || 'Unable to modify reservation.');
      }
    } finally {
      setModSaving(false);
    }
  };

  const handleConfirmBookingAction = async () => {
    if (!actionConfirm) return;
    setActionLoading(true);
    try {
      const res = await onUpdateBookingStatus(
        actionConfirm.booking.id,
        actionConfirm.nextStatus,
        actionReason.trim() || undefined
      );
      if (res.success) {
        showToast(
          'success',
          res.message || `Updated ${actionConfirm.booking.bookingNumber}.`
        );
        setActionConfirm(null);
        setActionReason('');
        if (selectedBooking?.id === actionConfirm.booking.id) {
          setSelectedBooking(null);
        }
      } else {
        showToast('error', res.message || 'Action could not be completed.');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const filteredCars = useMemo(() => {
    return cars.filter((c) => {
      if (fleetStatusFilter !== 'ALL' && c.status !== fleetStatusFilter) return false;
      if (fleetLocationFilter !== 'All' && c.location !== fleetLocationFilter) return false;
      if (fleetSearch.trim()) {
        const q = fleetSearch.trim().toLowerCase();
        return (
          `${c.make} ${c.model}`.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cars, fleetStatusFilter, fleetLocationFilter, fleetSearch]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'ALL' && b.status !== bookingStatusFilter)
        return false;
      if (
        bookingLocationFilter !== 'All' &&
        b.pickupLocation !== bookingLocationFilter
      )
        return false;
      if (bookingDateFrom && b.endDate < bookingDateFrom) return false;
      if (bookingDateTo && b.startDate > bookingDateTo) return false;
      if (bookingSearch.trim()) {
        const q = bookingSearch.trim().toLowerCase();
        const carName = `${b.carSummary.make} ${b.carSummary.model}`.toLowerCase();
        return (
          b.bookingNumber.toLowerCase().includes(q) ||
          b.userName.toLowerCase().includes(q) ||
          b.userEmail.toLowerCase().includes(q) ||
          carName.includes(q)
        );
      }
      return true;
    });
  }, [
    bookings,
    bookingStatusFilter,
    bookingLocationFilter,
    bookingDateFrom,
    bookingDateTo,
    bookingSearch,
  ]);

  const pendingQueue = useMemo(
    () => bookings.filter((b) => b.status === 'PENDING'),
    [bookings]
  );

  const overdueQueue = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return bookings.filter(
      (b) => (b.status === 'ACTIVE' || b.status === 'CONFIRMED') && b.endDate < today
    );
  }, [bookings]);

  const maxChartVal = useMemo(() => {
    const vals = stats.monthlyBreakdown.map(
      (m) => m.completedRevenue + m.confirmedValue
    );
    return Math.max(1000, ...vals);
  }, [stats.monthlyBreakdown]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <button
            type="button"
            onClick={onBackToFleet}
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400 hover:text-emerald-300 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Fleet</span>
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Operations Command
            </h1>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono uppercase font-bold border ${
                isDemoSandbox
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-amber-400/15 text-amber-300 border-amber-400/35'
              }`}
            >
              {isDemoSandbox ? 'SANDBOX OPERATIONS' : 'LIVE OPERATIONS'}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Database-backed metrics · Simulated payment authorizations (no real funds collected)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDemoSandbox && onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-white/15 bg-obsidian-850 hover:bg-obsidian-800 text-zinc-200 text-xs font-semibold flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              <span>Reset Session Data</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddCarModal}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-950/40"
          >
            <Plus className="w-4 h-4" />
            <span>Add Vehicle</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mb-6 p-4 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
            )}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-8 border-b border-white/10">
        {[
          {
            id: 'overview' as const,
            label: 'Overview & Analytics',
            icon: <TrendingUp className="w-4 h-4" />,
          },
          {
            id: 'fleet' as const,
            label: `Fleet Management (${cars.length})`,
            icon: <CarIcon className="w-4 h-4" />,
          },
          {
            id: 'bookings' as const,
            label: `Master Reservations (${bookings.length})`,
            icon: <Calendar className="w-4 h-4" />,
          },
          {
            id: 'rules' as const,
            label: 'Hybrid Approval Rules',
            icon: <Sliders className="w-4 h-4" />,
          },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-all ${
              activeTab === tab.id
                ? 'bg-emerald-500 text-obsidian-950'
                : 'bg-obsidian-850 text-zinc-300 hover:text-white border border-white/10'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Revenue & Booking Value Distinction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-mono uppercase text-zinc-400">
                  Completed Rental Revenue
                </span>
                <DollarSign className="w-4 h-4 text-emerald-400" />
              </div>
              <span className="text-2xl sm:text-3xl font-black text-white block">
                ${stats.completedRevenue.toLocaleString()}
              </span>
              <span className="text-[11px] text-emerald-400 mt-1 block">
                {stats.completedCount} completed (simulated settlement)
              </span>
            </div>

            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-mono uppercase text-zinc-400">
                  Confirmed &amp; Active Value
                </span>
                <CheckCircle2 className="w-4 h-4 text-sky-400" />
              </div>
              <span className="text-2xl sm:text-3xl font-black text-white block">
                ${stats.confirmedBookingValue.toLocaleString()}
              </span>
              <span className="text-[11px] text-zinc-400 mt-1 block">
                {stats.confirmedCount} confirmed · {stats.activeCount} active
              </span>
            </div>

            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-mono uppercase text-zinc-400">
                  Pending Review Value
                </span>
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <span className="text-2xl sm:text-3xl font-black text-white block">
                ${stats.pendingReviewValue.toLocaleString()}
              </span>
              <span className="text-[11px] text-amber-300 mt-1 block">
                {stats.pendingCount} awaiting approval · Cancelled: $
                {stats.cancelledValue.toLocaleString()} (excluded)
              </span>
            </div>

            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-mono uppercase text-zinc-400">
                  Fleet Status &amp; Utilization
                </span>
                <CarIcon className="w-4 h-4 text-emerald-400" />
              </div>
              <span className="text-2xl sm:text-3xl font-black text-white block">
                {stats.fleetUtilization}%
              </span>
              <span className="text-[11px] text-zinc-400 mt-1 block">
                {stats.availableVehicles} avail · {stats.rentedVehicles} rented ·{' '}
                {stats.maintenanceVehicles} maint.
              </span>
            </div>
          </div>

          {/* Operational Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-obsidian-900 border border-white/10 rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block">
                Total Reservations
              </span>
              <span className="text-xl font-extrabold text-white mt-1 block">
                {stats.totalReservations}
              </span>
            </div>
            <div className="bg-obsidian-900 border border-white/10 rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block">
                Upcoming Pickups (7d)
              </span>
              <span className="text-xl font-extrabold text-emerald-400 mt-1 block">
                {stats.upcomingPickups}
              </span>
            </div>
            <div className="bg-obsidian-900 border border-white/10 rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block">
                Upcoming Returns (7d)
              </span>
              <span className="text-xl font-extrabold text-sky-400 mt-1 block">
                {stats.upcomingReturns}
              </span>
            </div>
            <div className="bg-obsidian-900 border border-white/10 rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block">
                Overdue / Attention
              </span>
              <span
                className={`text-xl font-extrabold mt-1 block ${
                  stats.attentionRequiredCount > 0
                    ? 'text-amber-400'
                    : 'text-zinc-200'
                }`}
              >
                {stats.overdueRentals} overdue · {stats.attentionRequiredCount}{' '}
                alerts
              </span>
            </div>
          </div>

          {/* Chart & Action Queue */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Data-Backed Monthly Revenue & Booking Value Chart */}
            <div className="lg:col-span-7 bg-obsidian-850 border border-white/10 rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Monthly Rental Revenue vs. Confirmed Value
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Calculated from stored records · Cancelled/rejected excluded
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[11px]">
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                    Completed
                  </span>
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/70" />
                    Confirmed/Active
                  </span>
                </div>
              </div>

              {stats.monthlyBreakdown.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  No booking records available yet to plot.
                </div>
              ) : (
                <div className="space-y-4">
                  {stats.monthlyBreakdown.map((m) => {
                    const compPct = Math.round(
                      (m.completedRevenue / maxChartVal) * 100
                    );
                    const confPct = Math.round(
                      (m.confirmedValue / maxChartVal) * 100
                    );
                    return (
                      <div key={m.label} className="space-y-1.5">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span className="font-mono text-zinc-300 font-semibold">
                            {m.label} ({m.bookingsCount} trips)
                          </span>
                          <span className="text-zinc-300">
                            Completed:{' '}
                            <strong className="text-emerald-400">
                              ${m.completedRevenue.toLocaleString()}
                            </strong>{' '}
                            · Booked:{' '}
                            <strong className="text-sky-300">
                              ${m.confirmedValue.toLocaleString()}
                            </strong>
                          </span>
                        </div>
                        <div className="h-3.5 w-full rounded-full bg-obsidian-900 overflow-hidden flex">
                          {compPct > 0 && (
                            <div
                              style={{ width: `${compPct}%` }}
                              className="h-full bg-emerald-500"
                            />
                          )}
                          {confPct > 0 && (
                            <div
                              style={{ width: `${confPct}%` }}
                              className="h-full bg-sky-400/75"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Items Requiring Attention */}
            <div className="lg:col-span-5 bg-obsidian-850 border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Items Requiring Attention
                </h2>
                <span className="text-xs font-mono text-amber-300">
                  {stats.attentionRequiredCount} open
                </span>
              </div>

              {pendingQueue.length === 0 &&
              overdueQueue.length === 0 &&
              stats.maintenanceVehicles === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  All clear. No pending approvals, overdue rentals, or maintenance holds.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {pendingQueue.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/25 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-amber-300">
                          PENDING · {b.bookingNumber}
                        </span>
                        <span className="font-bold text-white">
                          ${b.totalAmount.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-zinc-200 font-medium">
                        {b.carSummary.make} {b.carSummary.model} · {b.userName}
                      </div>
                      {b.approvalReason && (
                        <p className="text-[11px] text-zinc-300">
                          {b.approvalReason}
                        </p>
                      )}
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setActionConfirm({
                              booking: b,
                              nextStatus: 'CONFIRMED',
                              title: `Approve ${b.bookingNumber}?`,
                              description: `Confirm ${b.carSummary.make} ${b.carSummary.model} for ${b.userName} (${b.startDate} to ${b.endDate}). Availability will be re-verified.`,
                              confirmLabel: 'Approve Reservation',
                              variant: 'emerald',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 text-obsidian-950 font-bold text-[11px]"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActionConfirm({
                              booking: b,
                              nextStatus: 'REJECTED',
                              title: `Decline ${b.bookingNumber}?`,
                              description:
                                'Provide a clear reason for the customer. Their dates and simulated authorization will be released.',
                              confirmLabel: 'Decline Request',
                              variant: 'danger',
                              requireReason: true,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-red-500/40 text-red-300 font-semibold text-[11px]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}

                  {overdueQueue.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs"
                    >
                      <span className="font-mono font-bold text-red-300 block">
                        OVERDUE RETURN · {b.bookingNumber}
                      </span>
                      <span className="text-zinc-200">
                        {b.carSummary.make} {b.carSummary.model} ({b.userName}) — Due{' '}
                        {b.endDate}
                      </span>
                    </div>
                  ))}

                  {cars
                    .filter((c) => c.status === 'MAINTENANCE')
                    .map((c) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold text-white block">
                            {c.make} {c.model}
                          </span>
                          <span className="text-zinc-400">
                            Maintenance · {c.location}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateCar(c.id, { status: 'AVAILABLE' }).then((r) =>
                              showToast(
                                r.success ? 'success' : 'error',
                                r.message || 'Status updated'
                              )
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold"
                        >
                          Mark Available
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FLEET MANAGEMENT */}
      {activeTab === 'fleet' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-obsidian-850 border border-white/10 rounded-2xl p-4">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={fleetSearch}
                onChange={(e) => setFleetSearch(e.target.value)}
                placeholder="Search make, model, or category..."
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={fleetLocationFilter}
                onChange={(e) => setFleetLocationFilter(e.target.value)}
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="All">All Hub Locations</option>
                {RENTAL_LOCATIONS.map((h) => (
                  <option key={h.id} value={h.city}>
                    {h.city}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={fleetStatusFilter}
                onChange={(e) =>
                  setFleetStatusFilter(e.target.value as 'ALL' | CarStatus)
                }
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="AVAILABLE">Available</option>
                <option value="RENTED">Rented</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </div>
          </div>

          {/* Mobile Card Layout + Desktop Table */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {filteredCars.map((car) => {
              const assocCount = bookings.filter((b) => b.carId === car.id).length;
              return (
                <div
                  key={car.id}
                  className="bg-obsidian-850 border border-white/10 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={car.imageUrl}
                      alt={car.model}
                      className="w-20 h-14 rounded-xl object-cover border border-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-white block truncate">
                        {car.year} {car.make} {car.model}
                      </span>
                      <span className="text-xs text-zinc-400">
                        {car.category} · {car.location}
                      </span>
                      <span className="text-xs font-bold text-emerald-400 block mt-0.5">
                        ${car.pricePerDay}/day
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    <select
                      value={car.status}
                      onChange={(e) =>
                        onUpdateCar(car.id, {
                          status: e.target.value as CarStatus,
                        }).then((r) =>
                          showToast(
                            r.success ? 'success' : 'error',
                            r.message || 'Status updated'
                          )
                        )
                      }
                      className="min-h-[36px] bg-obsidian-900 border border-white/15 rounded-lg px-2.5 text-xs text-white"
                    >
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="RENTED">RENTED</option>
                      <option value="MAINTENANCE">MAINTENANCE</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => openEditCarModal(car)}
                      className="min-h-[36px] px-3 rounded-lg bg-obsidian-900 border border-white/10 text-xs text-zinc-200"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setCarReservationsModal(car)}
                      className="min-h-[36px] px-3 rounded-lg bg-obsidian-900 border border-white/10 text-xs text-zinc-200"
                    >
                      Trips ({assocCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCarTarget(car)}
                      className="min-h-[36px] px-3 rounded-lg border border-red-500/30 text-xs text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden lg:block bg-obsidian-850 border border-white/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-obsidian-900 text-zinc-400 font-mono uppercase border-b border-white/10">
                  <tr>
                    <th className="p-4">Vehicle</th>
                    <th className="p-4">Hub Location</th>
                    <th className="p-4">Rate / Day</th>
                    <th className="p-4">Approval Rule</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Bookings</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredCars.map((car) => {
                    const assocCount = bookings.filter(
                      (b) => b.carId === car.id
                    ).length;
                    return (
                      <tr
                        key={car.id}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={car.imageUrl}
                              alt=""
                              className="w-16 h-11 object-cover rounded-lg bg-obsidian-900 border border-white/10"
                            />
                            <div>
                              <span className="font-bold text-white block">
                                {car.year} {car.make} {car.model}
                              </span>
                              <span className="text-zinc-400 font-mono text-[10px]">
                                {car.category} · {car.horsepower} HP · {car.fuelType}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-zinc-200">{car.location}</td>
                        <td className="p-4 font-bold text-white tabular-nums">
                          ${car.pricePerDay}
                        </td>
                        <td className="p-4">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCar(car.id, {
                                requiresApproval: !car.requiresApproval,
                              }).then((r) =>
                                showToast(
                                  r.success ? 'success' : 'error',
                                  r.message || 'Approval flag updated'
                                )
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono border ${
                              car.requiresApproval
                                ? 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                                : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                            }`}
                          >
                            {car.requiresApproval ? 'Manual Review' : 'Auto-Eligible'}
                          </button>
                        </td>
                        <td className="p-4">
                          <select
                            value={car.status}
                            onChange={(e) =>
                              onUpdateCar(car.id, {
                                status: e.target.value as CarStatus,
                              }).then((r) =>
                                showToast(
                                  r.success ? 'success' : 'error',
                                  r.message || 'Vehicle status updated'
                                )
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer focus:outline-none ${
                              car.status === 'AVAILABLE'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : car.status === 'RENTED'
                                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                  : 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                            }`}
                          >
                            <option value="AVAILABLE" className="bg-obsidian-900">
                              AVAILABLE
                            </option>
                            <option value="RENTED" className="bg-obsidian-900">
                              RENTED
                            </option>
                            <option value="MAINTENANCE" className="bg-obsidian-900">
                              MAINTENANCE
                            </option>
                          </select>
                        </td>
                        <td className="p-4">
                          <button
                            type="button"
                            onClick={() => setCarReservationsModal(car)}
                            className="text-emerald-400 hover:underline font-mono"
                          >
                            {assocCount} {assocCount === 1 ? 'trip' : 'trips'}
                          </button>
                        </td>
                        <td className="p-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditCarModal(car)}
                              className="p-2 text-zinc-300 hover:text-white hover:bg-white/5 rounded-lg"
                              title="Edit Vehicle"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteCarTarget(car)}
                              className="p-2 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg"
                              title="Remove Vehicle"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MASTER RESERVATIONS */}
      {activeTab === 'bookings' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 bg-obsidian-850 border border-white/10 rounded-2xl p-4">
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search customer, vehicle, or ref..."
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                value={bookingStatusFilter}
                onChange={(e) =>
                  setBookingStatusFilter(e.target.value as 'ALL' | BookingStatus)
                }
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={bookingLocationFilter}
                onChange={(e) => setBookingLocationFilter(e.target.value)}
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="All">All Hubs</option>
                {RENTAL_LOCATIONS.map((h) => (
                  <option key={h.id} value={h.city}>
                    {h.city}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <input
                type="date"
                value={bookingDateFrom}
                onChange={(e) => setBookingDateFrom(e.target.value)}
                aria-label="Filter from date"
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="lg:col-span-2">
              <input
                type="date"
                value={bookingDateTo}
                onChange={(e) => setBookingDateTo(e.target.value)}
                aria-label="Filter to date"
                className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-12 text-center text-xs text-zinc-400">
              No reservations match your active filters.
            </div>
          ) : (
            <>
              {/* Mobile Reservation Cards */}
              <div className="grid grid-cols-1 gap-4 lg:hidden">
                {filteredBookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-obsidian-850 border border-white/10 rounded-2xl p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-400">
                        {b.bookingNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${statusPillClasses(
                          b.status
                        )}`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div>
                      <div className="font-bold text-white text-sm">
                        {b.carSummary.make} {b.carSummary.model}
                      </div>
                      <div className="text-zinc-400">
                        {b.userName} ({b.userEmail})
                      </div>
                      <div className="text-zinc-300 mt-1">
                        {b.startDate} → {b.endDate} · {b.pickupLocation}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <span className="font-bold text-white text-base tabular-nums">
                        ${b.totalAmount.toLocaleString()}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(b)}
                          className="min-h-[34px] px-3 rounded-lg bg-obsidian-900 border border-white/15 text-zinc-200"
                        >
                          Details
                        </button>
                        {b.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() =>
                              setActionConfirm({
                                booking: b,
                                nextStatus: 'CONFIRMED',
                                title: `Approve ${b.bookingNumber}?`,
                                description: `Approve reservation for ${b.userName}.`,
                                confirmLabel: 'Approve',
                                variant: 'emerald',
                              })
                            }
                            className="min-h-[34px] px-3 rounded-lg bg-emerald-500 text-obsidian-950 font-bold"
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden lg:block bg-obsidian-850 border border-white/10 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-obsidian-900 text-zinc-400 font-mono uppercase border-b border-white/10">
                      <tr>
                        <th className="p-4">Reference</th>
                        <th className="p-4">Customer</th>
                        <th className="p-4">Vehicle</th>
                        <th className="p-4">Schedule &amp; Hub</th>
                        <th className="p-4">Est. Total</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredBookings.map((b) => (
                        <tr
                          key={b.id}
                          className="hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="p-4 font-mono font-bold text-emerald-400">
                            {b.bookingNumber}
                          </td>
                          <td className="p-4">
                            <span className="font-semibold text-white block">
                              {b.userName}
                            </span>
                            <span className="text-zinc-400 text-[10px]">
                              {b.userEmail}
                            </span>
                          </td>
                          <td className="p-4 text-white font-medium">
                            {b.carSummary.make} {b.carSummary.model}
                          </td>
                          <td className="p-4 text-zinc-300">
                            <div>
                              {b.startDate} → {b.endDate} ({b.totalDays}d)
                            </div>
                            <div className="text-[10px] text-zinc-400">
                              {b.pickupLocation}
                            </div>
                          </td>
                          <td className="p-4 font-bold text-white tabular-nums">
                            ${b.totalAmount.toLocaleString()}
                          </td>
                          <td className="p-4">
                            <span
                              className={`px-2.5 py-1 rounded-md font-mono text-[10px] font-bold border ${statusPillClasses(
                                b.status
                              )}`}
                            >
                              {b.status}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedBooking(b)}
                                className="p-1.5 rounded-lg bg-obsidian-900 border border-white/10 text-zinc-300 hover:text-white"
                                title="View Details & History"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {b.status === 'PENDING' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActionConfirm({
                                        booking: b,
                                        nextStatus: 'CONFIRMED',
                                        title: `Approve ${b.bookingNumber}?`,
                                        description: `Approve reservation for ${b.userName}. Availability will be re-checked.`,
                                        confirmLabel: 'Approve',
                                        variant: 'emerald',
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 font-mono text-[10px] font-bold"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActionConfirm({
                                        booking: b,
                                        nextStatus: 'REJECTED',
                                        title: `Reject ${b.bookingNumber}?`,
                                        description:
                                          'Provide a reason for declining this pending request.',
                                        confirmLabel: 'Reject',
                                        variant: 'danger',
                                        requireReason: true,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 font-mono text-[10px] font-bold"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}

                              {(b.status === 'PENDING' ||
                                b.status === 'CONFIRMED' ||
                                b.status === 'ACTIVE') && (
                                <button
                                  type="button"
                                  onClick={() => openModifyBookingModal(b)}
                                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-200 font-mono text-[10px] font-semibold"
                                >
                                  Modify
                                </button>
                              )}

                              {b.status === 'CONFIRMED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionConfirm({
                                      booking: b,
                                      nextStatus: 'ACTIVE',
                                      title: `Start Active Rental (${b.bookingNumber})?`,
                                      description: `Mark ${b.carSummary.make} ${b.carSummary.model} as handed over and currently active.`,
                                      confirmLabel: 'Mark Picked Up',
                                      variant: 'emerald',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 font-mono text-[10px] font-bold"
                                >
                                  Start Trip
                                </button>
                              )}

                              {(b.status === 'ACTIVE' || b.status === 'CONFIRMED') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionConfirm({
                                      booking: b,
                                      nextStatus: 'COMPLETED',
                                      title: `Complete Rental (${b.bookingNumber})?`,
                                      description:
                                        'Confirm the vehicle has been returned and release the simulated security deposit hold.',
                                      confirmLabel: 'Mark Completed',
                                      variant: 'emerald',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 font-mono text-[10px] font-bold"
                                >
                                  Complete
                                </button>
                              )}

                              {(b.status === 'PENDING' ||
                                b.status === 'CONFIRMED' ||
                                b.status === 'ACTIVE') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionConfirm({
                                      booking: b,
                                      nextStatus: 'CANCELLED',
                                      title: `Cancel ${b.bookingNumber}?`,
                                      description:
                                        'This cancels the reservation, releases the vehicle dates, and voids the simulated payment authorization.',
                                      confirmLabel: 'Cancel Booking',
                                      variant: 'danger',
                                      requireReason: true,
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500/20 font-mono text-[10px] font-bold"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: HYBRID APPROVAL SETTINGS */}
      {activeTab === 'rules' && (
        <div className="max-w-2xl bg-obsidian-850 border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-xl font-extrabold text-white mb-1">
              Hybrid Reservation Approval Rules
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Configure when incoming reservations receive instant confirmation versus routing to manual administrator review.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="font-mono uppercase text-zinc-400 block mb-2">
                Approval Policy Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'HYBRID' as ApprovalMode,
                    title: 'Hybrid (Recommended)',
                    desc: 'Auto-confirm eligible trips; review flagged or high-value',
                  },
                  {
                    id: 'AUTO_ALL' as ApprovalMode,
                    title: 'Auto-Confirm All',
                    desc: 'Confirm every available reservation automatically',
                  },
                  {
                    id: 'MANUAL_ALL' as ApprovalMode,
                    title: 'Manual Review All',
                    desc: 'Hold every new reservation for admin approval',
                  },
                ].map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => setRuleMode(m.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      ruleMode === m.id
                        ? 'border-emerald-500 bg-emerald-500/10 text-white'
                        : 'border-white/10 bg-obsidian-900 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <span className="font-bold block mb-1">{m.title}</span>
                    <span className="text-[11px] text-zinc-400">{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-zinc-300 block mb-1.5 font-medium">
                  Auto-Approve Max Duration (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={ruleMaxDays}
                  onChange={(e) => setRuleMaxDays(Number(e.target.value))}
                  className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 text-white text-sm"
                />
              </div>
              <div>
                <label className="text-zinc-300 block mb-1.5 font-medium">
                  Auto-Approve Max Total ($ USD)
                </label>
                <input
                  type="number"
                  min={200}
                  step={100}
                  value={ruleMaxAmount}
                  onChange={(e) => setRuleMaxAmount(Number(e.target.value))}
                  className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 text-white text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-3 p-4 rounded-xl bg-obsidian-900 border border-white/10 cursor-pointer">
              <input
                type="checkbox"
                checked={ruleConcierge}
                onChange={(e) => setRuleConcierge(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              <div>
                <span className="font-semibold text-white block">
                  Require manual review for White-Glove Doorstep Delivery
                </span>
                <span className="text-[11px] text-zinc-400">
                  Ensures concierge routing and handover timing are confirmed prior to dispatch.
                </span>
              </div>
            </label>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={rulesSaving}
                onClick={async () => {
                  setRulesSaving(true);
                  try {
                    const res = await onUpdateApprovalSettings({
                      approvalMode: ruleMode,
                      autoApproveMaxDays: ruleMaxDays,
                      autoApproveMaxAmount: ruleMaxAmount,
                      requireReviewForConciergeDelivery: ruleConcierge,
                    });
                    showToast(
                      res.success ? 'success' : 'error',
                      res.message || 'Approval settings saved.'
                    );
                  } finally {
                    setRulesSaving(false);
                  }
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold text-xs uppercase tracking-wider"
              >
                {rulesSaving ? 'Saving...' : 'Save Policy Rules'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT VEHICLE MODAL */}
      {carFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={() => setCarFormModal(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />
          <div className="relative z-10 w-full max-w-2xl bg-obsidian-900 border border-white/15 rounded-3xl overflow-hidden shadow-2xl my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-white/10 bg-obsidian-850">
              <h3 className="text-lg font-extrabold text-white">
                {carFormModal.mode === 'edit'
                  ? `Edit ${carFormModal.car?.make} ${carFormModal.car?.model}`
                  : 'Add New Fleet Vehicle'}
              </h3>
              <button
                type="button"
                onClick={() => setCarFormModal(null)}
                className="w-9 h-9 rounded-full bg-obsidian-800 text-zinc-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleCarFormSubmit}
              className="overflow-y-auto flex-1 p-5 sm:p-7 space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">Make</label>
                  <input
                    type="text"
                    required
                    value={carMake}
                    onChange={(e) => setCarMake(e.target.value)}
                    placeholder="Porsche"
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Model</label>
                  <input
                    type="text"
                    required
                    value={carModel}
                    onChange={(e) => setCarModel(e.target.value)}
                    placeholder="Taycan Turbo S"
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Year</label>
                  <input
                    type="number"
                    required
                    min={2020}
                    max={2027}
                    value={carYear}
                    onChange={(e) => setCarYear(Number(e.target.value))}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">Category</label>
                  <select
                    value={carCategory}
                    onChange={(e) => setCarCategory(e.target.value)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  >
                    {FLEET_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Daily Rate ($)</label>
                  <input
                    type="number"
                    required
                    min={50}
                    value={carPrice}
                    onChange={(e) => setCarPrice(Number(e.target.value))}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Hub Location</label>
                  <select
                    value={carLocation}
                    onChange={(e) => setCarLocation(e.target.value)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-2 text-white"
                  >
                    {RENTAL_LOCATIONS.map((h) => (
                      <option key={h.id} value={h.city}>
                        {h.city}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Status</label>
                  <select
                    value={carStatus}
                    onChange={(e) => setCarStatus(e.target.value as CarStatus)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-2 text-white"
                  >
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="RENTED">RENTED</option>
                    <option value="MAINTENANCE">MAINTENANCE</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">Powertrain</label>
                  <select
                    value={carFuel}
                    onChange={(e) => setCarFuel(e.target.value as typeof carFuel)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-2 text-white"
                  >
                    <option value="PETROL">PETROL</option>
                    <option value="ELECTRIC">ELECTRIC</option>
                    <option value="HYBRID">HYBRID</option>
                    <option value="DIESEL">DIESEL</option>
                  </select>
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Transmission</label>
                  <select
                    value={carTransmission}
                    onChange={(e) =>
                      setCarTransmission(e.target.value as 'AUTOMATIC' | 'MANUAL')
                    }
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-2 text-white"
                  >
                    <option value="AUTOMATIC">AUTOMATIC</option>
                    <option value="MANUAL">MANUAL</option>
                  </select>
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Horsepower</label>
                  <input
                    type="number"
                    value={carHp}
                    onChange={(e) => setCarHp(Number(e.target.value))}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Seats</label>
                  <input
                    type="number"
                    min={2}
                    max={8}
                    value={carSeats}
                    onChange={(e) => setCarSeats(Number(e.target.value))}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">0–60 MPH</label>
                  <input
                    type="text"
                    value={carAccel}
                    onChange={(e) => setCarAccel(e.target.value)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Mileage Policy</label>
                  <input
                    type="text"
                    value={carMileage}
                    onChange={(e) => setCarMileage(e.target.value)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">
                    Sim. Security Deposit ($)
                  </label>
                  <input
                    type="number"
                    min={500}
                    step={100}
                    value={carDeposit}
                    onChange={(e) => setCarDeposit(Number(e.target.value))}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">
                  Primary Photograph URL
                </label>
                <input
                  type="url"
                  required
                  value={carImageUrl}
                  onChange={(e) => setCarImageUrl(e.target.value)}
                  className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white mb-2"
                />
                <div className="flex flex-wrap gap-1.5">
                  {CURATED_CAR_PHOTOS.map((preset) => (
                    <button
                      type="button"
                      key={preset.label}
                      onClick={() => setCarImageUrl(preset.url)}
                      className="px-2.5 py-1 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-white/10 text-[11px] text-zinc-300"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">
                  Gallery Image URLs (comma-separated, optional)
                </label>
                <input
                  type="text"
                  value={carExtraImages}
                  onChange={(e) => setCarExtraImages(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                />
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">
                  Features (comma-separated)
                </label>
                <input
                  type="text"
                  value={carFeatures}
                  onChange={(e) => setCarFeatures(e.target.value)}
                  className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                />
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={carDescription}
                  onChange={(e) => setCarDescription(e.target.value)}
                  className="w-full bg-obsidian-850 border border-white/10 rounded-xl p-3 text-white"
                />
              </div>

              {carStatus === 'MAINTENANCE' && (
                <div>
                  <label className="text-amber-300 block mb-1">
                    Maintenance Note (shown on availability checks)
                  </label>
                  <input
                    type="text"
                    value={carMaintenanceNote}
                    onChange={(e) => setCarMaintenanceNote(e.target.value)}
                    placeholder="e.g. Scheduled ceramic brake inspection until Friday"
                    className="w-full min-h-[40px] bg-obsidian-850 border border-amber-400/30 rounded-xl px-3 text-white"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-obsidian-850 border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={carRequiresApproval}
                  onChange={(e) => setCarRequiresApproval(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500"
                />
                <span className="text-zinc-200">
                  Require administrator approval for reservations of this vehicle
                </span>
              </label>

              <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setCarFormModal(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-white/10 text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={carSaving}
                  className="min-h-[42px] px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold uppercase tracking-wider"
                >
                  {carSaving
                    ? 'Saving...'
                    : carFormModal.mode === 'edit'
                      ? 'Save Vehicle'
                      : 'Add to Fleet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VEHICLE ASSOCIATED RESERVATIONS MODAL */}
      {carReservationsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={() => setCarReservationsModal(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />
          <div className="relative z-10 w-full max-w-xl bg-obsidian-900 border border-white/15 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {carReservationsModal.make} {carReservationsModal.model} —
                  Reservations
                </h3>
                <span className="text-xs text-zinc-400">
                  {carReservationsModal.location}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCarReservationsModal(null)}
                className="p-2 rounded-full bg-obsidian-800 text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {bookings.filter((b) => b.carId === carReservationsModal.id).length ===
            0 ? (
              <p className="text-xs text-zinc-400 py-8 text-center">
                No reservations recorded for this vehicle yet.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {bookings
                  .filter((b) => b.carId === carReservationsModal.id)
                  .map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl bg-obsidian-850 border border-white/10 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-emerald-400">
                          {b.bookingNumber}
                        </span>
                        <span className="text-white font-semibold ml-2">
                          {b.userName}
                        </span>
                        <span className="text-zinc-400 block mt-0.5">
                          {b.startDate} → {b.endDate} ({b.totalDays}d)
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${statusPillClasses(
                          b.status
                        )}`}
                      >
                        {b.status}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* RESERVATION DETAILS MODAL (ADMIN) */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={() => setSelectedBooking(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />
          <div className="relative z-10 w-full max-w-2xl bg-obsidian-900 border border-white/15 rounded-3xl overflow-hidden shadow-2xl my-auto max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-white/10 bg-obsidian-850">
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-400 block">
                  RESERVATION RECORD
                </span>
                <h3 className="text-lg font-extrabold text-white font-mono">
                  {selectedBooking.bookingNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-2 rounded-full bg-obsidian-800 text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-obsidian-850 border border-white/10">
                  <span className="text-zinc-400 font-mono uppercase text-[10px] block mb-1">
                    Customer
                  </span>
                  <div className="font-bold text-white">
                    {selectedBooking.userName}
                  </div>
                  <div className="text-zinc-400">{selectedBooking.userEmail}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-obsidian-850 border border-white/10">
                  <span className="text-zinc-400 font-mono uppercase text-[10px] block mb-1">
                    Vehicle &amp; Hub
                  </span>
                  <div className="font-bold text-white">
                    {selectedBooking.carSummary.year}{' '}
                    {selectedBooking.carSummary.make}{' '}
                    {selectedBooking.carSummary.model}
                  </div>
                  <div className="text-zinc-400">
                    {selectedBooking.pickupLocation} ({selectedBooking.deliveryType})
                  </div>
                </div>
              </div>

              {selectedBooking.approvalReason && (
                <div className="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-200">
                  <strong>Approval Trigger:</strong> {selectedBooking.approvalReason}
                </div>
              )}

              <div className="p-4 rounded-xl bg-obsidian-850 border border-white/10 space-y-1.5 tabular-nums">
                <div className="flex justify-between text-zinc-300">
                  <span>
                    Base ({selectedBooking.totalDays}d × ${selectedBooking.pricePerDay})
                  </span>
                  <span>
                    ${(selectedBooking.totalDays * selectedBooking.pricePerDay).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Insurance ({selectedBooking.insuranceTier})</span>
                  <span>${selectedBooking.insuranceFee.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Extras &amp; Delivery</span>
                  <span>
                    $
                    {(
                      selectedBooking.extrasFee + selectedBooking.deliveryFee
                    ).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Taxes &amp; Fees</span>
                  <span>${selectedBooking.taxFee.toLocaleString()}</span>
                </div>
                <div className="pt-2 border-t border-white/10 flex justify-between font-bold text-sm text-white">
                  <span>
                    Total Estimated ({selectedBooking.paymentSimulation.status.replace('_DEMO', '_SIMULATED').replace('_', ' ')})
                  </span>
                  <span className="text-emerald-400">
                    ${selectedBooking.totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-2">
                  Audit Status History
                </span>
                <div className="space-y-2">
                  {selectedBooking.statusHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-xl bg-obsidian-850 border border-white/5 flex justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-bold text-white">
                          {h.fromStatus ? `${h.fromStatus} → ` : ''}
                          {h.toStatus}
                        </span>{' '}
                        <span className="text-zinc-400">by {h.changedBy}</span>
                        {h.reason && (
                          <p className="text-zinc-300 mt-0.5">{h.reason}</p>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                        {new Date(h.timestamp).toLocaleString('en-US')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODIFY RESERVATION MODAL */}
      {modifyTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={() => setModifyTarget(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />
          <div className="relative z-10 w-full max-w-lg bg-obsidian-900 border border-white/15 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-400 block">
                  MODIFY RESERVATION
                </span>
                <h3 className="text-lg font-extrabold text-white font-mono">
                  {modifyTarget.bookingNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModifyTarget(null)}
                className="p-2 rounded-full bg-obsidian-800 text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModifySubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">Pick-up Date</label>
                  <input
                    type="date"
                    required
                    value={modStartDate}
                    onChange={(e) => setModStartDate(e.target.value)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Return Date</label>
                  <input
                    type="date"
                    required
                    value={modEndDate}
                    onChange={(e) => setModEndDate(e.target.value)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">Hub Location</label>
                  <select
                    value={modLocation}
                    onChange={(e) => setModLocation(e.target.value)}
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  >
                    {RENTAL_LOCATIONS.map((h) => (
                      <option key={h.id} value={h.city}>
                        {h.city}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">
                    Protection Tier
                  </label>
                  <select
                    value={modInsurance}
                    onChange={(e) =>
                      setModInsurance(
                        e.target.value as 'Basic' | 'Standard' | 'Premium'
                      )
                    }
                    className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                  >
                    <option value="Basic">Basic</option>
                    <option value="Standard">Standard</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">Delivery Type</label>
                <select
                  value={modDelivery}
                  onChange={(e) =>
                    setModDelivery(
                      e.target.value as 'HUB_PICKUP' | 'CONCIERGE_DELIVERY'
                    )
                  }
                  className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                >
                  <option value="HUB_PICKUP">Hub Lounge Pickup</option>
                  <option value="CONCIERGE_DELIVERY">
                    Concierge Doorstep Delivery (+$95)
                  </option>
                </select>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">
                  Modification Reason (logged in audit history)
                </label>
                <input
                  type="text"
                  value={modReason}
                  onChange={(e) => setModReason(e.target.value)}
                  placeholder="e.g. Extended trip by 1 day per customer request"
                  className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-white"
                />
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">
                  Internal Admin Notes
                </label>
                <textarea
                  rows={2}
                  value={modNotes}
                  onChange={(e) => setModNotes(e.target.value)}
                  className="w-full bg-obsidian-850 border border-white/10 rounded-xl p-3 text-white"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModifyTarget(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-white/10 text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modSaving}
                  className="min-h-[40px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold uppercase tracking-wider"
                >
                  {modSaving ? 'Recalculating...' : 'Save & Recalculate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE VEHICLE DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(deleteCarTarget)}
        title={`Remove ${deleteCarTarget?.make || ''} ${
          deleteCarTarget?.model || ''
        }?`}
        description="This permanently removes the vehicle from this environment's fleet. Vehicles with pending, confirmed, or active reservations cannot be removed."
        confirmLabel="Remove Vehicle"
        variant="danger"
        onConfirm={async () => {
          if (!deleteCarTarget) return;
          const res = await onDeleteCar(deleteCarTarget.id);
          showToast(
            res.success ? 'success' : 'error',
            res.message || 'Fleet updated.'
          );
          setDeleteCarTarget(null);
        }}
        onCancel={() => setDeleteCarTarget(null)}
      />

      {/* CONFIRM RESERVATION STATUS CHANGE DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(actionConfirm)}
        title={actionConfirm?.title || ''}
        description={actionConfirm?.description || ''}
        confirmLabel={actionConfirm?.confirmLabel || 'Confirm'}
        variant={actionConfirm?.variant || 'emerald'}
        isLoading={actionLoading}
        onConfirm={handleConfirmBookingAction}
        onCancel={() => {
          setActionConfirm(null);
          setActionReason('');
        }}
      >
        {actionConfirm?.requireReason && (
          <div>
            <label className="text-xs text-zinc-400 block mb-1.5">
              Reason / Customer Note
            </label>
            <input
              type="text"
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="Enter reason..."
              className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 text-xs text-white"
            />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
};
