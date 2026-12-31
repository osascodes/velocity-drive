import React, { useState, useRef, useEffect } from 'react';
import {
  Shield,
  User as UserIcon,
  Calendar,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Bell,
  RotateCcw,
  Compass,
  CarFront,
} from 'lucide-react';
import { User } from '../types';

export type ActiveView = 'home' | 'my-bookings' | 'admin-dashboard';

interface NavbarProps {
  currentUser: User | null;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  unreadNotifications: number;
  onOpenAuth: () => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onResetDemo: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  activeView,
  setActiveView,
  unreadNotifications,
  onOpenAuth,
  onOpenNotifications,
  onOpenProfile,
  onResetDemo,
  onLogout,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navigateToSection = (sectionId: string) => {
    setActiveView('home');
    setIsMobileMenuOpen(false);
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-obsidian-950/85 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex flex-nowrap items-center justify-between gap-4 lg:gap-8">
        {/* Brand Emblem & Wordmark */}
        <button
          type="button"
          onClick={() => {
            setActiveView('home');
            setIsMobileMenuOpen(false);
          }}
          className="flex items-center gap-3 group text-left shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl p-1"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-center shadow-lg shadow-emerald-950/50 group-hover:border-emerald-400 transition-colors shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 text-emerald-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 16L9 6h6l5 10" />
              <path d="M7 13h10" />
              <path d="M12 6v12" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-sm sm:text-lg tracking-wider text-white">
                VELOCITY
              </span>
              <span className="font-extrabold text-sm sm:text-lg tracking-wider text-emerald-400">
                DRIVE
              </span>
            </div>
            <span className="text-[9px] sm:text-[10px] font-mono tracking-[0.2em] text-zinc-400 uppercase block -mt-0.5 whitespace-nowrap">
              Exotic &amp; Electric Fleet
            </span>
          </div>
        </button>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-4 lg:gap-8 text-sm font-medium shrink-0">
          <button
            type="button"
            onClick={() => navigateToSection('fleet-catalog')}
            className={`whitespace-nowrap transition-colors hover:text-emerald-400 ${
              activeView === 'home' ? 'text-emerald-400 font-semibold' : 'text-zinc-300'
            }`}
          >
            Fleet Collection
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('how-it-works')}
            className="whitespace-nowrap text-zinc-300 hover:text-emerald-400 transition-colors"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('why-us')}
            className="whitespace-nowrap text-zinc-300 hover:text-emerald-400 transition-colors"
          >
            Standards
          </button>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {!currentUser ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden md:flex min-h-[40px] px-4 sm:px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-950/50 transition-all active:scale-95 items-center gap-2"
            >
              <UserIcon className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          ) : (
            <div className="relative hidden md:block" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-white/20 rounded-xl px-2.5 sm:px-3 min-h-[40px] transition-all"
              >
                <span className="relative shrink-0">
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs ${
                      currentUser.role === 'ADMIN'
                        ? 'bg-amber-400/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-400'
                    }`}
                  >
                    {currentUser.name.charAt(0).toUpperCase()}
                  </span>
                  {currentUser.isDemo && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-obsidian-950" />
                  )}
                </span>
                <span className="text-left max-w-[160px]">
                  <span className="text-xs font-semibold text-white block truncate">
                    {currentUser.name}
                  </span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                    isUserMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isUserMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-obsidian-900 border border-white/15 p-2 shadow-2xl shadow-black z-50"
                >
                  <div className="px-3 py-2.5 border-b border-white/10 mb-1">
                    <div className="text-xs font-bold text-white truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {currentUser.email}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          currentUser.role === 'ADMIN'
                            ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {currentUser.role === 'ADMIN' ? 'Administrator' : 'Customer'}
                      </span>
                      {currentUser.isDemo && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          Private Session
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveView('my-bookings');
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs text-zinc-200 hover:bg-white/5 transition-colors"
                  >
                    <Calendar className="w-4 h-4 text-emerald-400" />
                    <span>My Account</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenNotifications();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs text-zinc-200 hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Bell className="w-4 h-4 text-emerald-400" />
                      <span>Notifications</span>
                    </span>
                    {unreadNotifications > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-obsidian-950 text-[10px] font-bold flex items-center justify-center">
                        {unreadNotifications > 9 ? '9+' : unreadNotifications}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenProfile();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs text-zinc-200 hover:bg-white/5 transition-colors"
                  >
                    <UserIcon className="w-4 h-4 text-emerald-400" />
                    <span>Profile &amp; Settings</span>
                  </button>

                  {currentUser.role === 'ADMIN' && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveView('admin-dashboard');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs text-amber-300 hover:bg-amber-400/10 transition-colors"
                    >
                      <Shield className="w-4 h-4" />
                      <span>Admin Command</span>
                    </button>
                  )}

                  {currentUser.isDemo && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onResetDemo();
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs text-zinc-300 hover:bg-white/5 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4 text-emerald-400" />
                      <span>Reset Session Data</span>
                    </button>
                  )}

                  <div className="h-px bg-white/10 my-1" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onLogout();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-white/[0.04] text-zinc-200 border border-white/10"
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5 text-emerald-400" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-obsidian-950/98 backdrop-blur-2xl px-4 py-5 space-y-3">
          <button
            type="button"
            onClick={() => navigateToSection('fleet-catalog')}
            className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20"
          >
            <CarFront className="w-4 h-4" />
            <span>Fleet Collection</span>
          </button>

          <button
            type="button"
            onClick={() => navigateToSection('how-it-works')}
            className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-zinc-200 hover:bg-white/5"
          >
            <Compass className="w-4 h-4 text-emerald-400" />
            <span>How It Works</span>
          </button>

          <button
            type="button"
            onClick={() => navigateToSection('why-us')}
            className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-zinc-200 hover:bg-white/5"
          >
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Standards</span>
          </button>

          <div className="pt-3 border-t border-white/10 space-y-2">
            {currentUser ? (
              <>
                <div className="px-3.5 py-2.5">
                  <div className="text-sm font-bold text-white truncate">{currentUser.name}</div>
                  <div className="text-[11px] text-zinc-400 truncate">{currentUser.email}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        currentUser.role === 'ADMIN'
                          ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {currentUser.role === 'ADMIN' ? 'Administrator' : 'Customer'}
                    </span>
                    {currentUser.isDemo && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Private Session
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('my-bookings');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-zinc-200 hover:bg-white/5"
                >
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>My Account</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenNotifications();
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-zinc-200 hover:bg-white/5"
                >
                  <span className="flex items-center gap-3">
                    <Bell className="w-4 h-4 text-emerald-400" />
                    <span>Notifications</span>
                  </span>
                  {unreadNotifications > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-obsidian-950 text-xs font-bold">
                      {unreadNotifications}
                    </span>
                  )}
                </button>

                {currentUser.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('admin-dashboard');
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-amber-300 bg-amber-400/10 border border-amber-400/20"
                  >
                    <Shield className="w-4 h-4" />
                    <span>Admin Command</span>
                  </button>
                )}

                {currentUser.isDemo && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemo();
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] py-2.5 rounded-xl border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Session Data</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onOpenAuth();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full min-h-[44px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <UserIcon className="w-4 h-4" />
                <span>Sign In / Create Account</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
