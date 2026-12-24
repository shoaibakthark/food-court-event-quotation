import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Receipt,
  CheckCircle2,
  Plus,
  Trash2,
  Download,
  FileText,
  Printer,
  Share2,
  Loader2,
  Wallet,
  Phone,
  AlertTriangle,
} from 'lucide-react';
import {
  BOOKING_STATUS_LIST,
  PAYMENT_MODES,
  type BookingInfo,
  type BookingStatus,
  type EventConversation,
  type PaymentEntry,
  type PaymentMode,
} from '../types/quotation';
import {
  buildPaymentReceiptWhatsApp,
  calculateBalanceDue,
  calculatePaidAmount,
  calculateTotal,
  formatDisplayDate,
  formatINR,
  formatINRPlain,
  getBookingStatusMeta,
  getOverpaidAmount,
  getPaymentModeLabel,
  makeId,
  normalizeBooking,
  sortPaymentsChronologically,
  todayISO,
} from '../lib/formatters';
import { exportReceiptAsPdf, exportReceiptAsPng } from '../lib/exportQuotation';
import { PaymentReceiptTemplate } from './PaymentReceiptTemplate';

interface PaymentTrackerModalProps {
  open: boolean;
  initialTab?: 'tracker' | 'receipt';
  conversation: EventConversation | null;
  allocateReceiptNo: () => string;
  onUpdateBooking: (eventId: string, nextBooking: BookingInfo) => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
  canDeletePayments?: boolean;
}

const RECEIPT_BASE_WIDTH = 760;

export function PaymentTrackerModal({
  open,
  initialTab = 'tracker',
  conversation,
  allocateReceiptNo,
  onUpdateBooking,
  onToast,
  onClose,
  canDeletePayments = true,
}: PaymentTrackerModalProps) {
  const [activeTab, setActiveTab] = useState<'tracker' | 'receipt'>(initialTab);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>('all'); // 'all' = consolidated statement
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);

  // Add payment form state
  const [amountInput, setAmountInput] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMode, setPayMode] = useState<PaymentMode>('upi');
  const [payLabel, setPayLabel] = useState('Advance');
  const [payRef, setPayRef] = useState('');
  const [autoConfirm, setAutoConfirm] = useState(true);

  const receiptRef = useRef<HTMLDivElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const [receiptScale, setReceiptScale] = useState(0.72);
  const [receiptHeight, setReceiptHeight] = useState(960);

  const booking = useMemo(() => normalizeBooking(conversation?.booking), [conversation?.booking]);
  const total = useMemo(
    () =>
      conversation
        ? calculateTotal(conversation.quotation.items, conversation.quotation.totalAmountOverride)
        : 0,
    [conversation]
  );
  const totalPaid = useMemo(() => calculatePaidAmount(booking), [booking]);
  const balanceDue = useMemo(() => calculateBalanceDue(total, booking), [total, booking]);
  const overpaid = useMemo(() => getOverpaidAmount(total, booking), [total, booking]);
  const paidPercent = total > 0 ? Math.min(100, Math.round((totalPaid / total) * 100)) : 0;
  const sortedPayments = useMemo(
    () => sortPaymentsChronologically(booking.payments),
    [booking.payments]
  );
  const selectedPayment: PaymentEntry | null =
    selectedPaymentId === 'all'
      ? null
      : sortedPayments.find((p) => p.id === selectedPaymentId) || null;

  // Reset form defaults cleanly whenever opening for an event
  useEffect(() => {
    if (!open || !conversation) return;
    setActiveTab(initialTab);
    setConfirmDeleteId(null);
    setSelectedPaymentId('all');
    setPayDate(todayISO());
    setPayRef('');
    setAmountInput('');
    setPayLabel(booking.payments.length === 0 ? 'Advance' : balanceDue > 0 ? 'Balance Payment' : 'Installment');
    setAutoConfirm(booking.status === 'enquiry');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversation?.id, initialTab]);

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Keep receipt preview responsive to modal width
  useEffect(() => {
    if (!open || activeTab !== 'receipt') return;
    const wrap = previewWrapRef.current;
    if (!wrap) return;
    const recalc = () => {
      const avail = wrap.clientWidth - 24;
      setReceiptScale(avail > 0 ? Math.min(0.95, Math.max(0.36, avail / RECEIPT_BASE_WIDTH)) : 0.7);
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [open, activeTab]);

  useEffect(() => {
    if (!open || activeTab !== 'receipt') return;
    const el = receiptRef.current;
    if (!el) return;
    const updateH = () => setReceiptHeight(el.offsetHeight || 960);
    updateH();
    const ro = new ResizeObserver(updateH);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, activeTab, selectedPaymentId, sortedPayments.length]);

  if (!open || !conversation) return null;

  const statusMeta = getBookingStatusMeta(booking.status);

  const handleStatusChange = (status: BookingStatus) => {
    onUpdateBooking(conversation.id, { ...booking, status });
    onToast(`Status updated to ${getBookingStatusMeta(status).label}`, 'info');
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.round(Number(amountInput.replace(/[^0-9.]/g, '')));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      onToast('Enter a valid payment amount greater than 0.', 'error');
      return;
    }

    const receiptNo = allocateReceiptNo();
    const entry: PaymentEntry = {
      id: makeId(),
      date: payDate || todayISO(),
      amount: numeric,
      mode: payMode,
      label: payLabel.trim() || 'Payment',
      reference: payRef.trim() || undefined,
      receiptNo,
      createdAt: new Date().toISOString(),
    };

    const nextStatus: BookingStatus =
      booking.status === 'enquiry' && autoConfirm ? 'confirmed' : booking.status;

    const nextPayments = [...booking.payments, entry];
    onUpdateBooking(conversation.id, {
      ...booking,
      status: nextStatus,
      payments: nextPayments,
    });

    setAmountInput('');
    setPayRef('');
    setPayLabel(total > 0 && totalPaid + numeric >= total ? 'Final Balance' : 'Installment');
    setSelectedPaymentId(entry.id);
    onToast(
      `Recorded ${formatINR(numeric)} (${receiptNo})${
        nextStatus !== booking.status ? ' · Marked Confirmed' : ''
      }`,
      'success'
    );
  };

  const handleDeletePayment = (paymentId: string) => {
    const nextPayments = booking.payments.filter((p) => p.id !== paymentId);
    onUpdateBooking(conversation.id, { ...booking, payments: nextPayments });
    setConfirmDeleteId(null);
    if (selectedPaymentId === paymentId) setSelectedPaymentId('all');
    onToast('Removed payment entry', 'info');
  };

  const handleDownloadPng = async () => {
    if (!receiptRef.current) return;
    setExporting('png');
    try {
      const refName = selectedPayment?.receiptNo || `Statement-${conversation.quotation.quotationNo}`;
      const file = await exportReceiptAsPng(
        receiptRef.current,
        refName,
        conversation.quotation.clientName || conversation.title
      );
      onToast(`Downloaded ${file}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Receipt PNG export failed', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!receiptRef.current) return;
    setExporting('pdf');
    try {
      const refName = selectedPayment?.receiptNo || `Statement-${conversation.quotation.quotationNo}`;
      const file = await exportReceiptAsPdf(
        receiptRef.current,
        refName,
        conversation.quotation.clientName || conversation.title
      );
      onToast(`Downloaded ${file}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Receipt PDF export failed', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handlePrintReceipt = () => {
    document.body.classList.add('print-receipt-mode');
    const cleanup = () => {
      document.body.classList.remove('print-receipt-mode');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 80);
  };

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(
        buildPaymentReceiptWhatsApp(conversation, selectedPayment)
      );
      onToast(
        selectedPayment
          ? 'Copied WhatsApp payment receipt!'
          : 'Copied WhatsApp payment statement!',
        'success'
      );
    } catch {
      onToast('Could not copy automatically — please try again.', 'error');
    }
  };

  const quickFillAmount = (value: number) => {
    if (value > 0) setAmountInput(String(Math.round(value)));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Booking Status and Payment Tracker"
      className="payment-tracker-dialog fixed inset-0 z-50 flex items-center justify-center bg-[#200909]/60 p-2 backdrop-blur-[2px] sm:p-4"
    >
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#B38A56] bg-[#FCF9F4] shadow-2xl">
        {/* MODAL HEADER */}
        <div className="no-print flex items-center justify-between gap-3 bg-[#3D0D0D] px-4 py-3 text-[#FCF7EE] sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DFC08A]/40 bg-white/10 text-[#DFC08A]">
              <Wallet className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-quotation-serif truncate text-[15px] font-bold tracking-wide sm:text-[17px]">
                  Booking &amp; Payments
                </h2>
                <span
                  className="shrink-0 rounded-full px-2 py-[1px] text-[10px] font-bold uppercase tracking-wide"
                  style={{
                    backgroundColor: statusMeta.badgeBg,
                    color: statusMeta.badgeText,
                  }}
                >
                  {statusMeta.label}
                </span>
              </div>
              <p className="font-ml-text truncate text-[11px] text-[#DFC08A]/90">
                {conversation.title} · {conversation.quotation.quotationNo}
                {conversation.eventDate ? ` · ${formatDisplayDate(conversation.eventDate)}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment tracker"
            className="shrink-0 rounded-lg p-1.5 text-[#FCF7EE]/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* TABS */}
        <div className="no-print flex items-center justify-between gap-2 border-b border-[#DFCDAE] bg-[#F2EADE] px-3 py-1.5 sm:px-5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('tracker')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                activeTab === 'tracker'
                  ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
                  : 'text-[#5A4234] hover:bg-white/70'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Status &amp; Payments</span>
              {sortedPayments.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-[1px] text-[10px] font-bold ${
                    activeTab === 'tracker'
                      ? 'bg-[#DFC08A] text-[#2B0909]'
                      : 'bg-[#3D0D0D]/10 text-[#3D0D0D]'
                  }`}
                >
                  {sortedPayments.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('receipt')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                activeTab === 'receipt'
                  ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
                  : 'text-[#5A4234] hover:bg-white/70'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>Receipt / PDF</span>
            </button>
          </div>

          <div className="hidden items-center gap-3 text-xs font-bold sm:flex">
            <span className="tabular-nums text-[#145D3C]">Paid: {formatINR(totalPaid)}</span>
            <span className="h-3.5 w-[1px] bg-[#C9AE80]" />
            <span className="tabular-nums text-[#3D0D0D]">
              {total > 0
                ? balanceDue > 0
                  ? `Due: ${formatINR(balanceDue)}`
                  : 'Settled ✓'
                : 'Total: ₹ 0'}
            </span>
          </div>
        </div>

        {/* BODY */}
        {activeTab === 'tracker' ? (
          <div className="no-print flex-1 space-y-4 overflow-y-auto p-3.5 sm:p-5">
            {/* 1. BOOKING STATUS SELECTOR */}
            <section>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                Booking Status
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {BOOKING_STATUS_LIST.map((st) => {
                  const selected = booking.status === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleStatusChange(st.id)}
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                        selected
                          ? 'shadow-sm ring-1'
                          : 'border-[#E2D6C5] bg-white hover:border-[#B38A56]'
                      }`}
                      style={
                        selected
                          ? {
                              backgroundColor: st.activeBg,
                              borderColor: st.dotColor,
                              boxShadow: `0 0 0 1px ${st.dotColor}`,
                            }
                          : undefined
                      }
                    >
                      <div className="flex w-full items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#221614]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: st.dotColor }}
                          />
                          {st.label}
                        </span>
                        {selected && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: st.dotColor }}
                          />
                        )}
                      </div>
                      <span className="mt-1 text-[10px] leading-snug text-[#64503E]">
                        {st.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. KPI SUMMARY CARDS + PROGRESS BAR */}
            <section className="rounded-2xl border border-[#DFCDAE] bg-white p-3 sm:p-3.5 shadow-sm">
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                <div className="rounded-xl border border-[#ECE2D2] bg-[#FAF6EE] px-2 py-2.5 sm:p-3">
                  <div className="text-[9.5px] font-bold uppercase tracking-wide text-[#7B5A3A] sm:text-[10px] sm:tracking-wider">
                    Quote Total
                  </div>
                  <div className="mt-0.5 whitespace-nowrap text-[12.5px] font-extrabold tabular-nums text-[#2B1B17] sm:text-[19px]">
                    {total > 0 ? formatINR(total) : '₹ 0'}
                  </div>
                </div>
                <div className="rounded-xl border border-[#BFE0CD] bg-[#EEF8F2] px-2 py-2.5 sm:p-3">
                  <div className="text-[9.5px] font-bold uppercase tracking-wide text-[#145D3C] sm:text-[10px] sm:tracking-wider">
                    Paid
                  </div>
                  <div className="mt-0.5 whitespace-nowrap text-[12.5px] font-extrabold tabular-nums text-[#145D3C] sm:text-[19px]">
                    {formatINR(totalPaid)}
                  </div>
                </div>
                <div
                  className={`rounded-xl border px-2 py-2.5 sm:p-3 ${
                    total > 0 && balanceDue === 0
                      ? 'border-[#BFE0CD] bg-[#EEF8F2]'
                      : 'border-[#E7CBB2] bg-[#FDF3E8]'
                  }`}
                >
                  <div className="text-[9.5px] font-bold uppercase tracking-wide text-[#8A4E13] sm:text-[10px] sm:tracking-wider">
                    {overpaid > 0
                      ? 'Overpaid'
                      : total > 0 && balanceDue === 0
                        ? 'Balance'
                        : 'Balance Due'}
                  </div>
                  <div
                    className={`mt-0.5 whitespace-nowrap text-[12.5px] font-extrabold tabular-nums sm:text-[19px] ${
                      total > 0 && balanceDue === 0 ? 'text-[#145D3C]' : 'text-[#3D0D0D]'
                    }`}
                  >
                    {overpaid > 0
                      ? `+${formatINR(overpaid)}`
                      : total > 0 && balanceDue === 0
                        ? 'Settled ✓'
                        : formatINR(balanceDue)}
                  </div>
                </div>
              </div>

              {total > 0 && (
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#64503E]">
                    <span>Payment Progress</span>
                    <span className="tabular-nums text-[#145D3C]">{paidPercent}% received</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#ECE2D2]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${paidPercent}%`,
                        background:
                          overpaid > 0
                            ? '#B45309'
                            : paidPercent >= 100
                              ? '#145D3C'
                              : 'linear-gradient(90deg, #1E7A50 0%, #34A46D 100%)',
                      }}
                    />
                  </div>
                </div>
              )}

              {overpaid > 0 && (
                <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span>
                    Total paid exceeds the quotation by {formatINR(overpaid)}. Verify menu prices or
                    refund balance.
                  </span>
                </div>
              )}
            </section>

            {/* 3. RECORD PAYMENT FORM */}
            <form
              onSubmit={handleAddPayment}
              className="rounded-2xl border border-[#C9AE80] bg-[#FAF4EA] p-3.5 sm:p-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3D0D0D]">
                  <Plus className="h-3.5 w-3.5 text-[#1E7A50]" />
                  Record Payment / Advance
                </h3>
                {total > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {totalPaid === 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => quickFillAmount(total * 0.25)}
                          className="rounded-full border border-[#D4BD98] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#5A4234] hover:bg-[#EFE2CE]"
                        >
                          25% (₹{formatINRPlain(total * 0.25)})
                        </button>
                        <button
                          type="button"
                          onClick={() => quickFillAmount(total * 0.5)}
                          className="rounded-full border border-[#D4BD98] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#5A4234] hover:bg-[#EFE2CE]"
                        >
                          50% (₹{formatINRPlain(total * 0.5)})
                        </button>
                      </>
                    )}
                    {balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => quickFillAmount(balanceDue)}
                        className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        Full Due (₹{formatINRPlain(balanceDue)})
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    Amount (₹) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="e.g. 50000"
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    Payment Mode
                  </label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    Payment Label
                  </label>
                  <input
                    type="text"
                    value={payLabel}
                    onChange={(e) => setPayLabel(e.target.value)}
                    placeholder="Advance / Installment"
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    Reference / UPI UTR / Cheque No (optional)
                  </label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="e.g. UTR 432189001234"
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                  />
                </div>

                {booking.status === 'enquiry' && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 pb-1.5 text-[11px] font-semibold text-[#145D3C]">
                    <input
                      type="checkbox"
                      checked={autoConfirm}
                      onChange={(e) => setAutoConfirm(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#1E7A50]"
                    />
                    Also mark Confirmed
                  </label>
                )}

                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1E7A50] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#176340]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save Payment
                </button>
              </div>
            </form>

            {/* 4. PAYMENT HISTORY */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                  Payment History ({sortedPayments.length})
                </h3>
                {sortedPayments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPaymentId('all');
                      setActiveTab('receipt');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3D0D0D] hover:underline"
                  >
                    <Receipt className="h-3.5 w-3.5 text-[#B38A56]" />
                    View Full Statement PDF
                  </button>
                )}
              </div>

              {sortedPayments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D8C5A5] bg-white/70 px-4 py-5 text-center text-xs text-[#7D6650]">
                  No payments recorded yet. Add an advance above to auto-calculate balance due and
                  generate an official receipt.
                </div>
              ) : (
                <div className="divide-y divide-[#EDE4D6] overflow-hidden rounded-xl border border-[#DFCDAE] bg-white">
                  {sortedPayments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs hover:bg-[#FAF6EE]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-ml-text font-bold text-[#221614]">
                            {p.label || 'Payment'}
                          </span>
                          {p.receiptNo && (
                            <span className="rounded bg-[#3D0D0D]/8 px-1.5 py-[1px] text-[10px] font-bold tabular-nums text-[#3D0D0D]">
                              {p.receiptNo}
                            </span>
                          )}
                          <span className="rounded-full border border-[#E2D6C5] bg-[#FAF7F2] px-2 py-[1px] text-[10px] font-medium text-[#5A4234]">
                            {getPaymentModeLabel(p.mode)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[#7D6650]">
                          {formatDisplayDate(p.date)}
                          {p.reference ? ` · Ref: ${p.reference}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[13.5px] font-extrabold tabular-nums text-[#145D3C]">
                          {formatINR(p.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPaymentId(p.id);
                            setActiveTab('receipt');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-[#FAF4EA] px-2 py-1 text-[10.5px] font-bold text-[#3D0D0D] hover:bg-[#EFE2CE]"
                          title="Open payment receipt & download PDF"
                        >
                          <Receipt className="h-3 w-3" />
                          Receipt
                        </button>
                        {canDeletePayments &&
                          (confirmDeleteId === p.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeletePayment(p.id)}
                                className="rounded-lg bg-[#9E2A2A] px-2 py-1 text-[10.5px] font-bold text-white hover:bg-[#7E1F1F]"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-[#D8C5A5] bg-white px-2 py-1 text-[10.5px] font-semibold text-[#5A4234]"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              aria-label="Delete payment"
                              className="rounded-lg p-1.5 text-[#9E2A2A] hover:bg-[#FDECEC]"
                              title="Delete payment entry"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 5. CLIENT PHONE & NOTES */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                  <Phone className="h-3 w-3" />
                  Client Phone (for Receipt)
                </label>
                <input
                  type="tel"
                  value={booking.clientPhone || ''}
                  onChange={(e) =>
                    onUpdateBooking(conversation.id, { ...booking, clientPhone: e.target.value })
                  }
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                  Booking / Payment Notes
                </label>
                <input
                  type="text"
                  value={booking.notes || ''}
                  onChange={(e) =>
                    onUpdateBooking(conversation.id, { ...booking, notes: e.target.value })
                  }
                  placeholder="e.g. Balance payable before morning serving"
                  className="font-ml-text w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                />
              </div>
            </section>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E6DAC7] bg-white px-3 py-2 text-[11.5px] font-medium text-[#4E382B]">
              <input
                type="checkbox"
                checked={booking.showOnQuotation ?? totalPaid > 0}
                onChange={(e) =>
                  onUpdateBooking(conversation.id, {
                    ...booking,
                    showOnQuotation: e.target.checked,
                  })
                }
                className="h-3.5 w-3.5 accent-[#3D0D0D]"
              />
              <span>Show Booking Status, Advance Paid &amp; Balance Due on the Quotation Sheet</span>
            </label>
          </div>
        ) : (
          /* RECEIPT & PDF PREVIEW TAB */
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D6C5] bg-[#FAF6EE] px-3 py-2 sm:px-5">
              {/* Receipt picker */}
              <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedPaymentId('all')}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    selectedPaymentId === 'all'
                      ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                      : 'border border-[#D4BD98] bg-white text-[#5A4234] hover:bg-[#EFE2CE]'
                  }`}
                >
                  All Payments (Statement)
                </button>
                {sortedPayments.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPaymentId(p.id)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums transition ${
                      selectedPaymentId === p.id
                        ? 'bg-[#1E7A50] text-white'
                        : 'border border-[#D4BD98] bg-white text-[#5A4234] hover:bg-[#EFE2CE]'
                    }`}
                  >
                    {p.receiptNo || p.label} · ₹{formatINRPlain(p.amount)}
                  </button>
                ))}
              </div>

              {/* Export buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#3D0D0D] bg-[#3D0D0D] px-2.5 py-1.5 text-[11px] font-bold text-[#FCF7EE] hover:bg-[#521515] disabled:opacity-60"
                >
                  {exporting === 'pdf' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-[#DFC08A]" />
                  )}
                  Download PDF
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D3B482] bg-[#B38A56] px-2.5 py-1.5 text-[11px] font-bold text-[#270A0A] hover:bg-[#C69C65] disabled:opacity-60"
                >
                  {exporting === 'png' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  PNG
                </button>
                <button
                  type="button"
                  onClick={handlePrintReceipt}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#3D0D0D] hover:bg-[#EFE2CE]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={handleCopyWhatsApp}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
              </div>
            </div>

            {/* Scaled live receipt preview */}
            <div
              ref={previewWrapRef}
              className="print-receipt-container flex-1 overflow-auto bg-[#E5DBC8] p-3"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 2px 2px, rgba(145,112,67,0.12) 1px, transparent 0)',
                backgroundSize: '20px 20px',
              }}
            >
              <div
                className="mx-auto"
                style={{
                  width: `${Math.ceil(RECEIPT_BASE_WIDTH * receiptScale)}px`,
                  height: `${Math.ceil(receiptHeight * receiptScale) + 12}px`,
                }}
              >
                <div
                  className="receipt-scale-wrapper origin-top-left"
                  style={{
                    width: `${RECEIPT_BASE_WIDTH}px`,
                    transform: `scale(${receiptScale})`,
                  }}
                >
                  <PaymentReceiptTemplate
                    ref={receiptRef}
                    conversation={conversation}
                    payment={selectedPayment}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL FOOTER (tracker tab) */}
        {activeTab === 'tracker' && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-[#DFCDAE] bg-[#F2EADE] px-4 py-2.5 sm:px-5">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Share2 className="h-3.5 w-3.5" />
              Copy WhatsApp Summary
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedPaymentId('all');
                  setActiveTab('receipt');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3D0D0D] px-3.5 py-1.5 text-xs font-bold text-[#FCF7EE] hover:bg-[#521515]"
              >
                <FileText className="h-3.5 w-3.5 text-[#DFC08A]" />
                Statement Receipt / PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#C9AE80] bg-white px-3 py-1.5 text-xs font-semibold text-[#3D0D0D] hover:bg-[#FAF4EA]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
