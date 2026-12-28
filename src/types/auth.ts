export type UserRole = 'owner' | 'admin' | 'manager' | 'staff';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type WorkUnitType = 'day' | 'hour' | 'event';
export type WorkLogStatus = 'pending' | 'paid';

export interface StaffOption {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  active: boolean;
}

export interface WorkLogEntry {
  id: string;
  eventId?: string | null;
  userId: string;
  userName: string;
  userPhone: string;
  userRole: UserRole;
  workDate: string; // YYYY-MM-DD
  eventName: string;
  workType: string;
  unitType: WorkUnitType;
  units: number;
  rate: number;
  wageAmount: number;
  status: WorkLogStatus;
  paidAt: string | null;
  paymentNote: string;
  notes: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffWageBreakdown {
  userId: string;
  userName: string;
  userPhone: string;
  userRole: UserRole;
  totalEarned: number;
  totalPaid: number;
  totalPending: number;
  entryCount: number;
}

export interface WorkLogSummary {
  totalEarned: number;
  totalPaid: number;
  totalPending: number;
  entryCount: number;
  totalUnits: number;
  thisMonthEarned: number;
  thisMonthCount: number;
  byUser: StaffWageBreakdown[];
}

export interface WorkLogListResponse {
  logs: WorkLogEntry[];
  summary: WorkLogSummary;
}

export type OperationalEventStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export interface OperationalEvent {
  id: string;
  title: string;
  eventDate: string;
  venue: string;
  guestCount: number | null;
  status: OperationalEventStatus;
  notes: string;
  outsideStaffText: string;
  outsideStaffCount: number;
  outsideStaffUpdatedBy: string;
  outsideStaffUpdatedAt: string | null;
  staffLogCount: number;
  totalWages: number;
  paidWages: number;
  pendingWages: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export const EVENT_STATUS_META: Record<
  OperationalEventStatus,
  { label: string; badgeBg: string; badgeText: string; badgeBorder: string }
> = {
  upcoming: {
    label: 'Upcoming',
    badgeBg: '#FEF7E6',
    badgeText: '#8A5A13',
    badgeBorder: '#E9CFA0',
  },
  ongoing: {
    label: 'Ongoing',
    badgeBg: '#E9F7EF',
    badgeText: '#145D3C',
    badgeBorder: '#A9D9BF',
  },
  completed: {
    label: 'Completed',
    badgeBg: '#EBF2F9',
    badgeText: '#1F3A5C',
    badgeBorder: '#B3CBE4',
  },
  cancelled: {
    label: 'Cancelled',
    badgeBg: '#FDEEEE',
    badgeText: '#8B2222',
    badgeBorder: '#E6BABA',
  },
};

export const WORK_TYPE_PRESETS = [
  'Serving',
  'Kitchen',
  'Setting',
  'Driver',
  'Cleaning',
  'Counter',
  'Supervision',
  'Other',
];

export interface RoleMeta {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  dotColor: string;
  avatarBg: string;
}

export const ALL_ROLES: UserRole[] = ['owner', 'admin', 'manager', 'staff'];

export const ROLE_META: Record<UserRole, RoleMeta> = {
  owner: {
    id: 'owner',
    label: 'Owner',
    shortLabel: 'Owner',
    description: 'Full access, manage all 4 roles, settings, payments & deletions',
    badgeBg: '#3D0D0D',
    badgeText: '#F5DFB0',
    badgeBorder: '#B38A56',
    dotColor: '#D3B482',
    avatarBg: '#3D0D0D',
  },
  admin: {
    id: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    description: 'Staff pending dashboard, events, work logs & manage Manager/Staff accounts',
    badgeBg: '#F4EAE0',
    badgeText: '#6E261B',
    badgeBorder: '#D4A893',
    dotColor: '#8B2A1E',
    avatarBg: '#6E261B',
  },
  manager: {
    id: 'manager',
    label: 'Manager',
    shortLabel: 'Manager',
    description: 'View staff list, add/edit staff work logs, generate menu cards & change PIN',
    badgeBg: '#E9F7EF',
    badgeText: '#145D3C',
    badgeBorder: '#A9D9BF',
    dotColor: '#1E7A50',
    avatarBg: '#1E7A50',
  },
  staff: {
    id: 'staff',
    label: 'Staff',
    shortLabel: 'Staff',
    description: 'View own work log, total wages & change password / PIN',
    badgeBg: '#EBF2F9',
    badgeText: '#1F3A5C',
    badgeBorder: '#B3CBE4',
    dotColor: '#2C4A6E',
    avatarBg: '#2C4A6E',
  },
};
