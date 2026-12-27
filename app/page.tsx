'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navbar, ActiveView } from '../components/Navbar';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { CarFilters } from '../components/CarFilters';
import { CarCard } from '../components/CarCard';
import { CarDetailsModal } from '../components/CarDetailsModal';
import { BookingModal } from '../components/BookingModal';
import { UserDashboard, CustomerTab } from '../components/UserDashboard';
import { AdminDashboard } from '../components/AdminDashboard';
import { AuthModal } from '../components/AuthModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { WhyChooseUs } from '../components/WhyChooseUs';
import { Footer } from '../components/Footer';
import {
  AdminStats,
  AppNotification,
  ApprovalSettings,
  Booking,
  BookingStatus,
  Car,
  FilterState,
  User,
} from '../types';
import { INITIAL_CARS } from '../data/cars';
import { api, CarWithAvailability } from '../lib/api';

const initialFilters: FilterState = {
  searchQuery: '',
  location: 'All',
  startDate: '',
  endDate: '',
  category: 'All',
  maxPrice: 600,
  transmission: 'ALL',
  fuelType: 'ALL',
  seats: 0,
  sortBy: 'recommended',
};

const emptyAdminStats: AdminStats = {
  totalReservations: 0,
  completedRevenue: 0,
  confirmedBookingValue: 0,
  pendingReviewValue: 0,
  cancelledValue: 0,
  confirmedCount: 0,
  pendingCount: 0,
  activeCount: 0,
  completedCount: 0,
  cancelledCount: 0,
  rejectedCount: 0,
  availableVehicles: 0,
  rentedVehicles: 0,
  maintenanceVehicles: 0,
  totalCars: 0,
  fleetUtilization: 0,
  upcomingPickups: 0,
  upcomingReturns: 0,
  overdueRentals: 0,
  attentionRequiredCount: 0,
  monthlyBreakdown: [],
};

const defaultApprovalSettings: ApprovalSettings = {
  approvalMode: 'HYBRID',
  autoApproveMaxDays: 7,
  autoApproveMaxAmount: 3500,
  requireReviewForConciergeDelivery: true,
  updatedAt: new Date().toISOString(),
};

export default function Home() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authBootstrapped, setAuthBootstrapped] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [customerTab, setCustomerTab] = useState<CustomerTab>('overview');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [cars, setCars] = useState<CarWithAvailability[]>(INITIAL_CARS);
  const [carsLoading, setCarsLoading] = useState(false);
  const [filters, setFilters] = useState<FilterState>(initialFilters);

  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [adminCars, setAdminCars] = useState<Car[]>([]);
  const [adminBookings, setAdminBookings] = useState<Booking[]>([]);
  const [adminStats, setAdminStats] = useState<AdminStats>(emptyAdminStats);
  const [approvalSettings, setApprovalSettings] = useState<ApprovalSettings>(
    defaultApprovalSettings
  );
  const [isQuickAccess, setQuickAccess] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState('');
  const [sessionNotice, setSessionNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const resetLock = useRef(false);
  const [detailsCar, setDetailsCar] = useState<CarWithAvailability | null>(null);
  const [bookingContext, setBookingContext] = useState<{
    car: CarWithAvailability;
    startDate?: string;
    endDate?: string;
  } | null>(null);

  const hasActiveDateSearch = Boolean(
    filters.startDate && filters.endDate && filters.endDate > filters.startDate
  );

  const loadFleet = useCallback(async (activeFilters: FilterState) => {
    setCarsLoading(true);
    try {
      const hasDates = Boolean(
        activeFilters.startDate &&
        activeFilters.endDate &&
        activeFilters.endDate > activeFilters.startDate
      );
      const res = await api.getCars({
        ...activeFilters,
        onlyAvailable: hasDates,
      });
      if (res.success && Array.isArray(res.data)) {
        setCars(res.data);
      }
    } finally {
      setCarsLoading(false);
    }
  }, []);

  const loadUserWorkspace = useCallback(async (user: User | null) => {
    if (!user) {
      setMyBookings([]);
      setNotifications([]);
      setAdminBookings([]);
      setAdminCars([]);
      setAdminStats(emptyAdminStats);
      return;
    }

    const [bookingsRes, notifRes] = await Promise.all([
      api.getMyBookings(),
      api.getNotifications(),
    ]);
    if (bookingsRes.success && Array.isArray(bookingsRes.data)) {
      setMyBookings(bookingsRes.data);
    }
    if (notifRes.success && Array.isArray(notifRes.data)) {
      setNotifications(notifRes.data);
    }

    if (user.role === 'ADMIN') {
      const adminRes = await api.getAdminOverview();
      if (adminRes.success) {
        setAdminCars(adminRes.cars || []);
        setAdminBookings(adminRes.bookings || []);
        setAdminStats(adminRes.stats || emptyAdminStats);
        if (adminRes.approvalSettings) {
          setApprovalSettings(adminRes.approvalSettings);
        }
        setQuickAccess(Boolean(adminRes.isQuickAccess));
      }
    }
  }, []);

  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        if (res.success && res.user) {
          setCurrentUser(res.user);
          return loadUserWorkspace(res.user);
        }
        return undefined;
      })
      .finally(() => {
        setAuthBootstrapped(true);
      });
  }, [loadUserWorkspace]);

  useEffect(() => {
    if (!authBootstrapped) return;
    loadFleet(filters);
  }, [filters, currentUser?.environment, currentUser?.id, authBootstrapped, loadFleet]);

  const handleHeroSearch = (params: {
    location: string;
    startDate: string;
    endDate: string;
  }) => {
    setFilters((prev) => ({
      ...prev,
      location: params.location,
      startDate: params.startDate,
      endDate: params.endDate,
    }));
  };

  const handleAuthSuccess = async (user: User) => {
    setMyBookings([]);
    setNotifications([]);
    setAdminBookings([]);
    setAdminCars([]);
    setAdminStats(emptyAdminStats);
    setApprovalSettings(defaultApprovalSettings);
    setQuickAccess(false);
    setCustomerTab('overview');
    setActiveView(user.role === 'ADMIN' ? 'admin-dashboard' : 'home');
    setCurrentUser(user);
    await Promise.all([loadUserWorkspace(user), loadFleet(filters)]);
  };

  const handleLogout = async () => {
    await api.logout();
    setCurrentUser(null);
    setMyBookings([]);
    setNotifications([]);
    setAdminBookings([]);
    setAdminCars([]);
    setActiveView('home');
    await loadFleet(filters);
  };

  const handleResetDemo = () => {
    if (resetting || resetLock.current) return;
    setResetError('');
    setResetOpen(true);
  };

  const confirmResetDemo = async () => {
    if (resetLock.current) return;
    resetLock.current = true;
    setResetting(true);
    setResetError('');
    try {
      const res = await api.resetWorkspace();
      if (!res.success) {
        setResetError(res.message || 'Reset failed. This session was not changed.');
        return;
      }
      try {
        const me = await api.getMe();
        const user = me.success && me.user ? me.user : currentUser;
        if (me.success && me.user) setCurrentUser(me.user);
        await Promise.all([loadUserWorkspace(user), loadFleet(filters)]);
      } catch {
        setResetOpen(false);
        setSessionNotice({
          type: 'error',
          message: 'The session was reset, but the screen could not refresh. Reload the page.',
        });
        return;
      }
      setResetOpen(false);
      setSessionNotice({
        type: 'success',
        message: res.message || 'This private session was reset.',
      });
    } catch {
      setResetError('Reset failed. This session was not changed.');
    } finally {
      resetLock.current = false;
      setResetting(false);
    }
  };

  const handleBookingSuccess = async () => {
    await Promise.all([loadUserWorkspace(currentUser), loadFleet(filters)]);
  };

  const handleCancelBooking = async (bookingId: string, reason?: string) => {
    const res = await api.cancelBooking(bookingId, reason);
    if (res.success) {
      await Promise.all([loadUserWorkspace(currentUser), loadFleet(filters)]);
    }
  };

  const handleMarkNotificationRead = async (id?: string) => {
    await api.markNotificationsRead(id);
    const notifRes = await api.getNotifications();
    if (notifRes.success) {
      setNotifications(notifRes.data || []);
    }
  };

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-obsidian-950 text-white flex flex-col justify-between">
      <Navbar
        currentUser={currentUser}
        activeView={activeView}
        setActiveView={setActiveView}
        unreadNotifications={unreadNotifications}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenNotifications={() => {
          setCustomerTab('notifications');
          setActiveView('my-bookings');
        }}
        onOpenProfile={() => {
          setCustomerTab('profile');
          setActiveView('my-bookings');
        }}
        onResetDemo={handleResetDemo}
        onLogout={handleLogout}
      />

      <main className="grow">
        {activeView === 'home' && (
          <>
            <Hero
              initialLocation={filters.location}
              initialStartDate={filters.startDate}
              initialEndDate={filters.endDate}
              isSearching={carsLoading}
              onSearch={handleHeroSearch}
            />

            {/* Fleet Catalog */}
            <section
              id="fleet-catalog"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                  <span className="text-[11px] uppercase font-mono tracking-[0.22em] text-emerald-400 font-bold block mb-2">
                    DISCOVER THE COLLECTION
                  </span>
                  <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                    Curated Performance Fleet
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-zinc-400 max-w-md">
                  Real-time US hub availability, transparent USD pricing, and instant or concierge-verified reservations.
                </p>
              </div>

              <CarFilters
                filters={filters}
                onChange={setFilters}
                onReset={() => setFilters(initialFilters)}
                totalCount={cars.length}
                hasActiveDateSearch={hasActiveDateSearch}
              />

              {carsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-96 rounded-2xl bg-obsidian-850 border border-white/10 animate-pulse"
                    />
                  ))}
                </div>
              ) : cars.length === 0 ? (
                <div className="bg-obsidian-850 border border-white/10 rounded-3xl p-12 sm:p-16 text-center max-w-lg mx-auto">
                  <h3 className="text-lg font-bold text-white mb-2">
                    No Matching Vehicles Available
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 mb-6 leading-relaxed">
                    Try expanding to All US Rental Hubs, adjusting your rental dates, or loosening your price and powertrain filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFilters(initialFilters)}
                    className="min-h-[42px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold text-xs uppercase tracking-wider"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {cars.map((car) => (
                    <CarCard
                      key={car.id}
                      car={car}
                      onSelect={(c) => setDetailsCar(c)}
                      onBookNow={(c) =>
                        setBookingContext({
                          car: c,
                          startDate: filters.startDate || undefined,
                          endDate: filters.endDate || undefined,
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Editorial Contrast Section */}
            <HowItWorks />

            {/* Standards */}
            <WhyChooseUs />
          </>
        )}

        {activeView === 'my-bookings' && currentUser && (
          <UserDashboard
            user={currentUser}
            bookings={myBookings}
            notifications={notifications}
            activeTab={customerTab}
            setActiveTab={setCustomerTab}
            onBackToFleet={() => setActiveView('home')}
            onCancelBooking={handleCancelBooking}
            onMarkNotificationRead={handleMarkNotificationRead}
            onProfileUpdated={(updatedUser) => setCurrentUser(updatedUser)}
            onResetDemo={currentUser.isDemo ? handleResetDemo : undefined}
          />
        )}

        {activeView === 'admin-dashboard' && currentUser?.role === 'ADMIN' && (
          <AdminDashboard
            isQuickAccess={isQuickAccess}
            cars={adminCars}
            bookings={adminBookings}
            stats={adminStats}
            approvalSettings={approvalSettings}
            onBackToFleet={() => setActiveView('home')}
            onAddCar={async (newCar) => {
              const res = await api.createCar(newCar);
              if (res.success) {
                await Promise.all([loadUserWorkspace(currentUser), loadFleet(filters)]);
              }
              return res;
            }}
            onUpdateCar={async (carId, updates) => {
              const res = await api.updateCar(carId, updates);
              if (res.success) {
                await Promise.all([loadUserWorkspace(currentUser), loadFleet(filters)]);
              }
              return res;
            }}
            onDeleteCar={async (carId) => {
              const res = await api.deleteCar(carId);
              if (res.success) {
                await Promise.all([loadUserWorkspace(currentUser), loadFleet(filters)]);
              }
              return res;
            }}
            onUpdateBookingStatus={async (bookingId, status, reason) => {
              const res = await api.updateBookingStatus(
                bookingId,
                status as BookingStatus,
                reason
              );
              if (res.success) {
                await Promise.all([loadUserWorkspace(currentUser), loadFleet(filters)]);
              }
              return res;
            }}
            onModifyBooking={async (bookingId, updates) => {
              const res = await api.modifyBooking(bookingId, updates);
              if (res.success) {
                await Promise.all([loadUserWorkspace(currentUser), loadFleet(filters)]);
              }
              return res;
            }}
            onUpdateApprovalSettings={async (settings) => {
              const res = await api.updateApprovalSettings(settings);
              if (res.success) {
                await loadUserWorkspace(currentUser);
              }
              return res;
            }}
            onResetDemo={isQuickAccess ? handleResetDemo : undefined}
          />
        )}
      </main>

      <Footer
        onSelectCategory={(category) => {
          setActiveView('home');
          setFilters((prev) => ({ ...prev, category }));
        }}
        onSelectLocation={(location) => {
          setActiveView('home');
          setFilters((prev) => ({ ...prev, location }));
        }}
      />

      <CarDetailsModal
        car={detailsCar}
        initialStartDate={filters.startDate || undefined}
        initialEndDate={filters.endDate || undefined}
        onClose={() => setDetailsCar(null)}
        onBookNow={(c, dates) => {
          setDetailsCar(null);
          setBookingContext({
            car: c,
            startDate: dates.startDate,
            endDate: dates.endDate,
          });
        }}
      />

      <BookingModal
        car={bookingContext?.car || null}
        currentUser={currentUser}
        initialStartDate={bookingContext?.startDate}
        initialEndDate={bookingContext?.endDate}
        initialLocation={filters.location}
        onClose={() => setBookingContext(null)}
        onRequireAuth={() => setIsAuthModalOpen(true)}
        onSuccess={handleBookingSuccess}
        onGoToDashboard={() => {
          setCustomerTab('reservations');
          setActiveView('my-bookings');
        }}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {sessionNotice && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 z-[60] mx-auto max-w-lg rounded-2xl border px-4 py-3 text-sm shadow-2xl flex items-start justify-between gap-3 ${
            sessionNotice.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-100'
              : 'bg-red-500/15 border-red-500/40 text-red-100'
          }`}
        >
          <span>{sessionNotice.message}</span>
          <button
            type="button"
            onClick={() => setSessionNotice(null)}
            className="shrink-0 text-xs font-semibold uppercase tracking-wider opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <ConfirmDialog
        isOpen={resetOpen}
        title="Reset session data?"
        description="This clears every reservation, notification, and profile change in this private session and restores the default fleet and approval settings. Other visitors and registered accounts are not affected."
        confirmLabel="Reset Session Data"
        cancelLabel="Keep My Data"
        variant="warning"
        isLoading={resetting}
        onConfirm={confirmResetDemo}
        onCancel={() => {
          if (resetting) return;
          setResetOpen(false);
          setResetError('');
        }}
      >
        {resetError ? <p className="text-sm text-red-300">{resetError}</p> : null}
      </ConfirmDialog>
    </div>
  );
}
