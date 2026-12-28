import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  EVENT_STATUS_META,
  ROLE_META,
  type AuthUser,
  type OperationalEvent,
  type StaffWageBreakdown,
  type WorkLogEntry,
} from '../types/auth';
import {
  AuthApiError,
  changeOwnPin,
  listEvents,
  listTeamUsers,
  listWorkLogs,
  markStaffWagesPaid,
  updateWorkLog,
} from '../lib/authClient';
import { formatPhoneDisplay, isValidPinInput } from '../lib/permissions';
import { formatDisplayDate, formatINR } from '../lib/formatters';
import { parseOutsideStaffText, sumOutsideStaffWages } from '../lib/outsideStaff';
import { EventsPageView } from './EventsPageView';
import { WorkLogManagerModal } from './WorkLogManagerModal';
import { UserManagementModal } from './UserManagementModal';

type AdminTab = 'dashboard' | 'events' | 'logs' | 'staff' | 'password';
type StaffFilter = 'all' | 'pending' | 'settled' | 'disabled';

interface AdminPortalViewProps {
  user: AuthUser;
  onCurrentUserUpdated: (user: AuthUser) => void;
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

function formatShortLogin(iso: string | null): string {
  if (!iso) return 'Never signed in';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function AdminPortalView({
  user,
  onCurrentUserUpdated,
  onLogout,
  onSessionExpired,
  onToast,
}: AdminPortalViewProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [openAddOnStaffTab, setOpenAddOnStaffTab] = useState(false);

  const [teamUsers, setTeamUsers] = useState<AuthUser[]>([]);
  const [logs, setLogs] = useState<WorkLogEntry[]>([]);
  const [events, setEvents] = useState<OperationalEvent[]>([]);
  const [byUserMap, setByUserMap] = useState<Record<string, StaffWageBreakdown>>({});
  const [summaryTotals, setSummaryTotals] = useState({
    totalEarned: 0,
    totalPaid: 0,
    totalPending: 0,
    entryCount: 0,
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [staffFilter, setStaffFilter] = useState<StaffFilter>('all');
  const [search, setSearch] = useState('');
  const [confirmPayUserId, setConfirmPayUserId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Change Password / PIN form
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [savingPin, setSavingPin] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [usersRes, logsRes, eventsRes] = await Promise.all([
        listTeamUsers(),
        listWorkLogs(),
        listEvents(),
      ]);
      setTeamUsers(usersRes.users);
      setLogs(logsRes.logs);
      setEvents(eventsRes.events);
      setSummaryTotals({
        totalEarned: logsRes.summary.totalEarned,
        totalPaid: logsRes.summary.totalPaid,
        totalPending: logsRes.summary.totalPending,
        entryCount: logsRes.summary.entryCount,
      });
      const map: Record<string, StaffWageBreakdown> = {};
      for (const item of logsRes.summary.byUser) {
        map[item.userId] = item;
      }
      setByUserMap(map);
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setLoadError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    if (tab === 'dashboard') {
      void loadDashboard();
    }
  }, [tab, loadDashboard]);

  // Show Staff & Manager members (Admin manages both roles)
  const managedMembers = useMemo(
    () => teamUsers.filter((u) => u.role === 'staff' || u.role === 'manager'),
    [teamUsers]
  );

  const pendingMemberCount = useMemo(
    () => managedMembers.filter((u) => (byUserMap[u.id]?.totalPending || 0) > 0).length,
    [managedMembers, byUserMap]
  );

  const activeMemberCount = useMemo(
    () => managedMembers.filter((u) => u.active).length,
    [managedMembers]
  );

  const lastWorkDateByUser = useMemo(() => {
    const map: Record<string, string> = {};
    for (const l of logs) {
      if (!map[l.userId] || l.workDate > map[l.userId]) {
        map[l.userId] = l.workDate;
      }
    }
    return map;
  }, [logs]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...managedMembers]
      .filter((u) => {
        const pending = byUserMap[u.id]?.totalPending || 0;
        if (staffFilter === 'pending' && pending <= 0) return false;
        if (staffFilter === 'settled' && pending > 0) return false;
        if (staffFilter === 'disabled' && u.active) return false;
        if (!q) return true;
        return u.name.toLowerCase().includes(q) || u.phone.includes(q);
      })
      .sort((a, b) => {
        const pendA = byUserMap[a.id]?.totalPending || 0;
        const pendB = byUserMap[b.id]?.totalPending || 0;
        if (pendB !== pendA) return pendB - pendA; // Highest pending due first
        return a.name.localeCompare(b.name);
      });
  }, [managedMembers, byUserMap, staffFilter, search]);

  const pendingLogs = useMemo(
    () => logs.filter((l) => l.status === 'pending').slice(0, 10),
    [logs]
  );

  const upcomingEvents = useMemo(
    () =>
      events.filter((ev) => ev.status === 'upcoming' || ev.status === 'ongoing').slice(0, 6),
    [events]
  );

  const totalOutsideCount = useMemo(
    () =>
      events.reduce(
        (sum, ev) =>
          sum +
          (ev.status === 'upcoming' || ev.status === 'ongoing'
            ? parseOutsideStaffText(ev.outsideStaffText || '').length
            : 0),
        0
      ),
    [events]
  );

  const handlePayAllForUser = async (member: AuthUser, pendingAmount: number) => {
    setBusyId(`pay-all-${member.id}`);
    try {
      const res = await markStaffWagesPaid({ userId: member.id, paymentNote: 'Settled' });
      setConfirmPayUserId(null);
      onToast(
        `Paid ${formatINR(pendingAmount)} (${res.updated} entr${res.updated === 1 ? 'y' : 'ies'}) to ${member.name}`,
        'success'
      );
      await loadDashboard();
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      onToast(err instanceof Error ? err.message : 'Could not settle pending wages.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkSinglePaid = async (entry: WorkLogEntry) => {
    setBusyId(`log-${entry.id}`);
    try {
      await updateWorkLog(entry.id, { status: 'paid', paymentNote: 'Paid' });
      onToast(`Marked ${formatINR(entry.wageAmount)} paid for ${entry.userName}`, 'success');
      await loadDashboard();
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      onToast(err instanceof Error ? err.message : 'Could not mark entry paid.', 'error');
    } finally {
      setBusyId(null);
    }
  };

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

  const jumpToAddStaff = () => {
    setOpenAddOnStaffTab(true);
    setTab('staff');
  };

  return (
    <div
      className="flex h-dvh flex-col overflow-hidden bg-[#F7F1E6]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 20% 10%, rgba(179,138,86,0.1), transparent 45%), radial-gradient(circle at 2px 2px, rgba(145,112,67,0.08) 1px, transparent 0)',
        backgroundSize: 'auto, 22px 22px',
      }}
    >
      {/* Top Admin Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#C9AE80] bg-[#3D0D0D] px-3.5 py-2.5 text-[#FCF7EE] shadow-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/food-court-logo.png"
            alt="Food Court"
            className="h-9 w-9 shrink-0 rounded-full ring-1 ring-[#D5B988]"
          />
          <div className="min-w-0 leading-tight">
            <h1 className="font-quotation-serif truncate text-[15px] font-bold tracking-wide text-[#FCF7EE] sm:text-base">
              Food Court <span className="font-normal text-[#DFC08A]">Admin Portal</span>
            </h1>
            <p className="truncate text-[10.5px] text-[#DFC08A]/90">
              Dashboard · Staff Pending · Events · Team
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-[#DFC08A]/50 bg-white/10 py-1 pl-1.5 pr-2.5 text-[11px] font-bold sm:inline-flex">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DFC08A] text-[#2B0909]">
              <ShieldCheck className="h-3 w-3" />
            </span>
            <span className="max-w-[110px] truncate">{user.name}</span>
            <span className="rounded-full bg-[#FCF7EE]/15 px-1.5 py-[1px] text-[9.5px] uppercase tracking-wide text-[#F5DFB0]">
              Admin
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

      {/* 5-Tab Navigation: Home (Dashboard) | Events | Logs | Staff | PIN */}
      <nav className="grid shrink-0 grid-cols-5 gap-1 border-b border-[#D4BD98] bg-[#E8DDCA] p-1.5 sm:px-5">
        <button
          type="button"
          onClick={() => setTab('dashboard')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition-colors duration-100 sm:gap-1.5 sm:text-[13px] ${
            tab === 'dashboard'
              ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
              : 'text-[#4A2E24] hover:bg-white/60'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="truncate">Home</span>
        </button>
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
          onClick={() => {
            setOpenAddOnStaffTab(false);
            setTab('staff');
          }}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition-colors duration-100 sm:gap-1.5 sm:text-[13px] ${
            tab === 'staff'
              ? 'bg-[#1E7A50] text-white shadow-sm'
              : 'text-[#4A2E24] hover:bg-white/60'
          }`}
        >
          <Users className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="truncate">Staff</span>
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
      </nav>

      {/* Active Tab Body */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {tab === 'dashboard' ? (
          <div className="flex-1 overflow-y-auto p-3 sm:p-5">
            <div className="mx-auto max-w-6xl space-y-4">
              {/* Top Heading + Quick Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-3.5 shadow-sm">
                <div>
                  <h2 className="font-quotation-serif text-[18px] font-bold text-[#3D0D0D]">
                    Staff Pending &amp; Details Dashboard
                  </h2>
                  <p className="text-[11.5px] text-[#7A614A]">
                    Track pending wages, manage staff accounts, and settle payouts quickly.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={jumpToAddStaff}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E7A50] px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#176340]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add Staff</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('logs')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3D0D0D] px-3 py-1.5 text-xs font-bold text-[#FCF7EE] hover:bg-[#521515]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#DFC08A]" />
                    <span>Work Log</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadDashboard()}
                    aria-label="Refresh dashboard"
                    className="inline-flex items-center justify-center rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#3D0D0D] hover:bg-[#F3EADF]"
                  >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {loading && teamUsers.length === 0 ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#DFCDAE] bg-white py-14 text-xs font-medium text-[#7B5A3A]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#B38A56]" />
                  Loading staff dashboard...
                </div>
              ) : loadError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                  {loadError}
                </div>
              ) : (
                <>
                  {/* KPI Summary Cards */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-2xl border border-[#E7CBB2] bg-[#FDF3E8] p-3 shadow-sm">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#8A4E13]">
                        <span>Pending Wages</span>
                        <Clock className="h-3.5 w-3.5" />
                      </div>
                      <div className="mt-1 text-xl font-extrabold tabular-nums text-[#8A4E13]">
                        {formatINR(summaryTotals.totalPending)}
                      </div>
                      <div className="mt-0.5 text-[10.5px] font-semibold text-[#8A4E13]/85">
                        {pendingMemberCount} member{pendingMemberCount === 1 ? '' : 's'} due
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#BFE0CD] bg-[#EEF8F2] p-3 shadow-sm">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#145D3C]">
                        <span>Paid Wages</span>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </div>
                      <div className="mt-1 text-xl font-extrabold tabular-nums text-[#145D3C]">
                        {formatINR(summaryTotals.totalPaid)}
                      </div>
                      <div className="mt-0.5 text-[10.5px] font-semibold text-[#145D3C]/80">
                        Total {formatINR(summaryTotals.totalEarned)} ({summaryTotals.entryCount} logs)
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-3 shadow-sm">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                        <span>Staff &amp; Managers</span>
                        <Users className="h-3.5 w-3.5 text-[#B38A56]" />
                      </div>
                      <div className="mt-1 text-xl font-extrabold tabular-nums text-[#3D0D0D]">
                        {activeMemberCount}
                      </div>
                      <div className="mt-0.5 text-[10.5px] font-semibold text-[#7A614A]">
                        {managedMembers.length} total accounts
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] p-3 shadow-sm">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                        <span>Active Events</span>
                        <CalendarDays className="h-3.5 w-3.5 text-[#B38A56]" />
                      </div>
                      <div className="mt-1 text-xl font-extrabold tabular-nums text-[#3D0D0D]">
                        {upcomingEvents.length}
                      </div>
                      <div className="mt-0.5 text-[10.5px] font-semibold text-[#7A614A]">
                        {totalOutsideCount} outside helper{totalOutsideCount === 1 ? '' : 's'}
                      </div>
                    </div>
                  </div>

                  {/* STAFF PENDING & DETAILS CARDS */}
                  <section className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-[#3D0D0D]">
                          Staff Pending &amp; Details ({filteredMembers.length})
                        </h3>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              ['all', 'All'],
                              ['pending', `Due (${pendingMemberCount})`],
                              ['settled', 'Settled'],
                              ['disabled', 'Disabled'],
                            ] as Array<[StaffFilter, string]>
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setStaffFilter(id)}
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                                staffFilter === id
                                  ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                                  : 'bg-[#EDE3D3] text-[#5C4634] hover:bg-[#E2D5C1]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="relative w-full sm:w-56">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7055]" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search name or phone..."
                          className="w-full rounded-lg border border-[#D4BD98] bg-white py-1.5 pl-8 pr-7 text-xs focus:border-[#1E7A50] focus:outline-none"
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
                    </div>

                    {filteredMembers.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#D8C5A5] bg-white/80 px-4 py-8 text-center text-xs text-[#7D6650]">
                        <p className="font-semibold text-[#4A2E24]">No matching staff found</p>
                        <button
                          type="button"
                          onClick={jumpToAddStaff}
                          className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[#1E7A50] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#176340]"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add Staff Member
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {filteredMembers.map((member) => {
                          const stats = byUserMap[member.id];
                          const pending = stats?.totalPending || 0;
                          const paid = stats?.totalPaid || 0;
                          const total = stats?.totalEarned || 0;
                          const shifts = stats?.entryCount || 0;
                          const lastWork = lastWorkDateByUser[member.id];
                          const meta = ROLE_META[member.role];
                          const confirmingPay = confirmPayUserId === member.id;

                          return (
                            <div
                              key={member.id}
                              className={`flex flex-col rounded-2xl border bg-[#FCF9F4] p-3.5 shadow-sm ${
                                pending > 0
                                  ? 'border-[#DFB78A]'
                                  : 'border-[#DFCDAE]'
                              } ${member.active ? '' : 'opacity-70'}`}
                            >
                              <div className="flex items-start gap-2.5">
                                <div
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-[#FCF7EE]"
                                  style={{ backgroundColor: meta.avatarBg }}
                                >
                                  {getInitials(member.name)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate text-[13.5px] font-bold text-[#221614]">
                                      {member.name}
                                    </span>
                                    <span
                                      className="rounded-full px-1.5 py-[1px] text-[9.5px] font-bold"
                                      style={{
                                        backgroundColor: meta.badgeBg,
                                        color: meta.badgeText,
                                        border: `1px solid ${meta.badgeBorder}`,
                                      }}
                                    >
                                      {meta.shortLabel}
                                    </span>
                                    {!member.active && (
                                      <span className="rounded-full bg-red-100 px-1.5 py-[1px] text-[9.5px] font-bold text-red-800">
                                        Disabled
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#6E5C4B]">
                                    <a
                                      href={`tel:${member.phone}`}
                                      className="inline-flex items-center gap-1 font-semibold tabular-nums text-[#145D3C] hover:underline"
                                    >
                                      <Phone className="h-3 w-3" />
                                      {formatPhoneDisplay(member.phone)}
                                    </a>
                                    <span className="text-[10px] text-[#8A7058]">
                                      Login: {formatShortLogin(member.lastLoginAt)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl border border-[#EAE0CE] bg-white p-2 text-center text-[10px]">
                                <div>
                                  <div className="font-bold uppercase text-[#7B5A3A]">Shifts</div>
                                  <div className="mt-0.5 text-[13px] font-extrabold tabular-nums text-[#221614]">
                                    {shifts}
                                  </div>
                                </div>
                                <div>
                                  <div className="font-bold uppercase text-[#7B5A3A]">Total</div>
                                  <div className="mt-0.5 text-[12px] font-extrabold tabular-nums text-[#3D0D0D]">
                                    {formatINR(total)}
                                  </div>
                                </div>
                                <div>
                                  <div className="font-bold uppercase text-[#145D3C]">Paid</div>
                                  <div className="mt-0.5 text-[12px] font-extrabold tabular-nums text-[#145D3C]">
                                    {formatINR(paid)}
                                  </div>
                                </div>
                                <div
                                  className={`rounded-lg ${
                                    pending > 0 ? 'bg-[#FDF3E8]' : ''
                                  }`}
                                >
                                  <div className="font-bold uppercase text-[#8A4E13]">Pending</div>
                                  <div className="mt-0.5 text-[12px] font-extrabold tabular-nums text-[#8A4E13]">
                                    {formatINR(pending)}
                                  </div>
                                </div>
                              </div>

                              {lastWork && (
                                <div className="mt-1.5 text-[10px] text-[#7A614A]">
                                  Last work: <strong className="text-[#4A2E24]">{formatDisplayDate(lastWork)}</strong>
                                </div>
                              )}

                              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                {pending > 0 ? (
                                  confirmingPay ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busyId === `pay-all-${member.id}`}
                                        onClick={() => void handlePayAllForUser(member, pending)}
                                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#1E7A50] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#176340] disabled:opacity-60"
                                      >
                                        {busyId === `pay-all-${member.id}` ? (
                                          <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                          <Check className="h-3 w-3" />
                                        )}
                                        Confirm Paid {formatINR(pending)}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmPayUserId(null)}
                                        className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#5A4234]"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmPayUserId(member.id)}
                                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#1E7A50] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#176340]"
                                    >
                                      <Wallet className="h-3 w-3" />
                                      Pay {formatINR(pending)}
                                    </button>
                                  )
                                ) : (
                                  <span className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#BFE0CD] bg-[#EEF8F2] px-2.5 py-1.5 text-[11px] font-bold text-[#145D3C]">
                                    <CheckCircle2 className="h-3 w-3" />
                                    {shifts > 0 ? 'All Settled' : 'No Pending'}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenAddOnStaffTab(false);
                                    setTab('staff');
                                  }}
                                  title="Edit staff details or PIN"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#3D0D0D] hover:bg-[#F3EADF]"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTab('logs')}
                                  className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#3D0D0D] hover:bg-[#F3EADF]"
                                >
                                  Logs
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* BOTTOM 2-COLUMN SNAPSHOT: PENDING WORK LOGS + UPCOMING EVENTS */}
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {/* Pending Work Logs Quick Settle */}
                    <section className="rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] shadow-sm">
                      <div className="flex items-center justify-between border-b border-[#EAE0CE] bg-[#F5EEE2] px-3.5 py-2">
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#3D0D0D]">
                          Pending Work Logs ({logs.filter((l) => l.status === 'pending').length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setTab('logs')}
                          className="text-[11px] font-bold text-[#1E7A50] hover:underline"
                        >
                          View All
                        </button>
                      </div>
                      {pendingLogs.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-[#7D6650]">
                          {summaryTotals.entryCount === 0 ? 'No work logs added yet.' : 'All work logs are paid!'}
                        </div>
                      ) : (
                        <div className="divide-y divide-[#EDE4D6]">
                          {pendingLogs.map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs hover:bg-[#FAF6EE]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-[#3D0D0D]">{entry.userName}</span>
                                  <span className="font-ml-text truncate text-[#5A4234]">
                                    · {entry.eventName}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-[#7A614A]">
                                  {formatDisplayDate(entry.workDate)} · {entry.units}{' '}
                                  {entry.unitType}
                                  {entry.units === 1 ? '' : 's'}
                                  {entry.workType ? ` · ${entry.workType}` : ''}
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="font-extrabold tabular-nums text-[#8A4E13]">
                                  {formatINR(entry.wageAmount)}
                                </span>
                                <button
                                  type="button"
                                  disabled={busyId === `log-${entry.id}`}
                                  onClick={() => void handleMarkSinglePaid(entry)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#1E7A50] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#176340] disabled:opacity-60"
                                >
                                  {busyId === `log-${entry.id}` ? (
                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  ) : (
                                    <Check className="h-2.5 w-2.5" />
                                  )}
                                  Paid
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Upcoming Events & Outside Staff Snapshot */}
                    <section className="rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] shadow-sm">
                      <div className="flex items-center justify-between border-b border-[#EAE0CE] bg-[#F5EEE2] px-3.5 py-2">
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#3D0D0D]">
                          Active Events &amp; Outside Staff ({upcomingEvents.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setTab('events')}
                          className="text-[11px] font-bold text-[#1E7A50] hover:underline"
                        >
                          Open Events
                        </button>
                      </div>
                      {upcomingEvents.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-[#7D6650]">
                          No upcoming events yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#EDE4D6]">
                          {upcomingEvents.map((ev) => {
                            const outMembers = parseOutsideStaffText(ev.outsideStaffText || '');
                            const outWage = sumOutsideStaffWages(outMembers);
                            const stMeta = EVENT_STATUS_META[ev.status];
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setTab('events')}
                                className="block w-full px-3.5 py-2 text-left text-xs transition hover:bg-[#FAF6EE]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-ml-text truncate font-bold text-[#221614]">
                                    {ev.title}
                                  </span>
                                  <span
                                    className="shrink-0 rounded-full px-1.5 py-[1px] text-[9.5px] font-bold"
                                    style={{
                                      backgroundColor: stMeta.badgeBg,
                                      color: stMeta.badgeText,
                                      border: `1px solid ${stMeta.badgeBorder}`,
                                    }}
                                  >
                                    {stMeta.label}
                                  </span>
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-[#7A614A]">
                                  <span>{formatDisplayDate(ev.eventDate)}</span>
                                  {ev.venue && (
                                    <span className="inline-flex min-w-0 items-center gap-0.5 truncate">
                                      <MapPin className="h-2.5 w-2.5 shrink-0" />
                                      <span className="truncate">{ev.venue}</span>
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                  <span className="rounded-full bg-[#3D0D0D]/8 px-2 py-[1px] text-[#3D0D0D]">
                                    {ev.staffLogCount} staff log{ev.staffLogCount === 1 ? '' : 's'}
                                  </span>
                                  <span className="rounded-full bg-amber-100 px-2 py-[1px] text-amber-900">
                                    {outMembers.length} outside
                                    {outWage > 0 ? ` · ${formatINR(outWage)}` : ''}
                                  </span>
                                  {ev.pendingWages > 0 && (
                                    <span className="ml-auto tabular-nums text-[#8A4E13]">
                                      Pending {formatINR(ev.pendingWages)}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : tab === 'events' ? (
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
            onClose={() => setTab('dashboard')}
          />
        ) : tab === 'staff' ? (
          <UserManagementModal
            open
            variant="page"
            defaultAddOpen={openAddOnStaffTab}
            initialTab="team"
            currentUser={user}
            onCurrentUserUpdated={onCurrentUserUpdated}
            onLogout={onLogout}
            onSessionExpired={onSessionExpired}
            onToast={onToast}
            onClose={() => setTab('dashboard')}
          />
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
                      Update the 4–6 digit PIN you use to sign in as Admin.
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
                      htmlFor="adm-current-pin"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                    >
                      Current PIN
                    </label>
                    <input
                      id="adm-current-pin"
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
                      htmlFor="adm-new-pin"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                    >
                      New PIN (4–6 digits)
                    </label>
                    <input
                      id="adm-new-pin"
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
                      htmlFor="adm-confirm-pin"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]"
                    >
                      Confirm New PIN
                    </label>
                    <input
                      id="adm-confirm-pin"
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
