import React, { useState, useEffect } from 'react';
import {
  X,
  Star,
  Gauge,
  Zap,
  Cog,
  Users,
  CheckCircle2,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Clock,
  Info,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { CarWithAvailability, api } from '../lib/api';
import { getLocationDetails } from '../data/locations';

interface CarDetailsModalProps {
  car: CarWithAvailability | null;
  initialStartDate?: string;
  initialEndDate?: string;
  onClose: () => void;
  onBookNow: (car: CarWithAvailability, dates: { startDate: string; endDate: string }) => void;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

export const CarDetailsModal: React.FC<CarDetailsModalProps> = ({
  car,
  initialStartDate,
  initialEndDate,
  onClose,
  onBookNow,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [startDate, setStartDate] = useState(initialStartDate || addDaysIso(todayStr, 1));
  const [endDate, setEndDate] = useState(initialEndDate || addDaysIso(todayStr, 4));
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<{
    isAvailable: boolean;
    reason?: string;
    totalDays?: number;
  } | null>(null);

  useEffect(() => {
    if (!car) return;
    setActiveImageIndex(0);
    setStartDate(initialStartDate || addDaysIso(todayStr, 1));
    setEndDate(initialEndDate || addDaysIso(todayStr, 4));
  }, [car, initialStartDate, initialEndDate, todayStr]);

  useEffect(() => {
    if (!car || !startDate || !endDate) return;
    let active = true;
    setChecking(true);
    api
      .checkAvailability(car.id, startDate, endDate)
      .then((res) => {
        if (!active) return;
        setAvailability({
          isAvailable: res.isAvailable,
          reason: res.reason,
          totalDays: res.totalDays,
        });
      })
      .catch(() => {
        if (!active) return;
        setAvailability(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [car, startDate, endDate]);

  if (!car) return null;

  const images = car.images && car.images.length > 0 ? car.images : [car.imageUrl];
  const hubInfo = getLocationDetails(car.location);
  const canBook =
    car.status === 'AVAILABLE' &&
    (availability ? availability.isAvailable : car.isAvailableForDates !== false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${car.make} ${car.model} details`}
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
      />

      <div className="relative w-full max-w-5xl bg-obsidian-900 border border-white/15 rounded-3xl overflow-hidden shadow-2xl shadow-black z-10 my-auto max-h-[92vh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close vehicle details"
          className="absolute top-3.5 right-3.5 z-30 w-10 h-10 rounded-full bg-obsidian-950/90 hover:bg-white/15 text-zinc-200 hover:text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto flex-1 overscroll-contain">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Gallery & Rental Policies */}
            <div className="lg:col-span-7 p-4 sm:p-7 bg-obsidian-850 border-b lg:border-b-0 lg:border-r border-white/10 space-y-6">
              <div>
                <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-obsidian-950 border border-white/10 mb-3">
                  <img
                    src={images[activeImageIndex] || car.imageUrl}
                    alt={`${car.year} ${car.make} ${car.model}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <span className="px-3 py-1 rounded-full bg-obsidian-950/85 backdrop-blur-md text-emerald-300 font-mono text-[11px] font-bold border border-emerald-500/30">
                      {car.category}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-obsidian-950/85 backdrop-blur-md text-zinc-200 font-mono text-[11px] border border-white/15">
                      {car.year}
                    </span>
                  </div>
                </div>

                {images.length > 1 && (
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {images.map((img, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative w-20 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                          activeImageIndex === idx
                            ? 'border-emerald-500 ring-2 ring-emerald-500/25'
                            : 'border-transparent opacity-60 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img}
                          alt={`${car.model} view ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-[11px] uppercase font-mono tracking-wider text-emerald-400 mb-2">
                  Vehicle Overview
                </h4>
                <p className="text-sm text-zinc-300 leading-relaxed">{car.description}</p>
              </div>

              {/* Rental Conditions, Pickup, Insurance & Cancellation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4 border-t border-white/10 text-xs">
                <div className="p-3.5 rounded-xl bg-obsidian-900 border border-white/5">
                  <div className="font-semibold text-white flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    Hub &amp; Delivery
                  </div>
                  <p className="text-zinc-400 leading-relaxed">
                    {hubInfo ? `${hubInfo.hubName} (${hubInfo.address})` : car.location}. Optional concierge doorstep delivery (+$95).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-obsidian-900 border border-white/5">
                  <div className="font-semibold text-white flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Insurance &amp; Deposit
                  </div>
                  <p className="text-zinc-400 leading-relaxed">
                    Basic liability included; Standard &amp; Premium Zero-Excess upgrades at checkout. Refundable simulated deposit: ${(car.securityDeposit ?? 1500).toLocaleString()}.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-obsidian-900 border border-white/5">
                  <div className="font-semibold text-white flex items-center gap-1.5 mb-1">
                    <Info className="w-3.5 h-3.5 text-emerald-400" />
                    Driver Requirements
                  </div>
                  <p className="text-zinc-400 leading-relaxed">
                    Minimum driver age 25, valid driver&apos;s license, and {car.mileageLimit}.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-obsidian-900 border border-white/5">
                  <div className="font-semibold text-white flex items-center gap-1.5 mb-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    Cancellation Policy
                  </div>
                  <p className="text-zinc-400 leading-relaxed">
                    Free cancellation up to 24 hours prior to scheduled pick-up with instant hold release.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Specs, Live Date Availability & CTA */}
            <div className="lg:col-span-5 p-4 sm:p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span className="text-sm font-bold text-white">
                      {car.rating.toFixed(2)}
                    </span>
                    <span className="text-xs text-zinc-400">
                      ({car.reviewCount} reviews)
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                    {car.make} {car.model}
                  </h2>
                  <div className="text-xs font-mono text-emerald-400 mt-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Stationed at {car.location}</span>
                  </div>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-obsidian-850 border border-white/5">
                    <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-0.5">
                      Output
                    </span>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{car.horsepower} HP</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-obsidian-850 border border-white/5">
                    <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-0.5">
                      Acceleration
                    </span>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{car.acceleration}</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-obsidian-850 border border-white/5">
                    <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-0.5">
                      Transmission
                    </span>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5 capitalize">
                      <Cog className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{car.transmission.toLowerCase()}</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-obsidian-850 border border-white/5">
                    <span className="text-[10px] font-mono uppercase text-zinc-400 block mb-0.5">
                      Seating
                    </span>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{car.seats} Passengers</span>
                    </div>
                  </div>
                </div>

                {/* Features */}
                <div>
                  <h4 className="text-[11px] uppercase font-mono text-zinc-400 mb-2.5 tracking-wider">
                    Key Equipment
                  </h4>
                  <div className="grid grid-cols-1 gap-1.5">
                    {car.features.map((feat, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-2 text-xs text-zinc-300"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Date Availability Check */}
                <div className="p-4 rounded-2xl bg-obsidian-850 border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Check Dates
                    </span>
                    {checking && (
                      <span className="text-[11px] text-zinc-400 font-mono">
                        Checking...
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">
                        Pick-up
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
                        className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">
                        Return
                      </label>
                      <input
                        type="date"
                        min={addDaysIso(startDate || todayStr, 1)}
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {availability && (
                    <div
                      className={`px-3 py-2 rounded-lg text-xs flex items-start gap-2 ${
                        availability.isAvailable
                          ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/25'
                          : 'bg-red-500/10 text-red-300 border border-red-500/25'
                      }`}
                    >
                      {availability.isAvailable ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>
                        {availability.isAvailable
                          ? `Available for ${availability.totalDays} ${
                              availability.totalDays === 1 ? 'day' : 'days'
                            }${car.requiresApproval ? ' (concierge review applies)' : ' (instant confirmation)'}.`
                          : availability.reason || 'Unavailable for selected dates.'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Rate & CTA */}
              <div className="pt-4 border-t border-white/10">
                <div className="flex items-baseline justify-between mb-3">
                  <span className="text-xs font-mono uppercase text-zinc-400">
                    Daily Rate
                  </span>
                  <div className="tabular-nums">
                    <span className="text-3xl font-black text-white">
                      ${car.pricePerDay}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono"> / day</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBookNow(car, { startDate, endDate });
                  }}
                  disabled={!canBook || checking}
                  className="w-full min-h-[48px] py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-obsidian-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-obsidian-950 font-extrabold text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-emerald-950/50 transition-all flex items-center justify-center gap-2 group active:scale-[0.98]"
                >
                  <span>
                    {canBook
                      ? car.requiresApproval
                        ? 'Proceed to Concierge Request'
                        : 'Continue to Reservation'
                      : 'Unavailable for Selected Dates'}
                  </span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
