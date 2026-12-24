export type OutputLanguage = 'en' | 'ml' | 'both';

export type QuotationLayoutMode = 'itemized' | 'package';

export type BookingStatus = 'enquiry' | 'confirmed' | 'completed' | 'cancelled';

export type PaymentMode = 'upi' | 'cash' | 'bank_transfer' | 'card' | 'cheque' | 'other';

export interface PaymentEntry {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // Positive INR integer
  mode: PaymentMode;
  label: string; // e.g., "Advance", "2nd Installment", "Final Balance"
  reference?: string; // UPI UTR / Cheque No / Transaction Ref
  receiptNo?: string; // e.g., "RCP-2026-001"
  createdAt: string; // ISO string
}

export interface BookingInfo {
  status: BookingStatus;
  clientPhone?: string;
  payments: PaymentEntry[];
  notes?: string;
  showOnQuotation?: boolean; // Optional override; auto-shown whenever paid > 0
}

export interface BookingStatusMeta {
  id: BookingStatus;
  label: string;
  shortLabel: string;
  dotColor: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  activeBg: string;
  description: string;
}

export const BOOKING_STATUS_LIST: BookingStatusMeta[] = [
  {
    id: 'enquiry',
    label: 'Enquiry',
    shortLabel: 'Enquiry',
    dotColor: '#C58B2B',
    badgeBg: '#FEF7E6',
    badgeText: '#8A5A13',
    badgeBorder: '#E9CFA0',
    activeBg: '#FEF3D6',
    description: 'Quotation sent, awaiting confirmation',
  },
  {
    id: 'confirmed',
    label: 'Confirmed',
    shortLabel: 'Confirmed',
    dotColor: '#1E7A50',
    badgeBg: '#E9F7EF',
    badgeText: '#145D3C',
    badgeBorder: '#A9D9BF',
    activeBg: '#DFF3E7',
    description: 'Event booked & date reserved',
  },
  {
    id: 'completed',
    label: 'Completed',
    shortLabel: 'Done',
    dotColor: '#2C4A6E',
    badgeBg: '#EBF2F9',
    badgeText: '#1F3A5C',
    badgeBorder: '#B3CBE4',
    activeBg: '#DCE9F6',
    description: 'Event successfully delivered',
  },
  {
    id: 'cancelled',
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    dotColor: '#9E2A2A',
    badgeBg: '#FDEEEE',
    badgeText: '#8B2222',
    badgeBorder: '#E6BABA',
    activeBg: '#FADADA',
    description: 'Booking cancelled / dropped',
  },
];

export const PAYMENT_MODES: Array<{ id: PaymentMode; label: string }> = [
  { id: 'upi', label: 'UPI / GPay / PhonePe' },
  { id: 'cash', label: 'Cash' },
  { id: 'bank_transfer', label: 'Bank Transfer / NEFT' },
  { id: 'card', label: 'Card' },
  { id: 'cheque', label: 'Cheque' },
  { id: 'other', label: 'Other' },
];

export type MenuCategory =
  | 'welcome_drinks'
  | 'starters'
  | 'main_course'
  | 'breads'
  | 'sp_salad'
  | 'desserts'
  | 'settings_others';

export interface CategoryMeta {
  id: MenuCategory;
  labelEn: string;
  labelMl: string;
  column: 'left' | 'right';
}

export const PACKAGE_CATEGORIES: CategoryMeta[] = [
  { id: 'welcome_drinks', labelEn: 'WELCOME DRINKS', labelMl: 'വെൽക്കം ഡ്രിങ്ക്സ്', column: 'left' },
  { id: 'starters', labelEn: 'STARTERS', labelMl: 'സ്റ്റാർട്ടേഴ്സ്', column: 'left' },
  { id: 'main_course', labelEn: 'MAIN COURSE', labelMl: 'മെയിൻ കോഴ്സ്', column: 'left' },
  { id: 'breads', labelEn: 'BREADS', labelMl: 'ബ്രെഡ്സ്', column: 'left' },
  { id: 'sp_salad', labelEn: 'SP SALAD', labelMl: 'സ്പെഷ്യൽ സാലഡ്', column: 'left' },
  { id: 'desserts', labelEn: 'DESSERTS', labelMl: 'ഡെസർട്ട്സ്', column: 'right' },
  { id: 'settings_others', labelEn: 'SETTINGS & OTHERS', labelMl: 'സെറ്റിംഗ്സ് & മറ്റുള്ളവ', column: 'right' },
];

export interface MenuItem {
  id: string;
  name: string;
  detail?: string; // Optional sub-note rendered under bullet in Package Menu mode
  category?: MenuCategory;
  price: number | null;
  qty?: number | null;
  rate?: number | null;
}

export interface QuotationData {
  id: string;
  quotationNo: string;
  date: string; // Display DD/MM/YYYY or raw string
  clientName: string;
  event: string;
  venue: string;
  guestCount: string;
  layoutMode?: QuotationLayoutMode;
  totalAmountOverride?: number | null; // Explicit grand total for Package Menu quotations
  items: MenuItem[];
  terms: string[];
  customerSignatureLabel: string;
  authorizedSignatureLabel: string;
  showPerPlateBreakdown: boolean;
  updatedAt: string;
  sourceTranscript?: string;
}

export interface ParsedMenuItem {
  name: string;
  detail?: string;
  category?: MenuCategory;
  price: number | null;
  qty?: number | null;
  rate?: number | null;
}

export interface ParsedQuotationResult {
  transcript: string;
  clientName: string;
  event: string;
  venue: string;
  guestCount: number | null;
  date: string; // YYYY-MM-DD or DD/MM/YYYY if detected
  suggestedLayout?: QuotationLayoutMode;
  totalAmount?: number | null;
  items: ParsedMenuItem[];
  removeItems?: string[];
  clearMenu?: boolean;
  terms: string[];
  notes?: string;
  engine: 'local' | 'gemini-server' | 'gemini-client';
}

export interface MessageChangesSummary {
  clientName?: string;
  event?: string;
  venue?: string;
  guestCount?: string;
  eventDate?: string;
  totalOverride?: number | null;
  switchedToPackage?: boolean;
  addedItems?: Array<{
    name: string;
    category?: MenuCategory;
    price: number | null;
    qty?: number | null;
    rate?: number | null;
  }>;
  updatedItems?: Array<{ name: string; oldPrice: number | null; newPrice: number | null }>;
  removedItems?: string[];
  clearedMenu?: boolean;
  termsAdded?: string[];
  totalAfter: number;
  itemCount: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  kind: 'text' | 'voice' | 'audio' | 'quotation-update' | 'system';
  text: string;
  timestamp: string; // ISO string
  audioName?: string;
  audioDurationSec?: number;
  hasAudioClip?: boolean;
  engine?: 'local' | 'gemini-server' | 'gemini-client';
  changes?: MessageChangesSummary;
  undoSnapshot?: QuotationData;
  undoMeta?: { title: string; customTitle: boolean; eventDate: string };
  undone?: boolean;
}

export interface EventConversation {
  id: string;
  title: string;
  customTitle: boolean;
  eventDate: string; // YYYY-MM-DD (used for date picker & sorting)
  booking?: BookingInfo;
  quotation: QuotationData;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: string;
  outputLanguage: OutputLanguage;
  quotationPrefix: string;
  nextSequence: number;
  receiptPrefix?: string;
  nextReceiptSequence?: number;
  defaultTerms: string[];
  minRows: number;
  autoAddPrices: boolean;
}

export const DEFAULT_TERMS = ['Prices are subject to final guest count.'];

export const DEFAULT_MIN_ROWS = 17;

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  outputLanguage: 'both',
  quotationPrefix: 'FC',
  nextSequence: 1,
  receiptPrefix: 'RCP',
  nextReceiptSequence: 1,
  defaultTerms: DEFAULT_TERMS,
  minRows: DEFAULT_MIN_ROWS,
  autoAddPrices: false,
};
