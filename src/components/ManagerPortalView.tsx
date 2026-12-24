import { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Palette,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  StaffOption,
  StaffWageBreakdown,
} from '../types/auth';
import {
  AuthApiError,
  changeOwnPin,
  listStaffOptions,
  listWorkLogs,
} from '../lib/authClient';
import { formatPhoneDisplay, isValidPinInput } from '../lib/permissions';
import { buildEmptyQuotation, formatINR } from '../lib/formatters';
import { WorkLogManagerModal } from './WorkLogManagerModal';
import { MenuCardStudio } from './MenuCardStudio';
import { EventsPageView } from './EventsPageView';

const STANDALONE_MENU_QUOTATION = buildEmptyQuotation('', []);

interface ManagerPortalViewProps {
  user: AuthUser;
  onLogout: () => void;
  onSessionExpired: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function ManagerPortalView({
  user,
  onLogout,
  onSessionExpired,
  onToast,
}: ManagerPortalViewProps) {
  const [tab, setTab] = useState<'events' | 'logs' | 'staff' | 'menu' | 'password'>('events');
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [wageMap, setWageMap] = useState<Record<string, StaffWageBreakdown>>({});
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Change Password / PIN form
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [savingPin, setSavingPin] = useState(false);

  const loadStaffDirectory = useCallback(async () => {
    setLoadingStaff(true);
    setStaffError(null);
    try {
      const [staffRes, logsRes] = await Promise.all([
        listStaffOptions(),
        listWorkLogs(),
      ]);
      setStaffList(staffRes.staff);
      const map: Record<string, StaffWageBreakdown> = {};
      for (const item of logsRes.summary.byUser) {
        map[item.userId] = item;
      }
      setWageMap(map);
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setStaffError(err instanceof Error ? err.message : 'Could not load staff list.');
    } finally {
      setLoadingStaff(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    if (tab === 'staff') {
      void loadStaffDirectory();
    }
  }, [tab, loadStaffDirectory]);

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

  const filteredStaff = staffList.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || s.phone.includes(q);
  });

  return (
    <div
      className="flex h-dvh flex-col overflow-hidden bg-[#F7F1E6]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 20% 10%, rgba(179,138,86,0.1), transparent 45%), radial-gradient(circle at 2px 2px, rgba(145,112,67,0.08) 1px, transparent 0)',
        backgroundSize: 'auto, 22px 22px',
      }}
    >
      {/* Top Manager Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#C9AE80] bg-[#3D0D0D] px-3.5 py-2.5 text-[#FCF7EE] shadow-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/food-court-logo.png"
            alt="Food Court"
            className="h-9 w-9 shrink-0 rounded-full ring-1 ring-[#D5B988]"
          />
          <div className="min-w-0 leading-tight">
            <h1 className="font-quotation-serif truncate text-[15px] font-bold tracking-wide text-[#FCF7EE] sm:text-base">
              Food Court <span className="font-normal text-[#DFC08A]">Manager Portal</span>
            </h1>
            <p className="truncate text-[10.5px] text-[#DFC08A]/90">
              Events · Work Logs · Staff · Menu Cards
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-[#DFC08A]/50 bg-white/10 py-1 pl-1.5 pr-2.5 text-[11px] font-bold sm:inline-flex">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DFC08A] text-[#2B0909]">
              <UserCog className="h-3 w-3" />
            </span>
            <span className="max-w-[110px] truncate">{user.name}</span>
            <span className="rounded-full bg-[#FCF7EE]/15 px-1.5 py-[1px] text-[9.5px] uppercase tracking-wide text-[#F5DFB0]">
              Manager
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

      {/* 5-Tab Navigation: Events | Work Logs | Staff List | Menu Cards | Password */}
      <div className="grid shrink-0 grid-cols-5 gap-1 border-b border-[#D4BD98] bg-[#E8DDCA] p-1.5 sm:px-5">
        <button
          type="button"
          onClick={() => setTab('events')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition-colors duration-100 sm:gap-1.5 sm:text-[13px] ${
            tab === 'events'
              ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
              : 'text-[#4A2E24] hover:bg-white/60'
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="truncate">Events</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('logs')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition-colors duration-100 sm:gap-1.5 sm:text-[13px] ${
            tab === 'logs'
              ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
              : 'text-[#4A2E24] hover:bg-white/60'
          }`}
        >
          <Briefcase className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="truncate">Logs</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('staff')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition-colors duration-100 sm:gap-1.5 sm:text-[13px] ${
            tab === 'staff'
              ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
              : 'text-[#4A2E24] hover:bg-white/60'
          }`}
        >
          <Users className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="truncate">Staff</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('menu')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition-colors duration-100 sm:gap-1.5 sm:text-[13px] ${
            tab === 'menu'
              ? 'bg-[#B38A56] text-[#270A0A] shadow-sm'
              : 'text-[#4A2E24] hover:bg-white/60'
          }`}
        >
          <Palette className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="truncate">Menu</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('password')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition-colors duration-100 sm:gap-1.5 sm:text-[13px] ${
            tab === 'password'
              ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
              : 'text-[#4A2E24] hover:bg-white/60'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="truncate">PIN</span>
        </button>
      </div>

      {/* Active Tab Body */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {tab === 'events' ? (
          <EventsPageView
            currentUser={user}
            onSessionExpired={onSessionExpired}
            onToast={onToast}
            onSwitchToAllLogs={() => setTab('logs')}
          />
        ) : tab === 'logs' ? (
          <WorkLogManagerModal
            open
            variant="page"
            hideBackButton
            currentUser={user}
            eventSuggestions={[]}
            onSessionExpired={onSessionExpired}
            onToast={onToast}
            onClose={() => {}}
          />
        ) : tab === 'menu' ? (
          <MenuCardStudio
            standalone
            quotation={STANDALONE_MENU_QUOTATION}
            eventTitle=""
            onToast={onToast}
            onClose={() => setTab('logs')}
          />
        ) : tab === 'staff' ? (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
            <div className="mx-auto max-w-4xl space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-3.5 shadow-sm">
                <div>
                  <h2 className="font-quotation-serif text-lg font-bold text-[#3D0D0D]">
                    Staff Directory
                  </h2>
                  <p className="text-[11.5px] text-[#7A614A]">
                    {staffList.filter((s) => s.active).length} active staff · View details &amp; add work logs
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7055]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search staff..."
                      className="w-40 rounded-lg border border-[#D4BD98] bg-white py-1.5 pl-8 pr-7 text-xs focus:border-[#3D0D0D] focus:outline-none sm:w-52"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-2 -translate-y-1/2 text-[#8C7055]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadStaffDirectory()}
                    aria-label="Refresh staff list"
                    className="rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#3D0D0D] hover:bg-[#F3EADF]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingStaff ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {loadingStaff ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#DFCDAE] bg-white py-12 text-xs font-medium text-[#7B5A3A]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#B38A56]" />
                  Loading staff list...
                </div>
              ) : staffError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                  {staffError}
                </div>
              ) : filteredStaff.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D8C5A5] bg-white/80 px-4 py-10 text-center text-xs text-[#7D6650]">
                  No staff members found. Ask the Owner or Admin to add Staff accounts.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredStaff.map((s) => {
                    const stats = wageMap[s.id];
                    return (
                      <div
                        key={s.id}
                        className={`rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-4 shadow-sm ${
                          s.active ? '' : 'opacity-70'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2C4A6E] text-xs font-bold text-[#FCF7EE]">
                            {getInitials(s.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-[14px] font-bold text-[#221614]">
                                {s.name}
                              </span>
                              <span className="rounded-full border border-[#B3CBE4] bg-[#EBF2F9] px-2 py-[1px] text-[10px] font-bold text-[#1F3A5C]">
                                Staff
                              </span>
                              {!s.active && (
                                <span className="rounded-full bg-red-100 px-2 py-[1px] text-[9.5px] font-bold text-red-800">
                                  Disabled
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-[#6E5C4B]">
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Phone className="h-3 w-3 text-[#B38A56]" />
                                {formatPhoneDisplay(s.phone)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-[#EAE0CE] bg-white p-2.5 text-center text-[10.5px]">
                          <div>
                            <div className="font-bold uppercase tracking-wide text-[#7B5A3A]">
                              Shifts
                            </div>
                            <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#221614]">
                              {stats?.entryCount || 0}
                            </div>
                          </div>
                          <div>
                            <div className="font-bold uppercase tracking-wide text-[#145D3C]">
                              Total
                            </div>
                            <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#145D3C]">
                              {formatINR(stats?.totalEarned || 0)}
                            </div>
                          </div>
                          <div>
                            <div className="font-bold uppercase tracking-wide text-[#8A4E13]">
                              Pending
                            </div>
                            <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#8A4E13]">
                              {formatINR(stats?.totalPending || 0)}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setTab('logs')}
                          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E7A50] py-2 text-xs font-bold text-white transition hover:bg-[#176340]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Work Log</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
            <div className="mx-auto max-w-2xl rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-4 shadow-sm sm:p-5">
              <form onSubmit={handleChangePin} className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#3D0D0D]">
                      <KeyRound className="h-4 w-4 text-[#B38A56]" />
                      Change Password / PIN
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-[#7A614A]">
                      Update the 4–6 digit PIN you use to sign in as Manager.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPins((s) => !s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5A3A2E]"
                  >
                    {showPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showPins ? 'Hide' : 'Show'}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="mgr-current-pin"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                    >
                      Current PIN
                    </label>
                    <input
                      id="mgr-current-pin"
                      type={showPins ? 'text' : 'password'}
                      inputMode="numeric"
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••"
                      className="w-full rounded-xl border border-[#D4BD98] bg-white px-3 py-2.5 text-sm font-bold tracking-[0.24em] focus:border-[#3D0D0D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mgr-new-pin"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                    >
                      New PIN (4–6 digits)
                    </label>
                    <input
                      id="mgr-new-pin"
                      type={showPins ? 'text' : 'password'}
                      inputMode="numeric"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••"
                      className="w-full rounded-xl border border-[#D4BD98] bg-white px-3 py-2.5 text-sm font-bold tracking-[0.24em] focus:border-[#3D0D0D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mgr-confirm-pin"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                    >
                      Confirm New PIN
                    </label>
                    <input
                      id="mgr-confirm-pin"
                      type={showPins ? 'text' : 'password'}
                      inputMode="numeric"
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••"
                      className="w-full rounded-xl border border-[#D4BD98] bg-white px-3 py-2.5 text-sm font-bold tracking-[0.24em] focus:border-[#3D0D0D] focus:outline-none"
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
