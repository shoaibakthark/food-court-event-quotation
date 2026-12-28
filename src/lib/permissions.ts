import type { UserRole } from '../types/auth';

export interface RolePermissions {
  canAccessQuotations: boolean; // Full events/chats/calendar/sheet/menu studio workspace
  canCreateEvent: boolean;
  canDuplicateEvent: boolean;
  canDeleteEvent: boolean;
  canEditQuotationDetails: boolean; // Inline sheet edits including prices, totals, terms
  canAutoPriceFromChat: boolean; // Whether voice/chat is allowed to set/change prices
  canViewPayments: boolean; // Payments button, revenue/due totals, quotation payment block
  canRecordPayments: boolean; // Change booking status & add payment entries
  canDeletePayments: boolean; // Remove payment entries
  canManageWorkLogs: boolean; // View staff list, add & edit staff work logs and view wages
  canGenerateMenuCards: boolean; // Standalone / synced Luxury Menu Card Generator
  canMarkWagesPaid: boolean; // Mark work log wages as paid / pending
  canDeleteWorkLogs: boolean; // Delete work log entries
  canManageSettings: boolean; // Gear icon (Gemini key, prefix, terms, auto-price)
  canManageUsers: boolean; // Team & Roles tab in account modal
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  owner: {
    canAccessQuotations: true,
    canCreateEvent: true,
    canDuplicateEvent: true,
    canDeleteEvent: true,
    canEditQuotationDetails: true,
    canAutoPriceFromChat: true,
    canViewPayments: true,
    canRecordPayments: true,
    canDeletePayments: true,
    canManageWorkLogs: true,
    canGenerateMenuCards: true,
    canMarkWagesPaid: true,
    canDeleteWorkLogs: true,
    canManageSettings: true,
    canManageUsers: true,
  },
  admin: {
    canAccessQuotations: false,
    canCreateEvent: false,
    canDuplicateEvent: false,
    canDeleteEvent: false,
    canEditQuotationDetails: false,
    canAutoPriceFromChat: false,
    canViewPayments: false,
    canRecordPayments: false,
    canDeletePayments: false,
    canManageWorkLogs: true,
    canGenerateMenuCards: true,
    canMarkWagesPaid: true,
    canDeleteWorkLogs: true,
    canManageSettings: false,
    canManageUsers: true,
  },
  manager: {
    canAccessQuotations: false,
    canCreateEvent: false,
    canDuplicateEvent: false,
    canDeleteEvent: false,
    canEditQuotationDetails: false,
    canAutoPriceFromChat: false,
    canViewPayments: false,
    canRecordPayments: false,
    canDeletePayments: false,
    canManageWorkLogs: true,
    canGenerateMenuCards: true,
    canMarkWagesPaid: false,
    canDeleteWorkLogs: false,
    canManageSettings: false,
    canManageUsers: false,
  },
  staff: {
    canAccessQuotations: false,
    canCreateEvent: false,
    canDuplicateEvent: false,
    canDeleteEvent: false,
    canEditQuotationDetails: false,
    canAutoPriceFromChat: false,
    canViewPayments: false,
    canRecordPayments: false,
    canDeletePayments: false,
    canManageWorkLogs: false,
    canGenerateMenuCards: false,
    canMarkWagesPaid: false,
    canDeleteWorkLogs: false,
    canManageSettings: false,
    canManageUsers: false,
  },
};

export function getRolePermissions(role: UserRole | null | undefined): RolePermissions {
  if (!role) return ROLE_PERMISSIONS.staff;
  return ROLE_PERMISSIONS[role];
}

export function getAssignableRoles(actorRole: UserRole): UserRole[] {
  if (actorRole === 'owner') return ['owner', 'admin', 'manager', 'staff'];
  if (actorRole === 'admin') return ['manager', 'staff'];
  return [];
}

export function canManageTargetRole(actorRole: UserRole, targetRole: UserRole): boolean {
  return getAssignableRoles(actorRole).includes(targetRole);
}

export function normalizePhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidPhoneInput(raw: string): boolean {
  const normalized = normalizePhoneInput(raw);
  return normalized.length >= 10 && normalized.length <= 15;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return `+${digits}`;
}

export function isValidPinInput(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

export interface PermissionSummaryItem {
  label: string;
  key: keyof RolePermissions | 'always';
}

export const PERMISSION_MATRIX_ROWS: PermissionSummaryItem[] = [
  { label: 'View own work log & total wages', key: 'always' },
  { label: 'Change own password / PIN', key: 'always' },
  { label: 'View staff list, add & edit staff work logs', key: 'canManageWorkLogs' },
  { label: 'Generate Luxury Menu Cards (PNG / PDF)', key: 'canGenerateMenuCards' },
  { label: 'Mark staff wages paid & delete logs', key: 'canMarkWagesPaid' },
  { label: 'Events, chats, calendar & menu cards', key: 'canAccessQuotations' },
  { label: 'Create & duplicate event chats', key: 'canCreateEvent' },
  { label: 'Edit prices & quotation details on sheet', key: 'canEditQuotationDetails' },
  { label: 'View booking status, revenue & dues', key: 'canViewPayments' },
  { label: 'Record advance & balance payments', key: 'canRecordPayments' },
  { label: 'Delete payment history & event chats', key: 'canDeleteEvent' },
  { label: 'AI & Quotation Settings (API key, terms)', key: 'canManageSettings' },
  { label: 'Manage team accounts & reset PINs', key: 'canManageUsers' },
];
