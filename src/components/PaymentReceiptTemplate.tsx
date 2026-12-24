import { forwardRef } from 'react';
import type { EventConversation, PaymentEntry } from '../types/quotation';
import {
  calculateBalanceDue,
  calculatePaidAmount,
  calculateTotal,
  formatDisplayDate,
  formatINR,
  formatINRPlain,
  getBookingStatusMeta,
  getOverpaidAmount,
  getPaymentModeLabel,
  normalizeBooking,
  numberToIndianWords,
  sortPaymentsChronologically,
  todayISO,
} from '../lib/formatters';
import {
  BottomMiniOrnament,
  BottomTitleFlourish,
  ChefHatWatermark,
  CornerFlourish,
  SubtleFloralCorner,
  ThankYouDividerSide,
  TopTitleFlourish,
} from './Ornaments';

interface PaymentReceiptTemplateProps {
  conversation: EventConversation;
  /** Pass a specific payment for a single Receipt, or null/undefined for a Consolidated Statement */
  payment?: PaymentEntry | null;
}

export const PaymentReceiptTemplate = forwardRef<HTMLDivElement, PaymentReceiptTemplateProps>(
  function PaymentReceiptTemplate({ conversation, payment = null }, ref) {
    const q = conversation.quotation;
    const booking = normalizeBooking(conversation.booking);
    const statusMeta = getBookingStatusMeta(booking.status);
    const sortedPayments = sortPaymentsChronologically(booking.payments);

    const total = calculateTotal(q.items, q.totalAmountOverride);
    const totalPaid = calculatePaidAmount(booking);
    const balanceDue = calculateBalanceDue(total, booking);
    const overpaid = getOverpaidAmount(total, booking);

    // For a single payment receipt, compute previously paid before this payment
    const paymentIndex = payment
      ? sortedPayments.findIndex((p) => p.id === payment.id)
      : -1;
    const previouslyPaid =
      payment && paymentIndex >= 0
        ? sortedPayments.slice(0, paymentIndex).reduce((sum, p) => sum + Math.round(p.amount), 0)
        : 0;
    const paidUpToThisPayment = payment ? previouslyPaid + Math.round(payment.amount) : totalPaid;
    const balanceAfterThisPayment = total > 0 ? Math.max(0, total - paidUpToThisPayment) : 0;

    const receiptTitle = payment ? 'PAYMENT RECEIPT' : 'PAYMENT STATEMENT';
    const receiptRef = payment?.receiptNo || `STMT-${q.quotationNo || 'FC'}`;
    const receiptDate = payment ? formatDisplayDate(payment.date) : formatDisplayDate(todayISO());

    const stamp =
      booking.status === 'cancelled'
        ? { label: 'CANCELLED', color: '#8B2222', bg: 'rgba(139,34,34,0.06)' }
        : total > 0 && totalPaid >= total
          ? { label: 'PAID IN FULL', color: '#145D3C', bg: 'rgba(20,93,60,0.07)' }
          : totalPaid > 0
            ? { label: 'ADVANCE RECEIVED', color: '#8A5A13', bg: 'rgba(138,90,19,0.07)' }
            : { label: 'PAYMENT PENDING', color: '#6B5644', bg: 'rgba(107,86,68,0.06)' };

    return (
      <div
        ref={ref}
        className="receipt-sheet-root quotation-paper relative mx-auto flex flex-col overflow-hidden text-[#2B1B17] shadow-[0_14px_40px_rgba(43,27,23,0.18)]"
        style={{
          width: '760px',
          minHeight: '940px',
          padding: '12px',
          fontFamily: "'Inter', 'Noto Sans Malayalam', system-ui, sans-serif",
        }}
      >
        {/* Outer gold frame */}
        <div
          className="relative flex flex-1 flex-col rounded-[6px]"
          style={{
            border: '2px solid #B8955C',
            padding: '5px',
          }}
        >
          {/* Inner delicate gold frame */}
          <div
            className="relative flex flex-1 flex-col rounded-[3px] px-[26px] pb-[20px] pt-[18px]"
            style={{ border: '1px solid #C9AE80' }}
          >
            {/* Ornamental corners */}
            <CornerFlourish position="top-left" />
            <CornerFlourish position="top-right" />
            <CornerFlourish position="bottom-left" />
            <CornerFlourish position="bottom-right" />

            <SubtleFloralCorner position="top-right" />
            <SubtleFloralCorner position="bottom-left" />

            {/* HEADER: Logo + Food Court brand */}
            <div className="relative z-10 flex items-center justify-between gap-4 border-b border-[#D4BD98] pb-[14px]">
              <div className="flex items-center gap-3.5">
                <img
                  src="/food-court-logo.png"
                  alt="Food Court Logo"
                  className="h-[74px] w-[74px] shrink-0 rounded-full object-contain ring-1 ring-[#D4BD98]"
                />
                <div className="leading-tight">
                  <div className="font-quotation-cinzel text-[26px] font-bold tracking-[0.06em] text-[#3B0D0D]">
                    FOOD COURT
                  </div>
                  <div className="text-[11px] font-semibold tracking-[0.2em] text-[#8A6232]">
                    CATERING &amp; EVENT PLANNERS
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-[#5C4435]">
                    Contact: +91 8592901909 · @foodcourt_events
                  </div>
                </div>
              </div>

              {/* Meta Pill Box */}
              <div
                className="min-w-[205px] rounded-[8px] px-3.5 py-2.5 text-[11.5px]"
                style={{
                  backgroundColor: 'rgba(252,249,244,0.95)',
                  border: '1.25px solid #B38A56',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#6B5644]">
                    {payment ? 'Receipt No:' : 'Statement:'}
                  </span>
                  <span className="font-bold tabular-nums text-[#3B0D0D]">{receiptRef}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-medium text-[#6B5644]">Date:</span>
                  <span className="font-semibold tabular-nums text-[#2B1B17]">{receiptDate}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-medium text-[#6B5644]">Quote No:</span>
                  <span className="font-semibold tabular-nums text-[#2B1B17]">
                    {q.quotationNo || '-'}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-[#E6DAC7] pt-1.5">
                  <span className="font-medium text-[#6B5644]">Status:</span>
                  <span
                    className="rounded-full px-2 py-[1px] text-[10px] font-bold uppercase tracking-wide"
                    style={{
                      backgroundColor: statusMeta.badgeBg,
                      color: statusMeta.badgeText,
                      border: `1px solid ${statusMeta.badgeBorder}`,
                    }}
                  >
                    {statusMeta.label}
                  </span>
                </div>
              </div>
            </div>

            {/* TITLE BANNER */}
            <div className="relative z-10 mt-[14px] mb-[12px] flex flex-col items-center">
              <TopTitleFlourish />
              <h1 className="font-quotation-cinzel mt-1 text-[23px] font-extrabold tracking-[0.16em] text-[#3B0D0D]">
                {receiptTitle}
              </h1>
              <div className="mt-0.5 text-[11px] font-medium tracking-[0.1em] text-[#8A6232]">
                {payment
                  ? 'OFFICIAL ACKNOWLEDGMENT OF PAYMENT RECEIVED'
                  : 'CONSOLIDATED BOOKING PAYMENT SUMMARY'}
              </div>
              <div className="mt-1">
                <BottomTitleFlourish />
              </div>
            </div>

            {/* CLIENT & EVENT DETAILS BOX */}
            <div
              className="relative z-10 mb-[16px] grid grid-cols-[1fr_1px_1fr] items-stretch rounded-[10px] px-[18px] py-[12px]"
              style={{
                backgroundColor: 'rgba(252,249,244,0.92)',
                border: '1.25px solid #B38A56',
              }}
            >
              <div className="flex flex-col gap-[8px] pr-[18px] text-[13px]">
                <div className="flex items-baseline gap-2">
                  <span className="w-[106px] shrink-0 whitespace-nowrap font-medium text-[#5A4234]">Received From</span>
                  <span className="font-medium text-[#5A4234]">:</span>
                  <span className="font-ml-text min-w-0 flex-1 border-b border-[#B8955C]/60 pb-[1px] font-bold text-[#2E110E]">
                    {q.clientName || conversation.title || '-'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="w-[106px] shrink-0 whitespace-nowrap font-medium text-[#5A4234]">Phone</span>
                  <span className="font-medium text-[#5A4234]">:</span>
                  <span className="min-w-0 flex-1 border-b border-[#B8955C]/60 pb-[1px] font-semibold tabular-nums text-[#2E110E]">
                    {booking.clientPhone || '-'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="w-[106px] shrink-0 whitespace-nowrap font-medium text-[#5A4234]">Event</span>
                  <span className="font-medium text-[#5A4234]">:</span>
                  <span className="font-ml-text min-w-0 flex-1 border-b border-[#B8955C]/60 pb-[1px] font-semibold text-[#2E110E]">
                    {q.event || '-'}
                  </span>
                </div>
              </div>

              <div className="my-[2px] w-[1px] bg-[#B8955C]" />

              <div className="flex flex-col gap-[8px] pl-[18px] text-[13px]">
                <div className="flex items-baseline gap-2">
                  <span className="w-[96px] shrink-0 whitespace-nowrap font-medium text-[#5A4234]">Event Date</span>
                  <span className="font-medium text-[#5A4234]">:</span>
                  <span className="min-w-0 flex-1 border-b border-[#B8955C]/60 pb-[1px] font-semibold tabular-nums text-[#2E110E]">
                    {formatDisplayDate(conversation.eventDate) || q.date || '-'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="w-[96px] shrink-0 whitespace-nowrap font-medium text-[#5A4234]">Venue</span>
                  <span className="font-medium text-[#5A4234]">:</span>
                  <span className="font-ml-text min-w-0 flex-1 border-b border-[#B8955C]/60 pb-[1px] font-semibold text-[#2E110E]">
                    {q.venue || '-'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="w-[96px] shrink-0 whitespace-nowrap font-medium text-[#5A4234]">No. of Guests</span>
                  <span className="font-medium text-[#5A4234]">:</span>
                  <span className="min-w-0 flex-1 border-b border-[#B8955C]/60 pb-[1px] font-semibold tabular-nums text-[#2E110E]">
                    {q.guestCount || '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* BODY: Single Receipt OR Consolidated Statement */}
            <div className="relative z-10 flex flex-1 flex-col gap-[16px]">
              {payment ? (
                <>
                  {/* Highlighted Amount Received Box */}
                  <div
                    className="overflow-hidden rounded-[10px]"
                    style={{ border: '1.5px solid #B38A56', backgroundColor: '#FCF9F4' }}
                  >
                    <div className="quotation-maroon-bar flex items-center justify-between px-[20px] py-[10px] text-[#FCF7EE]">
                      <span className="font-quotation-serif text-[14px] font-bold tracking-[0.08em]">
                        AMOUNT RECEIVED WITH THANKS
                      </span>
                      <span className="rounded-full border border-[#DFC08A]/60 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#DFC08A]">
                        {getPaymentModeLabel(payment.mode)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 px-[20px] py-[18px]">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8A6232]">
                          Amount in Words
                        </div>
                        <div className="mt-1 font-quotation-serif text-[16px] font-bold text-[#3B0D0D]">
                          {numberToIndianWords(payment.amount)}
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[#4E382B]">
                          <span>
                            <strong>Payment For:</strong> {payment.label || 'Payment'}
                          </span>
                          <span>
                            <strong>Date:</strong> {formatDisplayDate(payment.date)}
                          </span>
                          {payment.reference && (
                            <span>
                              <strong>Ref / UTR:</strong>{' '}
                              <span className="tabular-nums">{payment.reference}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        className="shrink-0 rounded-[10px] px-5 py-3 text-right"
                        style={{
                          backgroundColor: '#F3ECE0',
                          border: '1.5px solid #B38A56',
                        }}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                          Received Amount
                        </div>
                        <div className="mt-0.5 text-[28px] font-extrabold leading-none tabular-nums text-[#145D3C]">
                          {formatINR(payment.amount)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Account Reconciliation Summary */}
                  <div
                    className="overflow-hidden rounded-[10px]"
                    style={{ border: '1.4px solid #B38A56', backgroundColor: '#FCF9F4' }}
                  >
                    <div className="quotation-maroon-bar grid grid-cols-[65%_35%]">
                      <div className="font-quotation-serif flex h-[36px] items-center px-[20px] text-[13.5px] font-bold tracking-[0.06em] text-[#FCF7EE]">
                        ACCOUNT SUMMARY
                      </div>
                      <div className="font-quotation-serif flex h-[36px] items-center justify-end border-l border-[#C9AE80]/40 px-[20px] text-[13.5px] font-bold tracking-[0.06em] text-[#FCF7EE]">
                        AMOUNT (₹)
                      </div>
                    </div>
                    <div className="divide-y divide-[#DFCDAE] text-[13.5px]">
                      <div className="grid grid-cols-[65%_35%] px-[20px] py-[10px]">
                        <span className="font-medium text-[#35201B]">Total Quotation Amount</span>
                        <span className="text-right font-semibold tabular-nums text-[#2B1B17]">
                          {total > 0 ? formatINR(total) : '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-[65%_35%] px-[20px] py-[10px]">
                        <span className="font-medium text-[#35201B]">Previously Paid</span>
                        <span className="text-right font-semibold tabular-nums text-[#4E382B]">
                          {formatINR(previouslyPaid)}
                        </span>
                      </div>
                      <div className="grid grid-cols-[65%_35%] bg-[#EFF7F1] px-[20px] py-[10px]">
                        <span className="font-bold text-[#145D3C]">
                          This Payment ({payment.label || 'Payment'})
                        </span>
                        <span className="text-right font-bold tabular-nums text-[#145D3C]">
                          {formatINR(payment.amount)}
                        </span>
                      </div>
                      <div className="grid grid-cols-[65%_35%] px-[20px] py-[10px]">
                        <span className="font-semibold text-[#35201B]">
                          Total Paid (up to this receipt)
                        </span>
                        <span className="text-right font-bold tabular-nums text-[#145D3C]">
                          {formatINR(paidUpToThisPayment)}
                        </span>
                      </div>
                      <div className="grid grid-cols-[65%_35%] bg-[#FAF0E1] px-[20px] py-[12px] text-[15px]">
                        <span className="font-quotation-serif font-bold tracking-wide text-[#3B0D0D]">
                          BALANCE DUE
                        </span>
                        <span className="text-right font-extrabold tabular-nums text-[#3B0D0D]">
                          {total > 0
                            ? balanceAfterThisPayment > 0
                              ? formatINR(balanceAfterThisPayment)
                              : '₹ 0 (Paid in Full)'
                            : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* CONSOLIDATED PAYMENT STATEMENT */
                <div
                  className="flex flex-1 flex-col overflow-hidden rounded-[10px]"
                  style={{ border: '1.4px solid #B38A56', backgroundColor: '#FCF9F4' }}
                >
                  <div className="quotation-maroon-bar grid grid-cols-[44px_92px_112px_1fr_118px_108px] items-center px-[8px] text-[11.5px] font-bold tracking-[0.04em] text-[#FCF7EE]">
                    <div className="py-[10px] text-center">#</div>
                    <div className="py-[10px]">DATE</div>
                    <div className="py-[10px]">RECEIPT NO</div>
                    <div className="py-[10px]">PAYMENT FOR</div>
                    <div className="py-[10px]">MODE / REF</div>
                    <div className="py-[10px] pr-[8px] text-right">AMOUNT (₹)</div>
                  </div>

                  {sortedPayments.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center px-6 py-14 text-center text-[13px] text-[#7B5A3A]">
                      No payments recorded yet for this event booking.
                    </div>
                  ) : (
                    <div className="flex-1 divide-y divide-[#DFCDAE] text-[12px]">
                      {sortedPayments.map((p, idx) => (
                        <div
                          key={p.id}
                          className="grid grid-cols-[44px_92px_112px_1fr_118px_108px] items-center px-[8px] py-[10px]"
                        >
                          <div className="text-center font-medium tabular-nums text-[#6B5644]">
                            {idx + 1}
                          </div>
                          <div className="tabular-nums text-[#2B1B17]">
                            {formatDisplayDate(p.date)}
                          </div>
                          <div className="font-semibold tabular-nums text-[#3B0D0D]">
                            {p.receiptNo || '-'}
                          </div>
                          <div className="font-ml-text pr-2 font-medium text-[#2B1B17]">
                            {p.label || 'Payment'}
                          </div>
                          <div className="pr-2 text-[11px] leading-tight text-[#5A4234]">
                            <div className="font-medium">{getPaymentModeLabel(p.mode)}</div>
                            {p.reference && (
                              <div className="truncate text-[10px] tabular-nums text-[#7B6248]">
                                Ref: {p.reference}
                              </div>
                            )}
                          </div>
                          <div className="pr-[8px] text-right font-bold tabular-nums text-[#145D3C]">
                            {formatINRPlain(p.amount)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Statement Totals Strip */}
                  <div className="grid grid-cols-3 divide-x divide-[#C9AE80]/60 border-t border-[#B38A56]">
                    <div className="bg-[#F6EFE2] px-4 py-3">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                        Total Quotation
                      </div>
                      <div className="mt-0.5 text-[18px] font-bold tabular-nums text-[#2B1B17]">
                        {total > 0 ? formatINR(total) : '-'}
                      </div>
                    </div>
                    <div className="bg-[#EBF6EF] px-4 py-3">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#145D3C]">
                        Total Paid
                      </div>
                      <div className="mt-0.5 text-[18px] font-extrabold tabular-nums text-[#145D3C]">
                        {formatINR(totalPaid)}
                      </div>
                    </div>
                    <div className="quotation-maroon-bar px-4 py-3 text-[#FCF7EE]">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#DFC08A]">
                        {overpaid > 0 ? 'Overpaid Amount' : 'Balance Due'}
                      </div>
                      <div className="mt-0.5 text-[19px] font-extrabold tabular-nums text-[#FCF7EE]">
                        {total > 0
                          ? overpaid > 0
                            ? `+${formatINR(overpaid)}`
                            : formatINR(balanceDue)
                          : '-'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STAMP & NOTES */}
              <div className="flex items-center justify-between gap-4 px-1">
                <div className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-[#4E382B]">
                  {booking.notes ? (
                    <>
                      <div className="font-bold uppercase tracking-wider text-[#3B0D0D]">Notes</div>
                      <p className="font-ml-text mt-0.5 whitespace-pre-line">{booking.notes}</p>
                    </>
                  ) : (
                    <p className="text-[11px] italic text-[#7A6146]">
                      This is a computer-generated acknowledgment from Food Court — Catering &amp;
                      Event Planners.
                    </p>
                  )}
                </div>

                {/* Decorative Seal Stamp */}
                <div
                  className="shrink-0 -rotate-6 rounded-[8px] px-4 py-2 text-center"
                  style={{
                    border: `2px dashed ${stamp.color}`,
                    backgroundColor: stamp.bg,
                    color: stamp.color,
                  }}
                >
                  <div className="font-quotation-cinzel text-[13px] font-extrabold tracking-[0.14em]">
                    {stamp.label}
                  </div>
                  <div className="text-[9.5px] font-semibold tracking-wider opacity-85">
                    FOOD COURT
                  </div>
                </div>
              </div>
            </div>

            {/* SIGNATURES BOX */}
            <div
              className="relative z-10 mt-[16px] grid grid-cols-2 items-end gap-12 overflow-hidden rounded-[10px] px-[26px] pb-[18px] pt-[56px]"
              style={{
                backgroundColor: 'rgba(252, 249, 244, 0.94)',
                border: '1.25px solid #B38A56',
              }}
            >
              <ChefHatWatermark />
              <div className="relative z-10 text-center">
                <div className="border-b border-[#4D3B32]" />
                <div className="mt-1.5 text-[11px] font-medium text-[#35201B]">
                  Customer Signature
                </div>
              </div>
              <div className="relative z-10 text-center">
                <div className="border-b border-[#4D3B32]" />
                <div className="mt-1.5 text-[11px] font-medium text-[#35201B]">
                  Authorized Signatory (Food Court)
                </div>
              </div>
            </div>

            {/* FOOTER */}
            <div className="relative z-10 mt-[14px] flex flex-col items-center justify-center">
              <div className="flex w-full items-center justify-center gap-[14px]">
                <ThankYouDividerSide />
                <div
                  className="font-quotation-script px-1 text-[34px] leading-none"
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
      </div>
    );
  }
);
