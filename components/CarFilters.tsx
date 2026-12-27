import React from 'react';
import { Search, RotateCcw, MapPin, Calendar, X } from 'lucide-react';
import { FilterState, FuelType, Transmission } from '../types';
import { FLEET_CATEGORIES, RENTAL_LOCATIONS } from '../data/locations';

interface CarFiltersProps {
  filters: FilterState;
  onChange: (newFilters: FilterState) => void;
  onReset: () => void;
  totalCount: number;
  hasActiveDateSearch: boolean;
}

export const CarFilters: React.FC<CarFiltersProps> = ({
  filters,
  onChange,
  onReset,
  totalCount,
  hasActiveDateSearch,
}) => {
  return (
    <div className="bg-obsidian-850/90 border border-white/10 rounded-2xl p-4 sm:p-6 backdrop-blur-xl mb-8 shadow-xl shadow-black/40">
      {/* Active Date / Hub Search Banner */}
      {(hasActiveDateSearch || filters.location !== 'All') && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-emerald-200">
            {filters.location !== 'All' && (
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                {filters.location}
              </span>
            )}
            {hasActiveDateSearch && (
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                {filters.startDate} → {filters.endDate}
              </span>
            )}
            <span className="text-zinc-300">
              Showing vehicles verified available for your selection
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...filters,
                location: 'All',
                startDate: '',
                endDate: '',
              })
            }
            className="inline-flex items-center gap-1 text-emerald-300 hover:text-white font-semibold"
          >
            <X className="w-3.5 h-3.5" />
            Clear Trip Filter
          </button>
        </div>
      )}

      {/* Top row: Search, Hub Location & Sort */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center mb-5">
        <div className="md:col-span-5 relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
            placeholder="Search make, model, or keyword..."
            aria-label="Search fleet"
            className="w-full min-h-[44px] bg-obsidian-900 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        <div className="md:col-span-4">
          <select
            value={filters.location}
            onChange={(e) => onChange({ ...filters, location: e.target.value })}
            aria-label="Filter by rental hub"
            className="w-full min-h-[44px] bg-obsidian-900 border border-white/10 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="All">All US Rental Hubs</option>
            {RENTAL_LOCATIONS.map((hub) => (
              <option key={hub.id} value={hub.city}>
                {hub.city} ({hub.airportCode})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-3">
          <span className="text-[11px] font-mono text-zinc-400 whitespace-nowrap">
            <strong className="text-emerald-400 font-bold">{totalCount}</strong>{' '}
            {totalCount === 1 ? 'VEHICLE' : 'VEHICLES'}
          </span>
          <select
            value={filters.sortBy}
            onChange={(e) =>
              onChange({
                ...filters,
                sortBy: e.target.value as FilterState['sortBy'],
              })
            }
            aria-label="Sort vehicles"
            className="min-h-[44px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="recommended">Recommended</option>
            <option value="price-asc">Rate: Low to High</option>
            <option value="price-desc">Rate: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-5 border-b border-white/10">
        {FLEET_CATEGORIES.map((cat) => (
          <button
            type="button"
            key={cat}
            onClick={() => onChange({ ...filters, category: cat })}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              filters.category === cat
                ? 'bg-emerald-500 text-obsidian-950 shadow-md shadow-emerald-950/50'
                : 'bg-obsidian-900 text-zinc-300 hover:bg-obsidian-800 hover:text-white border border-white/5'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Technical Sub-Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-end">
        <div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-mono uppercase text-zinc-400">
              Max Daily Rate
            </span>
            <span className="text-xs font-bold font-mono text-emerald-400">
              ${filters.maxPrice}/day
            </span>
          </div>
          <input
            type="range"
            min="150"
            max="600"
            step="25"
            value={filters.maxPrice}
            onChange={(e) => onChange({ ...filters, maxPrice: Number(e.target.value) })}
            aria-label="Maximum daily rental rate"
            className="w-full accent-emerald-500 bg-obsidian-900 rounded-lg cursor-pointer"
          />
        </div>

        <div>
          <span className="text-[11px] font-mono uppercase text-zinc-400 block mb-2">
            Transmission
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(['ALL', 'AUTOMATIC', 'MANUAL'] as Transmission[]).map((mode) => (
              <button
                type="button"
                key={mode}
                onClick={() => onChange({ ...filters, transmission: mode })}
                className={`min-h-[38px] py-1.5 px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                  filters.transmission === mode
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 bg-obsidian-900 text-zinc-400 hover:text-white'
                }`}
              >
                {mode === 'ALL' ? 'All' : mode === 'AUTOMATIC' ? 'Auto' : 'Manual'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="fleet-fuel-filter"
            className="text-[11px] font-mono uppercase text-zinc-400 block mb-2"
          >
            Powertrain
          </label>
          <select
            id="fleet-fuel-filter"
            value={filters.fuelType}
            onChange={(e) =>
              onChange({
                ...filters,
                fuelType: e.target.value as Exclude<FuelType, never>,
              })
            }
            className="w-full min-h-[38px] bg-obsidian-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">All Powertrains</option>
            <option value="ELECTRIC">Electric (EV)</option>
            <option value="HYBRID">Hybrid</option>
            <option value="PETROL">Twin-Turbo / Petrol</option>
          </select>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="w-full min-h-[38px] py-2 px-4 rounded-xl border border-white/10 hover:border-white/25 bg-obsidian-900 text-zinc-300 hover:text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>
    </div>
  );
};
