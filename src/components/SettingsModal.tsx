import { useState, useEffect } from 'react';
import { X, Eye, EyeOff, CheckCircle2, Sparkles, Loader2, AlertCircle } from 'lucide-react';
import type { AppSettings, OutputLanguage } from '../types/quotation';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  serverKeyConfigured: boolean;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  serverKeyConfigured,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setKeyTestResult(null);
    }
  }, [open, settings]);

  const handleTestKey = async () => {
    const k = draft.geminiApiKey.trim();
    if (!k) {
      setKeyTestResult({ ok: false, msg: 'Paste a Gemini API key first.' });
      return;
    }
    setTestingKey(true);
    setKeyTestResult(null);
    try {
      const model = draft.geminiModel.trim() || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': k,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 8, temperature: 0 },
          }),
        }
      );
      const data = (await res.json()) as { error?: { message?: string } };
      if (res.ok) {
        setKeyTestResult({ ok: true, msg: 'Valid Gemini API key! WhatsApp voice notes are ready.' });
      } else {
        setKeyTestResult({
          ok: false,
          msg: data?.error?.message || `Gemini returned HTTP ${res.status}.`,
        });
      }
    } catch {
      setKeyTestResult({ ok: false, msg: 'Could not reach Gemini API. Check internet connection.' });
    } finally {
      setTestingKey(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI and Quotation Settings"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#200909]/55 p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#B38A56] bg-[#FCF9F4] shadow-2xl">
        <div className="flex items-center justify-between bg-[#3D0D0D] px-5 py-3.5 text-[#FCF7EE]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#DFC08A]" />
            <h2 className="font-quotation-serif text-lg font-bold tracking-wide">AI &amp; Quotation Settings</h2>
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

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Server Key Status */}
          {serverKeyConfigured ? (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold">Server Gemini API key detected</p>
                <p className="mt-0.5 text-[11px] opacity-85">
                  Malayalam WhatsApp voice uploads &amp; AI parsing run securely on the server.
                </p>
              </div>
            </div>
          ) : draft.geminiApiKey.trim() ? (
            <div className="rounded-xl border border-[#DFCDAE] bg-[#F7EFE1] p-3 text-[#4A2E24]">
              <p className="font-semibold">Custom Gemini key entered</p>
              <p className="mt-0.5 text-[11px]">
                Click <strong>Test Key</strong> below to verify it works for WhatsApp-style Malayalam &amp; English voice notes. Clear the field to switch back to zero-key browser dictation.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#DFCDAE] bg-[#F7EFE1] p-3 text-[#4A2E24]">
              <p className="font-semibold">Two ways to use Malayalam &amp; English Voice:</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px]">
                <li>
                  <strong>Zero-key mode (active now):</strong> Live dictation in Chrome/Edge (with the built-in catering parser).
                </li>
                <li>
                  <strong>Gemini AI mode (recommended for WhatsApp voice notes):</strong> Paste a valid Gemini API key from Google AI Studio below, then click <strong>Test Key</strong>.
                </li>
              </ul>
            </div>
          )}

          {/* Client Gemini API Key */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="font-bold uppercase tracking-wider text-[#7B5A3A]">
                Gemini API Key (Optional)
              </label>
              <button
                type="button"
                disabled={testingKey || !draft.geminiApiKey.trim()}
                onClick={handleTestKey}
                className="inline-flex items-center gap-1 rounded-lg border border-[#C9AE80] bg-[#F5ECDD] px-2.5 py-0.5 text-[10.5px] font-bold text-[#3D0D0D] transition hover:bg-[#EADCC6] disabled:opacity-50"
              >
                {testingKey && <Loader2 className="h-3 w-3 animate-spin" />}
                Test Key
              </button>
            </div>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft.geminiApiKey}
                onChange={(e) => {
                  setDraft({ ...draft, geminiApiKey: e.target.value });
                  setKeyTestResult(null);
                }}
                placeholder="AIza..."
                className="w-full rounded-xl border border-[#D4BD98] bg-white py-2 pl-3 pr-10 text-xs focus:border-[#B38A56] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#7B5A3A] hover:text-[#3D0D0D]"
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {keyTestResult && (
              <div
                className={`mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                  keyTestResult.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {keyTestResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" />
                )}
                <span>{keyTestResult.msg}</span>
              </div>
            )}
            <p className="mt-1 text-[11px] text-[#7A614A]">
              Get a free key from Google AI Studio (<code className="rounded bg-[#EFE5D4] px-1">aistudio.google.com/apikey</code>). Stored locally in your browser.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                Gemini Model
              </label>
              <select
                value={draft.geminiModel}
                onChange={(e) => setDraft({ ...draft, geminiModel: e.target.value })}
                className="w-full rounded-xl border border-[#D4BD98] bg-white px-2.5 py-2 text-xs focus:border-[#B38A56] focus:outline-none"
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash (Fast)</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro (Most Accurate)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                Default Language
              </label>
              <select
                value={draft.outputLanguage}
                onChange={(e) => setDraft({ ...draft, outputLanguage: e.target.value as OutputLanguage })}
                className="w-full rounded-xl border border-[#D4BD98] bg-white px-2.5 py-2 text-xs focus:border-[#B38A56] focus:outline-none"
              >
                <option value="en">English</option>
                <option value="ml">Malayalam</option>
                <option value="both">Both (EN + ML)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-[#E8DBC5] pt-4">
            <div>
              <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                Quote Prefix
              </label>
              <input
                type="text"
                value={draft.quotationPrefix}
                onChange={(e) => setDraft({ ...draft, quotationPrefix: e.target.value })}
                className="w-full rounded-xl border border-[#D4BD98] bg-white px-2.5 py-2 text-xs font-semibold uppercase focus:border-[#B38A56] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                Next Seq #
              </label>
              <input
                type="number"
                min={1}
                value={draft.nextSequence}
                onChange={(e) =>
                  setDraft({ ...draft, nextSequence: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full rounded-xl border border-[#D4BD98] bg-white px-2.5 py-2 text-xs tabular-nums focus:border-[#B38A56] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                Table Rows
              </label>
              <input
                type="number"
                min={10}
                max={30}
                value={draft.minRows}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    minRows: Math.min(30, Math.max(10, Number(e.target.value) || 17)),
                  })
                }
                className="w-full rounded-xl border border-[#D4BD98] bg-white px-2.5 py-2 text-xs tabular-nums focus:border-[#B38A56] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E8DBC5] bg-[#FAF4E8] p-3">
            <input
              type="checkbox"
              checked={Boolean(draft.autoAddPrices)}
              onChange={(e) => setDraft({ ...draft, autoAddPrices: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[#3D0D0D]"
            />
            <div>
              <span className="block font-bold text-[#3D0D0D]">
                Auto-add prices from voice/chat
              </span>
              <span className="mt-0.5 block text-[11px] text-[#7A614A]">
                Off by default — voice and chat only add items, event, venue, and guest count. Enter prices manually on the quotation sheet.
              </span>
            </div>
          </label>

          <div>
            <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
              Default Terms &amp; Conditions (one per line)
            </label>
            <textarea
              rows={3}
              value={draft.defaultTerms.join('\n')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  defaultTerms: e.target.value
                    .split('\n')
                    .map((line) => line.replace(/^[•\-*]\s*/, '')),
                })
              }
              className="font-ml-text w-full rounded-xl border border-[#D4BD98] bg-white p-2.5 text-xs focus:border-[#B38A56] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E8DBC5] bg-[#F6EFE2] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D4BD98] bg-white px-4 py-2 text-xs font-semibold text-[#5A3A2E] hover:bg-[#F3EADF]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const cleanTerms = draft.defaultTerms.map((t) => t.trim()).filter(Boolean);
              onSave({
                ...draft,
                defaultTerms: cleanTerms.length > 0 ? cleanTerms : ['Prices are subject to final guest count.'],
              });
              onClose();
            }}
            className="rounded-xl bg-[#3D0D0D] px-5 py-2 text-xs font-bold text-[#FCF7EE] hover:bg-[#4F1515]"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
