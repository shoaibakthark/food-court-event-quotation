import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  ROLE_META,
  WORK_TYPE_PRESETS,
  type AuthUser,
  type StaffOption,
  type WorkLogEntry,
  type WorkLogStatus,
  type WorkLogSummary,
  type WorkUnitType,
} from '../types/auth';
import {
  AuthApiError,
  createBulkWorkLogs,
  createWorkLog,
  deleteOutsideStaffList,
  deleteWorkLog,
  getOutsideStaffList,
  listStaffOptions,
  listWorkLogs,
  markStaffWagesPaid,
  saveOutsideStaffList,
  updateWorkLog,
  type SavedOutsideStaffList,
} from '../lib/authClient';
import { formatPhoneDisplay, getRolePermissions } from '../lib/permissions';
import { formatDisplayDate, formatINR, todayISO } from '../lib/formatters';

interface WorkLogManagerModalProps {
  open: boolean;
  variant?: 'modal' | 'page';
  hideBackButton?: boolean;
  currentUser: AuthUser;
  eventSuggestions: string[];
  onSessionExpired: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

const EMPTY_SUMMARY: WorkLogSummary = {
  totalEarned: 0,
  totalPaid: 0,
  totalPending: 0,
  entryCount: 0,
  totalUnits: 0,
  thisMonthEarned: 0,
  thisMonthCount: 0,
  byUser: [],
};

export function WorkLogManagerModal({
  open,
  variant = 'modal',
  hideBackButton = false,
  currentUser,
  eventSuggestions,
  onSessionExpired,
  onToast,
  onClose,
}: WorkLogManagerModalProps) {
  const perms = getRolePermissions(currentUser.role);
  const isPage = variant === 'page';

  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [logs, setLogs] = useState<WorkLogEntry[]>([]);
  const [summary, setSummary] = useState<WorkLogSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filterUserId, setFilterUserId] = useState('');
  const [filterStatus, setFilterStatus] = useState<WorkLogStatus | ''>('');
  const [filterMonth, setFilterMonth] = useState('');

  // Add form state (open by default so Managers can immediately log work!)
  const [showAddForm, setShowAddForm] = useState(true);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [formDate, setFormDate] = useState(todayISO());
  const [formEventName, setFormEventName] = useState('');
  const [formWorkType, setFormWorkType] = useState('Serving');
  const [formUnitType, setFormUnitType] = useState<WorkUnitType>('day');
  const [formUnits, setFormUnits] = useState('1');
  const [formRate, setFormRate] = useState('');
  const [formWageOverride, setFormWageOverride] = useState('');
  const [formStatus, setFormStatus] = useState<WorkLogStatus>('pending');
  const [formNotes, setFormNotes] = useState('');
  const [formPaymentNote, setFormPaymentNote] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  // Inline Edit & Delete state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editEventName, setEditEventName] = useState('');
  const [editWorkType, setEditWorkType] = useState('');
  const [editUnits, setEditUnits] = useState('1');
  const [editRate, setEditRate] = useState('0');
  const [editWage, setEditWage] = useState('0');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Editable Outside Staff List (shared across Owner/Admin/Manager via D1)
  const [outsideText, setOutsideText] = useState('');
  const [outsideSavedText, setOutsideSavedText] = useState('');
  const outsideSavedTextRef = useRef('');
  const [outsideTitle, setOutsideTitle] = useState('');
  const [outsideSavedLists, setOutsideSavedLists] = useState<SavedOutsideStaffList[]>([]);
  const [outsideUpdatedBy, setOutsideUpdatedBy] = useState('');
  const [savingOutside, setSavingOutside] = useState(false);
  const [copyIncludeHeader, setCopyIncludeHeader] = useState(true);
  const [copiedList, setCopiedList] = useState(false);

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      onToast(err instanceof Error ? err.message : fallback, 'error');
    },
    [onSessionExpired, onToast]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [staffRes, logsRes, outsideRes] = await Promise.all([
        listStaffOptions(),
        listWorkLogs({
          userId: filterUserId || undefined,
          status: filterStatus,
          month: filterMonth || undefined,
        }),
        getOutsideStaffList().catch(() => null),
      ]);
      setStaffList(staffRes.staff);
      setLogs(logsRes.logs);
      setSummary(logsRes.summary);
      if (outsideRes) {
        setOutsideText((curr) => (curr === outsideSavedTextRef.current ? outsideRes.content : curr));
        outsideSavedTextRef.current = outsideRes.content;
        setOutsideSavedText(outsideRes.content);
        setOutsideSavedLists(outsideRes.savedLists || []);
        setOutsideUpdatedBy(outsideRes.updatedByName || '');
      }
      setSelectedUserIds((prev) => {
        const valid = prev.filter((id) => staffRes.staff.some((s) => s.id === id));
        if (valid.length > 0) return valid;
        const firstActive = staffRes.staff.find((s) => s.active) || staffRes.staff[0];
        return firstActive ? [firstActive.id] : [];
      });
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load staff work logs.');
    } finally {
      setLoading(false);
    }
  }, [filterUserId, filterStatus, filterMonth, onSessionExpired]);

  useEffect(() => {
    if (!open) return;
    void loadData();
  }, [open, loadData]);

  useEffect(() => {
    if (!open || isPage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isPage, onClose]);

  const activeStaff = useMemo(
    () => staffList.filter((s) => s.active),
    [staffList]
  );

  const selectedStaff = useMemo(
    () => staffList.filter((s) => selectedUserIds.includes(s.id)),
    [staffList, selectedUserIds]
  );

  const suggestedEvents = useMemo(() => {
    const merged = new Set<string>();
    for (const s of eventSuggestions) {
      if (s && s.trim()) merged.add(s.trim());
    }
    for (const l of logs) {
      if (l.eventName && l.eventName.trim()) merged.add(l.eventName.trim());
    }
    return Array.from(merged).slice(0, 8);
  }, [eventSuggestions, logs]);

  if (!open) return null;

  const isBulk = selectedStaff.length > 1;
  const parsedUnits = Math.max(0, Number(formUnits) || 0);
  const parsedRate = Math.max(0, Number(formRate) || 0);

  const estimatedTotalWage =
    !isBulk && formWageOverride !== ''
      ? Number(formWageOverride) || 0
      : Math.round(parsedUnits * parsedRate) * selectedStaff.length;

  const outsideLines = outsideText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const outsideDirty = outsideText !== outsideSavedText;

  const buildCopyableOutsideText = () => {
    const out: string[] = [];
    if (copyIncludeHeader) {
      const titleParts = [
        formEventName.trim() || 'Outside Staff List',
        formDate ? formatDisplayDate(formDate) : '',
        formWorkType.trim(),
      ].filter(Boolean);
      out.push(titleParts.join(' — '));
    }
    outsideLines.forEach((line, idx) => {
      out.push(/^\d+[.)]\s*/.test(line) ? line : `${idx + 1}. ${line}`);
    });
    return out.join('\n');
  };

  const handleSaveOutsideList = async () => {
    if (outsideLines.length === 0) {
      onToast('Paste or type at least one staff name to save.', 'info');
      return;
    }
    setSavingOutside(true);
    try {
      const label =
        outsideTitle.trim() ||
        formEventName.trim() ||
        `Outside Staff (${formatDisplayDate(formDate || todayISO())})`;
      const res = await saveOutsideStaffList({
        content: outsideText,
        saveAsList: true,
        title: label,
        date: formDate || todayISO(),
      });
      outsideSavedTextRef.current = res.content;
      setOutsideSavedText(res.content);
      setOutsideSavedLists((prev) => {
        const fromEvents = prev.filter((item) => item.id.startsWith('event-'));
        const manual = res.savedLists || [];
        return [...fromEvents, ...manual];
      });
      setOutsideUpdatedBy(res.updatedByName || currentUser.name);
      onToast(`Saved "${label}" (${outsideLines.length} staff)!`, 'success');
    } catch (err) {
      handleApiError(err, 'Could not save outside staff list.');
    } finally {
      setSavingOutside(false);
    }
  };

  const handleLoadSavedOutside = (item: SavedOutsideStaffList) => {
    setOutsideTitle(item.title);
    setOutsideText(item.content);
    setFormDate(item.date || todayISO());
    onToast(`Loaded "${item.title}"`, 'info');
  };

  const handleCopySavedOutside = async (item: SavedOutsideStaffList) => {
    const lines = item.content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const out: string[] = [];
    if (copyIncludeHeader) {
      out.push(`${item.title} — ${formatDisplayDate(item.date)}`);
    }
    lines.forEach((line, idx) => {
      out.push(/^\d+[.)]\s*/.test(line) ? line : `${idx + 1}. ${line}`);
    });
    try {
      await navigator.clipboard.writeText(out.join('\n'));
      onToast(`Copied "${item.title}"!`, 'success');
    } catch {
      onToast('Could not copy automatically.', 'error');
    }
  };

  const handleDeleteSavedOutside = async (item: SavedOutsideStaffList) => {
    try {
      if (item.id.startsWith('event-')) {
        onToast('Edit or clear this event list inside the Events tab.', 'info');
        return;
      }
      const res = await deleteOutsideStaffList(item.id);
      setOutsideSavedLists((prev) => [
        ...prev.filter((x) => x.id.startsWith('event-')),
        ...(res.savedLists || []),
      ]);
      onToast(`Removed "${item.title}"`, 'info');
    } catch (err) {
      handleApiError(err, 'Could not delete saved list.');
    }
  };

  const handleAppendSelectedStaff = () => {
    const pool = selectedStaff.length > 0 ? selectedStaff : activeStaff;
    if (pool.length === 0) return;
    const existing = new Set(outsideLines.map((l) => l.replace(/^\d+[.)]\s*/, '').toLowerCase()));
    const additions = pool
      .map((s) => `${s.name} (${formatPhoneDisplay(s.phone)})`)
      .filter((entry) => !existing.has(entry.toLowerCase()));
    if (additions.length === 0) {
      onToast('Selected staff are already in the list.', 'info');
      return;
    }
    setOutsideText((prev) => [prev.trimEnd(), ...additions].filter(Boolean).join('\n'));
  };

  const handleCopyStaffList = async () => {
    const payload = buildCopyableOutsideText();
    if (!payload.trim()) {
      onToast('Paste or type outside staff names first.', 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedList(true);
      onToast(`Copied ${outsideLines.length} staff name${outsideLines.length === 1 ? '' : 's'}!`, 'success');
      window.setTimeout(() => setCopiedList(false), 1800);
    } catch {
      onToast('Could not copy automatically — select text and copy manually.', 'error');
    }
  };

  const toggleStaffSelection = (id: string) => {
    setFormWageOverride('');
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllActiveStaff = () => {
    setFormWageOverride('');
    const pool = activeStaff.length > 0 ? activeStaff : staffList;
    setSelectedUserIds(pool.map((s) => s.id));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUserIds.length === 0) {
      onToast('Select at least one staff member.', 'error');
      return;
    }
    if (formEventName.trim().length < 2) {
      onToast('Enter the event or work title.', 'error');
      return;
    }
    if (parsedUnits <= 0) {
      onToast('Enter a positive number of days, hours, or events.', 'error');
      return;
    }

    setSavingNew(true);
    try {
      const effectiveStatus: WorkLogStatus = perms.canMarkWagesPaid ? formStatus : 'pending';
      if (selectedUserIds.length === 1) {
        const singleWage =
          formWageOverride !== ''
            ? Math.max(0, Math.round(Number(formWageOverride) || 0))
            : Math.round(parsedUnits * parsedRate);
        await createWorkLog({
          userId: selectedUserIds[0],
          workDate: formDate || todayISO(),
          eventName: formEventName.trim(),
          workType: formWorkType.trim(),
          unitType: formUnitType,
          units: parsedUnits,
          rate: parsedRate,
          wageAmount: singleWage,
          status: effectiveStatus,
          paymentNote: effectiveStatus === 'paid' ? formPaymentNote.trim() : '',
          notes: formNotes.trim(),
        });
        onToast(`Saved work log for ${selectedStaff[0]?.name || 'staff'}!`, 'success');
      } else {
        const res = await createBulkWorkLogs({
          userIds: selectedUserIds,
          workDate: formDate || todayISO(),
          eventName: formEventName.trim(),
          workType: formWorkType.trim(),
          unitType: formUnitType,
          units: parsedUnits,
          rate: parsedRate,
          status: effectiveStatus,
          paymentNote: effectiveStatus === 'paid' ? formPaymentNote.trim() : '',
          notes: formNotes.trim(),
        });
        onToast(`Saved ${res.count} work log entries!`, 'success');
      }

      setFormEventName('');
      setFormWageOverride('');
      setFormNotes('');
      setFormPaymentNote('');
      setFormStatus('pending');
      await loadData();
    } catch (err) {
      handleApiError(err, 'Could not save work log.');
    } finally {
      setSavingNew(false);
    }
  };

  const startEdit = (entry: WorkLogEntry) => {
    setConfirmDeleteId(null);
    setEditingId(entry.id);
    setEditDate(entry.workDate);
    setEditEventName(entry.eventName);
    setEditWorkType(entry.workType);
    setEditUnits(String(entry.units));
    setEditRate(String(entry.rate));
    setEditWage(String(entry.wageAmount));
    setEditNotes(entry.notes);
  };

  const handleSaveEdit = async (entry: WorkLogEntry) => {
    setSavingEdit(true);
    try {
      await updateWorkLog(entry.id, {
        workDate: editDate,
        eventName: editEventName.trim(),
        workType: editWorkType.trim(),
        units: Number(editUnits) || 1,
        rate: Math.round(Number(editRate) || 0),
        wageAmount: Math.round(Number(editWage) || 0),
        notes: editNotes.trim(),
      });
      setEditingId(null);
      onToast('Work log updated', 'success');
      await loadData();
    } catch (err) {
      handleApiError(err, 'Could not update work log.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePaid = async (entry: WorkLogEntry) => {
    setBusyId(entry.id);
    const nextStatus: WorkLogStatus = entry.status === 'paid' ? 'pending' : 'paid';
    try {
      await updateWorkLog(entry.id, {
        status: nextStatus,
        paymentNote: nextStatus === 'paid' ? entry.paymentNote || 'Paid' : '',
      });
      onToast(
        nextStatus === 'paid'
          ? `Marked ${formatINR(entry.wageAmount)} paid for ${entry.userName}`
          : `Marked pending for ${entry.userName}`,
        'info'
      );
      await loadData();
    } catch (err) {
      handleApiError(err, 'Could not update payment status.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePayAllPending = async (userId: string, name: string, amount: number) => {
    setBusyId(`bulk-${userId}`);
    try {
      const res = await markStaffWagesPaid({ userId, paymentNote: 'Settled' });
      onToast(
        `Settled ${res.updated} pending entr${res.updated === 1 ? 'y' : 'ies'} (${formatINR(amount)}) for ${name}`,
        'success'
      );
      await loadData();
    } catch (err) {
      handleApiError(err, 'Could not settle pending wages.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (entry: WorkLogEntry) => {
    setBusyId(entry.id);
    try {
      await deleteWorkLog(entry.id);
      setConfirmDeleteId(null);
      onToast('Deleted work log entry', 'info');
      await loadData();
    } catch (err) {
      handleApiError(err, 'Could not delete work log.');
    } finally {
      setBusyId(null);
    }
  };

  const innerContent = (
    <div
      className={
        isPage
          ? 'flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[#F7F1E6]'
          : 'flex max-h-[93dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#B38A56] bg-[#FCF9F4] shadow-2xl'
      }
    >
      {/* Header */}
      <div
        className={
          isPage
            ? 'flex flex-nowrap items-center justify-between gap-2 border-b border-[#DFCDAE] bg-[#FCF9F4] px-3.5 py-2.5 shadow-sm sm:px-5 sm:py-3'
            : 'flex items-center justify-between gap-3 bg-[#3D0D0D] px-4 py-3 text-[#FCF7EE] sm:px-5'
        }
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {isPage && !hideBackButton && (
            <button
              type="button"
              onClick={onClose}
              className="hidden items-center gap-1 rounded-lg border border-[#D8C5A5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#3D0D0D] hover:bg-[#F3EADF] lg:inline-flex"
              title="Back to chat & quotation"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
              isPage
                ? 'border-[#C9AE80] bg-[#3D0D0D] text-[#DFC08A]'
                : 'border-[#DFC08A]/40 bg-white/10 text-[#DFC08A]'
            }`}
          >
            <Briefcase className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className={`font-quotation-serif truncate text-[16px] font-bold tracking-wide sm:text-[18px] ${
                  isPage ? 'text-[#3D0D0D]' : 'text-[#FCF7EE]'
                }`}
              >
                Staff Work Logs &amp; Wages
              </h2>
              {currentUser.role === 'manager' && (
                <span className="rounded-full border border-[#A9D9BF] bg-[#E9F7EF] px-2 py-[1px] text-[10px] font-bold text-[#145D3C]">
                  Manager Section
                </span>
              )}
            </div>
            <p
              className={`truncate text-[11px] ${
                isPage ? 'text-[#7A614A]' : 'text-[#DFC08A]/90'
              }`}
            >
              {currentUser.role === 'manager'
                ? 'Add & edit staff shifts · Paid status & delete are managed by Owner / Admin'
                : 'Add shifts for 1 or multiple staff, track wages & mark payouts'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            title="Refresh"
            aria-label="Refresh work logs"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              isPage
                ? 'border-[#D4BD98] bg-white text-[#3D0D0D] hover:bg-[#F3EADF]'
                : 'border-[#DFC08A]/40 bg-white/10 text-[#FCF7EE] hover:bg-white/20'
            }`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {!isPage && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close staff wages"
              className="rounded-lg p-1.5 text-[#FCF7EE]/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4">
        <div
          className={
            isPage
              ? 'mx-auto grid max-w-[1400px] grid-cols-1 gap-3 xl:grid-cols-[360px_1fr]'
              : 'space-y-3'
          }
        >
          {/* LEFT / TOP: COMPACT ADD WORK LOG FORM + COPY-PASTE STAFF LIST */}
          <div className="space-y-2.5">
            <div className="rounded-xl border border-[#C9AE80] bg-[#FCF9F4] shadow-sm">
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className={`flex w-full items-center justify-between gap-2 bg-[#3D0D0D] px-3 py-1.5 text-left text-[#FCF7EE] ${
                  showAddForm ? 'rounded-t-xl border-b border-[#EAE0CE]' : 'rounded-xl'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                  <Plus className="h-3.5 w-3.5 text-[#DFC08A]" />
                  Add Work Log
                </span>
                <span className="rounded-full bg-[#DFC08A] px-2 py-[1px] text-[10px] font-extrabold tabular-nums text-[#2B0909]">
                  {selectedStaff.length > 0
                    ? `${selectedStaff.length} staff · ${formatINR(estimatedTotalWage)}`
                    : 'Select staff'}
                </span>
              </button>

              {showAddForm && (
                <form onSubmit={handleCreate} className="space-y-2 p-2.5">
                  {staffList.length === 0 && !loading ? (
                    <div className="rounded-lg border border-[#DFCDAE] bg-[#F7EFE1] p-2.5 text-[11px] text-[#5A3A2E]">
                      No staff accounts exist yet. Ask the <strong>Owner</strong> or{' '}
                      <strong>Admin</strong> to add Staff accounts under <strong>Team &amp; Roles</strong>.
                    </div>
                  ) : (
                    <>
                      {/* Multi-staff quick pick chips */}
                      <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                            <Users className="h-2.5 w-2.5" />
                            Staff ({selectedUserIds.length})
                          </label>
                          <div className="flex items-center gap-2 text-[10px] font-bold">
                            <button
                              type="button"
                              onClick={selectAllActiveStaff}
                              className="text-[#1E7A50] hover:underline"
                            >
                              All
                            </button>
                            {selectedUserIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedUserIds([])}
                                className="text-[#7B5A3A] hover:underline"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {staffList.map((s) => {
                            const selected = selectedUserIds.includes(s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => toggleStaffSelection(s.id)}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold transition ${
                                  selected
                                    ? 'border-[#1E7A50] bg-[#1E7A50] text-white'
                                    : 'border-[#D4BD98] bg-white text-[#3D0D0D] hover:bg-[#FAF4EA]'
                                } ${!s.active ? 'opacity-55' : ''}`}
                              >
                                {selected && <Check className="h-2.5 w-2.5" />}
                                <span>{s.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                            Date *
                          </label>
                          <input
                            type="date"
                            value={formDate}
                            onChange={(e) => setFormDate(e.target.value)}
                            className="w-full rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-semibold focus:border-[#1E7A50] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                            Work Type
                          </label>
                          <select
                            value={formWorkType}
                            onChange={(e) => setFormWorkType(e.target.value)}
                            className="w-full rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-semibold focus:border-[#1E7A50] focus:outline-none"
                          >
                            {WORK_TYPE_PRESETS.map((wt) => (
                              <option key={wt} value={wt}>
                                {wt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                          Event / Work Title *
                        </label>
                        <input
                          type="text"
                          list="fc-event-suggestions"
                          value={formEventName}
                          onChange={(e) => setFormEventName(e.target.value)}
                          placeholder="e.g. Rasheed Wedding"
                          className="font-ml-text w-full rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-medium focus:border-[#1E7A50] focus:outline-none"
                        />
                        <datalist id="fc-event-suggestions">
                          {suggestedEvents.map((t) => (
                            <option key={t} value={t} />
                          ))}
                        </datalist>
                        {suggestedEvents.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {suggestedEvents.slice(0, 4).map((title) => (
                              <button
                                key={title}
                                type="button"
                                onClick={() => setFormEventName(title)}
                                className="font-ml-text truncate max-w-[140px] rounded-full border border-[#DFCDAE] bg-[#FAF4EA] px-1.5 py-[1px] text-[9.5px] font-semibold text-[#5A3A2E] hover:bg-[#EFE2CE]"
                              >
                                {title}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                            Qty
                          </label>
                          <input
                            type="number"
                            min="0.25"
                            step="0.25"
                            value={formUnits}
                            onChange={(e) => {
                              setFormUnits(e.target.value);
                              setFormWageOverride('');
                            }}
                            className="w-full rounded-md border border-[#D4BD98] bg-white px-1.5 py-1 text-[11px] font-bold tabular-nums focus:border-[#1E7A50] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                            Unit
                          </label>
                          <select
                            value={formUnitType}
                            onChange={(e) => setFormUnitType(e.target.value as WorkUnitType)}
                            className="w-full rounded-md border border-[#D4BD98] bg-white px-1 py-1 text-[11px] focus:border-[#1E7A50] focus:outline-none"
                          >
                            <option value="day">Day</option>
                            <option value="hour">Hr</option>
                            <option value="event">Evt</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                            Rate ₹
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={formRate}
                            onChange={(e) => {
                              setFormRate(e.target.value);
                              setFormWageOverride('');
                            }}
                            placeholder="800"
                            className="w-full rounded-md border border-[#D4BD98] bg-white px-1.5 py-1 text-[11px] font-bold tabular-nums focus:border-[#1E7A50] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px] font-bold text-[#5A4234]">
                            {isBulk ? 'All ₹' : 'Total ₹'}
                          </label>
                          {isBulk ? (
                            <div className="flex h-[26px] items-center rounded-md border border-[#DFCDAE] bg-[#F6EFE2] px-1.5 text-[10.5px] font-extrabold tabular-nums text-[#3D0D0D]">
                              {formatINR(estimatedTotalWage)}
                            </div>
                          ) : (
                            <input
                              type="number"
                              min="0"
                              value={
                                formWageOverride !== ''
                                  ? formWageOverride
                                  : Math.round(parsedUnits * parsedRate) > 0
                                    ? String(Math.round(parsedUnits * parsedRate))
                                    : ''
                              }
                              onChange={(e) => setFormWageOverride(e.target.value)}
                              placeholder="Auto"
                              className="w-full rounded-md border border-[#D4BD98] bg-white px-1.5 py-1 text-[11px] font-extrabold tabular-nums text-[#3D0D0D] focus:border-[#1E7A50] focus:outline-none"
                            />
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <input
                          type="text"
                          value={formNotes}
                          onChange={(e) => setFormNotes(e.target.value)}
                          placeholder="Notes (optional)"
                          className={`font-ml-text w-full rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] focus:border-[#1E7A50] focus:outline-none ${
                            perms.canMarkWagesPaid ? '' : 'sm:col-span-2'
                          }`}
                        />

                        {perms.canMarkWagesPaid && (
                          <select
                            aria-label="Wage status"
                            value={formStatus}
                            onChange={(e) => setFormStatus(e.target.value as WorkLogStatus)}
                            className="w-full rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-semibold focus:border-[#1E7A50] focus:outline-none"
                          >
                            <option value="pending">Pending</option>
                            <option value="paid">Paid</option>
                          </select>
                        )}
                      </div>

                      {perms.canMarkWagesPaid && formStatus === 'paid' && (
                        <input
                          type="text"
                          value={formPaymentNote}
                          onChange={(e) => setFormPaymentNote(e.target.value)}
                          placeholder="Payment note (Cash / GPay / UPI)"
                          className="w-full rounded-md border border-[#D4BD98] bg-white px-2 py-1 text-[11px] focus:border-[#1E7A50] focus:outline-none"
                        />
                      )}

                      <button
                        type="submit"
                        disabled={savingNew || selectedUserIds.length === 0}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E7A50] py-1.5 text-[11.5px] font-bold text-white shadow-sm transition hover:bg-[#176340] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {savingNew ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {selectedUserIds.length > 1
                            ? `Save for ${selectedUserIds.length} Staff`
                            : 'Save Work Log'}
                        </span>
                      </button>
                    </>
                  )}
                </form>
              )}
            </div>

            {/* EDITABLE OUTSIDE STAFF LIST (COPY & PASTE + SAVE NAMED LISTS) */}
            <div className="rounded-xl border border-[#DFCDAE] bg-[#FCF9F4] p-2.5 shadow-sm">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                    Outside Staff List
                  </span>
                  <span className="rounded-full bg-[#EFE5D4] px-1.5 py-[1px] text-[9.5px] font-bold text-[#3D0D0D]">
                    {outsideLines.length}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {staffList.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAppendSelectedStaff}
                      title="Append selected registered staff into this list"
                      className="rounded-md border border-[#D4BD98] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#3D0D0D] hover:bg-[#FAF4EA]"
                    >
                      + Staff
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={savingOutside || outsideLines.length === 0}
                    onClick={() => void handleSaveOutsideList()}
                    className="inline-flex items-center gap-1 rounded-md bg-[#1E7A50] px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-[#176340] disabled:opacity-45"
                    title="Save this outside staff list"
                  >
                    {savingOutside ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : (
                      <Save className="h-2.5 w-2.5" />
                    )}
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyStaffList()}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                      copiedList
                        ? 'bg-[#1E7A50] text-white'
                        : 'bg-[#3D0D0D] text-[#FCF7EE] hover:bg-[#521515]'
                    }`}
                  >
                    {copiedList ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                    <span>{copiedList ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={outsideTitle}
                onChange={(e) => setOutsideTitle(e.target.value)}
                placeholder={formEventName.trim() || 'List name / Event (optional)'}
                aria-label="Outside staff list name"
                className="font-ml-text mb-1.5 w-full rounded-md border border-[#DFCDAE] bg-white px-2 py-1 text-[11px] font-semibold text-[#2B1B17] placeholder:font-normal placeholder:text-[#A38E76] focus:border-[#1E7A50] focus:outline-none"
              />

              <textarea
                rows={4}
                value={outsideText}
                onChange={(e) => setOutsideText(e.target.value)}
                placeholder={'Paste or type outside staff names (one per line)\ne.g.\nShihab 9876543210\nFaisal\nManoj'}
                aria-label="Outside staff list"
                className="font-ml-text w-full resize-y rounded-md border border-[#DFCDAE] bg-white px-2 py-1.5 text-[11px] leading-snug text-[#2B1B17] placeholder:text-[#A38E76] focus:border-[#1E7A50] focus:outline-none"
              />

              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#7A614A]">
                <label className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#5A4234]">
                  <input
                    type="checkbox"
                    checked={copyIncludeHeader}
                    onChange={(e) => setCopyIncludeHeader(e.target.checked)}
                    className="h-3 w-3 accent-[#3D0D0D]"
                  />
                  Include event/date when copying
                </label>
                <div className="flex items-center gap-2">
                  {outsideUpdatedBy && !outsideDirty && (
                    <span className="max-w-[100px] truncate">By {outsideUpdatedBy}</span>
                  )}
                  {outsideText && (
                    <button
                      type="button"
                      onClick={() => {
                        setOutsideText('');
                        setOutsideTitle('');
                      }}
                      className="font-bold text-[#9E2A2A] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Saved Outside Staff Lists */}
              {outsideSavedLists.length > 0 && (
                <div className="mt-2 border-t border-[#E6DAC7] pt-2">
                  <div className="mb-1 text-[9.5px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                    Saved Lists ({outsideSavedLists.length})
                  </div>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                    {outsideSavedLists.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-1.5 rounded-lg border border-[#E6DAC7] bg-white px-2 py-1 text-[10.5px] hover:border-[#B38A56]"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadSavedOutside(item)}
                          className="min-w-0 flex-1 text-left"
                          title="Click to load into box"
                        >
                          <div className="font-ml-text truncate font-bold text-[#2B1B17]">
                            {item.title}
                          </div>
                          <div className="text-[9.5px] text-[#7A614A]">
                            {formatDisplayDate(item.date)} · {item.count} staff
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleCopySavedOutside(item)}
                            title="Copy this saved list"
                            className="rounded border border-[#D4BD98] bg-[#FAF4EA] p-1 text-[#3D0D0D] hover:bg-[#EFE2CE]"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          {!item.id.startsWith('event-') && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteSavedOutside(item)}
                              title="Delete saved list"
                              aria-label={`Delete ${item.title}`}
                              className="rounded p-1 text-[#9E2A2A] hover:bg-[#FDECEC]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT / BOTTOM: KPIs, STAFF SUMMARY, FILTERS & LOGS */}
          <div className="min-w-0 space-y-3">
            {/* KPI Row */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
              <div className="rounded-xl border border-[#DFCDAE] bg-white p-3 shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                  Total Wages
                </div>
                <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#3D0D0D] sm:text-lg">
                  {formatINR(summary.totalEarned)}
                </div>
              </div>
              <div className="rounded-xl border border-[#BFE0CD] bg-[#EEF8F2] p-3 shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#145D3C]">
                  Paid
                </div>
                <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#145D3C] sm:text-lg">
                  {formatINR(summary.totalPaid)}
                </div>
              </div>
              <div className="rounded-xl border border-[#E7CBB2] bg-[#FDF3E8] p-3 shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A4E13]">
                  Pending
                </div>
                <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#8A4E13] sm:text-lg">
                  {formatINR(summary.totalPending)}
                </div>
              </div>
              <div className="rounded-xl border border-[#DFCDAE] bg-[#FAF4EA] p-3 shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#7B5A3A]">
                  Entries
                </div>
                <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#2B1B17] sm:text-lg">
                  {summary.entryCount}
                </div>
              </div>
            </div>

            {/* Per-Staff Summary Strip */}
            {summary.byUser.length > 0 && !filterUserId && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {summary.byUser.map((u) => (
                  <div
                    key={u.userId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#DFCDAE] bg-white px-3 py-2.5 text-xs shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => setFilterUserId(u.userId)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold text-[#221614] hover:text-[#3D0D0D]">
                          {u.userName}
                        </span>
                        <span className="rounded-full bg-[#F3EADF] px-1.5 py-[1px] text-[9px] font-bold text-[#5A3A2E]">
                          {ROLE_META[u.userRole].shortLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-[#7A614A]">
                        Total {formatINR(u.totalEarned)} · {u.entryCount} shift
                        {u.entryCount === 1 ? '' : 's'}
                      </div>
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {u.totalPending > 0 ? (
                        <>
                          <span className="text-[11px] font-bold tabular-nums text-[#8A4E13]">
                            Due {formatINR(u.totalPending)}
                          </span>
                          {perms.canMarkWagesPaid && (
                            <button
                              type="button"
                              disabled={busyId === `bulk-${u.userId}`}
                              onClick={() =>
                                handlePayAllPending(u.userId, u.userName, u.totalPending)
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#1E7A50] px-2 py-[2px] text-[10px] font-bold text-white hover:bg-[#176340] disabled:opacity-60"
                            >
                              <Wallet className="h-2.5 w-2.5" />
                              Pay All
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-[2px] text-[10px] font-bold text-emerald-800">
                          Settled ✓
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFCDAE] bg-[#FCF9F4] px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={filterUserId}
                  aria-label="Filter by staff member"
                  onChange={(e) => setFilterUserId(e.target.value)}
                  className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3D0D0D] focus:border-[#3D0D0D] focus:outline-none"
                >
                  <option value="">All Staff</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({ROLE_META[s.role].shortLabel})
                    </option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  aria-label="Filter by payment status"
                  onChange={(e) => setFilterStatus(e.target.value as WorkLogStatus | '')}
                  className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3D0D0D] focus:border-[#3D0D0D] focus:outline-none"
                >
                  <option value="">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                </select>
                <input
                  type="month"
                  aria-label="Filter by month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-semibold text-[#3D0D0D] focus:border-[#3D0D0D] focus:outline-none"
                />
                {(filterUserId || filterStatus || filterMonth) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterUserId('');
                      setFilterStatus('');
                      setFilterMonth('');
                    }}
                    className="rounded-lg px-2 py-1 text-[11px] font-bold text-[#7B5A3A] hover:bg-[#EFE2CE]"
                  >
                    Clear
                  </button>
                )}
              </div>
              <span className="text-[11px] font-semibold text-[#7A614A]">
                {logs.length} record{logs.length === 1 ? '' : 's'}
              </span>
            </div>

            {/* Work Logs List */}
            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-[#DFCDAE] bg-white py-10 text-xs font-medium text-[#7B5A3A]">
                <Loader2 className="h-4 w-4 animate-spin text-[#B38A56]" />
                Loading work logs...
              </div>
            ) : error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                {error}
              </div>
            ) : logs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D8C5A5] bg-white/80 px-4 py-8 text-center text-xs text-[#7D6650]">
                No work logs found for this filter. Use <strong>Add Work Log</strong> to record shifts.
              </div>
            ) : (
              <div className="divide-y divide-[#EDE4D6] overflow-hidden rounded-xl border border-[#DFCDAE] bg-white shadow-sm">
                {logs.map((entry) => {
                  const isEditing = editingId === entry.id;
                  const isDeleting = confirmDeleteId === entry.id;
                  return (
                    <div key={entry.id} className="p-3 text-xs hover:bg-[#FAF6EE]">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#3D0D0D]">{entry.userName}</span>
                            <span className="text-[#C9AE80]">·</span>
                            <span className="font-ml-text font-semibold text-[#221614]">
                              {entry.eventName}
                            </span>
                            {entry.workType && (
                              <span className="rounded-full border border-[#E2D6C5] bg-[#F8F3E8] px-2 py-[1px] text-[9.5px] font-semibold text-[#5A4234]">
                                {entry.workType}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[10.5px] text-[#7A614A]">
                            <span>{formatDisplayDate(entry.workDate)}</span>
                            <span>
                              {entry.units} {entry.unitType}
                              {entry.units === 1 ? '' : 's'}
                              {entry.rate > 0 ? ` × ${formatINR(entry.rate)}` : ''}
                            </span>
                            {entry.notes && (
                              <span className="font-ml-text italic">{entry.notes}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-[13.5px] font-extrabold tabular-nums text-[#221614]">
                            {formatINR(entry.wageAmount)}
                          </span>

                          {perms.canMarkWagesPaid ? (
                            <button
                              type="button"
                              disabled={busyId === entry.id}
                              onClick={() => handleTogglePaid(entry)}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition disabled:opacity-60 ${
                                entry.status === 'paid'
                                  ? 'border border-[#A9D9BF] bg-[#E9F7EF] text-[#145D3C] hover:bg-[#D5EFE0]'
                                  : 'border border-[#E9CFA0] bg-[#FEF7E6] text-[#8A5A13] hover:bg-[#FDEBC5]'
                              }`}
                              title={entry.status === 'paid' ? 'Mark as Pending' : 'Mark as Paid'}
                            >
                              {entry.status === 'paid' ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <Clock className="h-3 w-3" />
                              )}
                              {entry.status === 'paid' ? 'Paid' : 'Mark Paid'}
                            </button>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                entry.status === 'paid'
                                  ? 'bg-[#E9F7EF] text-[#145D3C]'
                                  : 'bg-[#FEF7E6] text-[#8A5A13]'
                              }`}
                            >
                              {entry.status === 'paid' ? 'Paid' : 'Pending'}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => (isEditing ? setEditingId(null) : startEdit(entry))}
                            className="rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#5A3A2E] hover:bg-[#F3EADF]"
                            title="Edit work log"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>

                          {perms.canDeleteWorkLogs &&
                            (isDeleting ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busyId === entry.id}
                                  onClick={() => handleDelete(entry)}
                                  className="rounded-lg bg-[#9E2A2A] px-2 py-1 text-[10px] font-bold text-white"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[10px] font-semibold"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setConfirmDeleteId(entry.id);
                                }}
                                aria-label="Delete work log"
                                className="rounded-lg p-1.5 text-[#9E2A2A] hover:bg-[#FDECEC]"
                                title="Delete entry"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ))}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-[#DFCDAE] bg-[#FAF4EA] p-3 sm:grid-cols-6">
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={editEventName}
                            onChange={(e) => setEditEventName(e.target.value)}
                            placeholder="Event / Work"
                            className="col-span-2 rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="number"
                            step="0.25"
                            value={editUnits}
                            onChange={(e) => {
                              setEditUnits(e.target.value);
                              setEditWage(
                                String(
                                  Math.round((Number(e.target.value) || 0) * (Number(editRate) || 0))
                                )
                              );
                            }}
                            placeholder="Units"
                            className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-xs tabular-nums"
                          />
                          <input
                            type="number"
                            value={editRate}
                            onChange={(e) => {
                              setEditRate(e.target.value);
                              setEditWage(
                                String(
                                  Math.round((Number(editUnits) || 0) * (Number(e.target.value) || 0))
                                )
                              );
                            }}
                            placeholder="Rate"
                            className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-xs tabular-nums"
                          />
                          <input
                            type="number"
                            value={editWage}
                            onChange={(e) => setEditWage(e.target.value)}
                            placeholder="Total ₹"
                            className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-xs font-bold tabular-nums"
                          />
                          <input
                            type="text"
                            value={editWorkType}
                            onChange={(e) => setEditWorkType(e.target.value)}
                            placeholder="Work type"
                            className="col-span-2 rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Notes"
                            className="col-span-2 rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-xs"
                          />
                          <div className="col-span-2 flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1 text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => handleSaveEdit(entry)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#3D0D0D] px-3 py-1 text-[11px] font-bold text-[#FCF7EE]"
                            >
                              {savingEdit && <Loader2 className="h-3 w-3 animate-spin" />}
                              Save
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (isPage) {
    return innerContent;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Staff Work Logs and Wages"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#200909]/60 p-2.5 backdrop-blur-[2px] sm:p-4"
    >
      {innerContent}
    </div>
  );
}
