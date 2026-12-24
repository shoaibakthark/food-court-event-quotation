import type {
  AuthUser,
  OperationalEvent,
  OperationalEventStatus,
  StaffOption,
  UserRole,
  WorkLogEntry,
  WorkLogListResponse,
  WorkLogStatus,
  WorkUnitType,
} from '../types/auth';

export class AuthApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface AuthMeResponse {
  authenticated: boolean;
  needsSetup: boolean;
  user: AuthUser | null;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers,
    });
  } catch {
    throw new AuthApiError('Network error. Please check your connection and try again.', 0);
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed (${res.status})`;
    const retryAfterSeconds =
      typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined;
    throw new AuthApiError(message, res.status, retryAfterSeconds);
  }

  return data as T;
}

export function fetchAuthMe(): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/api/auth/me', { method: 'GET' });
}

export function setupOwnerAccount(payload: {
  name: string;
  phone: string;
  pin: string;
}): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginWithPin(payload: {
  phone: string;
  pin: string;
}): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutSession(): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export function changeOwnPin(payload: {
  currentPin: string;
  newPin: string;
}): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/change-pin', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function listTeamUsers(): Promise<{ users: AuthUser[] }> {
  return apiRequest<{ users: AuthUser[] }>('/api/users', { method: 'GET' });
}

export function createTeamUser(payload: {
  name: string;
  phone: string;
  role: UserRole;
  pin: string;
}): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTeamUser(
  id: string,
  payload: {
    name?: string;
    phone?: string;
    role?: UserRole;
    active?: boolean;
    pin?: string;
  }
): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>(`/api/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTeamUser(id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function listStaffOptions(): Promise<{ staff: StaffOption[] }> {
  return apiRequest<{ staff: StaffOption[] }>('/api/staff-list', { method: 'GET' });
}

export function listWorkLogs(filters?: {
  userId?: string;
  status?: WorkLogStatus | '';
  month?: string;
  eventId?: string;
}): Promise<WorkLogListResponse> {
  const qs = new URLSearchParams();
  if (filters?.userId) qs.set('userId', filters.userId);
  if (filters?.status) qs.set('status', filters.status);
  if (filters?.month) qs.set('month', filters.month);
  if (filters?.eventId) qs.set('eventId', filters.eventId);
  const query = qs.toString();
  return apiRequest<WorkLogListResponse>(`/api/work-logs${query ? `?${query}` : ''}`, {
    method: 'GET',
  });
}

export function createWorkLog(payload: {
  eventId?: string | null;
  userId: string;
  workDate: string;
  eventName: string;
  workType?: string;
  unitType: WorkUnitType;
  units: number;
  rate: number;
  wageAmount?: number;
  status?: WorkLogStatus;
  paymentNote?: string;
  notes?: string;
}): Promise<{ log: WorkLogEntry }> {
  return apiRequest<{ log: WorkLogEntry }>('/api/work-logs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createBulkWorkLogs(payload: {
  eventId?: string | null;
  userIds: string[];
  workDate: string;
  eventName: string;
  workType?: string;
  unitType: WorkUnitType;
  units: number;
  rate?: number | null;
  status?: WorkLogStatus;
  paymentNote?: string;
  notes?: string;
}): Promise<{ logs: WorkLogEntry[]; count: number }> {
  return apiRequest<{ logs: WorkLogEntry[]; count: number }>('/api/work-logs/bulk', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateWorkLog(
  id: string,
  payload: {
    workDate?: string;
    eventName?: string;
    workType?: string;
    unitType?: WorkUnitType;
    units?: number;
    rate?: number;
    wageAmount?: number;
    status?: WorkLogStatus;
    paymentNote?: string;
    notes?: string;
  }
): Promise<{ log: WorkLogEntry }> {
  return apiRequest<{ log: WorkLogEntry }>(`/api/work-logs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteWorkLog(id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/work-logs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function markStaffWagesPaid(payload: {
  userId: string;
  paymentNote?: string;
}): Promise<{ ok: boolean; updated: number }> {
  return apiRequest<{ ok: boolean; updated: number }>('/api/work-logs/mark-paid', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface SavedOutsideStaffList {
  id: string;
  title: string;
  date: string;
  content: string;
  count: number;
  updatedByName: string;
  updatedAt: string;
}

export interface OutsideStaffResponse {
  content: string;
  updatedByName: string;
  updatedAt: string | null;
  savedLists: SavedOutsideStaffList[];
  savedEntry?: SavedOutsideStaffList | null;
}

export function getOutsideStaffList(): Promise<OutsideStaffResponse> {
  return apiRequest<OutsideStaffResponse>('/api/outside-staff', { method: 'GET' });
}

export function saveOutsideStaffList(payload: {
  content: string;
  saveAsList?: boolean;
  title?: string;
  date?: string;
}): Promise<OutsideStaffResponse> {
  return apiRequest<OutsideStaffResponse>('/api/outside-staff', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteOutsideStaffList(id: string): Promise<{ ok: boolean; savedLists: SavedOutsideStaffList[] }> {
  return apiRequest<{ ok: boolean; savedLists: SavedOutsideStaffList[] }>(
    `/api/outside-staff?id=${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
}

export function listEvents(): Promise<{ events: OperationalEvent[] }> {
  return apiRequest<{ events: OperationalEvent[] }>('/api/events', { method: 'GET' });
}

export function createOperationalEvent(payload: {
  title: string;
  eventDate: string;
  venue?: string;
  guestCount?: number | null;
  status?: OperationalEventStatus;
  notes?: string;
  outsideStaffText?: string;
}): Promise<{ event: OperationalEvent }> {
  return apiRequest<{ event: OperationalEvent }>('/api/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateOperationalEvent(
  id: string,
  payload: {
    title?: string;
    eventDate?: string;
    venue?: string;
    guestCount?: number | null;
    status?: OperationalEventStatus;
    notes?: string;
    outsideStaffText?: string;
  }
): Promise<{ event: OperationalEvent }> {
  return apiRequest<{ event: OperationalEvent }>(`/api/events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteOperationalEvent(id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
