import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Phone,
  User as UserIcon,
} from 'lucide-react';
import type { AuthUser } from '../types/auth';
import { AuthApiError, loginWithPin, setupOwnerAccount } from '../lib/authClient';
import { isValidPhoneInput, isValidPinInput } from '../lib/permissions';

interface LoginScreenProps {
  needsSetup: boolean;
  notice?: string | null;
  onAuthenticated: (user: AuthUser) => void;
  onRefreshStatus: () => void;
}

export function LoginScreen({
  needsSetup,
  notice,
  onAuthenticated,
  onRefreshStatus,
}: LoginScreenProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSeconds]);

  const handlePinChange = (raw: string, setter: (v: string) => void) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    setter(digits);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsSetup) {
      if (name.trim().length < 2) {
        setError('Enter the Owner name (at least 2 characters).');
        return;
      }
      if (!isValidPhoneInput(phone)) {
        setError('Enter a valid 10-digit mobile number.');
        return;
      }
      if (!isValidPinInput(pin)) {
        setError('Choose a 4 to 6 digit numeric PIN.');
        return;
      }
      if (pin !== confirmPin) {
        setError('PIN and Confirm PIN do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await setupOwnerAccount({ name: name.trim(), phone: phone.trim(), pin });
        onAuthenticated(res.user);
      } catch (err) {
        if (err instanceof AuthApiError) {
          setError(err.message);
          if (err.status === 403) onRefreshStatus();
        } else {
          setError('Could not create Owner account. Please try again.');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!isValidPhoneInput(phone)) {
      setError('Enter your registered 10-digit mobile number.');
      return;
    }
    if (!isValidPinInput(pin)) {
      setError('Enter your 4 to 6 digit PIN.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginWithPin({ phone: phone.trim(), pin });
      onAuthenticated(res.user);
    } catch (err) {
      if (err instanceof AuthApiError) {
        setError(err.message);
        if (err.status === 429 && err.retryAfterSeconds) {
          setLockSeconds(err.retryAfterSeconds);
        }
        if (err.status === 401) {
          setPin('');
        }
      } else {
        setError('Could not sign in. Please check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formatLockTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
  };

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center bg-[#EFE7D8] p-3 sm:p-5"
      style={{
        backgroundImage:
          'radial-gradient(circle at 20% 15%, rgba(179,138,86,0.16), transparent 45%), radial-gradient(circle at 80% 85%, rgba(61,13,13,0.1), transparent 45%), radial-gradient(circle at 2px 2px, rgba(145,112,67,0.1) 1px, transparent 0)',
        backgroundSize: 'auto, auto, 22px 22px',
      }}
    >
      <div className="w-full max-w-[430px] overflow-hidden rounded-3xl border border-[#B38A56] bg-[#FCF9F4] shadow-[0_24px_70px_-20px_rgba(45,10,10,0.45)]">
        {/* Top Maroon Brand Banner */}
        <div className="quotation-maroon-bar relative px-5 pt-4 pb-3.5 text-center text-[#FCF7EE]">
          <div className="pointer-events-none absolute inset-2 rounded-2xl border border-[#DFC08A]/25" />
          <img
            src="/food-court-logo.png"
            alt="Food Court"
            className="mx-auto h-12 w-12 rounded-full ring-2 ring-[#DFC08A] shadow-lg"
          />
          <h1 className="font-quotation-cinzel mt-2 text-lg font-bold tracking-wider text-[#FCF7EE]">
            Food Court
          </h1>
          <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#DFC08A]">
            Catering &amp; Event Planners
          </p>

          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#DFC08A]/40 bg-white/10 px-3 py-0.5 text-[10.5px] font-semibold text-[#F8E7C3]">
            {needsSetup ? (
              <>
                <Crown className="h-3.5 w-3.5 text-[#DFC08A]" />
                <span>First-Time Owner Setup</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-[#DFC08A]" />
                <span>Team Login · Phone &amp; PIN</span>
              </>
            )}
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-3 px-5 py-4">
          {notice && !error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#D4BD98] bg-[#F6EEE0] px-3 py-2.5 text-xs font-medium text-[#5A3A2E]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B38A56]" />
              <span>{notice}</span>
            </div>
          )}

          {needsSetup && (
            <div className="rounded-xl border border-[#DFCDAE] bg-[#F7EFE1] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#4A2E24]">
              Welcome! No accounts exist yet. Create the <strong>Owner</strong> account first — then
              you can add <strong>Admin</strong>, <strong>Manager</strong>, and{' '}
              <strong>Staff</strong> logins from inside the app.
            </div>
          )}

          {needsSetup && (
            <div>
              <label
                htmlFor="fc-setup-name"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
              >
                Owner Name
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#9A7C5C]" />
                <input
                  id="fc-setup-name"
                  type="text"
                  autoComplete="name"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-[#D4BD98] bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-[#2B1B17] placeholder:text-[#A38E76] focus:border-[#3D0D0D] focus:outline-none focus:ring-2 focus:ring-[#B38A56]/30"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="fc-login-phone"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
            >
              Mobile Number
            </label>
            <div className="flex overflow-hidden rounded-xl border border-[#D4BD98] bg-white focus-within:border-[#3D0D0D] focus-within:ring-2 focus-within:ring-[#B38A56]/30">
              <span className="inline-flex items-center gap-1 border-r border-[#E8DBC5] bg-[#F6EFE2] px-3 text-xs font-bold text-[#5A3A2E]">
                <Phone className="h-3.5 w-3.5 text-[#9A7C5C]" />
                +91
              </span>
              <input
                id="fc-login-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                autoFocus={!needsSetup}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
                placeholder="98765 43210"
                className="w-full bg-white px-3 py-2.5 text-sm font-semibold tracking-wide text-[#2B1B17] placeholder:font-normal placeholder:text-[#A38E76] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="fc-login-pin"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
            >
              {needsSetup ? 'Create 4–6 Digit PIN' : '4–6 Digit PIN'}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#9A7C5C]" />
              <input
                id="fc-login-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={pin}
                onChange={(e) => handlePinChange(e.target.value, setPin)}
                placeholder="••••"
                className={`w-full rounded-xl border border-[#D4BD98] bg-white py-2.5 pl-10 pr-11 text-base font-bold text-[#2B1B17] placeholder:text-[#A38E76] focus:border-[#3D0D0D] focus:outline-none focus:ring-2 focus:ring-[#B38A56]/30 ${
                  showPin ? 'tracking-[0.28em]' : 'tracking-[0.38em]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPin((s) => !s)}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#7B5A3A] hover:bg-[#F3EADF] hover:text-[#3D0D0D]"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {/* Visual PIN length dots */}
            <div className="mt-2 flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-2 rounded-full transition ${
                      idx < pin.length
                        ? 'scale-110 bg-[#3D0D0D]'
                        : idx < 4
                          ? 'bg-[#D8C5A5]'
                          : 'border border-[#D8C5A5] bg-transparent'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[10.5px] font-medium text-[#8C7055]">
                {pin.length}/6 digits
              </span>
            </div>
          </div>

          {needsSetup && (
            <div>
              <label
                htmlFor="fc-setup-confirm-pin"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
              >
                Confirm PIN
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#9A7C5C]" />
                <input
                  id="fc-setup-confirm-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="new-password"
                  value={confirmPin}
                  onChange={(e) => handlePinChange(e.target.value, setConfirmPin)}
                  placeholder="••••"
                  className={`w-full rounded-xl border border-[#D4BD98] bg-white py-2.5 pl-10 pr-3 text-base font-bold text-[#2B1B17] placeholder:text-[#A38E76] focus:border-[#3D0D0D] focus:outline-none focus:ring-2 focus:ring-[#B38A56]/30 ${
                    showPin ? 'tracking-[0.28em]' : 'tracking-[0.38em]'
                  }`}
                />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span>
                {error}
                {lockSeconds > 0 && (
                  <strong className="ml-1 tabular-nums">({formatLockTime(lockSeconds)})</strong>
                )}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || lockSeconds > 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3D0D0D] py-3 text-sm font-bold tracking-wide text-[#FCF7EE] shadow-md transition hover:bg-[#521515] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#DFC08A]" />
                <span>{needsSetup ? 'Creating Owner Account...' : 'Signing In...'}</span>
              </>
            ) : needsSetup ? (
              <>
                <Crown className="h-4 w-4 text-[#DFC08A]" />
                <span>Create Owner Account</span>
              </>
            ) : lockSeconds > 0 ? (
              <span className="tabular-nums">Locked · Wait {formatLockTime(lockSeconds)}</span>
            ) : (
              <span>Sign In</span>
            )}
          </button>

          {!needsSetup && (
            <p className="text-center text-[11px] text-[#7D6650]">
              Forgot your PIN? Ask your <strong>Owner</strong> or <strong>Admin</strong> to reset it.
            </p>
          )}
        </form>
      </div>

      <p className="mt-4 text-center text-[10.5px] font-medium text-[#7D6650]">
        Secured with encrypted PIN verification &amp; protected sessions
      </p>
    </div>
  );
}
