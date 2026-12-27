import React from 'react';
import { Phone, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { RENTAL_LOCATIONS } from '../data/locations';

interface FooterProps {
  onSelectCategory?: (category: string) => void;
  onSelectLocation?: (city: string) => void;
}

export const Footer: React.FC<FooterProps> = ({
  onSelectCategory,
  onSelectLocation,
}) => {
  const scrollToFleet = () => {
    const el = document.getElementById('fleet-catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="bg-obsidian-950 border-t border-white/10 pt-16 pb-12 text-zinc-400 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-bold">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M4 16L9 6h6l5 10" />
                  <path d="M7 13h10" />
                </svg>
              </div>
              <span className="text-base font-extrabold tracking-wider text-white">
                VELOCITY <span className="text-emerald-400">DRIVE</span>
              </span>
            </div>
            <p className="text-zinc-400 leading-relaxed mb-4">
              Curated exotic, grand touring, and electric vehicle rentals across premier US metropolitan hubs.
            </p>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>US Luxury &amp; Electric Rentals</span>
            </div>
          </div>

          {/* Categories */}
          <div>
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-white font-bold mb-4">
              Fleet Categories
            </h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Sports & Supercars', cat: 'Sports' },
                { label: 'Flagship Luxury', cat: 'Luxury' },
                { label: 'Performance Electric', cat: 'Electric' },
                { label: 'Executive SUVs', cat: 'SUV' },
                { label: 'Luxury Sedans', cat: 'Sedan' },
              ].map((item) => (
                <li key={item.cat}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory?.(item.cat);
                      scrollToFleet();
                    }}
                    className="hover:text-emerald-400 transition-colors text-left"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* US Locations */}
          <div>
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-white font-bold mb-4">
              US Rental Hubs
            </h4>
            <ul className="space-y-2">
              {RENTAL_LOCATIONS.slice(0, 6).map((loc) => (
                <li key={loc.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectLocation?.(loc.city);
                      scrollToFleet();
                    }}
                    className="flex items-center gap-1.5 hover:text-emerald-400 transition-colors text-left"
                  >
                    <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>
                      {loc.city} ({loc.airportCode})
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Concierge */}
          <div>
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-white font-bold mb-4">
              24/7 US Concierge
            </h4>
            <ul className="space-y-2.5">
              <li className="flex items-center gap-2 text-zinc-200">
                <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>+1 (800) 555-8356</span>
              </li>
              <li className="flex items-center gap-2 text-zinc-200">
                <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>concierge@velocitydrive.com</span>
              </li>
              <li className="pt-2 text-zinc-500 leading-relaxed">
                Simulated payments and confirmation notices are used on this platform. No real charges are processed.
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-zinc-500 font-mono">
          <span>© {new Date().getFullYear()} Velocity Drive. All rights reserved.</span>
          <span>USD ($) · Miles (mi) · US Hubs</span>
        </div>
      </div>
    </footer>
  );
};
