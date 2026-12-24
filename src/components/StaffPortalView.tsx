import { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Phone,
  RefreshCw,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type { AuthUser, WorkLogEntry, WorkLogStatus, WorkLogSummary } from '../types/auth';
import { AuthApiError, changeOwnPin, listWorkLogs } from '../lib/authClient';
import { formatPhoneDisplay, isValidPinInput } from '../lib/permissions';
import { formatDisplayDate, formatINR } from '../lib/formatters';

interface StaffPortalViewProps {
  user: AuthUser;
  onLogout: () => void;
  onSessionExpired: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

const EMPTY_SUMMARY: WorkLogSummary = {
  totalEarned: 0,
  totalPaid: 0,
  totalPending: 0,
  entryCount: 0,
  totalUnits: 0,
  thisMonthEarned: 0,
  thisMonthCount: 0,
  byUser: [],
};

function formatUnitLabel(units: number, unitType: string): string {
  const plural = units === 1 ? unitType : `${unitType}s`;
  return `${units} ${plural}`;
}

export function StaffPortalView({
  user,
  onLogout,
  onSessionExpired,
  onToast,
}: StaffPortalViewProps) {
  const [tab, setTab] = useState<'work' | 'password'>('work');
  const [logs, setLogs] = useState<WorkLogEntry[]>([]);
  const [summary, setSummary] = useState<WorkLogSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<WorkLogStatus | ''>('');
  const [monthFilter, setMonthFilter] = useState('');

  // Change Password / PIN form
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [savingPin, setSavingPin] = useState(false);

  const loadMyLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listWorkLogs({
        status: statusFilter,
        month: monthFilter || undefined,
      });
      setLogs(res.logs);
      setSummary(res.summary);
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Could not load your work log.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, monthFilter, onSessionExpired]);

  useEffect(() => {
    void loadMyLogs();
  }, [loadMyLogs]);

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPinInput(currentPin) || !isValidPinInput(newPin)) {
      onToast('Current and new PIN / password must be 4 to 6 digits.', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      onToast('New PIN and Confirm PIN do not match.', 'error');
      return;
    }
    setSavingPin(true);
    try {
      await changeOwnPin({ currentPin, newPin });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      onToast('Your password / PIN has been updated!', 'success');
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      onToast(err instanceof Error ? err.message : 'Could not update password / PIN.', 'error');
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <div
      className="flex min-h-dvh flex-col bg-[#EFE7D8]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 12%, rgba(179,138,86,0.14), transparent 45%), radial-gradient(circle at 2px 2px, rgba(145,112,67,0.09) 1px, transparent 0)',
        backgroundSize: 'auto, 22px 22px',
      }}
    >
      {/* Top Staff Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#C9AE80] bg-[#3D0D0D] px-3.5 py-2.5 text-[#FCF7EE] shadow-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/food-court-logo.png"
            alt="Food Court"
            className="h-9 w-9 shrink-0 rounded-full ring-1 ring-[#D5B988]"
          />
          <div className="min-w-0 leading-tight">
            <h1 className="font-quotation-serif truncate text-[15px] font-bold tracking-wide text-[#FCF7EE] sm:text-base">
              Food Court <span className="font-normal text-[#DFC08A]">Staff Portal</span>
            </h1>
            <p className="truncate text-[10.5px] text-[#DFC08A]/90">
              My Work Log · Total Wages · Password
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-[#DFC08A]/50 bg-white/10 py-1 pl-1.5 pr-2.5 text-[11px] font-bold sm:inline-flex">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DFC08A] text-[#2B0909]">
              <UserCheck className="h-3 w-3" />
            </span>
            <span className="max-w-[110px] truncate">{user.name}</span>
            <span className="rounded-full bg-[#FCF7EE]/15 px-1.5 py-[1px] text-[9.5px] uppercase tracking-wide text-[#F5DFB0]">
              Staff
            </span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9AE80]/45 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#FCF7EE] transition hover:bg-red-900/60"
            title="Sign Out"
          >
            <LogOut className="h-3.5 w-3.5 text-[#DFC08A]" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 p-3.5 sm:p-5">
        {/* Welcome + Total Wages KPI Cards */}
        <section className="rounded-2xl border border-[#C9AE80] bg-[#FCF9F4] p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-quotation-serif text-lg font-bold text-[#3D0D0D]">
                Hello, {user.name}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-[#7A614A]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Phone className="h-3 w-3" />
                  {formatPhoneDisplay(user.phone)}
                </span>
              </p>
            </div>
            <div className="text-right text-[11px] font-semibold text-[#6E5C4B]">
              <div>{summary.entryCount} work entr{summary.entryCount === 1 ? 'y' : 'ies'}</div>
              {summary.totalUnits > 0 && (
                <div className="text-[#8C7055]">Total units: {summary.totalUnits}</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-[#DFCDAE] bg-[#FAF4EA] px-2.5 py-3 sm:p-3.5">
              <div className="flex items-center gap-1 whitespace-nowrap text-[9px] font-bold uppercase tracking-wide text-[#7B5A3A] sm:text-[10.5px] sm:tracking-wider">
                <Wallet className="h-3 w-3 shrink-0 text-[#B38A56]" />
                <span>Total Wages</span>
              </div>
              <div className="mt-1 whitespace-nowrap text-[14px] font-extrabold tabular-nums text-[#3D0D0D] sm:text-[22px]">
                {formatINR(summary.totalEarned)}
              </div>
            </div>

            <div className="rounded-xl border border-[#BFE0CD] bg-[#EEF8F2] px-2.5 py-3 sm:p-3.5">
              <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-[#145D3C] sm:text-[10.5px]">
                <CheckCircle2 className="h-3 w-3" />
                <span>Paid</span>
              </div>
              <div className="mt-1 whitespace-nowrap text-[14px] font-extrabold tabular-nums text-[#145D3C] sm:text-[22px]">
                {formatINR(summary.totalPaid)}
              </div>
            </div>

            <div className="rounded-xl border border-[#E7CBB2] bg-[#FDF3E8] px-2.5 py-3 sm:p-3.5">
              <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-[#8A4E13] sm:text-[10.5px]">
                <Clock className="h-3 w-3" />
                <span>Pending</span>
              </div>
              <div className="mt-1 whitespace-nowrap text-[14px] font-extrabold tabular-nums text-[#8A4E13] sm:text-[22px]">
                {formatINR(summary.totalPending)}
              </div>
            </div>
          </div>
        </section>

        {/* 2-Tab Navigation: Work Log | Change Password */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#D4BD98] bg-[#E8DDCA] p-1">
          <button
            type="button"
            onClick={() => setTab('work')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition sm:text-[13px] ${
              tab === 'work'
                ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
                : 'text-[#4A2E24] hover:bg-white/50'
            }`}
          >
            <Briefcase className="h-4 w-4" />
            <span>My Work Log</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('password')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition sm:text-[13px] ${
              tab === 'password'
                ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
                : 'text-[#4A2E24] hover:bg-white/50'
            }`}
          >
            <KeyRound className="h-4 w-4" />
            <span>Change Password</span>
          </button>
        </div>

        {/* Tab Body */}
        {tab === 'work' ? (
          <section className="space-y-3 rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-3.5 shadow-sm sm:p-5">
            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['', 'All'],
                    ['pending', 'Pending'],
                    ['paid', 'Paid'],
                  ] as Array<[WorkLogStatus | '', string]>
                ).map(([val, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setStatusFilter(val)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      statusFilter === val
                        ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                        : 'border border-[#D4BD98] bg-white text-[#5A4234] hover:bg-[#F3EADF]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="month"
                  aria-label="Filter by month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3D0D0D] focus:border-[#3D0D0D] focus:outline-none"
                />
                {monthFilter && (
                  <button
                    type="button"
                    onClick={() => setMonthFilter('')}
                    className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-semibold text-[#7B5A3A] hover:bg-[#F3EADF]"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadMyLogs()}
                  title="Refresh work log"
                  aria-label="Refresh work log"
                  className="rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#3D0D0D] hover:bg-[#F3EADF]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs font-medium text-[#7B5A3A]">
                <Loader2 className="h-4 w-4 animate-spin text-[#B38A56]" />
                Loading your work log...
              </div>
            ) : error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                {error}
              </div>
            ) : logs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D8C5A5] bg-white/80 px-4 py-10 text-center text-xs text-[#7D6650]">
                <Briefcase className="mx-auto mb-2 h-7 w-7 text-[#C9AE80]" />
                <p className="font-semibold text-[#4A2E24]">No work log entries yet</p>
                <p className="mt-1">
                  Your shifts and wages added by Owner, Admin, or Manager will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EDE4D6] overflow-hidden rounded-xl border border-[#DFCDAE] bg-white">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 text-xs hover:bg-[#FAF6EE]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-ml-text text-[13px] font-bold text-[#221614]">
                          {entry.eventName}
                        </span>
                        {entry.workType && (
                          <span className="rounded-full border border-[#E2D6C5] bg-[#F8F3E8] px-2 py-[1px] text-[10px] font-semibold text-[#5A4234]">
                            {entry.workType}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#6E5C4B]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#3D0D0D]">
                          <CalendarDays className="h-3 w-3 text-[#B38A56]" />
                          {formatDisplayDate(entry.workDate)}
                        </span>
                        <span>
                          {formatUnitLabel(entry.units, entry.unitType)}
                          {entry.rate > 0 ? ` × ${formatINR(entry.rate)}` : ''}
                        </span>
                      </div>

                      {(entry.notes || entry.paymentNote) && (
                        <div className="mt-1 space-y-0.5 text-[11px] text-[#7D6650]">
                          {entry.notes && <p className="font-ml-text">{entry.notes}</p>}
                          {entry.status === 'paid' && entry.paymentNote && (
                            <p className="font-medium text-[#145D3C]">
                              Payment: {entry.paymentNote}
                              {entry.paidAt ? ` · ${formatDisplayDate(entry.paidAt.slice(0, 10))}` : ''}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[15px] font-extrabold tabular-nums text-[#221614]">
                        {formatINR(entry.wageAmount)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-[2px] text-[10px] font-bold uppercase tracking-wide ${
                          entry.status === 'paid'
                            ? 'border border-[#A9D9BF] bg-[#E9F7EF] text-[#145D3C]'
                            : 'border border-[#E9CFA0] bg-[#FEF7E6] text-[#8A5A13]'
                        }`}
                      >
                        {entry.status === 'paid' ? (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        ) : (
                          <Clock className="h-2.5 w-2.5" />
                        )}
                        {entry.status === 'paid' ? 'Paid' : 'Pending'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-4 shadow-sm sm:p-5">
            <form onSubmit={handleChangePin} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#3D0D0D]">
                    <KeyRound className="h-4 w-4 text-[#B38A56]" />
                    Change Password / PIN
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[#7A614A]">
                    Update the 4–6 digit PIN you use to sign in with your mobile number.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPins((s) => !s)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5A3A2E]"
                >
                  {showPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPins ? 'Hide' : 'Show'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="staff-current-pin"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                  >
                    Current PIN
                  </label>
                  <input
                    id="staff-current-pin"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="current-password"
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#D4BD98] bg-white px-3 py-2.5 text-sm font-bold tracking-[0.24em] text-[#2B1B17] focus:border-[#3D0D0D] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="staff-new-pin"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                  >
                    New PIN (4–6 digits)
                  </label>
                  <input
                    id="staff-new-pin"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="new-password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#D4BD98] bg-white px-3 py-2.5 text-sm font-bold tracking-[0.24em] text-[#2B1B17] focus:border-[#3D0D0D] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="staff-confirm-pin"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                  >
                    Confirm New PIN
                  </label>
                  <input
                    id="staff-confirm-pin"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="new-password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#D4BD98] bg-white px-3 py-2.5 text-sm font-bold tracking-[0.24em] text-[#2B1B17] focus:border-[#3D0D0D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE0CE] pt-3">
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9AE80] bg-white px-3.5 py-2 text-xs font-bold text-[#7B241C] hover:bg-[#FDEEEE]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
                <button
                  type="submit"
                  disabled={savingPin}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3D0D0D] px-5 py-2.5 text-xs font-bold text-[#FCF7EE] hover:bg-[#521515] disabled:opacity-60"
                >
                  {savingPin && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Update Password / PIN
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
