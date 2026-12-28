import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ALL_ROLES, ROLE_META, type AuthUser, type UserRole } from '../types/auth';
import {
  AuthApiError,
  changeOwnPin,
  createTeamUser,
  deleteTeamUser,
  listTeamUsers,
  updateTeamUser,
} from '../lib/authClient';
import {
  PERMISSION_MATRIX_ROWS,
  ROLE_PERMISSIONS,
  canManageTargetRole,
  formatPhoneDisplay,
  getAssignableRoles,
  getRolePermissions,
  isValidPhoneInput,
  isValidPinInput,
} from '../lib/permissions';

interface UserManagementModalProps {
  open: boolean;
  variant?: 'modal' | 'page';
  defaultAddOpen?: boolean;
  initialTab?: 'team' | 'account';
  currentUser: AuthUser;
  onCurrentUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onSessionExpired: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

const ROLE_ICON: Record<UserRole, typeof Crown> = {
  owner: Crown,
  admin: ShieldCheck,
  manager: UserCog,
  staff: UserCheck,
};

function formatLastLogin(iso: string | null): string {
  if (!iso) return 'Never signed in';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function UserManagementModal({
  open,
  variant = 'modal',
  defaultAddOpen = false,
  initialTab = 'account',
  currentUser,
  onCurrentUserUpdated,
  onLogout,
  onSessionExpired,
  onToast,
  onClose,
}: UserManagementModalProps) {
  const isPage = variant === 'page';
  const perms = getRolePermissions(currentUser.role);
  const assignableRoles = useMemo(
    () => getAssignableRoles(currentUser.role),
    [currentUser.role]
  );

  const [activeTab, setActiveTab] = useState<'team' | 'account'>(
    perms.canManageUsers ? initialTab : 'account'
  );
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [showMatrix, setShowMatrix] = useState(false);

  // Add Member form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<UserRole>(
    assignableRoles.includes('staff') ? 'staff' : assignableRoles[0] || 'staff'
  );
  const [newPin, setNewPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [creating, setCreating] = useState(false);

  // Inline Edit / Reset PIN / Delete state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('staff');
  const [savingEdit, setSavingEdit] = useState(false);

  const [resetPinId, setResetPinId] = useState<string | null>(null);
  const [resetPinValue, setResetPinValue] = useState('');
  const [savingPinReset, setSavingPinReset] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Change Own PIN form (My Account tab)
  const [currentPin, setCurrentPin] = useState('');
  const [ownNewPin, setOwnNewPin] = useState('');
  const [ownConfirmPin, setOwnConfirmPin] = useState('');
  const [showOwnPins, setShowOwnPins] = useState(false);
  const [changingOwnPin, setChangingOwnPin] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!perms.canManageUsers) return;
    setLoadingUsers(true);
    setLoadError(null);
    try {
      const res = await listTeamUsers();
      setUsers(res.users);
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setLoadError(err instanceof Error ? err.message : 'Failed to load team accounts.');
    } finally {
      setLoadingUsers(false);
    }
  }, [perms.canManageUsers, onSessionExpired]);

  useEffect(() => {
    if (!open) return;
    const nextTab = perms.canManageUsers ? initialTab : 'account';
    setActiveTab(nextTab);
    setEditingId(null);
    setResetPinId(null);
    setConfirmDeleteId(null);
    setRoleFilter('all');
    setCurrentPin('');
    setOwnNewPin('');
    setOwnConfirmPin('');
    if (perms.canManageUsers) {
      void loadUsers();
    }
  }, [open, initialTab, perms.canManageUsers, loadUsers]);

  useEffect(() => {
    if (!open) return;
    if (defaultAddOpen) {
      setShowAddForm(true);
    }
  }, [open, defaultAddOpen]);

  useEffect(() => {
    if (!open || isPage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isPage, onClose]);

  const visibleRoleTypes = useMemo(
    () => (currentUser.role === 'owner' ? ALL_ROLES : assignableRoles),
    [currentUser.role, assignableRoles]
  );

  const scopedUsers = useMemo(
    () =>
      currentUser.role === 'owner'
        ? users
        : users.filter((u) => canManageTargetRole(currentUser.role, u.role)),
    [users, currentUser.role]
  );

  const roleCounts = useMemo(() => {
    const counts: Record<UserRole, number> = { owner: 0, admin: 0, manager: 0, staff: 0 };
    for (const u of scopedUsers) {
      if (u.active) counts[u.role] += 1;
    }
    return counts;
  }, [scopedUsers]);

  const visibleUsers = useMemo(() => {
    if (roleFilter === 'all') return scopedUsers;
    return scopedUsers.filter((u) => u.role === roleFilter);
  }, [scopedUsers, roleFilter]);

  if (!open) return null;

  const handleApiError = (err: unknown, fallback: string) => {
    if (err instanceof AuthApiError && err.status === 401) {
      onSessionExpired();
      return;
    }
    onToast(err instanceof Error ? err.message : fallback, 'error');
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) {
      onToast('Enter a name (at least 2 characters).', 'error');
      return;
    }
    if (!isValidPhoneInput(newPhone)) {
      onToast('Enter a valid 10-digit mobile number.', 'error');
      return;
    }
    if (!isValidPinInput(newPin)) {
      onToast('PIN must be 4 to 6 digits.', 'error');
      return;
    }

    setCreating(true);
    try {
      const res = await createTeamUser({
        name: newName.trim(),
        phone: newPhone.trim(),
        role: newRole,
        pin: newPin.trim(),
      });
      setUsers((prev) => [...prev, res.user]);
      setNewName('');
      setNewPhone('');
      setNewPin('');
      setShowAddForm(false);
      onToast(`Added ${res.user.name} as ${ROLE_META[res.user.role].label}`, 'success');
      void loadUsers();
    } catch (err) {
      handleApiError(err, 'Could not create team member.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (u: AuthUser) => {
    setResetPinId(null);
    setConfirmDeleteId(null);
    setEditingId(u.id);
    setEditName(u.name);
    setEditPhone(u.phone);
    setEditRole(u.role);
  };

  const handleSaveEdit = async (u: AuthUser) => {
    if (editName.trim().length < 2) {
      onToast('Enter a name (at least 2 characters).', 'error');
      return;
    }
    if (!isValidPhoneInput(editPhone)) {
      onToast('Enter a valid 10-digit mobile number.', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await updateTeamUser(u.id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        role: editRole,
      });
      setUsers((prev) => prev.map((row) => (row.id === u.id ? res.user : row)));
      if (u.id === currentUser.id) onCurrentUserUpdated(res.user);
      setEditingId(null);
      onToast(`Updated ${res.user.name}`, 'success');
      void loadUsers();
    } catch (err) {
      handleApiError(err, 'Could not update user.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSavePinReset = async (u: AuthUser) => {
    if (!isValidPinInput(resetPinValue)) {
      onToast('New PIN must be 4 to 6 digits.', 'error');
      return;
    }
    setSavingPinReset(true);
    try {
      await updateTeamUser(u.id, { pin: resetPinValue.trim() });
      setResetPinId(null);
      setResetPinValue('');
      onToast(
        u.id === currentUser.id
          ? 'Your PIN has been updated.'
          : `PIN reset for ${u.name}. Their old sessions were signed out.`,
        'success'
      );
    } catch (err) {
      handleApiError(err, 'Could not reset PIN.');
    } finally {
      setSavingPinReset(false);
    }
  };

  const handleToggleActive = async (u: AuthUser) => {
    setBusyUserId(u.id);
    try {
      const res = await updateTeamUser(u.id, { active: !u.active });
      setUsers((prev) => prev.map((row) => (row.id === u.id ? res.user : row)));
      onToast(
        res.user.active
          ? `Enabled ${res.user.name}`
          : `Disabled ${res.user.name} and signed them out`,
        'info'
      );
    } catch (err) {
      handleApiError(err, 'Could not update status.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (u: AuthUser) => {
    setBusyUserId(u.id);
    try {
      await deleteTeamUser(u.id);
      setUsers((prev) => prev.filter((row) => row.id !== u.id));
      setConfirmDeleteId(null);
      onToast(`Removed ${u.name}`, 'info');
    } catch (err) {
      handleApiError(err, 'Could not delete user.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleChangeOwnPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPinInput(currentPin) || !isValidPinInput(ownNewPin)) {
      onToast('PINs must be 4 to 6 digits.', 'error');
      return;
    }
    if (ownNewPin !== ownConfirmPin) {
      onToast('New PIN and Confirm PIN do not match.', 'error');
      return;
    }
    setChangingOwnPin(true);
    try {
      await changeOwnPin({ currentPin, newPin: ownNewPin });
      setCurrentPin('');
      setOwnNewPin('');
      setOwnConfirmPin('');
      onToast('Your PIN has been changed!', 'success');
    } catch (err) {
      handleApiError(err, 'Could not change PIN.');
    } finally {
      setChangingOwnPin(false);
    }
  };

  const myMeta = ROLE_META[currentUser.role];
  const MyIcon = ROLE_ICON[currentUser.role];

  const inner = (
    <div
      className={
        isPage
          ? 'flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[#F7F1E6]'
          : 'flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#B38A56] bg-[#FCF9F4] shadow-2xl'
      }
    >
      {/* Header */}
      {!isPage && (
        <div className="flex items-center justify-between gap-3 bg-[#3D0D0D] px-4 py-3 text-[#FCF7EE] sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DFC08A]/40 bg-white/10 text-[#DFC08A]">
              {activeTab === 'team' ? (
                <Users className="h-4 w-4" />
              ) : (
                <MyIcon className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-quotation-serif truncate text-[16px] font-bold tracking-wide">
                {activeTab === 'team' ? 'Team & Roles' : 'My Account'}
              </h2>
              <p className="truncate text-[11px] text-[#DFC08A]/90">
                Signed in as {currentUser.name} · {myMeta.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-[#FCF7EE]/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Tabs */}
      {!isPage && (
        <div className="flex items-center justify-between gap-2 border-b border-[#DFCDAE] bg-[#F2EADE] px-3 py-1.5 sm:px-5">
          <div className="flex items-center gap-1.5">
            {perms.canManageUsers && (
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  activeTab === 'team'
                    ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
                    : 'text-[#5A4234] hover:bg-white/70'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Team &amp; Roles</span>
                {users.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-[1px] text-[10px] font-bold ${
                      activeTab === 'team'
                        ? 'bg-[#DFC08A] text-[#2B0909]'
                        : 'bg-[#3D0D0D]/10 text-[#3D0D0D]'
                    }`}
                  >
                    {users.length}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                activeTab === 'account'
                  ? 'bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
                  : 'text-[#5A4234] hover:bg-white/70'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>My Account</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9AE80] bg-white px-2.5 py-1 text-[11px] font-bold text-[#7B241C] transition hover:bg-[#FDEEEE]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

        {/* Body */}
        {activeTab === 'team' && perms.canManageUsers ? (
          <div className="flex-1 space-y-4 overflow-y-auto p-3.5 sm:p-5">
            {/* Role Filter KPI Pills */}
            <div
              className={`grid gap-2 ${
                visibleRoleTypes.length === 4 ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-3'
              }`}
            >
              <button
                type="button"
                onClick={() => setRoleFilter('all')}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  roleFilter === 'all'
                    ? 'border-[#3D0D0D] bg-[#3D0D0D] text-[#FCF7EE] shadow-sm'
                    : 'border-[#E2D6C5] bg-white text-[#3D0D0D] hover:border-[#B38A56]'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                  All Active
                </div>
                <div className="mt-0.5 text-lg font-extrabold tabular-nums">
                  {scopedUsers.filter((u) => u.active).length}
                </div>
              </button>
              {visibleRoleTypes.map((r) => {
                const meta = ROLE_META[r];
                const selected = roleFilter === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      selected ? 'ring-2 ring-[#B38A56]' : 'hover:border-[#B38A56]'
                    }`}
                    style={{
                      backgroundColor: selected ? meta.badgeBg : '#FFFFFF',
                      borderColor: selected ? meta.badgeBorder : '#E2D6C5',
                    }}
                  >
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: selected ? meta.badgeText : '#7B5A3A' }}
                    >
                      {meta.label}
                    </div>
                    <div
                      className="mt-0.5 text-lg font-extrabold tabular-nums"
                      style={{ color: selected ? meta.badgeText : '#2B1B17' }}
                    >
                      {roleCounts[r]}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E7A50] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#176340]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{showAddForm ? 'Cancel' : 'Add Member'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMatrix((v) => !v)}
                className="text-xs font-bold text-[#3D0D0D] underline decoration-[#B38A56] underline-offset-2 hover:text-[#6E261B]"
              >
                {showMatrix ? 'Hide Role Permissions' : 'Compare Role Permissions'}
              </button>
            </div>

            {/* Add Member Form */}
            {showAddForm && (
              <form
                onSubmit={handleCreateUser}
                className="rounded-2xl border border-[#C9AE80] bg-[#FAF4EA] p-4"
              >
                <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#3D0D0D]">
                  Create Login Account
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Rasheed K"
                      className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="98765 43210"
                      className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                      Role *
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as UserRole)}
                      className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                    >
                      {assignableRoles.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_META[r].label} — {ROLE_META[r].description}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                      Initial 4–6 Digit PIN *
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPin ? 'text' : 'password'}
                        inputMode="numeric"
                        value={newPin}
                        onChange={(e) =>
                          setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="e.g. 1234"
                        className="w-full rounded-lg border border-[#D4BD98] bg-white py-1.5 pl-2.5 pr-9 text-xs font-bold tracking-[0.2em] text-[#2B1B17] focus:border-[#1E7A50] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPin((s) => !s)}
                        aria-label={showNewPin ? 'Hide PIN' : 'Show PIN'}
                        className="absolute top-1/2 right-2 -translate-y-1/2 text-[#7B5A3A]"
                      >
                        {showNewPin ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
                {currentUser.role === 'admin' && (
                  <p className="mt-2 text-[10.5px] text-[#7A614A]">
                    Admins can create and manage <strong>Manager</strong> and{' '}
                    <strong>Staff</strong> accounts. Only an <strong>Owner</strong> can manage
                    Admin or Owner accounts.
                  </p>
                )}
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="rounded-lg border border-[#D4BD98] bg-white px-3 py-1.5 text-xs font-semibold text-[#5A3A2E]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3D0D0D] px-4 py-1.5 text-xs font-bold text-[#FCF7EE] hover:bg-[#521515] disabled:opacity-60"
                  >
                    {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Create Account</span>
                  </button>
                </div>
              </form>
            )}

            {/* Optional Role Permissions Matrix */}
            {showMatrix && (
              <div className="overflow-x-auto rounded-xl border border-[#DFCDAE] bg-white">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#F6EFE2] text-[#3D0D0D]">
                    <tr>
                      <th className="px-3 py-2 font-bold">Permission</th>
                      {ALL_ROLES.map((r) => (
                        <th key={r} className="px-2 py-2 text-center font-bold">
                          {ROLE_META[r].label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E8DA]">
                    {PERMISSION_MATRIX_ROWS.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3 py-1.5 font-medium text-[#3C281E]">{row.label}</td>
                        {ALL_ROLES.map((r) => {
                          const allowed =
                            row.key === 'always' ? true : ROLE_PERMISSIONS[r][row.key];
                          return (
                            <td key={r} className="px-2 py-1.5 text-center">
                              {allowed ? (
                                <Check className="mx-auto h-3.5 w-3.5 text-[#1E7A50]" />
                              ) : (
                                <span className="text-[#C8B9A6]">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Team List */}
            {loadingUsers ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs font-medium text-[#7B5A3A]">
                <Loader2 className="h-4 w-4 animate-spin text-[#B38A56]" />
                Loading team accounts...
              </div>
            ) : loadError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                {loadError}
              </div>
            ) : visibleUsers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D8C5A5] bg-white/70 p-6 text-center text-xs text-[#7D6650]">
                No accounts in this role yet.
              </div>
            ) : (
              <div className="divide-y divide-[#EDE4D6] overflow-hidden rounded-xl border border-[#DFCDAE] bg-white">
                {visibleUsers.map((u) => {
                  const meta = ROLE_META[u.role];
                  const isSelf = u.id === currentUser.id;
                  const canManage = canManageTargetRole(currentUser.role, u.role);
                  const isEditing = editingId === u.id;
                  const isResetting = resetPinId === u.id;
                  const isDeleting = confirmDeleteId === u.id;

                  return (
                    <div
                      key={u.id}
                      className={`p-3 text-xs transition ${
                        u.active ? 'hover:bg-[#FAF6EE]' : 'bg-[#F8F5F0] opacity-80'
                      }`}
                    >
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#FCF7EE]"
                            style={{ backgroundColor: u.active ? meta.avatarBg : '#9A8C7D' }}
                          >
                            {getInitials(u.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-bold text-[#221614]">{u.name}</span>
                              {isSelf && (
                                <span className="rounded-full bg-[#EFE5D4] px-1.5 py-[1px] text-[9.5px] font-bold text-[#5A3A2E]">
                                  You
                                </span>
                              )}
                              <span
                                className="rounded-full px-2 py-[1px] text-[10px] font-bold"
                                style={{
                                  backgroundColor: meta.badgeBg,
                                  color: meta.badgeText,
                                  border: `1px solid ${meta.badgeBorder}`,
                                }}
                              >
                                {meta.label}
                              </span>
                              {!u.active && (
                                <span className="rounded-full bg-red-100 px-2 py-[1px] text-[9.5px] font-bold text-red-800">
                                  Disabled
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-[#7A614A]">
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Phone className="h-2.5 w-2.5" />
                                {formatPhoneDisplay(u.phone)}
                              </span>
                              <span>Last login: {formatLastLogin(u.lastLoginAt)}</span>
                            </div>
                          </div>
                        </div>

                        {canManage ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => (isEditing ? setEditingId(null) : startEdit(u))}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[10.5px] font-semibold text-[#5A3A2E] hover:bg-[#F3EADF]"
                              title="Edit name, phone, or role"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(null);
                                setResetPinValue('');
                                setResetPinId(isResetting ? null : u.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-[#FAF4EA] px-2 py-1 text-[10.5px] font-semibold text-[#3D0D0D] hover:bg-[#EFE2CE]"
                              title="Reset PIN & unlock account"
                            >
                              <KeyRound className="h-3 w-3" />
                              PIN
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                disabled={busyUserId === u.id}
                                onClick={() => handleToggleActive(u)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[10.5px] font-semibold text-[#5A3A2E] hover:bg-[#F3EADF] disabled:opacity-50"
                                title={u.active ? 'Disable account' : 'Enable account'}
                              >
                                <UserMinus className="h-3 w-3" />
                                {u.active ? 'Disable' : 'Enable'}
                              </button>
                            )}
                            {!isSelf &&
                              (isDeleting ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={busyUserId === u.id}
                                    onClick={() => handleDeleteUser(u)}
                                    className="rounded-lg bg-[#9E2A2A] px-2 py-1 text-[10.5px] font-bold text-white hover:bg-[#7E1F1F]"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[10.5px] font-semibold text-[#5A3A2E]"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(null);
                                    setResetPinId(null);
                                    setConfirmDeleteId(u.id);
                                  }}
                                  aria-label={`Delete ${u.name}`}
                                  className="rounded-lg p-1.5 text-[#9E2A2A] hover:bg-[#FDECEC]"
                                  title="Delete account"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ))}
                          </div>
                        ) : (
                          <span className="rounded-full border border-[#E5DAC8] bg-[#F7F2E9] px-2.5 py-0.5 text-[10px] font-semibold text-[#8B7662]">
                            Owner Only
                          </span>
                        )}
                      </div>

                      {/* Inline Edit Row */}
                      {isEditing && (
                        <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#DFCDAE] bg-[#FAF4EA] p-3 sm:grid-cols-4">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="Name"
                            className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs focus:border-[#3D0D0D] focus:outline-none"
                          />
                          <input
                            type="tel"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            placeholder="Phone"
                            className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs focus:border-[#3D0D0D] focus:outline-none"
                          />
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value as UserRole)}
                            className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs font-semibold focus:border-[#3D0D0D] focus:outline-none"
                          >
                            {assignableRoles.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_META[r].label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#5A3A2E]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => handleSaveEdit(u)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#3D0D0D] px-3 py-1.5 text-[11px] font-bold text-[#FCF7EE] disabled:opacity-60"
                            >
                              {savingEdit && <Loader2 className="h-3 w-3 animate-spin" />}
                              Save
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Reset PIN Row */}
                      {isResetting && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#DFCDAE] bg-[#FAF4EA] p-3">
                          <span className="text-[11px] font-semibold text-[#5A3A2E]">
                            New PIN for {u.name}:
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={resetPinValue}
                            onChange={(e) =>
                              setResetPinValue(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="4–6 digits"
                            className="w-28 rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs font-bold tracking-[0.2em] focus:border-[#3D0D0D] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingPinReset}
                            onClick={() => handleSavePinReset(u)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#1E7A50] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-60"
                          >
                            {savingPinReset && <Loader2 className="h-3 w-3 animate-spin" />}
                            Save PIN
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetPinId(null)}
                            className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#5A3A2E]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {/* Profile Card */}
            <div className="flex flex-wrap items-center gap-3.5 rounded-2xl border border-[#DFCDAE] bg-white p-4">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#FCF7EE] shadow-sm"
                style={{ backgroundColor: myMeta.avatarBg }}
              >
                {getInitials(currentUser.name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-base font-bold text-[#221614]">
                    {currentUser.name}
                  </h3>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold"
                    style={{
                      backgroundColor: myMeta.badgeBg,
                      color: myMeta.badgeText,
                      border: `1px solid ${myMeta.badgeBorder}`,
                    }}
                  >
                    <MyIcon className="h-3 w-3" />
                    {myMeta.label}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#6E5C4B]">
                  {formatPhoneDisplay(currentUser.phone)} · {myMeta.description}
                </p>
              </div>
            </div>

            {/* Role Permissions Summary */}
            <div className="rounded-2xl border border-[#DFCDAE] bg-white p-4">
              <h4 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                Your {myMeta.label} Access
              </h4>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {PERMISSION_MATRIX_ROWS.map((row) => {
                  const allowed = row.key === 'always' ? true : perms[row.key];
                  return (
                    <div
                      key={row.label}
                      className={`flex items-center gap-2 text-xs ${
                        allowed ? 'text-[#2B1B17]' : 'text-[#A89886] line-through'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          allowed ? 'text-[#1E7A50]' : 'text-[#D6C8B6]'
                        }`}
                      />
                      <span>{row.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Change Own PIN */}
            <form
              onSubmit={handleChangeOwnPin}
              className="rounded-2xl border border-[#C9AE80] bg-[#FAF4EA] p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3D0D0D]">
                  <KeyRound className="h-3.5 w-3.5 text-[#B38A56]" />
                  Change My PIN
                </h4>
                <button
                  type="button"
                  onClick={() => setShowOwnPins((s) => !s)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A3A2E]"
                >
                  {showOwnPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showOwnPins ? 'Hide' : 'Show'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    Current PIN
                  </label>
                  <input
                    type={showOwnPins ? 'text' : 'password'}
                    inputMode="numeric"
                    value={currentPin}
                    onChange={(e) =>
                      setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="••••"
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-2 text-xs font-bold tracking-[0.22em] focus:border-[#3D0D0D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    New PIN (4–6 digits)
                  </label>
                  <input
                    type={showOwnPins ? 'text' : 'password'}
                    inputMode="numeric"
                    value={ownNewPin}
                    onChange={(e) =>
                      setOwnNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="••••"
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-2 text-xs font-bold tracking-[0.22em] focus:border-[#3D0D0D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#5A4234]">
                    Confirm New PIN
                  </label>
                  <input
                    type={showOwnPins ? 'text' : 'password'}
                    inputMode="numeric"
                    value={ownConfirmPin}
                    onChange={(e) =>
                      setOwnConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="••••"
                    className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-2 text-xs font-bold tracking-[0.22em] focus:border-[#3D0D0D] focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={changingOwnPin}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3D0D0D] px-4 py-2 text-xs font-bold text-[#FCF7EE] hover:bg-[#521515] disabled:opacity-60"
                >
                  {changingOwnPin && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Update PIN</span>
                </button>
              </div>
            </form>
          </div>
        )}
    </div>
  );

  if (isPage) {
    return inner;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account and Team Management"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#200909]/60 p-2.5 backdrop-blur-[2px] sm:p-4"
    >
      {inner}
    </div>
  );
}
