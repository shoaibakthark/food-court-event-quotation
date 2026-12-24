import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  List,
  Loader2,
  Phone,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  OUTSIDE_ROLE_OPTIONS,
  buildOutsideStaffWhatsAppText,
  cleanPhoneDigits,
  formatShortPhone,
  parseOutsideStaffText,
  serializeOutsideStaff,
  sumOutsideStaffWages,
  type OutsideStaffMember,
} from '../lib/outsideStaff';
import { formatINR } from '../lib/formatters';

interface OutsideStaffCardProps {
  value: string;
  eventTitle: string;
  eventDateLabel: string;
  eventVenue?: string;
  updatedBy?: string;
  dirty: boolean;
  saving: boolean;
  canAppendRegistered?: boolean;
  onChange: (nextText: string) => void;
  onSave: (overrideText?: string) => void;
  onBlur?: () => void;
  onAppendRegistered?: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

export function OutsideStaffCard({
  value,
  eventTitle,
  eventDateLabel,
  eventVenue,
  updatedBy,
  dirty,
  saving,
  canAppendRegistered,
  onChange,
  onSave,
  onBlur,
  onAppendRegistered,
  onToast,
}: OutsideStaffCardProps) {
  const [mode, setMode] = useState<'list' | 'paste'>('list');
  const [pasteBuffer, setPasteBuffer] = useState(value);
  const [includeHeader, setIncludeHeader] = useState(true);
  const [copied, setCopied] = useState(false);

  // Quick-add row state
  const [addName, setAddName] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addRole, setAddRole] = useState('');
  const [addWage, setAddWage] = useState('');

  // Keep paste buffer synced when external value changes (e.g., switching events)
  useEffect(() => {
    setPasteBuffer(value);
  }, [value]);

  const members = useMemo(() => parseOutsideStaffText(value), [value]);
  const totalWage = useMemo(() => sumOutsideStaffWages(members), [members]);
  const pasteDirty = mode === 'paste' && pasteBuffer !== value;

  const commitMembers = (next: OutsideStaffMember[]) => {
    onChange(serializeOutsideStaff(next));
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = addName.trim();
    if (!cleanedName) {
      onToast('Enter outside staff name.', 'info');
      return;
    }
    const newMember: OutsideStaffMember = {
      id: `os-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanedName,
      phone: cleanPhoneDigits(addPhone),
      role: addRole,
      wage: addWage.replace(/\D/g, ''),
    };
    commitMembers([...members, newMember]);
    setAddName('');
    setAddPhone('');
    setAddWage('');
  };

  const handleUpdateMember = (idx: number, patch: Partial<OutsideStaffMember>) => {
    const next = members.map((m, i) => (i === idx ? { ...m, ...patch } : m));
    commitMembers(next);
  };

  const handleRemoveMember = (idx: number) => {
    commitMembers(members.filter((_, i) => i !== idx));
  };

  const handleApplyPaste = () => {
    const parsed = parseOutsideStaffText(pasteBuffer);
    commitMembers(parsed);
    setMode('list');
    onToast(
      parsed.length > 0
        ? `Added ${parsed.length} outside staff to list!`
        : 'List cleared.',
      'success'
    );
  };

  const handleSaveClick = () => {
    if (mode === 'paste' && pasteDirty) {
      const parsed = parseOutsideStaffText(pasteBuffer);
      const serialized = serializeOutsideStaff(parsed);
      onChange(serialized);
      setPasteBuffer(serialized);
      setMode('list');
      onSave(serialized);
      return;
    }
    onSave();
  };

  const handleCopy = async () => {
    if (members.length === 0) {
      onToast('Add outside staff names first.', 'info');
      return;
    }
    const text = buildOutsideStaffWhatsAppText(members, {
      includeHeader,
      title: eventTitle,
      dateLabel: eventDateLabel,
      venue: eventVenue,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onToast(`Copied ${members.length} outside staff!`, 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('Could not copy automatically.', 'error');
    }
  };

  return (
    <div className="flex flex-col rounded-xl border border-[#DFCDAE] bg-[#FCF9F4] shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-t-xl border-b border-[#EAE0CE] bg-[#F5EEE2] px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#3D0D0D]">
            Outside Staff
          </span>
          <span className="rounded-full bg-[#3D0D0D]/10 px-1.5 py-[1px] text-[9.5px] font-bold text-[#3D0D0D]">
            {members.length}
          </span>
          {totalWage > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 py-[1px] text-[9.5px] font-bold tabular-nums text-amber-900">
              {formatINR(totalWage)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (mode === 'list') {
                setPasteBuffer(value);
                setMode('paste');
              } else {
                setMode('list');
              }
            }}
            title={mode === 'list' ? 'Bulk paste WhatsApp list' : 'Back to structured list'}
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition ${
              mode === 'paste'
                ? 'border-[#3D0D0D] bg-[#3D0D0D] text-[#FCF7EE]'
                : 'border-[#D4BD98] bg-white text-[#3D0D0D] hover:bg-[#FAF4EA]'
            }`}
          >
            {mode === 'list' ? (
              <>
                <ClipboardPaste className="h-2.5 w-2.5" />
                <span>Paste</span>
              </>
            ) : (
              <>
                <List className="h-2.5 w-2.5" />
                <span>List</span>
              </>
            )}
          </button>

          {canAppendRegistered && onAppendRegistered && mode === 'list' && (
            <button
              type="button"
              onClick={onAppendRegistered}
              title="Add selected registered staff to this list"
              className="rounded-md border border-[#D4BD98] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#3D0D0D] hover:bg-[#FAF4EA]"
            >
              + Staff
            </button>
          )}

          <button
            type="button"
            disabled={saving || (!dirty && !pasteDirty)}
            onClick={handleSaveClick}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition disabled:opacity-60 ${
              dirty || pasteDirty
                ? 'bg-[#1E7A50] text-white hover:bg-[#176340]'
                : 'border border-[#D4BD98] bg-white text-[#145D3C]'
            }`}
          >
            {saving ? (
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
            ) : (
              <Save className="h-2.5 w-2.5" />
            )}
            <span>{saving ? 'Saving...' : dirty || pasteDirty ? 'Save' : 'Saved ✓'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
              copied ? 'bg-[#1E7A50] text-white' : 'bg-[#3D0D0D] text-[#FCF7EE] hover:bg-[#521515]'
            }`}
          >
            {copied ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-2.5">
        {mode === 'paste' ? (
          <div className="flex flex-1 flex-col gap-1.5">
            <textarea
              rows={5}
              value={pasteBuffer}
              onChange={(e) => setPasteBuffer(e.target.value)}
              placeholder={
                'Paste WhatsApp names (one per line)\nExample:\nShihab 9876543210\nFaisal\nManoj 9847011223 | Serving | ₹800'
              }
              aria-label="Paste outside staff names"
              className="font-ml-text w-full flex-1 resize-y rounded-md border border-[#DFCDAE] bg-white px-2 py-1.5 text-[11px] leading-snug text-[#2B1B17] placeholder:text-[#A38E76] focus:border-[#1E7A50] focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-[#7A614A]">
                Auto-reads name &amp; phone from each line
              </span>
              <button
                type="button"
                onClick={handleApplyPaste}
                className="inline-flex items-center gap-1 rounded-md bg-[#1E7A50] px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-[#176340]"
              >
                <Check className="h-3 w-3" />
                Apply to List
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-2">
            {/* Compact 2-Row Quick-Add Form (comfortable on mobile & side-by-side cards) */}
            <form
              onSubmit={handleQuickAdd}
              className="space-y-1.5 rounded-lg border border-[#E5D8C3] bg-[#F8F3EA] p-2"
            >
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder="Helper name *"
                  aria-label="Outside staff name"
                  className="font-ml-text min-w-0 flex-[1.35] rounded-md border border-[#D4BD98] bg-white px-2 py-1.5 text-[11.5px] font-semibold placeholder:font-normal focus:border-[#1E7A50] focus:outline-none"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  value={addPhone}
                  onChange={(e) => setAddPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  aria-label="Outside staff phone"
                  className="min-w-0 flex-1 rounded-md border border-[#D4BD98] bg-white px-2 py-1.5 text-[11.5px] tabular-nums focus:border-[#1E7A50] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={addRole}
                  onChange={(e) => setAddRole(e.target.value)}
                  aria-label="Outside staff work type"
                  className="min-w-0 flex-1 rounded-md border border-[#D4BD98] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#3D0D0D] focus:border-[#1E7A50] focus:outline-none"
                >
                  <option value="">Role (optional)</option>
                  {OUTSIDE_ROLE_OPTIONS.filter(Boolean).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <div className="relative w-24 shrink-0">
                  <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[11px] font-bold text-[#8A7058]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={addWage}
                    onChange={(e) => setAddWage(e.target.value)}
                    placeholder="Wage"
                    aria-label="Outside staff wage"
                    className="w-full rounded-md border border-[#D4BD98] bg-white py-1.5 pr-2 pl-5 text-[11.5px] font-bold tabular-nums focus:border-[#1E7A50] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  aria-label="Add outside staff"
                  title="Add to list"
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md bg-[#1E7A50] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-[#176340]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>

            {/* Clear Numbered List */}
            {members.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[#D8C5A5] bg-white/70 px-3 py-5 text-center text-[11px] text-[#7D6650]">
                <p className="font-semibold text-[#4A2E24]">No outside helpers added yet</p>
                <p className="mt-0.5 text-[10.5px]">
                  Add a daily-wage helper above or tap <strong>Paste</strong> for a WhatsApp list.
                </p>
              </div>
            ) : (
              <div className="max-h-52 divide-y divide-[#EDE4D6] overflow-y-auto rounded-lg border border-[#DFCDAE] bg-white">
                {members.map((m, idx) => (
                  <div
                    key={`${m.id}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-2.5 py-2 text-[11.5px] hover:bg-[#FAF6EE]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#3D0D0D]/10 text-[10px] font-extrabold tabular-nums text-[#3D0D0D]">
                        {idx + 1}
                      </span>
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="font-ml-text truncate font-bold text-[#221614]">
                          {m.name}
                        </span>
                        {m.phone && (
                          <a
                            href={`tel:${m.phone}`}
                            className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#EEF6F0] px-1.5 py-[1px] text-[10px] font-semibold tabular-nums text-[#145D3C] hover:underline"
                            title={`Call ${m.name}`}
                          >
                            <Phone className="h-2.5 w-2.5" />
                            {formatShortPhone(m.phone)}
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 pl-7 sm:pl-0">
                      <select
                        value={m.role}
                        aria-label={`Role for ${m.name}`}
                        onChange={(e) => handleUpdateMember(idx, { role: e.target.value })}
                        onBlur={onBlur}
                        className="rounded border border-[#E2D6C5] bg-[#FAF7F1] px-1.5 py-1 text-[10.5px] font-semibold text-[#5A4234] focus:border-[#1E7A50] focus:outline-none"
                      >
                        <option value="">Role</option>
                        {OUTSIDE_ROLE_OPTIONS.filter(Boolean).map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>

                      <div className="relative w-[70px]">
                        <span className="pointer-events-none absolute top-1/2 left-1.5 -translate-y-1/2 text-[10px] font-bold text-[#8A7058]">
                          ₹
                        </span>
                        <input
                          type="number"
                          min="0"
                          inputMode="numeric"
                          value={m.wage}
                          aria-label={`Wage for ${m.name}`}
                          onChange={(e) =>
                            handleUpdateMember(idx, { wage: e.target.value.replace(/\D/g, '') })
                          }
                          onBlur={onBlur}
                          placeholder="0"
                          className="w-full rounded border border-[#E2D6C5] bg-white py-1 pr-1.5 pl-4 text-right text-[11px] font-bold tabular-nums text-[#3D0D0D] focus:border-[#1E7A50] focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveMember(idx)}
                        aria-label={`Remove ${m.name}`}
                        title="Remove from list"
                        className="rounded p-1 text-[#9E2A2A] hover:bg-[#FDECEC]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#7A614A]">
          <label className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#5A4234]">
            <input
              type="checkbox"
              checked={includeHeader}
              onChange={(e) => setIncludeHeader(e.target.checked)}
              className="h-3 w-3 accent-[#3D0D0D]"
            />
            Include event/date
          </label>
          <div className="flex items-center gap-2">
            {updatedBy && !dirty && (
              <span className="max-w-[110px] truncate">By {updatedBy}</span>
            )}
            {members.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setPasteBuffer('');
                }}
                className="inline-flex items-center gap-0.5 font-bold text-[#9E2A2A] hover:underline"
              >
                <Trash2 className="h-2.5 w-2.5" />
                Clear
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
