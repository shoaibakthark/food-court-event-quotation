import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  MapPin,
  Users,
  MessageSquare,
  FileSpreadsheet,
  AlertCircle,
  ArrowLeft,
  Wallet,
} from 'lucide-react';
import type { EventConversation } from '../types/quotation';
import {
  calculateBalanceDue,
  calculatePaidAmount,
  calculateTotal,
  formatINR,
  formatINRPlain,
  getAvatarColor,
  getAvatarInitials,
  getBookingStatusMeta,
  hasAnyPrice,
  normalizeBooking,
  todayISO,
} from '../lib/formatters';

interface EventCalendarViewProps {
  conversations: EventConversation[];
  activeId: string;
  onOpenChat: (id: string) => void;
  onOpenSheet: (id: string) => void;
  onOpenPayments: (id: string) => void;
  onCreateEventOnDate: (isoDate: string) => void;
  onRescheduleEvent: (id: string, isoDate: string) => void;
  onClose?: () => void;
  canCreateEvent?: boolean;
  canViewPayments?: boolean;
  canReschedule?: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toISODate(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatLongDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatShortDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function EventCalendarView({
  conversations,
  activeId,
  onOpenChat,
  onOpenSheet,
  onOpenPayments,
  onCreateEventOnDate,
  onRescheduleEvent,
  onClose,
  canCreateEvent = true,
  canViewPayments = true,
  canReschedule = true,
}: EventCalendarViewProps) {
  const today = todayISO();
  const [todayYear, todayMonth] = today.split('-').map(Number);

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth - 1); // 0-indexed
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const activeConv = conversations.find((c) => c.id === activeId);
    return activeConv?.eventDate || today;
  });

  // Map YYYY-MM-DD -> EventConversation[]
  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventConversation[]>();
    for (const conv of conversations) {
      const key = conv.eventDate || today;
      const list = map.get(key) || [];
      list.push(conv);
      map.set(key, list);
    }
    return map;
  }, [conversations, today]);

  // Monthly summary metrics (excluding Cancelled events from active counts/revenue)
  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let count = 0;
    let guests = 0;
    let revenue = 0;
    let collected = 0;
    let due = 0;
    for (const conv of conversations) {
      if ((conv.eventDate || '').startsWith(prefix)) {
        const b = normalizeBooking(conv.booking);
        if (b.status === 'cancelled') continue;
        count += 1;
        const g = parseInt(conv.quotation.guestCount, 10);
        if (Number.isFinite(g) && g > 0) guests += g;
        const evTotal = calculateTotal(conv.quotation.items, conv.quotation.totalAmountOverride);
        revenue += evTotal;
        collected += calculatePaidAmount(b);
        due += calculateBalanceDue(evTotal, b);
      }
    }
    return { count, guests, revenue, collected, due };
  }, [conversations, viewYear, viewMonth]);

  // Build 42-cell (6-week) or 35-cell calendar grid
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    // Leading days from previous month
    const prevMonthIdx = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      cells.push({ iso: toISODate(prevYear, prevMonthIdx, d), day: d, inMonth: false });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toISODate(viewYear, viewMonth, d), day: d, inMonth: true });
    }

    // Trailing days from next month to fill full weeks
    const nextMonthIdx = viewMonth === 11 ? 0 : viewMonth + 1;
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      cells.push({ iso: toISODate(nextYear, nextMonthIdx, nextDay), day: nextDay, inMonth: false });
      nextDay += 1;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonth - 1);
    setSelectedDate(today);
  };

  const selectedEvents = eventsByDate.get(selectedDate) || [];

  const upcomingEvents = useMemo(() => {
    return [...conversations]
      .filter((c) => (c.eventDate || '') >= today)
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
      .slice(0, 6);
  }, [conversations, today]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[#F7F1E6] lg:flex-row">
      {/* MAIN CALENDAR GRID COLUMN */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-4 lg:p-5">
        {/* Calendar Header Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFCDAE] bg-[#FCF9F4] px-3.5 py-2.5 shadow-sm">
          <div className="flex items-center gap-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="hidden items-center gap-1 rounded-lg border border-[#D8C5A5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#3D0D0D] hover:bg-[#F3EADF] lg:inline-flex"
                title="Back to chat & quotation"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <div className="flex items-center gap-1 rounded-xl border border-[#DFCDAE] bg-white p-0.5">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="rounded-lg p-1.5 text-[#3D0D0D] hover:bg-[#F3EADF]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="font-quotation-serif min-w-[146px] px-2 text-center text-sm font-bold text-[#3D0D0D] sm:min-w-[172px] sm:text-base">
                {monthLabel}
              </h2>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="rounded-lg p-1.5 text-[#3D0D0D] hover:bg-[#F3EADF]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={goToday}
              className="rounded-lg border border-[#D4BD98] bg-[#F5ECDD] px-2.5 py-1.5 text-xs font-semibold text-[#3D0D0D] hover:bg-[#EADCC6]"
            >
              Today
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded-full bg-[#3D0D0D]/10 px-2.5 py-1 text-[#3D0D0D]">
                {monthStats.count} Event{monthStats.count === 1 ? '' : 's'}
              </span>
              {monthStats.guests > 0 && (
                <span className="hidden rounded-full bg-[#1E7A50]/10 px-2.5 py-1 text-[#16603E] sm:inline-flex">
                  {formatINRPlain(monthStats.guests)} Guests
                </span>
              )}
              {canViewPayments && monthStats.revenue > 0 && (
                <span className="rounded-full bg-[#B38A56]/20 px-2.5 py-1 tabular-nums text-[#543612]">
                  {formatINR(monthStats.revenue)}
                </span>
              )}
              {canViewPayments && monthStats.collected > 0 && (
                <span className="hidden rounded-full bg-emerald-100 px-2.5 py-1 tabular-nums text-emerald-800 xl:inline-flex">
                  Paid {formatINR(monthStats.collected)}
                </span>
              )}
              {canViewPayments && monthStats.due > 0 && monthStats.collected > 0 && (
                <span className="hidden rounded-full bg-amber-100 px-2.5 py-1 tabular-nums text-amber-900 xl:inline-flex">
                  Due {formatINR(monthStats.due)}
                </span>
              )}
            </div>
            {canCreateEvent && (
              <button
                type="button"
                onClick={() => onCreateEventOnDate(selectedDate)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#1E7A50] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#176340]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Event
              </button>
            )}
          </div>
        </div>

        {/* Calendar Grid Table */}
        <div className="overflow-hidden rounded-2xl border border-[#D8C5A5] bg-white shadow-sm">
          {/* Weekday Row */}
          <div className="grid grid-cols-7 border-b border-[#DFCDAE] bg-[#3D0D0D] text-center text-[11px] font-bold uppercase tracking-wider text-[#FCF7EE]">
            {WEEKDAYS.map((day, i) => (
              <div
                key={day}
                className={`py-2 ${i === 0 ? 'text-[#F0C892]' : ''}`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-[#EDE4D6]">
            {calendarCells.map((cell) => {
              const dayEvents = eventsByDate.get(cell.iso) || [];
              const isToday = cell.iso === today;
              const isSelected = cell.iso === selectedDate;
              const hasConflict = dayEvents.length >= 2;

              return (
                <div
                  key={cell.iso}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDate(cell.iso)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDate(cell.iso);
                    }
                  }}
                  className={`group relative flex min-h-[44px] cursor-pointer flex-col p-1 transition sm:min-h-[96px] sm:p-1.5 ${
                    isSelected
                      ? 'bg-[#EFF7F0] ring-2 ring-inset ring-[#1E7A50]'
                      : cell.inMonth
                        ? 'bg-[#FFFEFB] hover:bg-[#FAF4EA]'
                        : 'bg-[#F5EFE6]/70 text-[#A89681]'
                  }`}
                >
                  {/* Day number + quick add button */}
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold sm:h-6 sm:min-w-[24px] sm:text-xs ${
                        isToday
                          ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                          : cell.inMonth
                            ? 'text-[#2B1B17]'
                            : 'text-[#A89681]'
                      }`}
                    >
                      {cell.day}
                    </span>

                    <div className="flex items-center gap-0.5">
                      {hasConflict && (
                        <span
                          title={`${dayEvents.length} events on this date`}
                          className="hidden rounded-full bg-amber-100 px-1.5 py-[1px] text-[9.5px] font-bold text-amber-800 sm:inline"
                        >
                          {dayEvents.length}
                        </span>
                      )}
                      {canCreateEvent && (
                        <button
                          type="button"
                          aria-label={`Add event on ${cell.iso}`}
                          title={`Book event on ${formatShortDate(cell.iso)}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onCreateEventOnDate(cell.iso);
                          }}
                          className="hidden h-5 w-5 items-center justify-center rounded-full text-[#1E7A50] transition hover:bg-[#1E7A50] hover:text-white group-hover:flex"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile: compact colored dot indicators */}
                  {dayEvents.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-1 sm:hidden">
                      {dayEvents.slice(0, 4).map((ev) => (
                        <span
                          key={ev.id}
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: getAvatarColor(ev.id + ev.title) }}
                        />
                      ))}
                      {dayEvents.length > 4 && (
                        <span className="text-[9px] font-bold text-[#3D0D0D]">+</span>
                      )}
                    </div>
                  )}

                  {/* Desktop/tablet: event pills */}
                  <div className="hidden flex-1 flex-col gap-1 sm:flex">
                    {dayEvents.slice(0, 2).map((ev) => {
                      const evTotal = calculateTotal(ev.quotation.items, ev.quotation.totalAmountOverride);
                      const evBooking = normalizeBooking(ev.booking);
                      const stMeta = getBookingStatusMeta(evBooking.status);
                      const isCancelled = evBooking.status === 'cancelled';
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDate(cell.iso);
                            onOpenChat(ev.id);
                          }}
                          className={`font-ml-text flex w-full items-center gap-1 truncate rounded-md px-1.5 py-[2px] text-left text-[10px] font-semibold text-white shadow-sm transition hover:brightness-110 ${
                            isCancelled ? 'line-through opacity-55' : ''
                          }`}
                          style={{ backgroundColor: getAvatarColor(ev.id + ev.title) }}
                          title={`${ev.title} (${stMeta.label})${evTotal > 0 ? ` · ${formatINR(evTotal)}` : ''}`}
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full ring-1 ring-white/70"
                            style={{ backgroundColor: stMeta.dotColor }}
                          />
                          <span className="truncate">{ev.title}</span>
                        </button>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <span className="px-1 text-[10px] font-bold text-[#7B5A3A]">
                        +{dayEvents.length - 2} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT AGENDA PANEL: Selected Date + Upcoming Events */}
      <aside className="flex max-h-[44%] w-full shrink-0 flex-col overflow-hidden border-t border-[#DCD0BD] bg-[#FCF9F4] lg:max-h-none lg:w-[340px] lg:border-t-0 lg:border-l xl:w-[368px]">
        <div className="border-b border-[#E5D8C3] bg-[#F5EEE2] px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                <CalendarDays className="h-3.5 w-3.5 text-[#1E7A50]" />
                Selected Date
              </div>
              <h3 className="mt-0.5 text-[14px] font-bold text-[#2B1B17]">
                {formatLongDate(selectedDate)}
              </h3>
            </div>
            {canCreateEvent && (
              <button
                type="button"
                onClick={() => onCreateEventOnDate(selectedDate)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1E7A50] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#176340]"
              >
                <Plus className="h-3.5 w-3.5" />
                Book
              </button>
            )}
          </div>

          {selectedEvents.length >= 2 && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span>
                {selectedEvents.length} events on this day — check kitchen &amp; staff capacity.
              </span>
            </div>
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
          {/* Events on selected date */}
          {selectedEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D8C5A5] bg-white/70 px-4 py-6 text-center text-xs text-[#7B5A3A]">
              No events booked for this date yet.
              {canCreateEvent && (
                <button
                  type="button"
                  onClick={() => onCreateEventOnDate(selectedDate)}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#3D0D0D] px-3 py-1.5 text-[11.5px] font-semibold text-[#FCF7EE] hover:bg-[#521515]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Event Quotation
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedEvents.map((ev) => {
                const total = calculateTotal(ev.quotation.items, ev.quotation.totalAmountOverride);
                const showTotal = hasAnyPrice(ev.quotation.items, ev.quotation.totalAmountOverride);
                const b = normalizeBooking(ev.booking);
                const stMeta = getBookingStatusMeta(b.status);
                const paid = calculatePaidAmount(b);
                const due = calculateBalanceDue(total, b);
                return (
                  <div
                    key={ev.id}
                    className={`rounded-xl border bg-white p-3 shadow-sm transition ${
                      ev.id === activeId
                        ? 'border-[#1E7A50] ring-1 ring-[#1E7A50]/25'
                        : 'border-[#DFCDAE] hover:border-[#B38A56]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className="font-ml-text flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#FCF7EE]"
                        style={{ backgroundColor: getAvatarColor(ev.id + ev.title) }}
                      >
                        {getAvatarInitials(ev.title)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-ml-text truncate text-[13px] font-bold text-[#221614]">
                            {ev.title}
                          </h4>
                          <span
                            className="shrink-0 inline-flex items-center gap-1 rounded-full px-1.5 py-[1px] text-[9.5px] font-bold"
                            style={{
                              backgroundColor: stMeta.badgeBg,
                              color: stMeta.badgeText,
                              border: `1px solid ${stMeta.badgeBorder}`,
                            }}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: stMeta.dotColor }}
                            />
                            {stMeta.shortLabel}
                          </span>
                        </div>

                        <div className="mt-1 space-y-0.5 text-[11px] text-[#64503E]">
                          {ev.quotation.venue && (
                            <div className="font-ml-text flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 shrink-0 text-[#9B723E]" />
                              <span className="truncate">{ev.quotation.venue}</span>
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                            {ev.quotation.guestCount && (
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3 w-3 text-[#1E7A50]" />
                                {ev.quotation.guestCount}
                              </span>
                            )}
                            <span className="font-bold tabular-nums text-[#3D0D0D]">
                              {showTotal ? formatINR(total) : '₹ 0'}
                            </span>
                            <span className="text-[10px] font-semibold text-[#7B6248]">
                              {ev.quotation.quotationNo}
                            </span>
                          </div>
                          {canViewPayments && paid > 0 && (
                            <div className="flex items-center gap-2 text-[10.5px] font-bold tabular-nums">
                              <span className="text-[#145D3C]">Paid {formatINR(paid)}</span>
                              <span className="text-[#B8955C]">·</span>
                              <span className={total > 0 && due === 0 ? 'text-[#145D3C]' : 'text-[#8A4E13]'}>
                                {total > 0 && due === 0 ? 'Settled ✓' : `Due ${formatINR(due)}`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions + Reschedule Date */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#EFE6D8] pt-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenChat(ev.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1E7A50] px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-[#176340]"
                        >
                          <MessageSquare className="h-3 w-3" />
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSheet(ev.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-[#FAF4EA] px-2 py-1 text-[10.5px] font-semibold text-[#3D0D0D] hover:bg-[#EFE2CE]"
                        >
                          <FileSpreadsheet className="h-3 w-3" />
                          Sheet
                        </button>
                        {canViewPayments && (
                          <button
                            type="button"
                            onClick={() => onOpenPayments(ev.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#B38A56] bg-[#3D0D0D] px-2 py-1 text-[10.5px] font-semibold text-[#FCF7EE] hover:bg-[#521515]"
                          >
                            <Wallet className="h-3 w-3 text-[#DFC08A]" />
                            Pay
                          </button>
                        )}
                      </div>

                      {canReschedule && (
                        <label
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E0D4C1] bg-[#FCF9F4] px-1.5 py-0.5 text-[10px] font-medium text-[#6B5644]"
                          title="Reschedule event date"
                        >
                          <input
                            type="date"
                            value={ev.eventDate}
                            onChange={(e) => {
                              if (e.target.value) {
                                onRescheduleEvent(ev.id, e.target.value);
                                setSelectedDate(e.target.value);
                              }
                            }}
                            className="bg-transparent text-[10.5px] font-semibold text-[#3D0D0D] focus:outline-none"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Upcoming Events list across months */}
          {upcomingEvents.length > 0 && (
            <div className="border-t border-[#E6DAC7] pt-3">
              <h4 className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                Upcoming Schedule
              </h4>
              <div className="space-y-1.5">
                {upcomingEvents.map((ev) => {
                  const total = calculateTotal(ev.quotation.items, ev.quotation.totalAmountOverride);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        setSelectedDate(ev.eventDate);
                        const [y, m] = ev.eventDate.split('-').map(Number);
                        if (y && m) {
                          setViewYear(y);
                          setViewMonth(m - 1);
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#EAE0CE] bg-white px-2.5 py-1.5 text-left transition hover:border-[#B38A56]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-ml-text truncate text-[12px] font-semibold text-[#2B1B17]">
                          {ev.title}
                        </div>
                        <div className="text-[10.5px] text-[#7D6650]">
                          {formatShortDate(ev.eventDate)}
                          {ev.quotation.guestCount ? ` · ${ev.quotation.guestCount} guests` : ''}
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[#3D0D0D]">
                        {total > 0 ? `₹${formatINRPlain(total)}` : '-'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
