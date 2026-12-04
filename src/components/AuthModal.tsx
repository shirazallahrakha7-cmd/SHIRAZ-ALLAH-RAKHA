import { useEffect, useState, type FormEvent } from 'react';
import { X, Shield, Store, Bike, User } from 'lucide-react';
import { api } from '../lib/api';
import type { LocationArea, PublicUser, UserRole } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'signup' | 'admin';
  locations: LocationArea[];
  onClose: () => void;
  onAuthenticated: (token: string, user: PublicUser) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  locations,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'admin'>(initialMode);
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+92 3');
  const [city, setCity] = useState('Karachi');
  const [area, setArea] = useState('Burns Road');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [adminStatus, setAdminStatus] = useState<{
    adminClaimed: boolean;
    envPasscodeConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    api
      .adminStatus()
      .then(setAdminStatus)
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const cities = Array.from(new Set(locations.map((l) => l.city)));
  const areasForCity = locations.filter((l) => l.city === city).map((l) => l.area);

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    const firstArea = locations.find((l) => l.city === nextCity)?.area ?? '';
    setArea(firstArea);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await api.signup({
          email,
          password,
          fullName,
          phone,
          role,
          city,
          area,
        });
        onAuthenticated(res.token, res.user);
        onClose();
      } else if (mode === 'admin' && adminStatus && !adminStatus.adminClaimed && !adminStatus.envPasscodeConfigured) {
        const res = await api.claimAdmin({
          email,
          fullName: fullName || 'GALI KA ZAIQA Owner',
          password,
        });
        onAuthenticated(res.token, res.user);
        onClose();
      } else {
        const res = await api.login({ email, password });
        onAuthenticated(res.token, res.user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoRole: Exclude<UserRole, 'admin'>) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.demoLogin(demoRole);
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  const isFirstRunAdminClaim =
    mode === 'admin' &&
    adminStatus !== null &&
    !adminStatus.adminClaimed &&
    !adminStatus.envPasscodeConfigured;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1E0F09]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-[#FFFBF5] text-[#2A160D] rounded-t-3xl sm:rounded-2xl border border-[#E5D1B8] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#FFFBF5]/95 backdrop-blur-md border-b border-[#E5D1B8]">
          <h2 id="auth-modal-title" className="text-lg font-extrabold tracking-tight">
            {mode === 'signup'
              ? 'Join GALI KA ZAIQA'
              : mode === 'admin'
              ? isFirstRunAdminClaim
                ? 'Claim Owner Access'
                : 'Owner / Admin Sign In'
              : 'Sign In to GALI KA ZAIQA'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A2C1D] hover:bg-[#FAF3E8]"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#FAF3E8] rounded-xl border border-[#E5D1B8]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-[#2A160D] text-[#FFFBF5]'
                  : 'text-[#4A2C1D] hover:text-[#2A160D]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-[#2A160D] text-[#FFFBF5]'
                  : 'text-[#4A2C1D] hover:text-[#2A160D]'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'admin'
                  ? 'bg-[#2A160D] text-[#FFFBF5]'
                  : 'text-[#4A2C1D] hover:text-[#2A160D]'
              }`}
            >
              Admin
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              {error}
            </div>
          )}

          {isFirstRunAdminClaim && (
            <div className="p-3.5 rounded-xl bg-[#FAF3E8] border border-[#E5D1B8] text-xs text-[#4A2C1D] space-y-1">
              <p className="font-semibold text-[#2A160D]">First-Run Admin Setup</p>
              <p>
                No admin password is set yet. Create the first Admin account below (or configure{' '}
                <code className="font-mono">ADMIN_PASSCODE</code> in environment secrets). This
                setup locks immediately after claiming.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-[#4A2C1D] mb-1.5">
                  Account Role
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'customer', label: 'Customer', Icon: User },
                      { id: 'vendor', label: 'Vendor', Icon: Store },
                      { id: 'rider', label: 'Rider', Icon: Bike },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRole(id)}
                      className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        role === id
                          ? 'border-[#EA580C] bg-[#EA580C]/10 text-[#EA580C]'
                          : 'border-[#E5D1B8] bg-white text-[#4A2C1D]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(mode === 'signup' || isFirstRunAdminClaim) && (
              <div>
                <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={isFirstRunAdminClaim ? 'Platform Admin Name' : 'e.g. Hamza Tariq'}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  mode === 'admin' ? 'owner@galikazaiqa.pk' : 'you@example.com'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                {mode === 'admin' && adminStatus?.envPasscodeConfigured
                  ? 'Password or Admin Passcode'
                  : 'Password'}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'admin' ? 6 : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isFirstRunAdminClaim ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                    Pakistani Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                      City
                    </label>
                    <select
                      value={city}
                      onChange={(e) => handleCityChange(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                    >
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                      Area
                    </label>
                    <select
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                    >
                      {areasForCity.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'signup'
                ? `Create ${role.charAt(0).toUpperCase() + role.slice(1)} Account`
                : isFirstRunAdminClaim
                ? 'Claim & Create Admin Account'
                : 'Sign In'}
            </button>
          </form>

          {mode !== 'admin' && (
            <div className="pt-4 border-t border-[#E5D1B8] space-y-2.5">
              <p className="text-xs font-semibold text-[#7A5441]">
                Quick Demo Accounts (Sandbox Demo Only)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('customer')}
                  className="min-h-[44px] px-2 rounded-xl border border-[#E5D1B8] bg-[#FAF3E8] hover:bg-[#F2E5D5] text-xs font-semibold text-[#2A160D] transition-colors"
                >
                  Demo Customer
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('vendor')}
                  className="min-h-[44px] px-2 rounded-xl border border-[#E5D1B8] bg-[#FAF3E8] hover:bg-[#F2E5D5] text-xs font-semibold text-[#2A160D] transition-colors"
                >
                  Demo Vendor
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('rider')}
                  className="min-h-[44px] px-2 rounded-xl border border-[#E5D1B8] bg-[#FAF3E8] hover:bg-[#F2E5D5] text-xs font-semibold text-[#2A160D] transition-colors"
                >
                  Demo Rider
                </button>
              </div>
              <p className="text-[11px] text-[#7A5441] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Admin portal requires dedicated credentials and has no demo bypass.</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
