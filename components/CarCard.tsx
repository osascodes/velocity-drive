import React, { useState } from 'react';
import {
  Star,
  Zap,
  Gauge,
  Users,
  Cog,
  MapPin,
  ArrowUpRight,
  Clock,
  Wrench,
} from 'lucide-react';
import { CarWithAvailability } from '../lib/api';

interface CarCardProps {
  car: CarWithAvailability;
  onSelect: (car: CarWithAvailability) => void;
  onBookNow: (car: CarWithAvailability) => void;
}

const FALLBACK_CAR_IMAGE =
  'https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?auto=format&fit=crop&w=1200&q=80';

export const CarCard: React.FC<CarCardProps> = ({ car, onSelect, onBookNow }) => {
  const [imgSrc, setImgSrc] = useState(car.imageUrl);
  const isAvailable =
    car.status === 'AVAILABLE' && car.isAvailableForDates !== false;

  const statusBadge = (() => {
    if (car.status === 'MAINTENANCE') {
      return {
        label: 'Maintenance',
        classes: 'bg-amber-400/20 text-amber-300 border-amber-400/35',
        icon: <Wrench className="w-3 h-3" />,
      };
    }
    if (car.status === 'RENTED' || car.isAvailableForDates === false) {
      return {
        label: car.status === 'RENTED' ? 'On Rental' : 'Unavailable for Dates',
        classes: 'bg-zinc-900/90 text-zinc-300 border-white/20',
        icon: <Clock className="w-3 h-3" />,
      };
    }
    return {
      label: 'Available',
      classes: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
      icon: null,
    };
  })();

  return (
    <article className="group bg-obsidian-850 border border-white/10 hover:border-emerald-500/45 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-black/60 flex flex-col justify-between">
      <div>
        {/* Image Frame */}
        <div
          onClick={() => onSelect(car)}
          className="relative aspect-[16/10] overflow-hidden bg-obsidian-900 cursor-pointer"
        >
          <img
            src={imgSrc}
            onError={() => setImgSrc(FALLBACK_CAR_IMAGE)}
            alt={`${car.year} ${car.make} ${car.model}`}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950/90 via-obsidian-950/15 to-transparent" />

          {/* Top Left Tags */}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase font-bold tracking-wider bg-obsidian-950/85 backdrop-blur-md text-emerald-300 border border-emerald-500/30">
              {car.category}
            </span>
            {car.fuelType === 'ELECTRIC' && (
              <span className="px-2 py-1 rounded-lg text-[10px] font-mono uppercase font-bold tracking-wider bg-obsidian-950/85 backdrop-blur-md text-sky-300 border border-sky-400/30 flex items-center gap-1">
                <Zap className="w-3 h-3" />
                EV
              </span>
            )}
          </div>

          {/* Top Right Availability */}
          <div
            className={`absolute top-3 right-3 px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase font-semibold border backdrop-blur-md flex items-center gap-1 ${statusBadge.classes}`}
          >
            {statusBadge.icon}
            <span>{statusBadge.label}</span>
          </div>

          {/* Bottom Location & Rating */}
          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-200 flex items-center gap-1 font-medium truncate">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{car.location}</span>
            </span>
            <span
              title="Fleet rating"
              className="px-2 py-0.5 rounded-md bg-obsidian-950/85 border border-white/10 text-[11px] font-semibold text-white flex items-center gap-1 shrink-0"
            >
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span>{car.rating.toFixed(2)}</span>
              <span className="text-zinc-400 text-[10px]">
                ({car.reviewCount} trips)
              </span>
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          <div className="flex items-start justify-between gap-2 mb-3.5">
            <div>
              <span className="text-[11px] text-zinc-400 font-mono block">
                {car.year} Edition
              </span>
              <h3 className="text-lg font-bold text-white group-hover:text-emerald-300 transition-colors leading-snug">
                {car.make} {car.model}
              </h3>
            </div>
            {car.requiresApproval && (
              <span
                title="Requires brief concierge verification on booking"
                className="px-2 py-0.5 rounded-md bg-amber-400/10 border border-amber-400/25 text-[10px] font-mono text-amber-300 shrink-0"
              >
                Concierge
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 p-3 bg-obsidian-900/75 rounded-xl border border-white/5 text-xs text-zinc-300">
            <div className="flex items-center gap-2">
              <Gauge className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{car.horsepower} HP</span>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{car.acceleration.replace(' (0-60 mph)', '')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Cog className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="capitalize truncate">
                {car.transmission.toLowerCase()}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{car.seats} Seats</span>
            </div>
          </div>

          {!isAvailable && car.availabilityReason && (
            <p className="mt-3 text-[11px] text-amber-300/90 leading-snug">
              {car.availabilityReason}
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="p-5 pt-0 mt-auto">
        <div className="flex items-end justify-between border-t border-white/10 pt-4 mb-4">
          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-mono block">
              Daily Rate
            </span>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl font-extrabold text-white">
                ${car.pricePerDay}
              </span>
              <span className="text-xs text-zinc-400 font-mono">/ day</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect(car)}
            className="min-h-[36px] px-2.5 text-xs text-zinc-300 hover:text-emerald-300 font-medium flex items-center gap-1 transition-colors"
          >
            <span>View Details</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onBookNow(car)}
          disabled={!isAvailable}
          className={`w-full min-h-[42px] py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all ${
            isAvailable
              ? 'bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 shadow-md shadow-emerald-950/40 active:scale-[0.98]'
              : 'bg-obsidian-800 text-zinc-500 cursor-not-allowed border border-white/5'
          }`}
        >
          {isAvailable
            ? car.requiresApproval
              ? 'Request Reservation'
              : 'Reserve Now'
            : car.status === 'MAINTENANCE'
              ? 'Under Maintenance'
              : 'Unavailable'}
        </button>
      </div>
    </article>
  );
};
