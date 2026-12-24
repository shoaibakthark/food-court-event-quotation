import { useMemo, useState } from 'react';
import { MessageSquarePlus, Search, Trash2, Copy, CalendarDays, X } from 'lucide-react';
import type { BookingStatus, EventConversation } from '../types/quotation';
import {
  calculateBalanceDue,
  calculatePaidAmount,
  calculateTotal,
  formatINRPlain,
  formatShortEventDate,
  getAvatarColor,
  getAvatarInitials,
  getBookingStatusMeta,
  hasAnyPrice,
  normalizeBooking,
  todayISO,
} from '../lib/formatters';

interface EventChatsSidebarProps {
  conversations: EventConversation[];
  activeId: string;
  onSelect: (id: string) => void;
  onNewEvent: () => void;
  onDuplicateEvent: (id: string) => void;
  onDeleteEvent: (id: string) => void;
  canCreateEvent?: boolean;
  canDuplicateEvent?: boolean;
  canDeleteEvent?: boolean;
  canViewPayments?: boolean;
}

type FilterMode = 'all' | 'today' | 'upcoming' | BookingStatus;

export function EventChatsSidebar({
  conversations,
  activeId,
  onSelect,
  onNewEvent,
  onDuplicateEvent,
  onDeleteEvent,
  canCreateEvent = true,
  canDuplicateEvent = true,
  canDeleteEvent = true,
  canViewPayments = true,
}: EventChatsSidebarProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');

  const today = todayISO();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...conversations]
      .filter((conv) => {
        const bStatus = normalizeBooking(conv.booking).status;
        if (filter === 'today' && conv.eventDate !== today) return false;
        if (filter === 'upcoming' && conv.eventDate < today) return false;
        if (
          (filter === 'enquiry' ||
            filter === 'confirmed' ||
            filter === 'completed' ||
            filter === 'cancelled') &&
          bStatus !== filter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          conv.title.toLowerCase().includes(q) ||
          conv.eventDate.toLowerCase().includes(q) ||
          conv.quotation.clientName.toLowerCase().includes(q) ||
          conv.quotation.event.toLowerCase().includes(q) ||
          conv.quotation.venue.toLowerCase().includes(q) ||
          conv.quotation.quotationNo.toLowerCase().includes(q) ||
          conv.quotation.date.toLowerCase().includes(q) ||
          bStatus.includes(q)
        );
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [conversations, search, filter, today]);

  const totalPendingDue = useMemo(() => {
    return conversations.reduce((sum, conv) => {
      const b = normalizeBooking(conv.booking);
      if (b.status === 'cancelled') return sum;
      const tot = calculateTotal(conv.quotation.items, conv.quotation.totalAmountOverride);
      return sum + calculateBalanceDue(tot, b);
    }, 0);
  }, [conversations]);

  return (
    <div className="flex h-full flex-col bg-[#FFFFFF]">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between border-b border-[#E6DAC7] bg-[#F7F2E9] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="font-quotation-serif text-[15px] font-bold tracking-wide text-[#3D0D0D]">
            Event Chats
          </h2>
          <span className="rounded-full bg-[#3D0D0D]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#3D0D0D]">
            {conversations.length}
          </span>
        </div>
        {canCreateEvent && (
          <button
            type="button"
            onClick={onNewEvent}
            className="inline-flex items-center gap-1 rounded-full bg-[#1E7A50] px-2.5 py-1.5 text-[11.5px] font-semibold text-white shadow-sm transition hover:bg-[#176340] active:scale-95"
            title="Create a new event chat"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        )}
      </div>

      {/* Search Bar & Date Filters */}
      <div className="space-y-2 border-b border-[#EAE2D6] bg-[#FAF7F2] px-2.5 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7055]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, event or date..."
            className="w-full rounded-lg border border-[#E0D4C1] bg-white py-1.5 pl-8 pr-7 text-xs text-[#2B1B17] placeholder:text-[#9A846C] focus:border-[#1E7A50] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 text-[#8C7055] hover:text-[#3D0D0D]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {(
            [
              ['all', 'All'],
              ['confirmed', 'Confirmed'],
              ['enquiry', 'Enquiry'],
              ['today', 'Today'],
              ['upcoming', 'Upcoming'],
              ['completed', 'Done'],
              ['cancelled', 'Cancelled'],
            ] as Array<[FilterMode, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition ${
                filter === id
                  ? 'bg-[#D9FDD3] text-[#115235] ring-1 ring-[#99D99B]'
                  : 'bg-[#F0E8DA] text-[#5C4634] hover:bg-[#E5DAC8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#F0EAE0]">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#7D6650]">
            No matching event chats.
            {canCreateEvent && (
              <button
                type="button"
                onClick={onNewEvent}
                className="mt-2 block w-full font-semibold text-[#1E7A50] hover:underline"
              >
                + Start a new event
              </button>
            )}
          </div>
        ) : (
          filtered.map((conv) => {
            const isActive = conv.id === activeId;
            const total = calculateTotal(conv.quotation.items, conv.quotation.totalAmountOverride);
            const showPrice = hasAnyPrice(conv.quotation.items, conv.quotation.totalAmountOverride);
            const b = normalizeBooking(conv.booking);
            const stMeta = getBookingStatusMeta(b.status);
            const paid = calculatePaidAmount(b);
            const due = calculateBalanceDue(total, b);
            const lastUserMsg = [...conv.messages].reverse().find((m) => m.role === 'user');
            const previewText = lastUserMsg
              ? lastUserMsg.text || (lastUserMsg.audioName ? `Voice note: ${lastUserMsg.audioName}` : 'Voice message')
              : conv.quotation.venue || `${conv.quotation.quotationNo} · Tap to add menu`;

            return (
              <div
                key={conv.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(conv.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(conv.id);
                  }
                }}
                className={`group relative flex cursor-pointer items-center gap-2.5 px-3 py-2.5 transition ${
                  isActive
                    ? 'border-l-[3px] border-l-[#1E7A50] bg-[#EFF6EE]'
                    : 'border-l-[3px] border-l-transparent hover:bg-[#F8F4ED]'
                }`}
              >
                {/* Avatar */}
                <div
                  className="font-ml-text flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#FCF7EE] shadow-sm"
                  style={{ backgroundColor: getAvatarColor(conv.id + conv.title) }}
                >
                  {getAvatarInitials(conv.title)}
                </div>

                {/* Main info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-ml-text truncate text-[13px] font-bold text-[#221614]">
                      {conv.title || 'New Event'}
                    </span>
                    <span
                      className={`shrink-0 text-[10px] font-semibold group-hover:hidden ${
                        isActive ? 'text-[#1E7A50]' : 'text-[#826D59]'
                      }`}
                    >
                      {conv.eventDate === today ? 'Today' : formatShortEventDate(conv.eventDate)}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-1.5">
                    <span className="font-ml-text truncate text-[11px] text-[#6E5C4B]">
                      {previewText}
                    </span>
                    {showPrice && (
                      <span className="shrink-0 rounded bg-[#3D0D0D]/8 px-1.5 py-[1px] text-[10px] font-bold tabular-nums text-[#3D0D0D]">
                        ₹{formatINRPlain(total)}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[9.5px] text-[#8B7662]">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-1.5 py-[1px] font-bold"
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
                    {canViewPayments && paid > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-[1px] font-bold tabular-nums ${
                          total > 0 && due === 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {total > 0 && due === 0 ? 'Paid ✓' : `Due ₹${formatINRPlain(due)}`}
                      </span>
                    )}
                    <span className="ml-auto inline-flex items-center gap-0.5 truncate text-[9.5px]">
                      <CalendarDays className="h-2.5 w-2.5 shrink-0" />
                      {conv.quotation.quotationNo}
                    </span>
                  </div>
                </div>

                {/* Hover quick actions — cleanly replaces top-right date on hover */}
                {(canDuplicateEvent || canDeleteEvent) && (
                  <div className="absolute top-2 right-2 hidden items-center gap-0.5 rounded-md border border-[#E2D6C5] bg-white px-0.5 py-0.5 shadow-sm group-hover:flex">
                    {canDuplicateEvent && (
                      <button
                        type="button"
                        title="Duplicate event"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateEvent(conv.id);
                        }}
                        className="rounded p-1 text-[#5A4230] hover:bg-[#F0E8DA]"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    )}
                    {canDeleteEvent && (
                      <button
                        type="button"
                        title="Delete event"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteEvent(conv.id);
                        }}
                        className="rounded p-1 text-[#9E2A2A] hover:bg-[#FDECEC]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Auto-save + Total pending due footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[#EAE2D6] bg-[#F7F2E9] px-3 py-1.5 text-[10.5px] font-medium text-[#6C5845]">
        <span>Auto-saved</span>
        {canViewPayments && totalPendingDue > 0 ? (
          <span className="font-bold tabular-nums text-[#3D0D0D]">
            Due: ₹{formatINRPlain(totalPendingDue)}
          </span>
        ) : (
          <span>Every event saves separately</span>
        )}
      </div>
    </div>
  );
}
