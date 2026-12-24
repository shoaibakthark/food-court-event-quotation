import {
  BOOKING_STATUS_LIST,
  PACKAGE_CATEGORIES,
  PAYMENT_MODES,
  type BookingInfo,
  type BookingStatus,
  type BookingStatusMeta,
  type EventConversation,
  type MenuItem,
  type PaymentEntry,
  type PaymentMode,
  type QuotationData,
} from '../types/quotation';

export function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatINR(value: number | null | undefined, includeSymbol = true): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  const rounded = Math.round(value);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(rounded);
  return includeSymbol ? `₹ ${formatted}` : formatted;
}

export function formatINRPlain(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(value));
}

export function calculateTotal(items: MenuItem[], totalOverride?: number | null): number {
  if (typeof totalOverride === 'number' && Number.isFinite(totalOverride) && totalOverride > 0) {
    return Math.round(totalOverride);
  }
  return items.reduce((sum, item) => {
    if (typeof item.price === 'number' && Number.isFinite(item.price)) {
      return sum + item.price;
    }
    return sum;
  }, 0);
}

export function hasAnyPrice(items: MenuItem[], totalOverride?: number | null): boolean {
  if (typeof totalOverride === 'number' && Number.isFinite(totalOverride) && totalOverride > 0) {
    return true;
  }
  return items.some(
    (item) => typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0
  );
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseToISODate(raw: string): string {
  if (!raw) return '';
  const s = raw.trim();
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    const m = Math.min(12, Math.max(1, Number(dmy[2])));
    const d = Math.min(31, Math.max(1, Number(dmy[1])));
    return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return '';
}

export function formatDisplayDate(isoOrRaw: string): string {
  if (!isoOrRaw) return '';
  const m = isoOrRaw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    return `${m[3]}/${m[2]}/${m[1]}`;
  }
  return isoOrRaw;
}

export function formatShortEventDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatChatTime(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function formatChatDayDivider(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '';
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (dt.toDateString() === today.toDateString()) return 'Today';
  if (dt.toDateString() === yest.toDateString()) return 'Yesterday';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getAvatarInitials(title: string): string {
  // Strip parenthetical translations like "Nikah (നിക്കാഹ്)" and punctuation so initials are never "N("
  const withoutParens = title.replace(/\([^)]*\)/g, ' ');
  const clean = withoutParens
    .replace(/[—\-–_.,:;!?/\\'"`~*#()[\]{}]+/g, ' ')
    .trim();
  const source = clean || title.replace(/[—\-–()[\]{}]/g, ' ').trim();
  if (!source) return 'FC';
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  }
  const first = Array.from(words[0])[0] || '';
  const second = Array.from(words[1])[0] || '';
  return `${first}${second}`.toUpperCase();
}

export function getAvatarColor(seed: string): string {
  const palette = [
    '#5A1818',
    '#7C4D1E',
    '#1E5641',
    '#2C4A6E',
    '#6B2D5C',
    '#4E3B2B',
    '#8A3B12',
    '#2A5C5A',
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

export function buildQuotationNo(prefix: string, seq: number): string {
  const year = new Date().getFullYear();
  const cleanPrefix = (prefix || 'FC').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'FC';
  return `${cleanPrefix}-${year}-${String(seq).padStart(3, '0')}`;
}

export function buildEmptyQuotation(
  quotationNo: string,
  terms: string[] = ['Prices are subject to final guest count.']
): QuotationData {
  return {
    id: makeId(),
    quotationNo,
    date: formatDisplayDate(todayISO()),
    clientName: '',
    event: '',
    venue: '',
    guestCount: '',
    items: [],
    terms: [...terms],
    customerSignatureLabel: 'Customer Signature',
    authorizedSignatureLabel: 'Authorized Signature',
    showPerPlateBreakdown: true,
    updatedAt: new Date().toISOString(),
  };
}

export function buildWhatsAppSummary(q: QuotationData, booking?: BookingInfo): string {
  const lines: string[] = [];
  lines.push('*FOOD COURT — CATERING & EVENT PLANNERS*');
  lines.push('*EVENT FOOD QUOTATION*');
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  if (q.quotationNo) lines.push(`Quotation No: ${q.quotationNo}`);
  if (q.date) lines.push(`Date: ${q.date}`);
  if (q.clientName) lines.push(`Client: ${q.clientName}`);
  if (q.event) lines.push(`Event: ${q.event}`);
  if (q.venue) lines.push(`Venue: ${q.venue}`);
  if (q.guestCount) lines.push(`No. of Guests: ${q.guestCount}`);
  const normBooking = normalizeBooking(booking);
  if (normBooking.status !== 'enquiry') {
    lines.push(`Booking Status: ${getBookingStatusMeta(normBooking.status).label}`);
  }
  lines.push('');
  if (q.layoutMode === 'package') {
    for (const cat of PACKAGE_CATEGORIES) {
      const group = q.items.filter((i) => (i.category || 'main_course') === cat.id && i.name.trim());
      if (group.length === 0) continue;
      lines.push('');
      lines.push(`*${cat.labelEn}*`);
      group.forEach((item) => {
        lines.push(`• ${item.name}${item.detail ? ` (${item.detail})` : ''}`);
      });
    }
    if (q.items.length === 0) lines.push('(No items added yet)');
  } else {
    lines.push('*MENU ITEMS*');
    const filled = q.items.filter(
      (i) => i.name.trim() || (i.price !== null && i.price !== undefined)
    );
    if (filled.length === 0) {
      lines.push('(No items added yet)');
    } else {
      filled.forEach((item, idx) => {
        const priceText =
          item.price !== null && item.price !== undefined ? formatINR(item.price) : '-';
        const plate =
          q.showPerPlateBreakdown && item.qty && item.rate
            ? ` (${item.qty} × ₹${formatINRPlain(item.rate)})`
            : '';
        lines.push(`${idx + 1}. ${item.name}${plate} — ${priceText}`);
      });
    }
  }
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  const total = calculateTotal(q.items, q.totalAmountOverride);
  lines.push(`*TOTAL AMOUNT: ${hasAnyPrice(q.items, q.totalAmountOverride) ? formatINR(total) : '-'}*`);
  const paid = calculatePaidAmount(normBooking);
  if (paid > 0) {
    const due = calculateBalanceDue(total, normBooking);
    lines.push(`Advance / Paid: ${formatINR(paid)}`);
    if (total > 0) {
      lines.push(due > 0 ? `*Balance Due: ${formatINR(due)}*` : '*Payment Status: Paid in Full ✓*');
    }
  }
  if (q.terms.length > 0) {
    lines.push('');
    lines.push('*Terms & Conditions:*');
    q.terms.forEach((t) => {
      if (t.trim()) lines.push(`• ${t.trim()}`);
    });
  }
  lines.push('');
  lines.push('Thank You!');
  lines.push('Contact: +91 8592901909');
  return lines.join('\n');
}

export function normalizeBooking(booking?: BookingInfo): BookingInfo {
  const validStatuses: BookingStatus[] = ['enquiry', 'confirmed', 'completed', 'cancelled'];
  const status =
    booking && validStatuses.includes(booking.status) ? booking.status : 'enquiry';
  const payments = Array.isArray(booking?.payments)
    ? booking.payments.filter(
        (p) => p && typeof p.amount === 'number' && Number.isFinite(p.amount) && p.amount > 0
      )
    : [];
  return {
    status,
    clientPhone: booking?.clientPhone || '',
    payments,
    notes: booking?.notes || '',
    showOnQuotation: booking?.showOnQuotation,
  };
}

export function getBookingStatusMeta(status?: BookingStatus): BookingStatusMeta {
  return (
    BOOKING_STATUS_LIST.find((s) => s.id === status) || BOOKING_STATUS_LIST[0]
  );
}

export function getPaymentModeLabel(mode: PaymentMode): string {
  return PAYMENT_MODES.find((m) => m.id === mode)?.label || 'Other';
}

export function calculatePaidAmount(booking?: BookingInfo): number {
  if (!booking?.payments || !Array.isArray(booking.payments)) return 0;
  return booking.payments.reduce((sum, p) => {
    if (p && typeof p.amount === 'number' && Number.isFinite(p.amount) && p.amount > 0) {
      return sum + Math.round(p.amount);
    }
    return sum;
  }, 0);
}

export function calculateBalanceDue(totalAmount: number, booking?: BookingInfo): number {
  const total = Math.max(0, Math.round(totalAmount || 0));
  const paid = calculatePaidAmount(booking);
  return Math.max(0, total - paid);
}

export function getOverpaidAmount(totalAmount: number, booking?: BookingInfo): number {
  const total = Math.max(0, Math.round(totalAmount || 0));
  if (total <= 0) return 0;
  const paid = calculatePaidAmount(booking);
  return Math.max(0, paid - total);
}

export function sortPaymentsChronologically(payments: PaymentEntry[]): PaymentEntry[] {
  return [...payments].sort((a, b) => {
    const cmp = (a.date || '').localeCompare(b.date || '');
    if (cmp !== 0) return cmp;
    return (a.createdAt || '').localeCompare(b.createdAt || '');
  });
}

export function buildReceiptNo(prefix: string | undefined, seq: number): string {
  const year = new Date().getFullYear();
  const cleanPrefix =
    (prefix || 'RCP').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'RCP';
  return `${cleanPrefix}-${year}-${String(seq).padStart(3, '0')}`;
}

export function numberToIndianWords(amount: number): string {
  const n = Math.round(Math.abs(amount || 0));
  if (n === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (num: number): string => {
    if (num < 20) return ones[num];
    const t = Math.floor(num / 10);
    const o = num % 10;
    return `${tens[t]}${o ? ` ${ones[o]}` : ''}`;
  };

  const threeDigits = (num: number): string => {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    const parts: string[] = [];
    if (h) parts.push(`${ones[h]} Hundred`);
    if (rem) parts.push(twoDigits(rem));
    return parts.join(' ');
  };

  const parts: string[] = [];
  let rem = n;
  const crore = Math.floor(rem / 10000000);
  if (crore) {
    parts.push(`${threeDigits(crore)} Crore`);
    rem %= 10000000;
  }
  const lakh = Math.floor(rem / 100000);
  if (lakh) {
    parts.push(`${twoDigits(lakh)} Lakh`);
    rem %= 100000;
  }
  const thousand = Math.floor(rem / 1000);
  if (thousand) {
    parts.push(`${twoDigits(thousand)} Thousand`);
    rem %= 1000;
  }
  if (rem) {
    parts.push(threeDigits(rem));
  }

  return `${parts.join(' ')} Rupees Only`;
}

export function buildPaymentReceiptWhatsApp(
  conv: EventConversation,
  selectedPayment?: PaymentEntry | null
): string {
  const q = conv.quotation;
  const booking = normalizeBooking(conv.booking);
  const total = calculateTotal(q.items, q.totalAmountOverride);
  const totalPaid = calculatePaidAmount(booking);
  const balanceDue = calculateBalanceDue(total, booking);
  const statusMeta = getBookingStatusMeta(booking.status);

  const lines: string[] = [];
  lines.push('*FOOD COURT — CATERING & EVENT PLANNERS*');
  lines.push(selectedPayment ? '*PAYMENT RECEIPT*' : '*PAYMENT STATEMENT & RECEIPT*');
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  if (selectedPayment?.receiptNo) lines.push(`Receipt No: ${selectedPayment.receiptNo}`);
  if (q.quotationNo) lines.push(`Quotation No: ${q.quotationNo}`);
  lines.push(`Client: ${q.clientName || conv.title}`);
  if (booking.clientPhone) lines.push(`Phone: ${booking.clientPhone}`);
  if (q.event) lines.push(`Event: ${q.event}`);
  if (conv.eventDate) lines.push(`Event Date: ${formatDisplayDate(conv.eventDate)}`);
  if (q.venue) lines.push(`Venue: ${q.venue}`);
  lines.push(`Booking Status: ${statusMeta.label}`);
  lines.push('');

  if (selectedPayment) {
    lines.push(`*Amount Received: ${formatINR(selectedPayment.amount)}*`);
    lines.push(`(${numberToIndianWords(selectedPayment.amount)})`);
    lines.push(`Payment Date: ${formatDisplayDate(selectedPayment.date)}`);
    lines.push(`Payment For: ${selectedPayment.label || 'Payment'}`);
    lines.push(`Payment Mode: ${getPaymentModeLabel(selectedPayment.mode)}`);
    if (selectedPayment.reference) lines.push(`Ref / UTR: ${selectedPayment.reference}`);
  } else if (booking.payments.length > 0) {
    lines.push('*PAYMENTS RECEIVED*');
    sortPaymentsChronologically(booking.payments).forEach((p, idx) => {
      const ref = p.reference ? ` · Ref: ${p.reference}` : '';
      lines.push(
        `${idx + 1}. ${formatDisplayDate(p.date)} — ${p.label || 'Payment'} (${getPaymentModeLabel(p.mode)}${ref}): *${formatINR(p.amount)}*`
      );
    });
  } else {
    lines.push('(No payments recorded yet)');
  }

  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push(`Total Quotation Amount: ${total > 0 ? formatINR(total) : '-'}`);
  lines.push(`Total Paid: ${formatINR(totalPaid)}`);
  if (total > 0) {
    lines.push(
      balanceDue > 0 ? `*Balance Due: ${formatINR(balanceDue)}*` : '*Balance Due: ₹ 0 (Paid in Full ✓)*'
    );
  }
  lines.push('');
  lines.push('Thank you for choosing Food Court!');
  lines.push('Contact: +91 8592901909');
  return lines.join('\n');
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
