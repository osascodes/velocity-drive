import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Calendar,
  MapPin,
  Check,
  AlertCircle,
  CreditCard,
  ShieldCheck,
  Clock,
  Mail,
  Lock,
  ArrowRight,
  Truck,
} from 'lucide-react';
import { Booking, User } from '../types';
import { CarWithAvailability, api } from '../lib/api';
import { RENTAL_LOCATIONS } from '../data/locations';

interface BookingModalProps {
  car: CarWithAvailability | null;
  currentUser: User | null;
  initialStartDate?: string;
  initialEndDate?: string;
  initialLocation?: string;
  onClose: () => void;
  onRequireAuth: () => void;
  onSuccess: (booking: Booking) => void;
  onGoToDashboard: () => void;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

export const BookingModal: React.FC<BookingModalProps> = ({
  car,
  currentUser,
  initialStartDate,
  initialEndDate,
  initialLocation,
  onClose,
  onRequireAuth,
  onSuccess,
  onGoToDashboard,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(initialStartDate || addDaysIso(todayStr, 1));
  const [endDate, setEndDate] = useState(initialEndDate || addDaysIso(todayStr, 4));
  const [pickupLocation, setPickupLocation] = useState('Beverly Hills, CA');
  const [deliveryType, setDeliveryType] = useState<'HUB_PICKUP' | 'CONCIERGE_DELIVERY'>('HUB_PICKUP');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [insuranceTier, setInsuranceTier] = useState<'Basic' | 'Standard' | 'Premium'>('Standard');
  const [extras, setExtras] = useState<string[]>([]);
  const [cardLast4, setCardLast4] = useState('4242');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [availabilityCheck, setAvailabilityCheck] = useState<{
    checking: boolean;
    available: boolean;
    reason?: string;
  }>({ checking: false, available: true });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!car) return;
    setStartDate(initialStartDate || addDaysIso(todayStr, 1));
    setEndDate(initialEndDate || addDaysIso(todayStr, 4));
    const resolvedLocation =
      initialLocation && initialLocation !== 'All' ? initialLocation : car.location;
    setPickupLocation(resolvedLocation);
    setDeliveryType('HUB_PICKUP');
    setDeliveryAddress('');
    setInsuranceTier('Standard');
    setExtras([]);
    setErrorMessage('');
    setConfirmedBooking(null);
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
  }, [car, initialStartDate, initialEndDate, initialLocation, todayStr]);

  useEffect(() => {
    if (!car || !startDate || !endDate || confirmedBooking) return;
    let active = true;
    setAvailabilityCheck((prev) => ({ ...prev, checking: true }));
    api
      .checkAvailability(car.id, startDate, endDate)
      .then((res) => {
        if (!active) return;
        setAvailabilityCheck({
          checking: false,
          available: res.isAvailable,
          reason: res.reason,
        });
      })
      .catch(() => {
        if (!active) return;
        setAvailabilityCheck({
          checking: false,
          available: false,
          reason: 'Unable to verify vehicle availability right now.',
        });
      });
    return () => {
      active = false;
    };
  }, [car, startDate, endDate, confirmedBooking]);

  const pricing = useMemo(() => {
    const rate = car?.pricePerDay ?? 0;
    const s = new Date(`${startDate}T00:00:00.000Z`).getTime();
    const e = new Date(`${endDate}T00:00:00.000Z`).getTime();
    const days =
      !Number.isNaN(s) && !Number.isNaN(e) && e > s
        ? Math.round((e - s) / (1000 * 60 * 60 * 24))
        : 0;
    const basePrice = Number((rate * days).toFixed(2));
    const insuranceRate =
      insuranceTier === 'Premium' ? 32 : insuranceTier === 'Standard' ? 18 : 0;
    const insuranceFee = Number((insuranceRate * days).toFixed(2));
    const extrasFee = Number((extras.length * 15 * days).toFixed(2));
    const deliveryFee = deliveryType === 'CONCIERGE_DELIVERY' ? 95 : 0;
    const subtotal = basePrice + insuranceFee + extrasFee + deliveryFee;
    const taxFee = Number((subtotal * 0.1).toFixed(2));
    const totalAmount = Number((subtotal + taxFee).toFixed(2));
    const securityDeposit = car?.securityDeposit ?? 1500;

    return {
      totalDays: days,
      basePrice,
      insuranceFee,
      extrasFee,
      deliveryFee,
      taxFee,
      totalAmount,
      securityDeposit,
    };
  }, [car, startDate, endDate, insuranceTier, extras, deliveryType]);

  if (!car) return null;

  const expectedManualReview =
    Boolean(car.requiresApproval) ||
    pricing.totalDays > 7 ||
    pricing.totalAmount > 3500 ||
    deliveryType === 'CONCIERGE_DELIVERY';

  const toggleExtra = (item: string) => {
    setExtras((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item]
    );
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (pricing.totalDays <= 0) {
      setErrorMessage('Return date must be later than pick-up date.');
      return;
    }
    if (!availabilityCheck.available) {
      setErrorMessage(
        availabilityCheck.reason || 'Vehicle is unavailable for the chosen dates.'
      );
      return;
    }
    if (deliveryType === 'CONCIERGE_DELIVERY' && deliveryAddress.trim().length < 8) {
      setErrorMessage('Please enter a valid US delivery street address.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await api.createBooking({
        carId: car.id,
        startDate,
        endDate,
        pickupLocation,
        dropoffLocation: pickupLocation,
        deliveryType,
        deliveryAddress:
          deliveryType === 'CONCIERGE_DELIVERY' ? deliveryAddress.trim() : undefined,
        insuranceTier,
        extras,
        cardLast4,
        idempotencyKey,
      });

      if (res.success && res.data) {
        setConfirmedBooking(res.data);
        onSuccess(res.data);
      } else {
        setErrorMessage(res.message || 'Unable to complete reservation.');
      }
    } catch {
      setErrorMessage('Network error while submitting reservation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Reserve ${car.make} ${car.model}`}
    >
      <div
        onClick={!isSubmitting ? onClose : undefined}
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
      />

      <div className="relative w-full max-w-2xl bg-obsidian-900 border border-white/15 rounded-3xl overflow-hidden shadow-2xl shadow-black z-10 my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-white/10 bg-obsidian-850 shrink-0">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-400 font-bold block">
              RESERVATION CHECKOUT
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold text-white">
              {car.year} {car.make} {car.model}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking checkout"
            className="w-9 h-9 rounded-full bg-obsidian-800 text-zinc-300 hover:text-white border border-white/10 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 overscroll-contain">
          {confirmedBooking ? (
            <div className="p-6 sm:p-8 space-y-6">
              <div className="text-center">
                <div
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 border ${
                    confirmedBooking.status === 'CONFIRMED'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                      : 'bg-amber-400/15 text-amber-300 border-amber-400/35'
                  }`}
                >
                  {confirmedBooking.status === 'CONFIRMED' ? (
                    <Check className="w-8 h-8" />
                  ) : (
                    <Clock className="w-8 h-8" />
                  )}
                </div>

                <h3 className="text-2xl font-extrabold text-white mb-2">
                  {confirmedBooking.status === 'CONFIRMED'
                    ? 'Reservation Confirmed'
                    : 'Submitted for Concierge Review'}
                </h3>
                <p className="text-sm text-zinc-300 max-w-md mx-auto leading-relaxed">
                  {confirmedBooking.status === 'CONFIRMED'
                    ? 'Your reservation has been automatically confirmed and your dates are locked in.'
                    : `Your dates are reserved while an administrator reviews: ${confirmedBooking.approvalReason}.`}
                </p>
              </div>

              <div className="bg-obsidian-850 border border-white/10 rounded-2xl p-5 space-y-2.5 text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-white/10">
                  <span className="text-zinc-400 font-mono">RESERVATION REF</span>
                  <span className="font-mono font-bold text-emerald-400 text-sm">
                    {confirmedBooking.bookingNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Status</span>
                  <span
                    className={`font-mono font-bold ${
                      confirmedBooking.status === 'CONFIRMED'
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {confirmedBooking.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Dates</span>
                  <span className="text-white font-medium">
                    {confirmedBooking.startDate} → {confirmedBooking.endDate} (
                    {confirmedBooking.totalDays} days)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Location</span>
                  <span className="text-white">{confirmedBooking.pickupLocation}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Estimated Total</span>
                  <span className="font-bold text-white tabular-nums">
                    ${confirmedBooking.totalAmount.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Simulated Authorization</span>
                  <span className="font-mono text-zinc-300">
                    {confirmedBooking.paymentSimulation.transactionId}
                  </span>
                </div>
              </div>

              {/* Truthful Simulated Email & Payment Notice */}
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-zinc-200 space-y-1.5">
                <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Mail className="w-4 h-4" />
                  Simulated Confirmation Receipt (No External Email Sent)
                </div>
                <p className="text-zinc-300 leading-relaxed">
                  {confirmedBooking.confirmationEmailSimulated.previewText} Simulated payment authorization ({confirmedBooking.paymentSimulation.paymentMethodLabel}) recorded — no real card was charged.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToDashboard();
                  }}
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold text-xs uppercase tracking-wider transition-all"
                >
                  Track in My Account
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[46px] rounded-xl border border-white/15 hover:bg-white/5 text-white font-semibold text-xs uppercase tracking-wider transition-all"
                >
                  Continue Browsing
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleBookingSubmit} className="p-5 sm:p-7 space-y-6">
              {!currentUser && (
                <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <span className="font-bold text-amber-200 block">
                        Sign in required to reserve
                      </span>
                      <span className="text-zinc-300">
                        Sign in, create an account, or choose Continue as Customer to attach this reservation securely to your account.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-obsidian-950 font-bold text-xs uppercase tracking-wider shrink-0 flex items-center justify-center gap-1.5"
                  >
                    <span>Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-obsidian-850 border border-white/10 rounded-xl p-3.5">
                  <label className="text-[10px] font-mono uppercase text-emerald-400 block mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Pick-up Date
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={startDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStartDate(val);
                      if (val && endDate <= val) setEndDate(addDaysIso(val, 2));
                    }}
                    className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none"
                    required
                  />
                </div>

                <div className="bg-obsidian-850 border border-white/10 rounded-xl p-3.5">
                  <label className="text-[10px] font-mono uppercase text-emerald-400 block mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Return Date
                  </label>
                  <input
                    type="date"
                    min={addDaysIso(startDate || todayStr, 1)}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none"
                    required
                  />
                </div>
              </div>

              {!availabilityCheck.checking && !availabilityCheck.available && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {availabilityCheck.reason ||
                      'These dates conflict with an existing reservation.'}
                  </span>
                </div>
              )}

              {/* Hub & Delivery Method */}
              <div className="space-y-3">
                <div className="bg-obsidian-850 border border-white/10 rounded-xl p-3.5">
                  <label className="text-[10px] font-mono uppercase text-emerald-400 block mb-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    Rental Hub Location
                  </label>
                  <select
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none cursor-pointer"
                  >
                    {RENTAL_LOCATIONS.map((hub) => (
                      <option
                        key={hub.id}
                        value={hub.city}
                        className="bg-obsidian-900"
                      >
                        {hub.city} — {hub.hubName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryType('HUB_PICKUP')}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      deliveryType === 'HUB_PICKUP'
                        ? 'border-emerald-500 bg-emerald-500/10 text-white'
                        : 'border-white/10 bg-obsidian-850 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-xs">Hub Lounge Pickup</span>
                      <span className="font-mono text-[11px] text-emerald-400">
                        Included
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 block">
                      Collect directly at {pickupLocation}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryType('CONCIERGE_DELIVERY')}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      deliveryType === 'CONCIERGE_DELIVERY'
                        ? 'border-emerald-500 bg-emerald-500/10 text-white'
                        : 'border-white/10 bg-obsidian-850 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-xs flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-emerald-400" />
                        Doorstep Delivery
                      </span>
                      <span className="font-mono text-[11px] text-emerald-400">
                        +$95
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 block">
                      Concierge review &amp; local handover
                    </span>
                  </button>
                </div>

                {deliveryType === 'CONCIERGE_DELIVERY' && (
                  <div>
                    <label className="text-[11px] font-mono uppercase text-zinc-400 block mb-1.5">
                      Delivery Street Address (US)
                    </label>
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="e.g. 9641 Sunset Blvd, Beverly Hills, CA 90210"
                      className="w-full min-h-[42px] bg-obsidian-850 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>

              {/* Protection Plan */}
              <div>
                <label className="text-[11px] font-mono uppercase text-zinc-400 block mb-2.5">
                  Protection Tier
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'Basic',
                      label: 'Basic Liability',
                      price: 'Included',
                      desc: 'Standard deductible',
                    },
                    {
                      id: 'Standard',
                      label: 'Standard',
                      price: '+$18/day',
                      desc: 'Reduced excess & glass',
                    },
                    {
                      id: 'Premium',
                      label: 'Premium Zero',
                      price: '+$32/day',
                      desc: 'Zero excess & roadside',
                    },
                  ].map((tier) => (
                    <button
                      type="button"
                      key={tier.id}
                      onClick={() =>
                        setInsuranceTier(tier.id as 'Basic' | 'Standard' | 'Premium')
                      }
                      className={`p-3 rounded-xl border text-left transition-all ${
                        insuranceTier === tier.id
                          ? 'border-emerald-500 bg-emerald-500/10 text-white'
                          : 'border-white/10 bg-obsidian-850 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-bold text-xs">{tier.label}</span>
                        <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                          {tier.price}
                        </span>
                      </div>
                      <span className="text-[11px] text-zinc-400 block">
                        {tier.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Extras */}
              <div>
                <label className="text-[11px] font-mono uppercase text-zinc-400 block mb-2">
                  Optional Add-Ons (+$15/day each)
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Additional Driver',
                    'Child Safety Seat',
                    'Full GPS Navigation',
                  ].map((item) => {
                    const selected = extras.includes(item);
                    return (
                      <button
                        type="button"
                        key={item}
                        onClick={() => toggleExtra(item)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                            : 'border-white/10 bg-obsidian-850 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 ${
                            selected ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Simulated Payment Notice */}
              <div className="p-4 rounded-2xl bg-obsidian-850 border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-emerald-400" />
                    Simulated Payment Authorization
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-mono text-emerald-300">
                    SIMULATED · NO REAL CHARGE
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-zinc-400 block mb-1">
                      Simulated Card Last 4 Digits
                    </label>
                    <select
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value)}
                      className="w-full min-h-[38px] bg-obsidian-900 border border-white/10 rounded-lg px-3 text-white"
                    >
                      <option value="4242">Simulated Visa •••• 4242</option>
                      <option value="8819">Simulated Mastercard •••• 8819</option>
                      <option value="1004">Simulated Amex •••• 1004</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Refundable simulated security deposit hold: $
                      {pricing.securityDeposit.toLocaleString()}. No real funds are captured.
                    </p>
                  </div>
                </div>
              </div>

              {/* Hybrid Approval Expectation Banner */}
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                  expectedManualReview
                    ? 'bg-amber-400/10 border-amber-400/30 text-amber-200'
                    : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {expectedManualReview
                    ? 'This reservation will be placed in Pending Concierge Review (flagship vehicle, extended duration, high value, or doorstep delivery) while holding your dates.'
                    : 'Eligible for Instant Auto-Confirmation upon submission.'}
                </span>
              </div>

              {/* Itemized Pricing Breakdown */}
              <div className="p-4 rounded-2xl bg-obsidian-850 border border-white/10 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between text-zinc-300">
                  <span>
                    Base Rental ({pricing.totalDays}{' '}
                    {pricing.totalDays === 1 ? 'day' : 'days'} × ${car.pricePerDay})
                  </span>
                  <span className="text-white font-medium">
                    ${pricing.basePrice.toLocaleString()}
                  </span>
                </div>
                {pricing.insuranceFee > 0 && (
                  <div className="flex justify-between text-zinc-300">
                    <span>{insuranceTier} Protection</span>
                    <span className="text-white font-medium">
                      +${pricing.insuranceFee.toLocaleString()}
                    </span>
                  </div>
                )}
                {pricing.extrasFee > 0 && (
                  <div className="flex justify-between text-zinc-300">
                    <span>Extras ({extras.length} selected)</span>
                    <span className="text-white font-medium">
                      +${pricing.extrasFee.toLocaleString()}
                    </span>
                  </div>
                )}
                {pricing.deliveryFee > 0 && (
                  <div className="flex justify-between text-zinc-300">
                    <span>White-Glove Doorstep Delivery</span>
                    <span className="text-white font-medium">+$95</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-300">
                  <span>Estimated Taxes &amp; Concierge Fees (10%)</span>
                  <span className="text-white font-medium">
                    +${pricing.taxFee.toLocaleString()}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-white/10 flex justify-between items-baseline">
                  <span className="text-white font-mono uppercase font-bold">
                    Total Estimated Cost
                  </span>
                  <span className="text-2xl font-black text-emerald-400">
                    ${pricing.totalAmount.toLocaleString()}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 pt-1">
                  Free cancellation up to 24 hours before pickup.
                </p>
              </div>

              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  availabilityCheck.checking ||
                  !availabilityCheck.available ||
                  pricing.totalDays <= 0
                }
                className="w-full min-h-[50px] py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold text-sm uppercase tracking-wider shadow-lg shadow-emerald-950/50 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  {!currentUser
                    ? 'Sign In to Complete Reservation'
                    : isSubmitting
                      ? 'Submitting Reservation...'
                      : expectedManualReview
                        ? `Submit Request ($${pricing.totalAmount.toLocaleString()} Est.)`
                        : `Confirm Reservation ($${pricing.totalAmount.toLocaleString()} Sim.)`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
