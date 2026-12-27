import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  MapPin,
  ArrowLeft,
  XCircle,
  Bell,
  User as UserIcon,
  LayoutDashboard,
  Clock,
  CheckCircle2,
  CreditCard,
  Mail,
  FileText,
  X,
  ShieldCheck,
  Search,
  Check,
  RotateCcw,
} from 'lucide-react';
import { AppNotification, Booking, BookingStatus, User } from '../types';
import { RENTAL_LOCATIONS } from '../data/locations';
import { api } from '../lib/api';
import { ConfirmDialog } from './ConfirmDialog';

export type CustomerTab = 'overview' | 'reservations' | 'notifications' | 'profile';

interface UserDashboardProps {
  user: User;
  bookings: Booking[];
  notifications: AppNotification[];
  activeTab: CustomerTab;
  setActiveTab: (tab: CustomerTab) => void;
  onBackToFleet: () => void;
  onCancelBooking: (bookingId: string, reason?: string) => Promise<void>;
  onMarkNotificationRead: (id?: string) => Promise<void>;
  onProfileUpdated: (user: User) => void;
  onResetDemo?: () => void;
}

function statusBadgeClasses(status: BookingStatus | string): string {
  switch (status) {
    case 'CONFIRMED':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'PENDING':
      return 'bg-amber-400/15 text-amber-300 border-amber-400/35';
    case 'ACTIVE':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/35';
    case 'COMPLETED':
      return 'bg-white/10 text-zinc-200 border-white/20';
    case 'REJECTED':
    case 'CANCELLED':
      return 'bg-red-500/15 text-red-300 border-red-500/35';
    default:
      return 'bg-white/10 text-zinc-300 border-white/15';
  }
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  user,
  bookings,
  notifications,
  activeTab,
  setActiveTab,
  onBackToFleet,
  onCancelBooking,
  onMarkNotificationRead,
  onProfileUpdated,
  onResetDemo,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UPCOMING' | BookingStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  // Profile form state
  const [profileName, setProfileName] = useState(user.name);
  const [profilePhone, setProfilePhone] = useState(user.phone || '');
  const [licenseNumber, setLicenseNumber] = useState(user.driverLicenseNumber || '');
  const [licenseState, setLicenseState] = useState(user.driverLicenseState || 'CA');
  const [preferredHub, setPreferredHub] = useState(
    user.preferredLocation || 'Beverly Hills, CA'
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setProfileName(user.name);
    setProfilePhone(user.phone || '');
    setLicenseNumber(user.driverLicenseNumber || '');
    setLicenseState(user.driverLicenseState || 'CA');
    setPreferredHub(user.preferredLocation || 'Beverly Hills, CA');
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const summary = useMemo(() => {
    const active = bookings.find((b) => b.status === 'ACTIVE') || null;
    const upcomingList = bookings
      .filter((b) => b.status === 'CONFIRMED' || b.status === 'PENDING')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const nextUpcoming = upcomingList[0] || null;

    return {
      active,
      nextUpcoming,
      upcomingCount: upcomingList.length,
      pendingCount: bookings.filter((b) => b.status === 'PENDING').length,
      confirmedCount: bookings.filter((b) => b.status === 'CONFIRMED').length,
      completedCount: bookings.filter((b) => b.status === 'COMPLETED').length,
      cancelledCount: bookings.filter(
        (b) => b.status === 'CANCELLED' || b.status === 'REJECTED'
      ).length,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter === 'UPCOMING') {
        if (b.status !== 'CONFIRMED' && b.status !== 'PENDING') return false;
      } else if (statusFilter !== 'ALL' && b.status !== statusFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const carName = `${b.carSummary.make} ${b.carSummary.model}`.toLowerCase();
        return (
          b.bookingNumber.toLowerCase().includes(q) ||
          carName.includes(q) ||
          b.pickupLocation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, statusFilter, searchQuery]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      await onCancelBooking(
        cancelTarget.id,
        cancelReason.trim() || 'Cancelled by customer from account dashboard'
      );
      if (selectedBooking?.id === cancelTarget.id) {
        setSelectedBooking(null);
      }
      setCancelTarget(null);
      setCancelReason('');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileFeedback(null);
    try {
      const res = await api.updateProfile({
        name: profileName,
        phone: profilePhone,
        driverLicenseNumber: licenseNumber,
        driverLicenseState: licenseState,
        preferredLocation: preferredHub,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      if (res.success && res.user) {
        onProfileUpdated(res.user);
        setCurrentPassword('');
        setNewPassword('');
        setProfileFeedback({
          type: 'success',
          message: res.message || 'Account profile updated.',
        });
      } else {
        setProfileFeedback({
          type: 'error',
          message: res.message || 'Failed to update profile.',
        });
      }
    } catch {
      setProfileFeedback({
        type: 'error',
        message: 'Network error updating profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div>
          <button
            type="button"
            onClick={onBackToFleet}
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400 hover:text-emerald-300 mb-2.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Fleet Catalog</span>
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Welcome back, {user.name.split(' ')[0]}
            </h1>
            {user.isDemo && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Private Member Session
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            {user.email} · Preferred Hub: {user.preferredLocation || 'Beverly Hills, CA'}
          </p>
        </div>

        {user.isDemo && onResetDemo && (
          <button
            type="button"
            onClick={onResetDemo}
            className="self-start lg:self-auto min-h-[40px] px-4 py-2 rounded-xl bg-obsidian-850 hover:bg-obsidian-800 border border-white/15 text-xs font-semibold text-zinc-200 flex items-center gap-2 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
            <span>Reset Session Data</span>
          </button>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-8 border-b border-white/10">
        {[
          {
            id: 'overview' as CustomerTab,
            label: 'Overview',
            icon: <LayoutDashboard className="w-4 h-4" />,
          },
          {
            id: 'reservations' as CustomerTab,
            label: `My Reservations (${bookings.length})`,
            icon: <Calendar className="w-4 h-4" />,
          },
          {
            id: 'notifications' as CustomerTab,
            label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
            icon: <Bell className="w-4 h-4" />,
          },
          {
            id: 'profile' as CustomerTab,
            label: 'Profile & Settings',
            icon: <UserIcon className="w-4 h-4" />,
          },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-all ${
              activeTab === tab.id
                ? 'bg-emerald-500 text-obsidian-950 shadow-md shadow-emerald-950/40'
                : 'bg-obsidian-850 text-zinc-300 hover:text-white border border-white/10'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-1">
                Upcoming Trips
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                {summary.upcomingCount}
              </span>
              <span className="text-[11px] text-emerald-400 block mt-1">
                {summary.confirmedCount} confirmed · {summary.pendingCount} pending
              </span>
            </div>

            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-1">
                Active Rental
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                {summary.active ? '1' : '0'}
              </span>
              <span className="text-[11px] text-zinc-400 block mt-1 truncate">
                {summary.active
                  ? `${summary.active.carSummary.make} ${summary.active.carSummary.model}`
                  : 'No vehicle currently on road'}
              </span>
            </div>

            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-1">
                Completed Trips
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                {summary.completedCount}
              </span>
              <span className="text-[11px] text-zinc-400 block mt-1">
                {summary.cancelledCount} cancelled / declined
              </span>
            </div>

            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5">
              <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-1">
                Unread Alerts
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                {unreadCount}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                className="text-[11px] text-emerald-400 hover:underline mt-1 block"
              >
                View notifications →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Spotlight: Active or Next Upcoming Reservation */}
            <div className="lg:col-span-7 bg-obsidian-850 border border-white/10 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-mono uppercase tracking-wider text-emerald-400 font-bold">
                  {summary.active
                    ? 'Current Active Rental'
                    : 'Next Upcoming Reservation'}
                </h2>
                {(summary.active || summary.nextUpcoming) && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBooking(summary.active || summary.nextUpcoming)
                    }
                    className="text-xs text-emerald-400 hover:underline font-semibold"
                  >
                    Open Full Itinerary →
                  </button>
                )}
              </div>

              {summary.active || summary.nextUpcoming ? (
                (() => {
                  const featured = (summary.active || summary.nextUpcoming)!;
                  return (
                    <div className="flex flex-col sm:flex-row gap-5">
                      <img
                        src={featured.carSummary.imageUrl}
                        alt={`${featured.carSummary.make} ${featured.carSummary.model}`}
                        className="w-full sm:w-48 h-36 rounded-xl object-cover bg-obsidian-900 border border-white/10 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/25">
                            {featured.bookingNumber}
                          </span>
                          <span
                            className={`text-[10px] font-mono uppercase font-bold px-2.5 py-0.5 rounded border ${statusBadgeClasses(
                              featured.status
                            )}`}
                          >
                            {featured.status}
                          </span>
                        </div>
                        <h3 className="text-xl font-extrabold text-white">
                          {featured.carSummary.year} {featured.carSummary.make}{' '}
                          {featured.carSummary.model}
                        </h3>
                        <div className="text-xs text-zinc-300 space-y-1">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                            <span>
                              {featured.startDate} → {featured.endDate} ({featured.totalDays}{' '}
                              days)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{featured.pickupLocation}</span>
                          </div>
                        </div>
                        {featured.status === 'PENDING' && featured.approvalReason && (
                          <p className="text-[11px] text-amber-300 bg-amber-400/10 border border-amber-400/25 rounded-lg p-2.5">
                            Pending Review: {featured.approvalReason}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-zinc-400">
                    You have no upcoming or active reservations.
                  </p>
                  <button
                    type="button"
                    onClick={onBackToFleet}
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold text-xs uppercase tracking-wider"
                  >
                    Browse Fleet
                  </button>
                </div>
              )}
            </div>

            {/* Recent Notifications & Account Snapshot */}
            <div className="lg:col-span-5 bg-obsidian-850 border border-white/10 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-mono uppercase tracking-wider text-zinc-300 font-bold">
                    Recent Updates
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notifications')}
                    className="text-xs text-emerald-400 hover:underline"
                  >
                    All Alerts
                  </button>
                </div>

                {notifications.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-6 text-center">
                    No notifications yet. Booking confirmations and status updates will appear here.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {notifications.slice(0, 3).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border text-xs ${
                          n.read
                            ? 'bg-obsidian-900/50 border-white/5 text-zinc-400'
                            : 'bg-emerald-500/10 border-emerald-500/25 text-zinc-200'
                        }`}
                      >
                        <div className="font-semibold text-white mb-0.5">
                          {n.title}
                        </div>
                        <p className="text-[11px] leading-snug line-clamp-2">
                          {n.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-zinc-400">
                  Driver License:{' '}
                  <strong className="text-white">
                    {user.driverLicenseNumber || 'Not set'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="text-emerald-400 hover:underline font-semibold"
                >
                  Edit Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY RESERVATIONS */}
      {activeTab === 'reservations' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">
            <div className="flex gap-1.5 overflow-x-auto bg-obsidian-850 p-1.5 rounded-xl border border-white/10 text-xs">
              {(
                [
                  'ALL',
                  'UPCOMING',
                  'PENDING',
                  'CONFIRMED',
                  'ACTIVE',
                  'COMPLETED',
                  'CANCELLED',
                  'REJECTED',
                ] as const
              ).map((st) => (
                <button
                  type="button"
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-all ${
                    statusFilter === st
                      ? 'bg-emerald-500 text-obsidian-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reference or vehicle..."
                className="w-full min-h-[42px] bg-obsidian-850 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-obsidian-850 border border-white/10 rounded-3xl p-12 text-center max-w-lg mx-auto">
              <Calendar className="w-10 h-10 text-zinc-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white mb-2">
                No Matching Reservations
              </h3>
              <p className="text-xs text-zinc-400 mb-6">
                No reservations in your account match this filter.
              </p>
              <button
                type="button"
                onClick={onBackToFleet}
                className="min-h-[42px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold text-xs uppercase tracking-wider"
              >
                Explore Fleet
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((b) => {
                const canCancel =
                  b.status === 'CONFIRMED' || b.status === 'PENDING';
                return (
                  <div
                    key={b.id}
                    className="bg-obsidian-850 border border-white/10 hover:border-white/20 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 min-w-0">
                      <img
                        src={b.car?.imageUrl || b.carSummary.imageUrl}
                        alt={`${b.carSummary.make} ${b.carSummary.model}`}
                        className="w-full sm:w-32 h-24 rounded-xl object-cover bg-obsidian-900 border border-white/10 shrink-0"
                      />
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/25">
                            {b.bookingNumber}
                          </span>
                          <span
                            className={`text-[10px] font-mono uppercase font-bold px-2.5 py-0.5 rounded border ${statusBadgeClasses(
                              b.status
                            )}`}
                          >
                            {b.status}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-400">
                            {b.insuranceTier} Cover
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-white">
                          {b.carSummary.year} {b.carSummary.make}{' '}
                          {b.carSummary.model}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-300">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                            {b.startDate} → {b.endDate} ({b.totalDays} days)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                            {b.pickupLocation}
                          </span>
                        </div>

                        {b.status === 'PENDING' && b.approvalReason && (
                          <p className="text-[11px] text-amber-300">
                            Review reason: {b.approvalReason}
                          </p>
                        )}
                        {b.status === 'REJECTED' && b.rejectionReason && (
                          <p className="text-[11px] text-red-300">
                            Declined: {b.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-white/10 shrink-0">
                      <div className="text-left lg:text-right mr-2 tabular-nums">
                        <span className="text-[10px] font-mono uppercase text-zinc-400 block">
                          Estimated Total
                        </span>
                        <span className="text-xl font-extrabold text-white">
                          ${b.totalAmount.toLocaleString()}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 border border-white/15 text-xs font-semibold text-white transition-colors"
                      >
                        Details
                      </button>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(b)}
                          className="min-h-[40px] px-4 py-2 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              Account Notifications ({notifications.length})
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => onMarkNotificationRead()}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-obsidian-850 hover:bg-obsidian-800 border border-white/10 text-xs font-semibold text-emerald-400 flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark All Read</span>
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-12 text-center text-sm text-zinc-400">
              No notifications yet.
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    n.read
                      ? 'bg-obsidian-850/60 border-white/10'
                      : 'bg-obsidian-850 border-emerald-500/35'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.read && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      )}
                      <span className="text-sm font-bold text-white">{n.title}</span>
                      {n.bookingNumber && (
                        <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded">
                          {n.bookingNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {n.message}
                    </p>
                    <span className="text-[11px] font-mono text-zinc-500 block">
                      {new Date(n.createdAt).toLocaleString('en-US')}
                    </span>
                  </div>

                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead(n.id)}
                      className="self-start sm:self-center min-h-[36px] px-3.5 py-1.5 rounded-xl border border-white/10 hover:bg-white/5 text-xs text-emerald-400 font-semibold shrink-0"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PROFILE & SETTINGS */}
      {activeTab === 'profile' && (
        <div className="max-w-3xl bg-obsidian-850 border border-white/10 rounded-3xl p-6 sm:p-8">
          <h2 className="text-xl font-extrabold text-white mb-1">
            Driver Profile &amp; Account Settings
          </h2>
          <p className="text-xs text-zinc-400 mb-6">
            Keep your contact information, US driver&apos;s license details, and preferred hub up to date.
          </p>

          {profileFeedback && (
            <div
              className={`p-3.5 mb-5 rounded-xl border text-xs flex items-center gap-2 ${
                profileFeedback.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-red-500/10 border-red-500/30 text-red-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{profileFeedback.message}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full min-h-[42px] bg-obsidian-900/50 border border-white/5 rounded-xl px-3.5 py-2 text-sm text-zinc-400 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="+1 (310) 555-0148"
                  className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">
                  Preferred Rental Hub
                </label>
                <select
                  value={preferredHub}
                  onChange={(e) => setPreferredHub(e.target.value)}
                  className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {RENTAL_LOCATIONS.map((hub) => (
                    <option key={hub.id} value={hub.city}>
                      {hub.city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">
                  Driver&apos;s License Number
                </label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="e.g. CA-D8492019"
                  className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">
                  Issuing State
                </label>
                <input
                  type="text"
                  maxLength={2}
                  value={licenseState}
                  onChange={(e) => setLicenseState(e.target.value.toUpperCase())}
                  placeholder="CA"
                  className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white font-mono uppercase focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {!user.isDemo ? (
              <div className="pt-5 border-t border-white/10 space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-300 font-bold">
                  Change Password (Optional)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1.5">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Required to set new password"
                      className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1.5">
                      New Password (min 8 chars)
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Leave blank to keep current"
                      className="w-full min-h-[42px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-zinc-400">
                Profile updates made here apply strictly to your current isolated session. Quick-access credentials cannot be altered.
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={profileSaving}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold text-xs uppercase tracking-wider disabled:opacity-50"
              >
                {profileSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RESERVATION DETAILS MODAL */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Reservation ${selectedBooking.bookingNumber}`}
        >
          <div
            onClick={() => setSelectedBooking(null)}
            className="fixed inset-0 bg-black/85 backdrop-blur-md"
          />
          <div className="relative z-10 w-full max-w-2xl bg-obsidian-900 border border-white/15 rounded-3xl overflow-hidden shadow-2xl my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-white/10 bg-obsidian-850">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 block">
                  RESERVATION ITINERARY
                </span>
                <h3 className="text-lg font-extrabold text-white font-mono">
                  {selectedBooking.bookingNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="w-9 h-9 rounded-full bg-obsidian-800 text-zinc-300 hover:text-white flex items-center justify-center"
                aria-label="Close reservation details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-5 sm:p-7 space-y-6 text-xs">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                <img
                  src={selectedBooking.car?.imageUrl || selectedBooking.carSummary.imageUrl}
                  alt={selectedBooking.carSummary.model}
                  className="w-full sm:w-40 h-28 rounded-xl object-cover border border-white/10"
                />
                <div className="space-y-1.5">
                  <span
                    className={`inline-block text-[10px] font-mono uppercase font-bold px-2.5 py-0.5 rounded border ${statusBadgeClasses(
                      selectedBooking.status
                    )}`}
                  >
                    {selectedBooking.status}
                  </span>
                  <h4 className="text-xl font-extrabold text-white">
                    {selectedBooking.carSummary.year}{' '}
                    {selectedBooking.carSummary.make}{' '}
                    {selectedBooking.carSummary.model}
                  </h4>
                  <p className="text-zinc-300">
                    {selectedBooking.startDate} → {selectedBooking.endDate} (
                    {selectedBooking.totalDays} days)
                  </p>
                  <p className="text-zinc-400">
                    {selectedBooking.deliveryType === 'CONCIERGE_DELIVERY'
                      ? `Doorstep Delivery: ${selectedBooking.deliveryAddress || selectedBooking.pickupLocation}`
                      : `Hub Pickup: ${selectedBooking.pickupLocation}`}
                  </p>
                </div>
              </div>

              {selectedBooking.approvalReason && (
                <div className="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-200">
                  <strong className="block mb-0.5">Review Trigger:</strong>
                  {selectedBooking.approvalReason}
                </div>
              )}

              {selectedBooking.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200">
                  <strong className="block mb-0.5">Declined Reason:</strong>
                  {selectedBooking.rejectionReason}
                </div>
              )}

              {/* Pricing Breakdown */}
              <div className="p-4 rounded-2xl bg-obsidian-850 border border-white/10 space-y-2 tabular-nums">
                <div className="font-mono uppercase text-[10px] text-emerald-400 font-bold mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Pricing Breakdown
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>
                    Base ({selectedBooking.totalDays} days × $
                    {selectedBooking.pricePerDay})
                  </span>
                  <span className="text-white">
                    ${(selectedBooking.totalDays * selectedBooking.pricePerDay).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>{selectedBooking.insuranceTier} Protection</span>
                  <span className="text-white">
                    ${selectedBooking.insuranceFee.toLocaleString()}
                  </span>
                </div>
                {selectedBooking.extrasFee > 0 && (
                  <div className="flex justify-between text-zinc-300">
                    <span>
                      Extras ({selectedBooking.extras.join(', ')})
                    </span>
                    <span className="text-white">
                      ${selectedBooking.extrasFee.toLocaleString()}
                    </span>
                  </div>
                )}
                {selectedBooking.deliveryFee > 0 && (
                  <div className="flex justify-between text-zinc-300">
                    <span>Doorstep Delivery</span>
                    <span className="text-white">
                      ${selectedBooking.deliveryFee.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-300">
                  <span>Taxes &amp; Fees</span>
                  <span className="text-white">
                    ${selectedBooking.taxFee.toLocaleString()}
                  </span>
                </div>
                <div className="pt-2 border-t border-white/10 flex justify-between font-bold text-sm">
                  <span className="text-white">Total Estimated</span>
                  <span className="text-emerald-400">
                    ${selectedBooking.totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Simulated Payment & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-obsidian-850 border border-white/10 space-y-1">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                    Simulated Payment
                  </div>
                  <p className="text-zinc-400 font-mono">
                    {selectedBooking.paymentSimulation.transactionId}
                  </p>
                  <p className="text-zinc-300">
                    {selectedBooking.paymentSimulation.paymentMethodLabel} (
                    {selectedBooking.paymentSimulation.status.replace('_DEMO', '_SIMULATED').replace('_', ' ')})
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-obsidian-850 border border-white/10 space-y-1">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-emerald-400" />
                    Simulated Email Log
                  </div>
                  <p className="text-zinc-300">
                    {selectedBooking.confirmationEmailSimulated.previewText}
                  </p>
                </div>
              </div>

              {/* Status History */}
              <div>
                <div className="font-mono uppercase text-[10px] text-zinc-400 mb-2 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  Status Timeline
                </div>
                <div className="space-y-2">
                  {selectedBooking.statusHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-xl bg-obsidian-850 border border-white/5 flex items-start justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono font-bold text-white">
                          {h.toStatus}
                        </span>
                        <span className="text-zinc-400"> · {h.changedBy}</span>
                        {h.reason && (
                          <p className="text-zinc-300 mt-0.5">{h.reason}</p>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                        {new Date(h.timestamp).toLocaleDateString('en-US')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {(selectedBooking.status === 'CONFIRMED' ||
                selectedBooking.status === 'PENDING') && (
                <div className="flex justify-end pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setCancelTarget(selectedBooking)}
                    className="min-h-[42px] px-5 py-2 rounded-xl border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-red-300 font-semibold flex items-center gap-2"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Cancel Reservation</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CANCELLATION CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        title={`Cancel Reservation ${cancelTarget?.bookingNumber || ''}?`}
        description="Your reserved vehicle dates will be released and the simulated authorization hold will be voided. This action cannot be undone."
        confirmLabel="Confirm Cancellation"
        cancelLabel="Keep Reservation"
        variant="danger"
        isLoading={isCancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => {
          setCancelTarget(null);
          setCancelReason('');
        }}
      >
        <div>
          <label className="text-xs text-zinc-400 block mb-1.5">
            Reason (optional)
          </label>
          <input
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Travel schedule changed"
            className="w-full min-h-[40px] bg-obsidian-850 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
};
