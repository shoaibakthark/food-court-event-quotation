import { forwardRef, useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import {
  PACKAGE_CATEGORIES,
  type BookingInfo,
  type MenuCategory,
  type MenuItem,
  type OutputLanguage,
  type QuotationData,
} from '../types/quotation';
import {
  calculateBalanceDue,
  calculatePaidAmount,
  calculateTotal,
  formatINR,
  formatINRPlain,
  getBookingStatusMeta,
  hasAnyPrice,
  makeId,
  normalizeBooking,
} from '../lib/formatters';
import { classifyMenuCategory } from '../lib/categoryClassifier';
import {
  BottomMiniOrnament,
  BottomTitleFlourish,
  ChefHatWatermark,
  CornerFlourish,
  SubtleFloralCorner,
  ThankYouDividerSide,
  TopTitleFlourish,
} from './Ornaments';

interface QuotationTemplateProps {
  quotation: QuotationData;
  booking?: BookingInfo;
  outputLanguage?: OutputLanguage;
  minRows?: number;
  interactive?: boolean;
  onChange?: (updated: QuotationData) => void;
}

interface InlineTextFieldProps {
  value: string;
  placeholder?: string;
  className?: string;
  interactive?: boolean;
  onCommit: (next: string) => void;
  ariaLabel: string;
  align?: 'left' | 'right' | 'center';
}

function InlineTextField({
  value,
  placeholder = '',
  className = '',
  interactive = true,
  onCommit,
  ariaLabel,
  align = 'left',
}: InlineTextFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const alignClass =
    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';

  if (interactive && editing) {
    return (
      <input
        autoFocus
        type="text"
        aria-label={ariaLabel}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setEditing(false);
          if (draft !== value) onCommit(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            setEditing(false);
            if (draft !== value) onCommit(draft);
          } else if (e.key === 'Escape') {
            setEditing(false);
            setDraft(value);
          }
        }}
        className={`w-full rounded bg-[#FFFDF8] px-1.5 py-0.5 outline-none ring-1 ring-[#B38A56] ${alignClass} ${className}`}
      />
    );
  }

  return (
    <span
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      title={interactive ? `Click to edit ${ariaLabel}` : undefined}
      onClick={() => {
        if (!interactive) return;
        setDraft(value);
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (!interactive) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setDraft(value);
          setEditing(true);
        }
      }}
      className={`block min-h-[1.3em] w-full truncate transition-colors ${
        interactive ? 'cursor-text rounded px-1 hover:bg-[#B38A56]/10' : ''
      } ${alignClass} ${className}`}
    >
      {value || (interactive ? <span className="opacity-0">{placeholder || '\u00A0'}</span> : '\u00A0')}
    </span>
  );
}

export const QuotationTemplate = forwardRef<HTMLDivElement, QuotationTemplateProps>(
  function QuotationTemplate(
    { quotation, booking, outputLanguage = 'en', minRows = 17, interactive = true, onChange },
    ref
  ) {
    const [editingRow, setEditingRow] = useState<{ index: number; field: 'name' | 'price' } | null>(
      null
    );
    const [rowDraft, setRowDraft] = useState('');
    const [editingPkgItemId, setEditingPkgItemId] = useState<string | null>(null);
    const [pkgDraft, setPkgDraft] = useState('');
    const [editingPkgTotal, setEditingPkgTotal] = useState(false);
    const [pkgTotalDraft, setPkgTotalDraft] = useState('');

    const isPackage = quotation.layoutMode === 'package';
    const total = calculateTotal(quotation.items, quotation.totalAmountOverride);
    const showTotal = hasAnyPrice(quotation.items, quotation.totalAmountOverride);
    const normBooking = normalizeBooking(booking);
    const bookingStatusMeta = getBookingStatusMeta(normBooking.status);
    const paidAmount = calculatePaidAmount(normBooking);
    const balanceDue = calculateBalanceDue(total, normBooking);
    const showPaymentStrip =
      normBooking.showOnQuotation === true ||
      (normBooking.showOnQuotation !== false &&
        (paidAmount > 0 || normBooking.status === 'cancelled'));
    const rowCount = Math.max(minRows, quotation.items.length);
    const rows: Array<MenuItem | null> = Array.from(
      { length: rowCount },
      (_, i) => quotation.items[i] ?? null
    );

    const updateHeader = <K extends keyof QuotationData>(key: K, value: QuotationData[K]) => {
      if (!onChange) return;
      onChange({ ...quotation, [key]: value, updatedAt: new Date().toISOString() });
    };

    const commitRowEdit = (index: number, field: 'name' | 'price', raw: string) => {
      if (!onChange) return;
      const nextItems = [...quotation.items];
      while (nextItems.length <= index) {
        if (!raw.trim()) {
          setEditingRow(null);
          return;
        }
        nextItems.push({ id: makeId(), name: '', price: null });
      }

      const current = { ...nextItems[index] };
      if (field === 'name') {
        current.name = raw.trim();
        current.category = current.category || classifyMenuCategory(current.name);
      } else {
        const cleaned = raw.replace(/[^0-9.]/g, '');
        if (!cleaned) {
          current.price = null;
          current.qty = null;
          current.rate = null;
        } else {
          const parsed = Math.round(Number(cleaned));
          current.price = Number.isFinite(parsed) ? parsed : null;
          if (current.qty && current.rate && current.qty * current.rate !== current.price) {
            current.qty = null;
            current.rate = null;
          }
        }
      }

      nextItems[index] = current;
      while (
        nextItems.length > 0 &&
        !nextItems[nextItems.length - 1].name.trim() &&
        (nextItems[nextItems.length - 1].price === null ||
          nextItems[nextItems.length - 1].price === undefined)
      ) {
        nextItems.pop();
      }

      onChange({ ...quotation, items: nextItems, updatedAt: new Date().toISOString() });
      setEditingRow(null);
    };

    const deleteRow = (index: number) => {
      if (!onChange || index >= quotation.items.length) return;
      onChange({
        ...quotation,
        items: quotation.items.filter((_, i) => i !== index),
        updatedAt: new Date().toISOString(),
      });
    };

    // Package Menu inline helpers
    const commitPkgItemEdit = (id: string, raw: string) => {
      setEditingPkgItemId(null);
      if (!onChange) return;
      const trimmed = raw.trim();
      if (!trimmed) {
        onChange({
          ...quotation,
          items: quotation.items.filter((i) => i.id !== id),
          updatedAt: new Date().toISOString(),
        });
        return;
      }
      const paren = trimmed.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
      const nextName = paren ? paren[1].trim() : trimmed;
      const nextDetail = paren ? paren[2].trim() : undefined;
      onChange({
        ...quotation,
        items: quotation.items.map((i) =>
          i.id === id ? { ...i, name: nextName, detail: nextDetail } : i
        ),
        updatedAt: new Date().toISOString(),
      });
    };

    const addPkgItem = (category: MenuCategory) => {
      if (!onChange) return;
      const id = makeId();
      onChange({
        ...quotation,
        items: [...quotation.items, { id, name: 'New item', category, price: null }],
        updatedAt: new Date().toISOString(),
      });
      setPkgDraft('New item');
      setEditingPkgItemId(id);
    };

    const deletePkgItem = (id: string) => {
      if (!onChange) return;
      onChange({
        ...quotation,
        items: quotation.items.filter((i) => i.id !== id),
        updatedAt: new Date().toISOString(),
      });
    };

    const commitPkgTotal = () => {
      setEditingPkgTotal(false);
      if (!onChange) return;
      const cleaned = pkgTotalDraft.replace(/[^0-9]/g, '');
      const num = cleaned ? Math.round(Number(cleaned)) : null;
      onChange({
        ...quotation,
        totalAmountOverride: num && num > 0 ? num : null,
        updatedAt: new Date().toISOString(),
      });
    };

    const updateTerm = (idx: number, val: string) => {
      if (!onChange) return;
      const nextTerms = [...quotation.terms];
      if (!val.trim() && nextTerms.length > 1) {
        nextTerms.splice(idx, 1);
      } else {
        nextTerms[idx] = val;
      }
      onChange({ ...quotation, terms: nextTerms, updatedAt: new Date().toISOString() });
    };

    const addTerm = () => {
      if (!onChange) return;
      onChange({
        ...quotation,
        terms: [...quotation.terms, '50% advance required to confirm booking.'],
        updatedAt: new Date().toISOString(),
      });
    };

    const renderCategorySection = (catId: MenuCategory) => {
      const meta = PACKAGE_CATEGORIES.find((c) => c.id === catId)!;
      const groupItems = quotation.items.filter(
        (i) => (i.category || classifyMenuCategory(i.name)) === catId
      );
      if (groupItems.length === 0 && !interactive) return null;
      const heading = outputLanguage === 'ml' ? meta.labelMl : meta.labelEn;

      return (
        <div
          key={catId}
          data-export-ignore={groupItems.length === 0 ? 'true' : undefined}
          className={`group/cat ${groupItems.length === 0 ? 'no-print opacity-50 hover:opacity-100' : ''}`}
        >
          <div className="mb-[5px] border-b border-[#D2B686] pb-[2px]">
            <h3
              className="font-quotation-serif text-[13.5px] font-bold tracking-[0.03em]"
              style={{ color: '#3B0D0D' }}
            >
              {heading}
            </h3>
          </div>

          <ul className="space-y-[3px] pl-[4px]">
            {groupItems.map((item) => {
              const isEditing = interactive && editingPkgItemId === item.id;
              return (
                <li
                  key={item.id}
                  className="group/item relative flex items-start gap-[7px] pr-[20px] text-[12.6px] leading-[1.32] text-[#221210]"
                >
                  <span className="mt-[1px] shrink-0 text-[12px] font-bold text-[#3B0D0D]">•</span>
                  <div
                    className={`font-ml-text min-w-0 flex-1 ${
                      interactive ? 'cursor-text rounded px-0.5 hover:bg-[#B38A56]/10' : ''
                    }`}
                    onClick={() => {
                      if (!interactive || isEditing) return;
                      setPkgDraft(item.detail ? `${item.name} (${item.detail})` : item.name);
                      setEditingPkgItemId(item.id);
                    }}
                  >
                    {isEditing ? (
                      <input
                        autoFocus
                        type="text"
                        value={pkgDraft}
                        onChange={(e) => setPkgDraft(e.target.value)}
                        onBlur={() => commitPkgItemEdit(item.id, pkgDraft)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitPkgItemEdit(item.id, pkgDraft);
                          if (e.key === 'Escape') setEditingPkgItemId(null);
                        }}
                        className="w-full rounded bg-[#FFFDF8] px-1 py-0.5 text-[12.5px] outline-none ring-1 ring-[#B38A56]"
                      />
                    ) : (
                      <>
                        <span className="font-medium text-[#221210]">{item.name}</span>
                        {item.detail && (
                          <div className="mt-[1px] text-[11px] font-normal leading-[1.28] text-[#3F2A24]">
                            ( {item.detail} )
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {interactive && (
                    <button
                      type="button"
                      data-export-ignore="true"
                      title="Remove item"
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePkgItem(item.id);
                      }}
                      className="no-print absolute top-0 right-0 hidden h-[18px] w-[18px] items-center justify-center rounded text-[#8E2A2A] hover:bg-[#8E2A2A]/10 group-hover/item:flex"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {interactive && (
            <button
              type="button"
              data-export-ignore="true"
              onClick={() => addPkgItem(catId)}
              className="no-print mt-1 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium text-[#8C683B] opacity-0 transition hover:bg-[#B38A56]/12 group-hover/cat:opacity-100"
            >
              <Plus className="h-2.5 w-2.5" /> Add to {meta.labelEn.toLowerCase()}
            </button>
          )}
        </div>
      );
    };

    const leftCategories = PACKAGE_CATEGORIES.filter((c) => c.column === 'left');
    const rightCategories = PACKAGE_CATEGORIES.filter((c) => c.column === 'right');

    return (
      <div
        ref={ref}
        className="quotation-sheet-root quotation-paper relative mx-auto w-[760px] select-none overflow-hidden shadow-[0_18px_55px_rgba(45,16,12,0.18)]"
        style={{
          minHeight: '1140px',
          color: '#2B1B17',
          fontFamily: '"Inter", "Noto Sans Malayalam", system-ui, sans-serif',
        }}
      >
        {/* Subtle floral corner background accents */}
        <SubtleFloralCorner position="top-right" />
        <SubtleFloralCorner position="bottom-left" />

        {/* Outer double gold frame matching uploaded template */}
        <div
          className="pointer-events-none absolute inset-[10px] rounded-[2px]"
          style={{ border: '1.6px solid #B38A56' }}
        />
        <div
          className="pointer-events-none absolute inset-[15px] rounded-[2px]"
          style={{ border: '0.9px solid #C9AE80' }}
        />

        {/* Four ornamental antique gold corner flourishes */}
        <CornerFlourish position="top-left" />
        <CornerFlourish position="top-right" />
        <CornerFlourish position="bottom-left" />
        <CornerFlourish position="bottom-right" />

        {/* Main inner document body */}
        <div className="relative z-10 flex min-h-[1140px] flex-col px-[28px] pt-[24px] pb-[20px]">
          {/* TOP HEADER: Logo (Left) | Title (Center) | Quote No & Date (Right) */}
          <div className="grid grid-cols-[156px_1fr_196px] items-center gap-2 pb-[14px]">
            {/* Brand Logo Badge (exact extracted PNG) */}
            <div className="flex items-center justify-center pl-[2px] pt-[2px]">
              <img
                src="/food-court-logo.png"
                alt="Food Court Catering & Event Planners"
                className="h-[148px] w-[148px] rounded-full object-contain drop-shadow-[0_4px_12px_rgba(40,18,8,0.18)]"
                draggable={false}
              />
            </div>

            {/* Ornate Center Title */}
            <div className="flex flex-col items-center justify-center text-center">
              <TopTitleFlourish />
              <div
                className="font-quotation-serif mt-[2px] text-[25px] font-bold leading-[1.08] tracking-[0.04em]"
                style={{ color: '#3B0D0D' }}
              >
                EVENT FOOD
              </div>
              <h1
                className="font-quotation-serif text-[48px] font-extrabold leading-[0.98] tracking-[0.015em]"
                style={{ color: '#3B0D0D' }}
              >
                QUOTATION
              </h1>
              <div
                className="mt-[6px] text-[10.5px] font-semibold tracking-[0.19em]"
                style={{ color: '#361A14' }}
              >
                PREMIUM CATERING SERVICES
              </div>
              <div className="mt-[4px]">
                <BottomTitleFlourish />
              </div>
            </div>

            {/* Quotation No & Date */}
            <div className="flex flex-col justify-center gap-[18px] pr-[4px] text-[12px] font-medium text-[#35201B]">
              <div className="flex items-baseline gap-1.5">
                <span className="shrink-0 whitespace-nowrap text-[12px]">Quotation No :</span>
                <div className="min-w-0 flex-1 border-b border-[#7B6248] pb-[1px]">
                  <InlineTextField
                    value={quotation.quotationNo}
                    ariaLabel="Quotation Number"
                    interactive={interactive}
                    onCommit={(v) => updateHeader('quotationNo', v)}
                    className="whitespace-nowrap text-[12px] font-semibold tabular-nums text-[#3B0D0D]"
                    align="center"
                  />
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="shrink-0 whitespace-nowrap text-[12px]">Date :</span>
                <div className="min-w-0 flex-1 border-b border-[#7B6248] pb-[1px]">
                  <InlineTextField
                    value={quotation.date}
                    ariaLabel="Date"
                    interactive={interactive}
                    onCommit={(v) => updateHeader('date', v)}
                    className="whitespace-nowrap text-[12px] font-semibold tabular-nums text-[#3B0D0D]"
                    align="center"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* CLIENT DETAILS BOX */}
          <div
            className="mb-[14px] grid grid-cols-[1fr_1px_1fr] items-stretch rounded-[10px] px-[18px] py-[11px]"
            style={{
              backgroundColor: 'rgba(252, 249, 244, 0.92)',
              border: '1.25px solid #B38A56',
            }}
          >
            {/* Left column: Client Name & Event */}
            <div className="flex flex-col justify-center gap-[9px] pr-[18px] text-[13.5px]">
              <div className="flex items-baseline">
                <span className="w-[96px] shrink-0 font-medium text-[#35201B]">Client Name</span>
                <span className="mr-2 font-medium text-[#35201B]">:</span>
                <div className="min-w-0 flex-1 border-b border-[#7A6146] pb-[1px]">
                  <InlineTextField
                    value={quotation.clientName}
                    ariaLabel="Client Name"
                    interactive={interactive}
                    onCommit={(v) => updateHeader('clientName', v)}
                    className="font-ml-text text-[13.5px] font-semibold text-[#2E110E]"
                  />
                </div>
              </div>
              <div className="flex items-baseline">
                <span className="w-[96px] shrink-0 font-medium text-[#35201B]">Event</span>
                <span className="mr-2 font-medium text-[#35201B]">:</span>
                <div className="min-w-0 flex-1 border-b border-[#7A6146] pb-[1px]">
                  <InlineTextField
                    value={quotation.event}
                    ariaLabel="Event"
                    interactive={interactive}
                    onCommit={(v) => updateHeader('event', v)}
                    className="font-ml-text text-[13.5px] font-semibold text-[#2E110E]"
                  />
                </div>
              </div>
            </div>

            {/* Middle vertical gold divider */}
            <div className="my-[2px] w-[1px] bg-[#B8955C]" />

            {/* Right column: Venue & No. of Guests */}
            <div className="flex flex-col justify-center gap-[9px] pl-[18px] text-[13.5px]">
              <div className="flex items-baseline">
                <span className="w-[100px] shrink-0 font-medium text-[#35201B]">Venue</span>
                <span className="mr-2 font-medium text-[#35201B]">:</span>
                <div className="min-w-0 flex-1 border-b border-[#7A6146] pb-[1px]">
                  <InlineTextField
                    value={quotation.venue}
                    ariaLabel="Venue"
                    interactive={interactive}
                    onCommit={(v) => updateHeader('venue', v)}
                    className="font-ml-text text-[13.5px] font-semibold text-[#2E110E]"
                  />
                </div>
              </div>
              <div className="flex items-baseline">
                <span className="w-[100px] shrink-0 font-medium text-[#35201B]">No. of Guests</span>
                <span className="mr-2 font-medium text-[#35201B]">:</span>
                <div className="min-w-0 flex-1 border-b border-[#7A6146] pb-[1px]">
                  <InlineTextField
                    value={quotation.guestCount}
                    ariaLabel="Number of Guests"
                    interactive={interactive}
                    onCommit={(v) => updateHeader('guestCount', v)}
                    className="font-ml-text text-[13.5px] font-semibold text-[#2E110E]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* MAIN MENU BOX — PACKAGE MENU MODE OR ITEMIZED PRICES MODE */}
          {isPackage ? (
            <div
              className="flex flex-1 flex-col overflow-hidden rounded-[10px]"
              style={{
                border: '1.4px solid #B38A56',
                backgroundColor: '#FCF9F4',
              }}
            >
              {/* Maroon Column Header Bar */}
              <div className="quotation-maroon-bar grid grid-cols-[57%_43%] items-stretch">
                <div className="font-quotation-serif flex h-[38px] items-center justify-center border-r border-[#C9AE80]/60 text-[15px] font-bold tracking-[0.06em] text-[#FCF7EE]">
                  MENU ITEM
                </div>
                <div className="font-quotation-serif flex h-[38px] items-center justify-center text-[15px] font-bold tracking-[0.06em] text-[#FCF7EE]">
                  PRICE (₹)
                </div>
              </div>

              {/* 2-Column Categorized Menu Content matching uploaded Food Court Package image */}
              <div className="grid flex-1 grid-cols-[57%_43%] items-stretch">
                {/* LEFT COLUMN: Welcome Drinks, Starters, Main Course, Breads, Sp Salad */}
                <div className="flex flex-col gap-[11px] border-r border-[#B8955C] px-[18px] py-[12px]">
                  {leftCategories.map((c) => renderCategorySection(c.id))}
                </div>

                {/* RIGHT COLUMN: Desserts, Settings & Others + decorative flourish */}
                <div className="flex flex-col px-[18px] py-[12px]">
                  <div className="flex flex-col gap-[18px]">
                    {rightCategories.map((c) => renderCategorySection(c.id))}
                  </div>
                  <div className="mt-auto flex items-center justify-center pb-[26px] pt-[36px]">
                    <BottomTitleFlourish />
                  </div>
                </div>
              </div>

              {/* FULL-WIDTH MAROON TOTAL AMOUNT BAR (₹ __________) */}
              <div className="quotation-maroon-bar grid grid-cols-[57%_43%] items-stretch border-t border-[#B8955C]/60">
                <div className="font-quotation-serif flex h-[48px] items-center px-[22px] text-[16px] font-bold tracking-[0.05em] text-[#FCF7EE]">
                  TOTAL AMOUNT
                </div>
                <div className="flex h-[48px] items-center justify-end gap-2.5 border-l border-[#C9AE80]/30 px-[24px] text-[#FCF7EE]">
                  <span className="font-quotation-serif text-[20px] font-semibold text-[#FCF7EE]">
                    ₹
                  </span>
                  <div
                    className={`min-w-[170px] border-b-[1.5px] border-[#FCF7EE]/85 pb-[2px] text-center ${
                      interactive ? 'cursor-text hover:bg-white/10' : ''
                    }`}
                    onClick={() => {
                      if (!interactive || editingPkgTotal) return;
                      setPkgTotalDraft(showTotal ? String(Math.round(total)) : '');
                      setEditingPkgTotal(true);
                    }}
                  >
                    {editingPkgTotal ? (
                      <input
                        autoFocus
                        type="text"
                        inputMode="numeric"
                        value={pkgTotalDraft}
                        onChange={(e) => setPkgTotalDraft(e.target.value)}
                        onBlur={commitPkgTotal}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitPkgTotal();
                          if (e.key === 'Escape') setEditingPkgTotal(false);
                        }}
                        className="w-full rounded bg-white/15 px-1 text-center text-[22px] font-bold tabular-nums text-white outline-none ring-1 ring-[#DFC08A]"
                      />
                    ) : (
                      <span className="text-[24px] font-bold leading-none tabular-nums tracking-[0.03em] text-[#FCF7EE]">
                        {showTotal ? formatINRPlain(total) : '\u00A0'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {showPaymentStrip && (
                <div className="grid grid-cols-3 items-center divide-x divide-[#C9AE80]/60 border-t border-[#B8955C] bg-[#F8F1E4] px-[10px] py-[7px] text-[12px]">
                  <div className="flex items-center gap-1.5 px-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B5644]">
                      Status:
                    </span>
                    <span
                      className="rounded-full px-2 py-[1px] text-[10px] font-bold uppercase tracking-wide"
                      style={{
                        backgroundColor: bookingStatusMeta.badgeBg,
                        color: bookingStatusMeta.badgeText,
                        border: `1px solid ${bookingStatusMeta.badgeBorder}`,
                      }}
                    >
                      {bookingStatusMeta.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 px-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B5644]">
                      Advance / Paid:
                    </span>
                    <span className="font-bold tabular-nums text-[#145D3C]">
                      {formatINR(paidAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 px-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B5644]">
                      Balance Due:
                    </span>
                    <span className="font-extrabold tabular-nums text-[#3B0D0D]">
                      {total > 0 ? (balanceDue > 0 ? formatINR(balanceDue) : 'Paid in Full') : '-'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ITEMIZED 17-ROW PRICE TABLE MODE */
            <div
              className="flex flex-1 flex-col overflow-hidden rounded-[10px]"
              style={{
                border: '1.4px solid #B38A56',
                backgroundColor: '#FCF9F4',
              }}
            >
              {/* Table Header */}
              <div className="quotation-maroon-bar grid grid-cols-[61%_39%] items-stretch">
                <div className="font-quotation-serif flex h-[38px] items-center justify-center border-r border-[#C9AE80]/60 text-[15px] font-bold tracking-[0.06em] text-[#FCF7EE]">
                  MENU ITEM
                </div>
                <div className="font-quotation-serif flex h-[38px] items-center justify-center text-[15px] font-bold tracking-[0.06em] text-[#FCF7EE]">
                  PRICE (₹)
                </div>
              </div>

              {/* Table Rows */}
              <div className="flex flex-1 flex-col">
                {rows.map((item, idx) => {
                  const isEditingName =
                    interactive && editingRow?.index === idx && editingRow.field === 'name';
                  const isEditingPrice =
                    interactive && editingRow?.index === idx && editingRow.field === 'price';
                  const hasBreakdown =
                    quotation.showPerPlateBreakdown &&
                    item &&
                    typeof item.qty === 'number' &&
                    item.qty > 0 &&
                    typeof item.rate === 'number' &&
                    item.rate > 0;

                  return (
                    <div
                      key={item?.id ?? `empty-${idx}`}
                      className="group relative grid flex-1 grid-cols-[61%_39%] items-stretch border-b border-[#CFB993]"
                      style={{ minHeight: '36px' }}
                    >
                      <div
                        className={`font-ml-text flex items-center justify-between border-r border-[#B8955C] px-[16px] py-[4px] text-[13.5px] font-medium text-[#2A1412] ${
                          interactive ? 'cursor-text hover:bg-[#B38A56]/[0.06]' : ''
                        }`}
                        onClick={() => {
                          if (!interactive || isEditingName) return;
                          setRowDraft(item?.name ?? '');
                          setEditingRow({ index: idx, field: 'name' });
                        }}
                      >
                        {isEditingName ? (
                          <input
                            autoFocus
                            type="text"
                            value={rowDraft}
                            onChange={(e) => setRowDraft(e.target.value)}
                            onBlur={() => commitRowEdit(idx, 'name', rowDraft)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRowEdit(idx, 'name', rowDraft);
                              else if (e.key === 'Escape') setEditingRow(null);
                            }}
                            className="w-full rounded bg-[#FFFDF8] px-1.5 py-0.5 text-[13.5px] outline-none ring-1 ring-[#B38A56]"
                          />
                        ) : item?.name ? (
                          <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2">
                            <span className="break-words leading-snug text-[#2B1210]">
                              {item.name}
                            </span>
                            {hasBreakdown && (
                              <span className="text-[11px] font-normal text-[#7B5D43]">
                                {item.qty} × ₹{formatINRPlain(item.rate)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#B38A56]/0 transition-opacity group-hover:text-[#B38A56]/50">
                            &nbsp;
                          </span>
                        )}
                      </div>

                      <div
                        className={`relative flex items-center justify-end py-[4px] pl-[16px] pr-[34px] text-[14px] font-semibold tabular-nums text-[#2B1210] ${
                          interactive ? 'cursor-text hover:bg-[#B38A56]/[0.06]' : ''
                        }`}
                        onClick={() => {
                          if (!interactive || isEditingPrice) return;
                          setRowDraft(
                            item && item.price !== null && item.price !== undefined
                              ? String(item.price)
                              : ''
                          );
                          setEditingRow({ index: idx, field: 'price' });
                        }}
                      >
                        {isEditingPrice ? (
                          <input
                            autoFocus
                            type="text"
                            inputMode="numeric"
                            value={rowDraft}
                            onChange={(e) => setRowDraft(e.target.value)}
                            onBlur={() => commitRowEdit(idx, 'price', rowDraft)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRowEdit(idx, 'price', rowDraft);
                              else if (e.key === 'Escape') setEditingRow(null);
                            }}
                            className="w-full rounded bg-[#FFFDF8] px-1.5 py-0.5 text-right text-[14px] tabular-nums outline-none ring-1 ring-[#B38A56]"
                          />
                        ) : item && item.price !== null && item.price !== undefined ? (
                          <span>{formatINRPlain(item.price)}</span>
                        ) : (
                          <span>&nbsp;</span>
                        )}

                        {interactive && item && idx < quotation.items.length && (
                          <button
                            type="button"
                            data-export-ignore="true"
                            title="Remove item"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteRow(idx);
                            }}
                            className="no-print absolute right-[7px] hidden h-[21px] w-[21px] items-center justify-center rounded text-[#8E2A2A] transition hover:bg-[#8E2A2A]/10 group-hover:flex"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* TOTAL AMOUNT BAR */}
              <div className="quotation-maroon-bar grid grid-cols-[61%_39%] items-stretch">
                <div className="font-quotation-serif flex h-[42px] items-center px-[22px] text-[15.5px] font-bold tracking-[0.05em] text-[#FCF7EE]">
                  TOTAL AMOUNT
                </div>
                <div
                  className={`flex h-[42px] items-center border-l border-t border-[#B8955C] bg-[#FCF9F4] pl-[16px] pr-[34px] text-[17px] font-bold tabular-nums text-[#350D0D] ${
                    showTotal ? 'justify-end' : 'justify-center'
                  }`}
                >
                  {showTotal ? formatINR(total) : '-'}
                </div>
              </div>
              {showPaymentStrip && (
                <div className="grid grid-cols-3 items-center divide-x divide-[#C9AE80]/60 border-t border-[#B8955C] bg-[#F8F1E4] px-[10px] py-[7px] text-[12px]">
                  <div className="flex items-center gap-1.5 px-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B5644]">
                      Status:
                    </span>
                    <span
                      className="rounded-full px-2 py-[1px] text-[10px] font-bold uppercase tracking-wide"
                      style={{
                        backgroundColor: bookingStatusMeta.badgeBg,
                        color: bookingStatusMeta.badgeText,
                        border: `1px solid ${bookingStatusMeta.badgeBorder}`,
                      }}
                    >
                      {bookingStatusMeta.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 px-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B5644]">
                      Advance / Paid:
                    </span>
                    <span className="font-bold tabular-nums text-[#145D3C]">
                      {formatINR(paidAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 px-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B5644]">
                      Balance Due:
                    </span>
                    <span className="font-extrabold tabular-nums text-[#3B0D0D]">
                      {total > 0 ? (balanceDue > 0 ? formatINR(balanceDue) : 'Paid in Full') : '-'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TERMS & CONDITIONS + SIGNATURES BOX */}
          <div
            className="relative mt-[14px] grid grid-cols-[50%_1px_50%] items-stretch overflow-hidden rounded-[10px] px-[20px] py-[14px]"
            style={{
              backgroundColor: 'rgba(252, 249, 244, 0.94)',
              border: '1.25px solid #B38A56',
              minHeight: '116px',
            }}
          >
            <ChefHatWatermark />

            <div className="relative z-10 flex flex-col pr-[20px]">
              <div className="mb-[8px] flex items-center gap-2.5">
                <span className="shrink-0 text-[12px] font-bold tracking-[0.04em] text-[#3B0D0D]">
                  TERMS &amp; CONDITIONS
                </span>
                <div className="h-[1px] flex-1 bg-[#B38A56]" />
              </div>
              <ul className="space-y-1 text-[11.5px] leading-snug text-[#2E1E1A]">
                {quotation.terms.map((term, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-[2px] text-[10px] text-[#3B0D0D]">•</span>
                    <div className="min-w-0 flex-1">
                      <InlineTextField
                        value={term}
                        ariaLabel={`Term ${idx + 1}`}
                        interactive={interactive}
                        onCommit={(val) => updateTerm(idx, val)}
                        className="font-ml-text text-[11.5px] text-[#2E1E1A]"
                      />
                    </div>
                  </li>
                ))}
              </ul>
              {interactive && (
                <button
                  type="button"
                  data-export-ignore="true"
                  onClick={addTerm}
                  className="no-print mt-2 inline-flex w-fit items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-[#8C683B] opacity-70 transition hover:bg-[#B38A56]/10 hover:opacity-100"
                >
                  <Plus className="h-3 w-3" /> Add term
                </button>
              )}
            </div>

            <div className="relative z-10 my-[2px] w-[1px] bg-[#B8955C]" />

            <div className="relative z-10 flex flex-col items-center justify-center gap-[22px] pl-[28px] pr-[12px] pt-[12px]">
              <div className="w-full max-w-[240px] text-center">
                <div className="border-b border-[#4D3B32]" />
                <div className="mt-[4px] text-[11px] font-medium text-[#35201B]">
                  {quotation.customerSignatureLabel || 'Customer Signature'}
                </div>
              </div>
              <div className="w-full max-w-[240px] text-center">
                <div className="border-b border-[#4D3B32]" />
                <div className="mt-[4px] text-[11px] font-medium text-[#35201B]">
                  {quotation.authorizedSignatureLabel || 'Authorized Signature'}
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM THANK YOU FOOTER */}
          <div className="mt-[14px] flex flex-col items-center justify-center pb-[4px]">
            <div className="flex w-full items-center justify-center gap-[14px]">
              <ThankYouDividerSide />
              <div
                className="font-quotation-script px-1 text-[37px] leading-none"
                style={{ color: '#3B0D0D' }}
              >
                Thank You!
              </div>
              <ThankYouDividerSide flip />
            </div>
            <div className="mt-[2px]">
              <BottomMiniOrnament />
            </div>
          </div>
        </div>
      </div>
    );
  }
);
