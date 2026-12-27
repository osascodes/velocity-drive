import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  Mail,
  User as UserIcon,
  Sparkles,
  Eye,
  EyeOff,
  Phone,
  MapPin,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { User, Role } from '../types';
import { api } from '../lib/api';
import { RENTAL_LOCATIONS } from '../data/locations';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: User, token: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('Beverly Hills, CA');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<Role | null>(null);
  const [error, setError] = useState('');

  // Simulated Password Reset State
  const [resetOutbox, setResetOutbox] = useState<{
    recipient: string;
    resetCode: string;
    expiresInMinutes: number;
  } | null>(null);
  const [resetCodeInput, setResetCodeInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setResetSuccessMsg('');
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (mode === 'login') {
        const res = await api.login(email, password);
        if (res.success && res.user && res.token) {
          onAuthSuccess(res.user, res.token);
          onClose();
        } else {
          setError(res.message || 'Invalid email or password.');
        }
      } else if (mode === 'register') {
        if (password.length < 8) {
          setError('Password must be at least 8 characters long.');
          setLoading(false);
          return;
        }
        const res = await api.register({
          name,
          email,
          password,
          phone,
          preferredLocation,
        });
        if (res.success && res.user && res.token) {
          onAuthSuccess(res.user, res.token);
          onClose();
        } else {
          setError(res.message || 'Unable to create account.');
        }
      }
    } catch {
      setError('Authentication server unavailable. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async (demoRole: Role) => {
    setDemoLoading(demoRole);
    setError('');
    try {
      const res = await api.demoLogin(demoRole);
      if (res.success && res.user && res.token) {
        onAuthSuccess(res.user, res.token);
        onClose();
      } else {
        setError(res.message || 'Failed to launch quick-access session.');
      }
    } catch {
      setError('Unable to start quick-access session.');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResetSuccessMsg('');
    try {
      const res = await api.requestPasswordReset(email);
      if (res.success) {
        setResetOutbox(res.simulatedOutbox || null);
        setResetSuccessMsg(
          res.message ||
            'Simulated reset code generated below (external email is disabled).'
        );
      } else {
        setError(res.message || 'Could not process reset request.');
      }
    } catch {
      setError('Failed to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.confirmPasswordReset({
        email,
        resetCode: resetCodeInput,
        newPassword: newPasswordInput,
      });
      if (res.success) {
        setMode('login');
        setPassword('');
        setResetOutbox(null);
        setResetCodeInput('');
        setNewPasswordInput('');
        setResetSuccessMsg(
          'Password updated! Please sign in with your new password.'
        );
      } else {
        setError(res.message || 'Invalid or expired reset code.');
      }
    } catch {
      setError('Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Account authentication"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
      />

      <div className="relative w-full max-w-md bg-obsidian-900 border border-white/15 rounded-3xl p-6 sm:p-8 z-10 shadow-2xl my-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-obsidian-800 text-zinc-300 hover:text-white border border-white/10 flex items-center justify-center transition-colors"
          aria-label="Close authentication modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-1.5 font-extrabold text-xl tracking-wider text-white mb-1">
            <span>VELOCITY</span>
            <span className="text-emerald-400">DRIVE</span>
          </div>
          <p className="text-[11px] text-zinc-400 font-mono uppercase tracking-widest">
            Member &amp; Concierge Access
          </p>
        </div>

        {/* Isolated One-Click Quick Access */}
        <div className="mb-5 p-3.5 rounded-2xl bg-obsidian-850 border border-white/10">
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 mb-2 font-bold flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Instant Role Access
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={demoLoading !== null}
              onClick={() => handleDemoSignIn('CUSTOMER')}
              className="min-h-[42px] py-2 px-3 rounded-xl bg-obsidian-900 hover:bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-xs font-semibold transition-all disabled:opacity-50"
            >
              {demoLoading === 'CUSTOMER' ? 'Signing in...' : 'Continue as Customer'}
            </button>
            <button
              type="button"
              disabled={demoLoading !== null}
              onClick={() => handleDemoSignIn('ADMIN')}
              className="min-h-[42px] py-2 px-3 rounded-xl bg-obsidian-900 hover:bg-amber-400/15 text-amber-300 border border-amber-400/35 text-xs font-semibold transition-all disabled:opacity-50"
            >
              {demoLoading === 'ADMIN' ? 'Signing in...' : 'Continue as Admin'}
            </button>
          </div>
          <p className="text-[10px] text-zinc-400 text-center mt-2 leading-snug">
            Instant sessions automatically assign a unique guest profile isolated from registered member accounts.
          </p>
        </div>

        {mode !== 'forgot' && (
          <div className="flex border-b border-white/10 mb-5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`w-1/2 pb-3 border-b-2 transition-all ${
                mode === 'login'
                  ? 'border-emerald-400 text-emerald-400'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`w-1/2 pb-3 border-b-2 transition-all ${
                mode === 'register'
                  ? 'border-emerald-400 text-emerald-400'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 mb-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {resetSuccessMsg && (
          <div className="p-3 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{resetSuccessMsg}</span>
          </div>
        )}

        {mode === 'forgot' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setResetOutbox(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>

            {!resetOutbox ? (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Enter your registered customer email. Because external email delivery is disabled in this environment, a simulated reset code will appear on screen.
                </p>
                <div>
                  <label className="text-zinc-400 block mb-1 text-xs">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl px-3.5 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold uppercase tracking-wider text-xs"
                >
                  {loading ? 'Generating...' : 'Generate Simulated Reset Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-obsidian-850 border border-emerald-500/30 text-xs space-y-1">
                  <span className="font-mono uppercase text-[10px] text-emerald-400 block">
                    Simulated Email Outbox (No Email Delivered)
                  </span>
                  <div className="text-zinc-200">
                    Reset Code:{' '}
                    <strong className="font-mono text-emerald-300">
                      {resetOutbox.resetCode}
                    </strong>
                  </div>
                  <div className="text-zinc-400 text-[11px]">
                    Valid for {resetOutbox.expiresInMinutes} minutes for{' '}
                    {resetOutbox.recipient}
                  </div>
                </div>

                <div>
                  <label className="text-zinc-400 block mb-1 text-xs">
                    Reset Code
                  </label>
                  <input
                    type="text"
                    required
                    value={resetCodeInput}
                    onChange={(e) => setResetCodeInput(e.target.value)}
                    placeholder="VDR-XXXXXXXX"
                    className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl px-3.5 py-2 text-white text-sm font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-zinc-400 block mb-1 text-xs">
                    New Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl px-3.5 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold uppercase tracking-wider text-xs"
                >
                  {loading ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="text-zinc-400 block mb-1 text-xs">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jordan Mercer"
                      className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 block mb-1 text-xs">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (310) 555-0192"
                        className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl pl-8 pr-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-zinc-400 block mb-1 text-xs">
                      Preferred Hub
                    </label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <select
                        value={preferredLocation}
                        onChange={(e) => setPreferredLocation(e.target.value)}
                        className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl pl-8 pr-2 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                      >
                        {RENTAL_LOCATIONS.map((l) => (
                          <option key={l.id} value={l.city}>
                            {l.city}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-zinc-400 block mb-1 text-xs">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-zinc-400 text-xs">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setMode('forgot')}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'register' ? 'Minimum 8 characters' : '••••••••'
                  }
                  className="w-full min-h-[42px] bg-obsidian-800 border border-white/10 rounded-xl pl-9 pr-10 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-extrabold uppercase tracking-wider text-xs shadow-lg shadow-emerald-950/50 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Customer Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
