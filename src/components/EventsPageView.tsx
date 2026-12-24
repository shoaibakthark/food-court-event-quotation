import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  EVENT_STATUS_META,
  WORK_TYPE_PRESETS,
  type AuthUser,
  type OperationalEvent,
  type OperationalEventStatus,
  type StaffOption,
  type WorkLogEntry,
  type WorkLogStatus,
  type WorkUnitType,
} from '../types/auth';
import {
  AuthApiError,
  createBulkWorkLogs,
  createOperationalEvent,
  createWorkLog,
  deleteOperationalEvent,
  deleteWorkLog,
  listEvents,
  listStaffOptions,
  listWorkLogs,
  updateOperationalEvent,
  updateWorkLog,
} from '../lib/authClient';
import { formatPhoneDisplay, getRolePermissions } from '../lib/permissions';
import { formatDisplayDate, formatINR, todayISO } from '../lib/formatters';
import { parseOutsideStaffText, sumOutsideStaffWages } from '../lib/outsideStaff';
import { OutsideStaffCard } from './OutsideStaffCard';

interface EventsPageViewProps {
  currentUser: AuthUser;
  onSessionExpired: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  onSwitchToAllLogs?: () => void;
}

type EventFilter = 'all' | 'upcoming' | 'today' | 'completed';

export function EventsPageView({
  currentUser,
  onSessionExpired,
  onToast,
  onSwitchToAllLogs,
}: EventsPageViewProps) {
  const perms = getRolePermissions(currentUser.role);
  const canDeleteEvent = currentUser.role === 'owner' || currentUser.role === 'admin';
  const today = todayISO();

  const [events, setEvents] = useState<OperationalEvent[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<EventFilter>('all');

  // Create new event form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(today);
  const [newVenue, setNewVenue] = useState('');
  const [newGuests, setNewGuests] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);

  // Selected event edit / delete
  const [editingEvent, setEditingEvent] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editVenue, setEditVenue] = useState('');
  const [editGuests, setEditGuests] = useState('');
  const [savingEventMeta, setSavingEventMeta] = useState(false);
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState(false);

  // Per-event outside staff list
  const [outsideDraft, setOutsideDraft] = useState('');
  const [savingOutside, setSavingOutside] = useState(false);

  // Per-event work logs
  const [eventLogs, setEventLogs] = useState<WorkLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Compact Add Work Log form for selected event
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [workType, setWorkType] = useState('Serving');
  const [units, setUnits] = useState('1');
  const [unitType, setUnitType] = useState<WorkUnitType>('day');
  const [rate, setRate] = useState('');
  const [totalOverride, setTotalOverride] = useState('');
  const [notes, setNotes] = useState('');
  const [payStatus, setPayStatus] = useState<WorkLogStatus>('pending');
  const [savingLog, setSavingLog] = useState(false);

  // Inline log edit / delete
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editLogUnits, setEditLogUnits] = useState('1');
  const [editLogRate, setEditLogRate] = useState('0');
  const [editLogWage, setEditLogWage] = useState('0');
  const [editLogNotes, setEditLogNotes] = useState('');
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      onToast(err instanceof Error ? err.message : fallback, 'error');
    },
    [onSessionExpired, onToast]
  );

  const loadEventsAndStaff = useCallback(async () => {
    setLoadingEvents(true);
    setEventsError(null);
    try {
      const [evRes, stRes] = await Promise.all([listEvents(), listStaffOptions()]);
      setEvents(evRes.events);
      setStaffList(stRes.staff);
      setSelectedEventId((prev) => {
        if (prev && evRes.events.some((e) => e.id === prev)) return prev;
        return evRes.events[0]?.id || null;
      });
      setSelectedStaffIds((prev) => {
        const valid = prev.filter((id) => stRes.staff.some((s) => s.id === id));
        if (valid.length > 0) return valid;
        const firstActive = stRes.staff.find((s) => s.active) || stRes.staff[0];
        return firstActive ? [firstActive.id] : [];
      });
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setEventsError(err instanceof Error ? err.message : 'Failed to load events.');
    } finally {
      setLoadingEvents(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadEventsAndStaff();
  }, [loadEventsAndStaff]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || null,
    [events, selectedEventId]
  );

  const loadSelectedEventLogs = useCallback(
    async (eventId: string) => {
      setLoadingLogs(true);
      try {
        const res = await listWorkLogs({ eventId });
        setEventLogs(res.logs);
      } catch (err) {
        if (err instanceof AuthApiError && err.status === 401) {
          onSessionExpired();
          return;
        }
        onToast(err instanceof Error ? err.message : 'Could not load event work logs.', 'error');
      } finally {
        setLoadingLogs(false);
      }
    },
    [onSessionExpired, onToast]
  );

  // Sync outside staff textarea & load logs whenever user picks a different event
  useEffect(() => {
    if (!selectedEvent) {
      setEventLogs([]);
      setOutsideDraft('');
      return;
    }
    setOutsideDraft(selectedEvent.outsideStaffText || '');
    setEditingEvent(false);
    setConfirmDeleteEvent(false);
    setEditingLogId(null);
    setConfirmDeleteLogId(null);
    void loadSelectedEventLogs(selectedEvent.id);
  }, [selectedEvent?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter === 'upcoming' && ev.status !== 'upcoming' && ev.status !== 'ongoing') return false;
      if (filter === 'today' && ev.eventDate !== today) return false;
      if (filter === 'completed' && ev.status !== 'completed') return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q) ||
        ev.eventDate.includes(q)
      );
    });
  }, [events, search, filter, today]);

  const activeStaff = useMemo(() => staffList.filter((s) => s.active), [staffList]);
  const selectedStaff = useMemo(
    () => staffList.filter((s) => selectedStaffIds.includes(s.id)),
    [staffList, selectedStaffIds]
  );

  const isBulk = selectedStaff.length > 1;
  const parsedUnits = Math.max(0, Number(units) || 0);
  const parsedRate = Math.max(0, Number(rate) || 0);
  const estimatedTotal =
    !isBulk && totalOverride !== ''
      ? Number(totalOverride) || 0
      : Math.round(parsedUnits * parsedRate) * selectedStaff.length;

  const outsideMembers = useMemo(() => parseOutsideStaffText(outsideDraft), [outsideDraft]);
  const outsideCount = outsideMembers.length;
  const outsideTotalWage = useMemo(() => sumOutsideStaffWages(outsideMembers), [outsideMembers]);
  const outsideDirty = selectedEvent
    ? outsideDraft !== (selectedEvent.outsideStaffText || '')
    : false;

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTitle.trim().length < 2) {
      onToast('Enter the event name.', 'error');
      return;
    }
    setCreatingEvent(true);
    try {
      const res = await createOperationalEvent({
        title: newTitle.trim(),
        eventDate: newDate || today,
        venue: newVenue.trim(),
        guestCount: newGuests.trim() ? Number(newGuests) : null,
        status: 'upcoming',
      });
      setEvents((prev) => [res.event, ...prev]);
      setSelectedEventId(res.event.id);
      setMobileShowDetail(true);
      setNewTitle('');
      setNewVenue('');
      setNewGuests('');
      setShowCreateForm(false);
      onToast(`Created event "${res.event.title}"`, 'success');
    } catch (err) {
      handleApiError(err, 'Could not create event.');
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleStatusChange = async (status: OperationalEventStatus) => {
    if (!selectedEvent) return;
    try {
      const res = await updateOperationalEvent(selectedEvent.id, { status });
      setEvents((prev) => prev.map((ev) => (ev.id === res.event.id ? res.event : ev)));
      onToast(`Marked ${EVENT_STATUS_META[status].label}`, 'info');
    } catch (err) {
      handleApiError(err, 'Could not update status.');
    }
  };

  const handleSaveEventMeta = async () => {
    if (!selectedEvent) return;
    if (editTitle.trim().length < 2) {
      onToast('Enter the event name.', 'error');
      return;
    }
    setSavingEventMeta(true);
    try {
      const res = await updateOperationalEvent(selectedEvent.id, {
        title: editTitle.trim(),
        eventDate: editDate || selectedEvent.eventDate,
        venue: editVenue.trim(),
        guestCount: editGuests.trim() ? Number(editGuests) : null,
      });
      setEvents((prev) => prev.map((ev) => (ev.id === res.event.id ? res.event : ev)));
      setEditingEvent(false);
      onToast('Event updated!', 'success');
    } catch (err) {
      handleApiError(err, 'Could not update event.');
    } finally {
      setSavingEventMeta(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!selectedEvent) return;
    setBusyId(`del-ev-${selectedEvent.id}`);
    try {
      await deleteOperationalEvent(selectedEvent.id);
      const remaining = events.filter((ev) => ev.id !== selectedEvent.id);
      setEvents(remaining);
      setSelectedEventId(remaining[0]?.id || null);
      setMobileShowDetail(false);
      setConfirmDeleteEvent(false);
      onToast('Deleted event (linked work logs kept safely)', 'info');
    } catch (err) {
      handleApiError(err, 'Could not delete event.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveOutsideStaff = useCallback(
    async (opts?: { silent?: boolean; overrideText?: string }) => {
      if (!selectedEvent) return;
      const textToSave = opts?.overrideText !== undefined ? opts.overrideText : outsideDraft;
      setSavingOutside(true);
      try {
        const res = await updateOperationalEvent(selectedEvent.id, {
          outsideStaffText: textToSave,
        });
        setEvents((prev) => prev.map((ev) => (ev.id === res.event.id ? res.event : ev)));
        if (!opts?.silent) {
          onToast(`Saved outside staff for "${selectedEvent.title}"!`, 'success');
        }
      } catch (err) {
        handleApiError(err, 'Could not save outside staff list.');
      } finally {
        setSavingOutside(false);
      }
    },
    [selectedEvent, outsideDraft, onToast, handleApiError]
  );

  // Auto-save outside staff list shortly after typing so edits are never lost on tab switch/refresh
  useEffect(() => {
    if (!selectedEvent || !outsideDirty) return;
    const timer = window.setTimeout(() => {
      void handleSaveOutsideStaff({ silent: true });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [selectedEvent?.id, outsideDraft, outsideDirty]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAppendSelectedToOutside = () => {
    const pool = selectedStaff.length > 0 ? selectedStaff : activeStaff;
    if (pool.length === 0) return;
    const existing = new Set(
      parseOutsideStaffText(outsideDraft).map((m) => m.name.toLowerCase())
    );
    const additions = pool
      .filter((s) => !existing.has(s.name.toLowerCase()))
      .map((s) => `${s.name} — ${formatPhoneDisplay(s.phone).replace(/^\+91\s*/, '')}`);
    if (additions.length === 0) {
      onToast('Selected staff are already in the list.', 'info');
      return;
    }
    setOutsideDraft((prev) => [prev.trimEnd(), ...additions].filter(Boolean).join('\n'));
  };

  const handleAddWorkLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    if (selectedStaffIds.length === 0) {
      onToast('Select at least one staff member.', 'error');
      return;
    }
    if (parsedUnits <= 0) {
      onToast('Enter a positive qty.', 'error');
      return;
    }

    setSavingLog(true);
    try {
      const effectiveStatus: WorkLogStatus = perms.canMarkWagesPaid ? payStatus : 'pending';
      if (selectedStaffIds.length === 1) {
        const singleWage =
          totalOverride !== ''
            ? Math.max(0, Math.round(Number(totalOverride) || 0))
            : Math.round(parsedUnits * parsedRate);
        await createWorkLog({
          eventId: selectedEvent.id,
          userId: selectedStaffIds[0],
          workDate: selectedEvent.eventDate,
          eventName: selectedEvent.title,
          workType: workType.trim(),
          unitType,
          units: parsedUnits,
          rate: parsedRate,
          wageAmount: singleWage,
          status: effectiveStatus,
          notes: notes.trim(),
        });
      } else {
        await createBulkWorkLogs({
          eventId: selectedEvent.id,
          userIds: selectedStaffIds,
          workDate: selectedEvent.eventDate,
          eventName: selectedEvent.title,
          workType: workType.trim(),
          unitType,
          units: parsedUnits,
          rate: parsedRate,
          status: effectiveStatus,
          notes: notes.trim(),
        });
      }
      setTotalOverride('');
      setNotes('');
      setPayStatus('pending');
      onToast(
        `Logged ${selectedStaffIds.length} staff for "${selectedEvent.title}"!`,
        'success'
      );
      await Promise.all([loadSelectedEventLogs(selectedEvent.id), loadEventsAndStaff()]);
    } catch (err) {
      handleApiError(err, 'Could not add work log.');
    } finally {
      setSavingLog(false);
    }
  };

  const handleSaveLogEdit = async (entry: WorkLogEntry) => {
    if (!selectedEvent) return;
    setBusyId(entry.id);
    try {
      await updateWorkLog(entry.id, {
        units: Number(editLogUnits) || 1,
        rate: Math.round(Number(editLogRate) || 0),
        wageAmount: Math.round(Number(editLogWage) || 0),
        notes: editLogNotes.trim(),
      });
      setEditingLogId(null);
      onToast('Work log updated', 'success');
      await Promise.all([loadSelectedEventLogs(selectedEvent.id), loadEventsAndStaff()]);
    } catch (err) {
      handleApiError(err, 'Could not update work log.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLogPaid = async (entry: WorkLogEntry) => {
    if (!selectedEvent) return;
    setBusyId(entry.id);
    const nextStatus: WorkLogStatus = entry.status === 'paid' ? 'pending' : 'paid';
    try {
      await updateWorkLog(entry.id, {
        status: nextStatus,
        paymentNote: nextStatus === 'paid' ? entry.paymentNote || 'Paid' : '',
      });
      await Promise.all([loadSelectedEventLogs(selectedEvent.id), loadEventsAndStaff()]);
    } catch (err) {
      handleApiError(err, 'Could not update wage status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLog = async (entry: WorkLogEntry) => {
    if (!selectedEvent) return;
    setBusyId(entry.id);
    try {
      await deleteWorkLog(entry.id);
      setConfirmDeleteLogId(null);
      onToast('Deleted work log entry', 'info');
      await Promise.all([loadSelectedEventLogs(selectedEvent.id), loadEventsAndStaff()]);
    } catch (err) {
      handleApiError(err, 'Could not delete work log.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleStaffChip = (id: string) => {
    setTotalOverride('');
    setSelectedStaffIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    let pending = 0;
    for (const l of eventLogs) {
      total += l.wageAmount;
      if (l.status === 'paid') paid += l.wageAmount;
      else pending += l.wageAmount;
    }
    return { total, paid, pending };
  }, [eventLogs]);

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden bg-[#F7F1E6]">
      {/* LEFT PANE: EVENTS LIST */}
      <aside
        className={`flex h-full min-h-0 w-full shrink-0 flex-col border-r border-[#DCD0BD] bg-[#FCF9F4] lg:w-[300px] xl:w-[320px] ${
          mobileShowDetail ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="border-b border-[#DFCDAE] bg-[#F5EEE2] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-quotation-serif text-[16px] font-bold text-[#3D0D0D]">
                Events
              </h2>
              <p className="text-[10.5px] text-[#7A614A]">
                Pick an event to log staff &amp; outside list
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1E7A50] px-2.5 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-[#176340]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showCreateForm ? 'Close' : 'New Event'}</span>
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={handleCreateEvent}
              className="mt-2.5 space-y-1.5 rounded-xl border border-[#C9AE80] bg-white p-2.5 shadow-sm"
            >
              <input
                type="text"
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Event Name * (e.g. Rasheed Wedding)"
                className="font-ml-text w-full rounded-md border border-[#D4BD98] px-2 py-1.5 text-xs font-semibold focus:border-[#1E7A50] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="rounded-md border border-[#D4BD98] px-2 py-1 text-[11px] font-semibold focus:border-[#1E7A50] focus:outline-none"
                />
                <input
                  type="number"
                  min="0"
                  value={newGuests}
                  onChange={(e) => setNewGuests(e.target.value)}
                  placeholder="Guests"
                  className="rounded-md border border-[#D4BD98] px-2 py-1 text-[11px] focus:border-[#1E7A50] focus:outline-none"
                />
              </div>
              <input
                type="text"
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                placeholder="Venue (optional)"
                className="font-ml-text w-full rounded-md border border-[#D4BD98] px-2 py-1 text-[11px] focus:border-[#1E7A50] focus:outline-none"
              />
              <button
                type="submit"
                disabled={creatingEvent}
                className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#3D0D0D] py-1.5 text-[11px] font-bold text-[#FCF7EE] hover:bg-[#521515] disabled:opacity-60"
              >
                {creatingEvent && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>Create Event</span>
              </button>
            </form>
          )}

          {/* Search & Filters */}
          <div className="mt-2 space-y-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7055]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search event, venue, date..."
                className="w-full rounded-lg border border-[#E0D4C1] bg-white py-1.5 pl-8 pr-7 text-[11.5px] focus:border-[#1E7A50] focus:outline-none"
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
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    ['all', 'All'],
                    ['upcoming', 'Active'],
                    ['today', 'Today'],
                    ['completed', 'Done'],
                  ] as Array<[EventFilter, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      filter === id
                        ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                        : 'bg-[#EDE3D3] text-[#5C4634] hover:bg-[#E2D5C1]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadEventsAndStaff()}
                aria-label="Refresh events"
                className="rounded-md p-1 text-[#5A3A2E] hover:bg-[#EDE3D3]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingEvents ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Event Cards */}
        <div className="flex-1 divide-y divide-[#EDE4D6] overflow-y-auto">
          {loadingEvents ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#7B5A3A]">
              <Loader2 className="h-4 w-4 animate-spin text-[#B38A56]" />
              Loading events...
            </div>
          ) : eventsError ? (
            <div className="p-3 text-xs text-red-900">{eventsError}</div>
          ) : filteredEvents.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[#7D6650]">
              <p className="font-semibold text-[#4A2E24]">No events yet</p>
              <p className="mt-1">Tap <strong>New Event</strong> to add your first event.</p>
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const active = ev.id === selectedEventId;
              const stMeta = EVENT_STATUS_META[ev.status];
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setSelectedEventId(ev.id);
                    setMobileShowDetail(true);
                  }}
                  className={`block w-full border-l-[3px] p-3 text-left transition ${
                    active
                      ? 'border-l-[#1E7A50] bg-[#EFF6EE]'
                      : 'border-l-transparent bg-white hover:bg-[#FAF6EE]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-ml-text truncate text-[13px] font-bold text-[#221614]">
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
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-[#6E5C4B]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#3D0D0D]">
                      <CalendarDays className="h-3 w-3 text-[#B38A56]" />
                      {ev.eventDate === today ? 'Today' : formatDisplayDate(ev.eventDate)}
                    </span>
                    {ev.venue && (
                      <span className="inline-flex min-w-0 items-center gap-0.5 truncate">
                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{ev.venue}</span>
                      </span>
                    )}
                    {ev.guestCount !== null && ev.guestCount > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Users className="h-2.5 w-2.5" />
                        {ev.guestCount}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="rounded-full bg-[#3D0D0D]/8 px-2 py-[1px] text-[#3D0D0D]">
                      {ev.staffLogCount} log{ev.staffLogCount === 1 ? '' : 's'}
                    </span>
                    {ev.outsideStaffCount > 0 && (
                      <span className="rounded-full bg-amber-100 px-2 py-[1px] text-amber-900">
                        {ev.outsideStaffCount} outside
                      </span>
                    )}
                    {ev.totalWages > 0 && (
                      <span className="ml-auto tabular-nums text-[#145D3C]">
                        {formatINR(ev.totalWages)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {onSwitchToAllLogs && (
          <div className="border-t border-[#E6DAC7] bg-[#F5EEE2] p-2">
            <button
              type="button"
              onClick={onSwitchToAllLogs}
              className="w-full rounded-lg border border-[#C9AE80] bg-white py-1.5 text-[11px] font-bold text-[#3D0D0D] hover:bg-[#FAF4EA]"
            >
              View All Work Logs
            </button>
          </div>
        )}
      </aside>

      {/* RIGHT PANE: SELECTED EVENT WORKSPACE */}
      <section
        className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
          mobileShowDetail ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {!selectedEvent ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-[#7B5A3A]">
            <CalendarDays className="mb-2 h-9 w-9 text-[#C9AE80]" />
            <p className="text-sm font-bold text-[#3D0D0D]">Select or create an event</p>
            <p className="mt-1 max-w-xs">
              Pick an event from the left to add registered staff work logs and manage that event&apos;s outside staff list.
            </p>
            <button
              type="button"
              onClick={() => {
                setMobileShowDetail(false);
                setShowCreateForm(true);
              }}
              className="mt-3 inline-flex items-center gap-1 rounded-xl bg-[#1E7A50] px-4 py-2 text-xs font-bold text-white hover:bg-[#176340]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create First Event
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
            <div className="mx-auto max-w-5xl space-y-3">
              {/* Event Header Card */}
              <div className="rounded-xl border border-[#C9AE80] bg-[#FCF9F4] p-3 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowDetail(false)}
                      aria-label="Back to events list"
                      className="mt-0.5 rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#3D0D0D] lg:hidden"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0 flex-1">
                      {editingEvent ? (
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-4">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="sm:col-span-2 rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-xs font-bold"
                          />
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="number"
                            value={editGuests}
                            onChange={(e) => setEditGuests(e.target.value)}
                            placeholder="Guests"
                            className="rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={editVenue}
                            onChange={(e) => setEditVenue(e.target.value)}
                            placeholder="Venue"
                            className="sm:col-span-3 rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-xs"
                          />
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingEvent(false)}
                              className="rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[10.5px] font-semibold"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingEventMeta}
                              onClick={() => void handleSaveEventMeta()}
                              className="rounded-md bg-[#3D0D0D] px-2.5 py-1 text-[10.5px] font-bold text-[#FCF7EE]"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h2 className="font-quotation-serif truncate text-base font-bold text-[#3D0D0D] sm:text-lg">
                            {selectedEvent.title}
                          </h2>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#6E5C4B]">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#3D0D0D]">
                              <CalendarDays className="h-3 w-3 text-[#B38A56]" />
                              {formatDisplayDate(selectedEvent.eventDate)}
                            </span>
                            {selectedEvent.venue && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-[#9B723E]" />
                                {selectedEvent.venue}
                              </span>
                            )}
                            {selectedEvent.guestCount !== null && selectedEvent.guestCount > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3 w-3 text-[#1E7A50]" />
                                {selectedEvent.guestCount} guests
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {!editingEvent && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <select
                        value={selectedEvent.status}
                        aria-label="Event status"
                        onChange={(e) =>
                          void handleStatusChange(e.target.value as OperationalEventStatus)
                        }
                        className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-bold text-[#3D0D0D]"
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="ongoing">Ongoing</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setEditTitle(selectedEvent.title);
                          setEditDate(selectedEvent.eventDate);
                          setEditVenue(selectedEvent.venue);
                          setEditGuests(
                            selectedEvent.guestCount !== null ? String(selectedEvent.guestCount) : ''
                          );
                          setEditingEvent(true);
                        }}
                        aria-label="Edit event"
                        className="rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#5A3A2E] hover:bg-[#F3EADF]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {canDeleteEvent &&
                        (confirmDeleteEvent ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === `del-ev-${selectedEvent.id}`}
                              onClick={() => void handleDeleteEvent()}
                              className="rounded-lg bg-[#9E2A2A] px-2 py-1 text-[10.5px] font-bold text-white"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEvent(false)}
                              className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[10.5px]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEvent(true)}
                            aria-label="Delete event"
                            className="rounded-lg p-1.5 text-[#9E2A2A] hover:bg-[#FDECEC]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Compact KPIs */}
                <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                  <div className="rounded-lg border border-[#EAE0CE] bg-white px-2 py-1.5">
                    <div className="text-[9px] font-bold uppercase text-[#7B5A3A]">Staff Logs</div>
                    <div className="text-sm font-extrabold tabular-nums text-[#3D0D0D]">
                      {eventLogs.length}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#EAE0CE] bg-white px-2 py-1.5">
                    <div className="text-[9px] font-bold uppercase text-[#7B5A3A]">Outside</div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-sm font-extrabold tabular-nums text-[#8A4E13]">
                        {outsideCount}
                      </span>
                      {outsideTotalWage > 0 && (
                        <span className="text-[10px] font-bold tabular-nums text-[#7A614A]">
                          {formatINR(outsideTotalWage)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#EAE0CE] bg-white px-2 py-1.5">
                    <div className="text-[9px] font-bold uppercase text-[#7B5A3A]">Total ₹</div>
                    <div className="text-sm font-extrabold tabular-nums text-[#3D0D0D]">
                      {formatINR(selectedTotals.total)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#BFE0CD] bg-[#EEF8F2] px-2 py-1.5">
                    <div className="text-[9px] font-bold uppercase text-[#145D3C]">Paid</div>
                    <div className="text-sm font-extrabold tabular-nums text-[#145D3C]">
                      {formatINR(selectedTotals.paid)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#E7CBB2] bg-[#FDF3E8] px-2 py-1.5">
                    <div className="text-[9px] font-bold uppercase text-[#8A4E13]">Pending</div>
                    <div className="text-sm font-extrabold tabular-nums text-[#8A4E13]">
                      {formatINR(selectedTotals.pending)}
                    </div>
                  </div>
                </div>
              </div>

              {/* TWO SIDE-BY-SIDE COMPACT CARDS: ADD WORK LOG + OUTSIDE STAFF LIST */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* 1. COMPACT ADD WORK LOG FOR THIS EVENT */}
                <form
                  onSubmit={handleAddWorkLog}
                  className="rounded-xl border border-[#C9AE80] bg-[#FCF9F4] shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 rounded-t-xl bg-[#3D0D0D] px-3 py-1.5 text-[#FCF7EE]">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                      <Plus className="h-3.5 w-3.5 text-[#DFC08A]" />
                      Add Work Log
                    </span>
                    <span className="rounded-full bg-[#DFC08A] px-2 py-[1px] text-[10px] font-extrabold tabular-nums text-[#2B0909]">
                      {selectedStaffIds.length} staff · {formatINR(estimatedTotal)}
                    </span>
                  </div>

                  <div className="space-y-2 p-2.5">
                    {staffList.length === 0 ? (
                      <div className="rounded-lg border border-[#DFCDAE] bg-[#F7EFE1] p-2.5 text-[11px] text-[#5A3A2E]">
                        No registered staff accounts yet. Ask Owner/Admin to create Staff logins.
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                            <span>Staff ({selectedStaffIds.length})</span>
                            <span className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedStaffIds(activeStaff.map((s) => s.id))}
                                className="text-[#1E7A50] hover:underline"
                              >
                                All
                              </button>
                              {selectedStaffIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedStaffIds([])}
                                  className="hover:underline"
                                >
                                  Clear
                                </button>
                              )}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {staffList.map((s) => {
                              const picked = selectedStaffIds.includes(s.id);
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => toggleStaffChip(s.id)}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold transition ${
                                    picked
                                      ? 'border-[#1E7A50] bg-[#1E7A50] text-white'
                                      : 'border-[#D4BD98] bg-white text-[#3D0D0D] hover:bg-[#FAF4EA]'
                                  }`}
                                >
                                  {picked && <Check className="h-2.5 w-2.5" />}
                                  <span>{s.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-1.5">
                          <div className="col-span-2">
                            <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                              Work Type
                            </label>
                            <select
                              value={workType}
                              onChange={(e) => setWorkType(e.target.value)}
                              className="w-full rounded-md border border-[#D4BD98] bg-white px-1.5 py-1 text-[11px] font-semibold"
                            >
                              {WORK_TYPE_PRESETS.map((wt) => (
                                <option key={wt} value={wt}>
                                  {wt}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                              Qty
                            </label>
                            <input
                              type="number"
                              min="0.25"
                              step="0.25"
                              value={units}
                              onChange={(e) => {
                                setUnits(e.target.value);
                                setTotalOverride('');
                              }}
                              className="w-full rounded-md border border-[#D4BD98] bg-white px-1.5 py-1 text-[11px] font-bold tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                              Unit
                            </label>
                            <select
                              value={unitType}
                              onChange={(e) => setUnitType(e.target.value as WorkUnitType)}
                              className="w-full rounded-md border border-[#D4BD98] bg-white px-1 py-1 text-[11px]"
                            >
                              <option value="day">Day</option>
                              <option value="hour">Hr</option>
                              <option value="event">Evt</option>
                            </select>
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                              Rate ₹
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={rate}
                              onChange={(e) => {
                                setRate(e.target.value);
                                setTotalOverride('');
                              }}
                              placeholder="800"
                              className="w-full rounded-md border border-[#D4BD98] bg-white px-1.5 py-1 text-[11px] font-bold tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Notes (optional)"
                            className={`rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] ${
                              isBulk ? (perms.canMarkWagesPaid ? 'col-span-2' : 'col-span-3') : perms.canMarkWagesPaid ? '' : 'col-span-2'
                            }`}
                          />
                          {!isBulk && (
                            <input
                              type="number"
                              min="0"
                              value={
                                totalOverride !== ''
                                  ? totalOverride
                                  : Math.round(parsedUnits * parsedRate) > 0
                                    ? String(Math.round(parsedUnits * parsedRate))
                                    : ''
                              }
                              onChange={(e) => setTotalOverride(e.target.value)}
                              placeholder="Total ₹"
                              className="rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-extrabold tabular-nums text-[#3D0D0D]"
                            />
                          )}
                          {perms.canMarkWagesPaid && (
                            <select
                              aria-label="Wage status"
                              value={payStatus}
                              onChange={(e) => setPayStatus(e.target.value as WorkLogStatus)}
                              className="rounded-md border border-[#D4BD98] bg-white px-1.5 py-1 text-[11px] font-semibold"
                            >
                              <option value="pending">Pending</option>
                              <option value="paid">Paid</option>
                            </select>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={savingLog || selectedStaffIds.length === 0}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E7A50] py-1.5 text-[11.5px] font-bold text-white hover:bg-[#176340] disabled:opacity-55"
                        >
                          {savingLog ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {selectedStaffIds.length > 1
                              ? `Save for ${selectedStaffIds.length} Staff`
                              : 'Save Work Log'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </form>

                {/* 2. STRUCTURED PER-EVENT OUTSIDE STAFF CARD (ADD / PASTE / CALL / WAGE / COPY) */}
                <OutsideStaffCard
                  value={outsideDraft}
                  eventTitle={selectedEvent.title}
                  eventDateLabel={formatDisplayDate(selectedEvent.eventDate)}
                  eventVenue={selectedEvent.venue}
                  updatedBy={selectedEvent.outsideStaffUpdatedBy}
                  dirty={outsideDirty}
                  saving={savingOutside}
                  canAppendRegistered={staffList.length > 0}
                  onChange={setOutsideDraft}
                  onSave={(overrideText) => void handleSaveOutsideStaff({ overrideText })}
                  onBlur={() => {
                    if (outsideDirty) void handleSaveOutsideStaff({ silent: true });
                  }}
                  onAppendRegistered={handleAppendSelectedToOutside}
                  onToast={onToast}
                />
              </div>

              {/* THIS EVENT'S WORK LOGS */}
              <div className="rounded-xl border border-[#DFCDAE] bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#EDE4D6] bg-[#FAF6EE] px-3 py-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#3D0D0D]">
                    Work Logs for {selectedEvent.title} ({eventLogs.length})
                  </h3>
                  {loadingLogs && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B38A56]" />}
                </div>

                {eventLogs.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#7D6650]">
                    No registered staff logged for this event yet. Use <strong>Add Work Log</strong> above.
                  </div>
                ) : (
                  <div className="divide-y divide-[#EDE4D6]">
                    {eventLogs.map((entry) => {
                      const isEditing = editingLogId === entry.id;
                      const isDeleting = confirmDeleteLogId === entry.id;
                      return (
                        <div key={entry.id} className="p-2.5 text-xs hover:bg-[#FAF6EE]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-[#3D0D0D]">{entry.userName}</span>
                                {entry.workType && (
                                  <span className="rounded-full border border-[#E2D6C5] bg-[#F8F3E8] px-2 py-[1px] text-[9.5px] font-semibold text-[#5A4234]">
                                    {entry.workType}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[10.5px] text-[#7A614A]">
                                {entry.units} {entry.unitType}
                                {entry.units === 1 ? '' : 's'}
                                {entry.rate > 0 ? ` × ${formatINR(entry.rate)}` : ''}
                                {entry.notes ? ` · ${entry.notes}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold tabular-nums text-[#221614]">
                                {formatINR(entry.wageAmount)}
                              </span>
                              {perms.canMarkWagesPaid ? (
                                <button
                                  type="button"
                                  disabled={busyId === entry.id}
                                  onClick={() => void handleToggleLogPaid(entry)}
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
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
                                  {entry.status === 'paid' ? 'Paid' : 'Mark Paid'}
                                </button>
                              ) : (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    entry.status === 'paid'
                                      ? 'bg-[#E9F7EF] text-[#145D3C]'
                                      : 'bg-[#FEF7E6] text-[#8A5A13]'
                                  }`}
                                >
                                  {entry.status === 'paid' ? 'Paid' : 'Pending'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingLogId(null);
                                  } else {
                                    setEditingLogId(entry.id);
                                    setEditLogUnits(String(entry.units));
                                    setEditLogRate(String(entry.rate));
                                    setEditLogWage(String(entry.wageAmount));
                                    setEditLogNotes(entry.notes);
                                  }
                                }}
                                aria-label="Edit work log"
                                className="rounded-md border border-[#D4BD98] bg-white p-1 text-[#5A3A2E]"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              {perms.canDeleteWorkLogs &&
                                (isDeleting ? (
                                  <button
                                    type="button"
                                    disabled={busyId === entry.id}
                                    onClick={() => void handleDeleteLog(entry)}
                                    className="rounded-md bg-[#9E2A2A] px-2 py-0.5 text-[10px] font-bold text-white"
                                  >
                                    Delete
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteLogId(entry.id)}
                                    aria-label="Delete work log"
                                    className="rounded-md p-1 text-[#9E2A2A] hover:bg-[#FDECEC]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                ))}
                            </div>
                          </div>

                          {isEditing && (
                            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg border border-[#DFCDAE] bg-[#FAF4EA] p-2 sm:grid-cols-5">
                              <input
                                type="number"
                                step="0.25"
                                value={editLogUnits}
                                onChange={(e) => {
                                  setEditLogUnits(e.target.value);
                                  setEditLogWage(
                                    String(
                                      Math.round(
                                        (Number(e.target.value) || 0) * (Number(editLogRate) || 0)
                                      )
                                    )
                                  );
                                }}
                                className="rounded border border-[#D4BD98] bg-white px-2 py-1 text-[11px] tabular-nums"
                                placeholder="Qty"
                              />
                              <input
                                type="number"
                                value={editLogRate}
                                onChange={(e) => {
                                  setEditLogRate(e.target.value);
                                  setEditLogWage(
                                    String(
                                      Math.round(
                                        (Number(editLogUnits) || 0) * (Number(e.target.value) || 0)
                                      )
                                    )
                                  );
                                }}
                                className="rounded border border-[#D4BD98] bg-white px-2 py-1 text-[11px] tabular-nums"
                                placeholder="Rate"
                              />
                              <input
                                type="number"
                                value={editLogWage}
                                onChange={(e) => setEditLogWage(e.target.value)}
                                className="rounded border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-bold tabular-nums"
                                placeholder="Total ₹"
                              />
                              <input
                                type="text"
                                value={editLogNotes}
                                onChange={(e) => setEditLogNotes(e.target.value)}
                                className="rounded border border-[#D4BD98] bg-white px-2 py-1 text-[11px]"
                                placeholder="Notes"
                              />
                              <div className="col-span-2 flex justify-end gap-1 sm:col-span-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingLogId(null)}
                                  className="rounded border border-[#D4BD98] bg-white px-2 py-1 text-[10px]"
                                >
                                  No
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === entry.id}
                                  onClick={() => void handleSaveLogEdit(entry)}
                                  className="rounded bg-[#3D0D0D] px-2.5 py-1 text-[10px] font-bold text-[#FCF7EE]"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
