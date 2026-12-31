import React, { useState, useRef, useEffect } from 'react';
import {
  MapPin,
  Calendar,
  Search,
  ArrowRight,
  ShieldCheck,
  Zap,
  CheckCircle2,
  ChevronDown,
  AlertCircle,
  Plane,
} from 'lucide-react';
import { RENTAL_LOCATIONS, isValidRentalLocation } from '../data/locations';

interface HeroProps {
  initialLocation: string;
  initialStartDate: string;
  initialEndDate: string;
  isSearching?: boolean;
  onSearch: (params: {
    location: string;
    startDate: string;
    endDate: string;
  }) => void;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

function formatReadableDate(isoDate: string): string {
  if (!isoDate) return 'Select date';
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export const Hero: React.FC<HeroProps> = ({
  initialLocation,
  initialStartDate,
  initialEndDate,
  isSearching = false,
  onSearch,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [location, setLocation] = useState(initialLocation || 'All');
  const [startDate, setStartDate] = useState(initialStartDate || addDaysIso(todayStr, 1));
  const [endDate, setEndDate] = useState(initialEndDate || addDaysIso(todayStr, 4));
  const [locationOpen, setLocationOpen] = useState(false);
  const [validationError, setValidationError] = useState('');
  const locationMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        locationMenuRef.current &&
        !locationMenuRef.current.contains(e.target as Node)
      ) {
        setLocationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedHub = RENTAL_LOCATIONS.find((l) => l.city === location);

  const dayDiff = (() => {
    const s = new Date(`${startDate}T00:00:00.000Z`).getTime();
    const e = new Date(`${endDate}T00:00:00.000Z`).getTime();
    if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
    return Math.round((e - s) / (1000 * 60 * 60 * 24));
  })();

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    setValidationError('');
    if (val && endDate && endDate <= val) {
      setEndDate(addDaysIso(val, 2));
    }
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
    if (val && startDate && val <= startDate) {
      setValidationError('Return date must be at least 1 day after pick-up date.');
    } else {
      setValidationError('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location !== 'All' && !isValidRentalLocation(location)) {
      setValidationError('Please select a supported Velocity Drive US rental hub.');
      return;
    }
    if (!startDate || startDate < todayStr) {
      setValidationError('Pick-up date cannot be in the past.');
      return;
    }
    if (!endDate || endDate <= startDate) {
      setValidationError('Return date must be later than pick-up date.');
      return;
    }
    setValidationError('');
    onSearch({ location, startDate, endDate });
    const fleetSection = document.getElementById('fleet-catalog');
    if (fleetSection) {
      fleetSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative overflow-hidden bg-obsidian-950">
      {/* Dramatic Open-Road Exotic Car Photography with Controlled Scrim */}
      <div className="relative min-h-[640px] lg:min-h-[760px] flex flex-col justify-between pt-10 sm:pt-14 pb-10 sm:pb-14">
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=2000&q=85"
            alt="Porsche Panamera 4S luxury sports coupe on open coastal highway"
            className="w-full h-full object-cover object-[68%_55%] sm:object-[72%_52%] brightness-[0.88] contrast-[1.06]"
          />
          <div className="absolute inset-0 bg-black/40 pointer-events-none"></div>
          {/* Asymmetric gradient scrim: strong legibility on left, clear bright car on right */}
          <div className="absolute inset-0 bg-gradient-to-r from-obsidian-950/92 via-obsidian-950/60 to-obsidian-950/15" />
          {/* Refined emerald brand tint without obscuring vehicle detail */}
          <div className="absolute inset-0 bg-gradient-to-tr from-emerald-950/40 via-emerald-950/10 to-transparent" />
          {/* Bottom grounding fade into search bar */}
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-obsidian-950 via-obsidian-950/70 to-transparent" />
        </div>

        {/* Hero Copy Block */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-obsidian-950/70 border border-emerald-500/35 backdrop-blur-md mb-6">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-[11px] uppercase tracking-[0.2em] font-mono text-emerald-300 font-semibold">
                PREMIER EXOTIC &amp; ELECTRIC FLEET
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[64px] font-extrabold text-white tracking-tight leading-[1.06] mb-5">
              Drive the Extraordinary.{' '}
              <span className="block text-emerald-300 font-serif italic font-semibold tracking-normal mt-1">
                Uncompromised Freedom.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-zinc-200 max-w-xl leading-relaxed font-normal drop-shadow-sm">
              From silent electric hyper-acceleration to handcrafted twin-turbo thunder.
              Experience instant reservations, zero hidden fees, and white-glove doorstep delivery.
            </p>
          </div>
        </div>

        {/* Elevated Booking Search Engine Bar */}
        <div className="relative z-20 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 mt-10 sm:mt-14">
          <div className="bg-obsidian-900/92 border border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-6 backdrop-blur-2xl shadow-2xl shadow-black/80">
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch"
            >
              {/* Validated Location Picker */}
              <div className="lg:col-span-4 relative" ref={locationMenuRef}>
                <button
                  type="button"
                  onClick={() => setLocationOpen(!locationOpen)}
                  aria-expanded={locationOpen}
                  aria-haspopup="listbox"
                  className="w-full h-full min-h-[68px] text-left bg-obsidian-850 hover:bg-obsidian-800 border border-white/10 focus:border-emerald-500 rounded-xl px-4 py-3 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 flex items-center gap-1.5 mb-1">
                      <MapPin className="w-3.5 h-3.5" />
                      PICK-UP LOCATION
                    </span>
                    <span className="text-sm font-semibold text-white block truncate">
                      {location === 'All'
                        ? 'All US Flagship Hubs (8 Cities)'
                        : selectedHub?.city || location}
                    </span>
                    {selectedHub && (
                      <span className="text-[11px] text-zinc-400 block truncate">
                        {selectedHub.hubName} · {selectedHub.airportCode}
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${locationOpen ? 'rotate-180 text-emerald-400' : ''
                      }`}
                  />
                </button>

                {locationOpen && (
                  <div
                    role="listbox"
                    aria-label="Select pick-up location"
                    className="absolute left-0 right-0 mt-2 max-h-72 overflow-y-auto rounded-2xl bg-obsidian-900 border border-white/15 p-2 shadow-2xl z-50"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={location === 'All'}
                      onClick={() => {
                        setLocation('All');
                        setLocationOpen(false);
                        setValidationError('');
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors flex items-center justify-between ${location === 'All'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'text-zinc-200 hover:bg-white/5'
                        }`}
                    >
                      <div>
                        <span className="font-semibold block">All US Flagship Hubs</span>
                        <span className="text-[11px] text-zinc-400">
                          Browse vehicles across all 8 metropolitan hubs
                        </span>
                      </div>
                    </button>

                    <div className="h-px bg-white/10 my-1.5" />

                    {RENTAL_LOCATIONS.map((hub) => {
                      const active = location === hub.city;
                      return (
                        <button
                          key={hub.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setLocation(hub.city);
                            setLocationOpen(false);
                            setValidationError('');
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 ${active
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'text-zinc-200 hover:bg-white/5'
                            }`}
                        >
                          <div className="min-w-0">
                            <span className="font-semibold block truncate">{hub.city}</span>
                            <span className="text-[11px] text-zinc-400 block truncate">
                              {hub.hubName}
                            </span>
                          </div>
                          {hub.airportCode && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 text-[10px] font-mono text-zinc-300 shrink-0">
                              <Plane className="w-3 h-3 text-emerald-400" />
                              {hub.airportCode}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pick-up Date */}
              <div className="lg:col-span-3 bg-obsidian-850 border border-white/10 focus-within:border-emerald-500 rounded-xl px-4 py-3 flex flex-col justify-center min-h-[68px]">
                <label
                  htmlFor="hero-pickup-date"
                  className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 flex items-center justify-between gap-1 mb-1"
                >
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    PICK-UP DATE
                  </span>
                  <span className="text-zinc-400 normal-case font-sans">
                    {formatReadableDate(startDate)}
                  </span>
                </label>
                <input
                  id="hero-pickup-date"
                  type="date"
                  min={todayStr}
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none cursor-pointer"
                />
              </div>

              {/* Return Date */}
              <div className="lg:col-span-3 bg-obsidian-850 border border-white/10 focus-within:border-emerald-500 rounded-xl px-4 py-3 flex flex-col justify-center min-h-[68px]">
                <label
                  htmlFor="hero-return-date"
                  className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 flex items-center justify-between gap-1 mb-1"
                >
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    RETURN DATE
                  </span>
                  <span className="text-zinc-400 normal-case font-sans">
                    {dayDiff > 0 ? `${dayDiff} ${dayDiff === 1 ? 'day' : 'days'}` : 'Select'}
                  </span>
                </label>
                <input
                  id="hero-return-date"
                  type="date"
                  min={startDate ? addDaysIso(startDate, 1) : addDaysIso(todayStr, 1)}
                  value={endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none cursor-pointer"
                />
              </div>

              {/* Primary Search Button */}
              <div className="lg:col-span-2 flex">
                <button
                  type="submit"
                  disabled={isSearching}
                  className="w-full min-h-[56px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold text-sm tracking-wide shadow-lg shadow-emerald-950/50 transition-all flex items-center justify-center gap-2 group active:scale-[0.98] disabled:opacity-60"
                >
                  <Search className="w-4 h-4" />
                  <span>{isSearching ? 'Checking...' : 'Search Fleet'}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </form>

            {validationError && (
              <div
                role="alert"
                className="mt-3 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Trust Indicators */}
            <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-300 px-1">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Comprehensive Insurance Included</span>
              </span>
              <span className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Instant Booking Confirmation</span>
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Free Cancellation up to 24 hrs</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
