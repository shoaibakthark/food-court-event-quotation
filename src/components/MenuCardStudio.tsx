import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Palette,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
  Loader2,
  Layers,
  LayoutGrid,
  Square,
  Eye,
  Edit3,
} from 'lucide-react';
import type { QuotationData } from '../types/quotation';
import {
  MENU_CARD_THEMES,
  SAMPLE_PASTED_MENU,
  buildPagesFromRawText,
  parseMenuText,
  quotationToMenuCardText,
  toTitleCase,
  type MenuCardPageItem,
  type MenuCardTheme,
  type MenuThemeId,
  type PageSplitMode,
  type ParsedMenuSection,
} from '../lib/menuCardThemes';
import { MENU_FONT_PRESETS, type MenuFontId } from '../lib/menuCardFonts';
import { LuxuryMenuCard, ScaledCardFrame } from './LuxuryMenuCard';
import {
  downloadMenuCardPng,
  exportMenuCardsPdf,
  renderNodeToPngDataUrl,
  shareMenuCardPng,
} from '../lib/exportMenuCard';

const PREFS_KEY = 'foodcourt_menu_card_prefs_v1';

interface MenuCardPrefs {
  themeId: MenuThemeId;
  fontId: MenuFontId;
  columnsMode: 'auto' | '1' | '2';
  itemStyle: 'clean' | 'bullet' | 'number';
  pageSplitMode: PageSplitMode;
  showChefHat: boolean;
  showSocialFooter: boolean;
  autoTitleCase: boolean;
  includeSettings: boolean;
  itemFontScale: number;
  headingFontScale: number;
  brandName: string;
  brandSub: string;
  tagline: string;
  menuLabel: string;
  contactPhone: string;
  instaHandle: string;
  contactEmail: string;
}

const DEFAULT_PREFS: MenuCardPrefs = {
  themeId: 'sky-forget-me-not',
  fontId: 'playfair-editorial',
  columnsMode: 'auto',
  itemStyle: 'clean',
  pageSplitMode: 'full-plus-items',
  showChefHat: true,
  showSocialFooter: true,
  autoTitleCase: true,
  includeSettings: false,
  itemFontScale: 1,
  headingFontScale: 1,
  brandName: 'Food Court',
  brandSub: 'CATERING & EVENT PLANNERS',
  tagline: 'Turning Every Celebration Into a Royal Feast',
  menuLabel: 'MENU',
  contactPhone: '+91 8592901909',
  instaHandle: '@foodcourt_events',
  contactEmail: '',
};

function loadPrefs(): MenuCardPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<MenuCardPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface MenuCardStudioProps {
  quotation: QuotationData;
  eventTitle: string;
  standalone?: boolean;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export function MenuCardStudio({
  quotation,
  eventTitle,
  standalone = false,
  onToast,
  onClose,
}: MenuCardStudioProps) {
  const [prefs, setPrefs] = useState<MenuCardPrefs>(() => loadPrefs());
  const [viewMode, setViewMode] = useState<'pages' | 'all' | 'single'>('pages');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('preview');
  const [rawMenuText, setRawMenuText] = useState<string>(() => {
    if (standalone) return SAMPLE_PASTED_MENU;
    const synced = quotationToMenuCardText(quotation, false);
    return synced || SAMPLE_PASTED_MENU;
  });
  const [eventMeta, setEventMeta] = useState<string>(() =>
    standalone ? '' : [quotation.event, quotation.date, quotation.venue].filter(Boolean).join(' · ')
  );
  const [syncedFromQuoteId, setSyncedFromQuoteId] = useState(quotation.id);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [previewWidth, setPreviewWidth] = useState(420);

  // Off-screen full-resolution export node state
  const [exportState, setExportState] = useState<{
    theme: MenuCardTheme;
    sections: ParsedMenuSection[];
    isCounter: boolean;
    counterLines: string[];
    seq: number;
  } | null>(null);
  const exportNodeRef = useRef<HTMLDivElement | null>(null);
  const exportResolveRef = useRef<(() => void) | null>(null);
  const exportSeqRef = useRef(0);
  const previewAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore quota errors
    }
  }, [prefs]);

  // Re-sync automatically whenever the user switches to a different event chat
  useEffect(() => {
    if (standalone) return;
    if (quotation.id === syncedFromQuoteId) return;
    const synced = quotationToMenuCardText(quotation, prefs.includeSettings);
    setRawMenuText(synced || SAMPLE_PASTED_MENU);
    setEventMeta([quotation.event, quotation.date, quotation.venue].filter(Boolean).join(' · '));
    setSyncedFromQuoteId(quotation.id);
  }, [standalone, quotation, syncedFromQuoteId, prefs.includeSettings]);

  // Measure preview pane width for crisp mobile & desktop card scaling
  useEffect(() => {
    const el = previewAreaRef.current;
    if (!el) return;
    const update = () => setPreviewWidth(el.clientWidth || 420);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobilePane, viewMode]);

  // Signal offscreen export render completion
  useEffect(() => {
    if (!exportState || !exportResolveRef.current) return;
    const fn = exportResolveRef.current;
    exportResolveRef.current = null;
    requestAnimationFrame(() => requestAnimationFrame(() => fn()));
  }, [exportState]);

  const activeTheme = useMemo(
    () => MENU_CARD_THEMES.find((t) => t.id === prefs.themeId) || MENU_CARD_THEMES[0],
    [prefs.themeId]
  );

  const activeFont = useMemo(
    () => MENU_FONT_PRESETS.find((f) => f.id === prefs.fontId) || MENU_FONT_PRESETS[0],
    [prefs.fontId]
  );

  const effectiveText = useMemo(() => {
    if (!prefs.autoTitleCase) return rawMenuText;
    return rawMenuText
      .split('\n')
      .map((line) => (/[\u0D00-\u0D7F]/.test(line) ? line : toTitleCase(line)))
      .join('\n');
  }, [rawMenuText, prefs.autoTitleCase]);

  const parsedSections = useMemo(() => parseMenuText(effectiveText), [effectiveText]);

  const pages = useMemo<MenuCardPageItem[]>(
    () => buildPagesFromRawText(effectiveText, prefs.pageSplitMode),
    [effectiveText, prefs.pageSplitMode]
  );

  const handleSyncFromEvent = (overrideIncludeSettings?: boolean) => {
    const include = overrideIncludeSettings ?? prefs.includeSettings;
    const synced = quotationToMenuCardText(quotation, include);
    if (!synced) {
      onToast('No food items in this event chat yet — add items or paste a menu.', 'info');
      return;
    }
    setRawMenuText(synced);
    setEventMeta([quotation.event, quotation.date, quotation.venue].filter(Boolean).join(' · '));
    onToast(`Synced menu items from "${eventTitle}"`, 'success');
  };

  const renderForExport = async (
    theme: MenuCardTheme,
    sections: ParsedMenuSection[],
    isCounter: boolean,
    counterLines: string[]
  ): Promise<HTMLElement> => {
    exportSeqRef.current += 1;
    const seq = exportSeqRef.current;
    await new Promise<void>((resolve) => {
      exportResolveRef.current = resolve;
      setExportState({ theme, sections, isCounter, counterLines, seq });
    });
    if (!exportNodeRef.current) throw new Error('Export canvas not ready.');
    return exportNodeRef.current;
  };

  const handleExportSingle = async (
    action: 'png' | 'share',
    targetTheme: MenuCardTheme = activeTheme,
    page?: MenuCardPageItem
  ) => {
    const sections = page ? parseMenuText(page.text) : parsedSections;
    if (sections.length === 0 && !page?.isCounter) {
      onToast('Add at least one menu item first.', 'error');
      return;
    }
    const label = page ? `${eventTitle}-${page.label}` : `${eventTitle}-${targetTheme.name}`;
    setBusyAction(action === 'share' ? 'Sharing...' : 'Saving PNG...');
    try {
      const node = await renderForExport(
        targetTheme,
        sections,
        Boolean(page?.isCounter),
        page?.counterLines || []
      );
      if (action === 'share') {
        const res = await shareMenuCardPng(node, targetTheme.cardBg, label);
        onToast(res === 'shared' ? 'Shared menu card!' : 'Downloaded PNG (share unsupported)', 'success');
      } else {
        const file = await downloadMenuCardPng(node, targetTheme.cardBg, label);
        onToast(`Saved ${file}`, 'success');
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        onToast(err instanceof Error ? err.message : 'Export failed.', 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportPdf = async () => {
    const targets = viewMode === 'pages' ? pages.filter((p) => !p.hidden) : [null];
    if (targets.length === 0 || (targets.length === 1 && targets[0] === null && parsedSections.length === 0)) {
      onToast('Add menu items before exporting PDF.', 'error');
      return;
    }
    setBusyAction('Building PDF...');
    try {
      const entries: Array<{ dataUrl: string }> = [];
      for (let i = 0; i < targets.length; i++) {
        const pg = targets[i];
        setBusyAction(`PDF ${i + 1}/${targets.length}...`);
        const theme = pg?.themeId
          ? MENU_CARD_THEMES.find((t) => t.id === pg.themeId) || activeTheme
          : activeTheme;
        const sections = pg ? parseMenuText(pg.text) : parsedSections;
        const node = await renderForExport(
          theme,
          sections,
          Boolean(pg?.isCounter),
          pg?.counterLines || []
        );
        const dataUrl = await renderNodeToPngDataUrl(node, theme.cardBg);
        entries.push({ dataUrl });
      }
      const file = await exportMenuCardsPdf(entries, `${eventTitle}-Menu-Cards`);
      onToast(`Saved ${file} (${entries.length} ${entries.length === 1 ? 'page' : 'pages'})`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'PDF export failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const singleScale = Math.min(1, Math.max(0.45, (previewWidth - 32) / 560));
  const galleryScale = Math.min(0.62, Math.max(0.42, (previewWidth < 640 ? previewWidth - 36 : 300) / 560));
  const pageScale = Math.min(0.76, Math.max(0.46, (previewWidth < 680 ? previewWidth - 36 : 380) / 560));

  const updatePref = <K extends keyof MenuCardPrefs>(key: K, value: MenuCardPrefs[K]) => {
    setPrefs((curr) => ({ ...curr, [key]: value }));
  };

  return (
    <div className="no-print flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F5EFE6]">
      {/* SUB-HEADER BAR */}
      <div className="flex flex-col gap-1.5 border-b border-[#D6C1A0] bg-[#FCF9F4] px-3 py-2 shadow-sm lg:flex-row lg:items-center lg:justify-between lg:gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#3D0D0D] text-[#DFC08A]">
              <Palette className="h-4 w-4" />
            </div>
            <div className="min-w-0 leading-tight">
              <h2 className="font-quotation-serif truncate text-[14px] font-bold text-[#3D0D0D]">
                Luxury Menu Card Generator
              </h2>
              <p className="truncate text-[10px] text-[#7A614A]">
                {standalone
                  ? '20 Themes · 10 Fonts · Paste or type any event menu'
                  : `20 Themes · 10 Fonts · Auto-synced from ${eventTitle || 'Event Quote'}`}
              </p>
            </div>
          </div>
          {!standalone && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Menu Card Studio"
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#5A3A2E] hover:bg-[#EFE6D7] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5 lg:justify-end">
          {/* View mode pills */}
          <div className="inline-flex shrink-0 rounded-lg border border-[#D4BD98] bg-[#EFE6D7] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('pages')}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-bold transition sm:px-2 sm:text-[11px] ${
                viewMode === 'pages' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#5A3A2E]'
              }`}
            >
              <Layers className="h-3 w-3" />
              <span>Pages ({pages.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-bold transition sm:px-2 sm:text-[11px] ${
                viewMode === 'all' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#5A3A2E]'
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
              <span className="hidden sm:inline">All 20</span>
              <span className="sm:hidden">20</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-bold transition sm:px-2 sm:text-[11px] ${
                viewMode === 'single' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#5A3A2E]'
              }`}
            >
              <Square className="h-3 w-3" />
              <span>Single</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => handleExportSingle('png')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#B38A56] px-2 py-1.5 text-[10.5px] font-bold text-[#270A0A] hover:bg-[#C69C65] disabled:opacity-60 sm:px-2.5 sm:text-[11px]"
            >
              {busyAction ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>{busyAction || 'PNG'}</span>
            </button>

            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1 rounded-lg border border-[#C9AE80] bg-[#3D0D0D] px-2 py-1.5 text-[10.5px] font-bold text-[#FCF7EE] hover:bg-[#521414] disabled:opacity-60 sm:px-2.5 sm:text-[11px]"
            >
              <FileText className="h-3.5 w-3.5 text-[#DFC08A]" />
              <span>PDF</span>
            </button>

            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => handleExportSingle('share')}
              aria-label="Share Menu Card"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1E7A50] px-2 py-1.5 text-[10.5px] font-bold text-white hover:bg-[#176340] disabled:opacity-60 sm:px-2.5 sm:text-[11px]"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {!standalone && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Menu Card Studio"
                className="hidden items-center justify-center rounded-lg border border-[#D4BD98] bg-white p-1.5 text-[#5A3A2E] hover:bg-[#EFE6D7] lg:inline-flex"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE EDIT / PREVIEW SWITCHER */}
      <div className="grid grid-cols-2 gap-1 border-b border-[#D6C1A0] bg-[#EDE3D4] p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            mobilePane === 'preview' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#5A3A2E]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Preview Cards</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('edit')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            mobilePane === 'edit' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#5A3A2E]'
          }`}
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Edit Menu &amp; Themes</span>
        </button>
      </div>

      {/* MAIN 2-PANE STUDIO */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT CONTROLS SIDEBAR */}
        <aside
          className={`w-full shrink-0 overflow-y-auto border-r border-[#D6C1A0] bg-[#FCF9F4] p-3.5 lg:block lg:w-[320px] xl:w-[340px] ${
            mobilePane === 'edit' ? 'block' : 'hidden'
          }`}
        >
          <div className="space-y-4 text-xs">
            {/* Sync button (only when linked to an event quotation) */}
            {!standalone && (
              <div className="rounded-xl border border-[#DFCDAE] bg-[#F7EFE1] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#3D0D0D]">From Voice Quotation</span>
                  <button
                    type="button"
                    onClick={() => handleSyncFromEvent()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#3D0D0D] px-2.5 py-1 text-[10.5px] font-bold text-[#FCF7EE] hover:bg-[#521414]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Sync Items
                  </button>
                </div>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-[#5A3A2E]">
                  <input
                    type="checkbox"
                    checked={prefs.includeSettings}
                    onChange={(e) => {
                      updatePref('includeSettings', e.target.checked);
                      handleSyncFromEvent(e.target.checked);
                    }}
                    className="accent-[#3D0D0D]"
                  />
                  <span>Include Settings &amp; Others items</span>
                </label>
              </div>
            )}

            {/* Menu Text */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-bold uppercase tracking-wider text-[#7B5A3A]">
                  Menu Items
                </label>
                <span className="text-[10px] text-[#8B735C]">
                  {parsedSections.reduce((a, s) => a + s.items.length, 0)} items
                </span>
              </div>
              <textarea
                value={rawMenuText}
                onChange={(e) => setRawMenuText(e.target.value)}
                rows={7}
                placeholder={'Welcome Drinks:\n- Passion Fruit Mojito\n\nMain Course:\n- Malabar Biryani'}
                className="font-ml-text w-full rounded-xl border border-[#D4BD98] bg-white p-2.5 text-[11.5px] leading-relaxed text-[#2B1B17] focus:border-[#B38A56] focus:outline-none"
              />
            </div>

            {/* Theme Picker (All 20 luxury varieties) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1 font-bold uppercase tracking-wider text-[#7B5A3A]">
                  <Sparkles className="h-3 w-3" />
                  Luxury Themes ({MENU_CARD_THEMES.length})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {MENU_CARD_THEMES.map((t) => {
                  const active = t.id === prefs.themeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => updatePref('themeId', t.id)}
                      className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-1.5 text-left transition ${
                        active
                          ? 'border-[#3D0D0D] bg-[#F3E8D8] ring-1 ring-[#3D0D0D]'
                          : 'border-[#E5D7C2] bg-white hover:border-[#B38A56]'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                        style={{
                          background: `linear-gradient(135deg, ${t.swatchPrimary} 50%, ${t.swatchSecondary} 50%)`,
                        }}
                      />
                      <span className="min-w-0 truncate text-[9.5px] font-semibold leading-tight text-[#3D0D0D]">
                        {t.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Preset */}
            <div>
              <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                Font Style ({MENU_FONT_PRESETS.length})
              </label>
              <select
                value={prefs.fontId}
                onChange={(e) => updatePref('fontId', e.target.value as MenuFontId)}
                className="w-full rounded-xl border border-[#D4BD98] bg-white px-2.5 py-2 text-xs font-medium text-[#2B1B17] focus:border-[#B38A56] focus:outline-none"
              >
                {MENU_FONT_PRESETS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {f.tag}
                  </option>
                ))}
              </select>
            </div>

            {/* Layout options */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                  Page Split
                </label>
                <select
                  value={prefs.pageSplitMode}
                  onChange={(e) => updatePref('pageSplitMode', e.target.value as PageSplitMode)}
                  className="w-full rounded-lg border border-[#D4BD98] bg-white px-2 py-1.5 text-[11px]"
                >
                  <option value="full-plus-items">Full + Counters</option>
                  <option value="items-only">Counters Only</option>
                  <option value="groups">By Category</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase tracking-wider text-[#7B5A3A]">
                  Columns
                </label>
                <select
                  value={prefs.columnsMode}
                  onChange={(e) => updatePref('columnsMode', e.target.value as 'auto' | '1' | '2')}
                  className="w-full rounded-lg border border-[#D4BD98] bg-white px-2 py-1.5 text-[11px]"
                >
                  <option value="auto">Auto</option>
                  <option value="1">1 Column</option>
                  <option value="2">2 Columns</option>
                </select>
              </div>
            </div>

            {/* Size Sliders */}
            <div className="space-y-2 rounded-xl border border-[#E5D7C2] bg-white p-2.5">
              <div className="flex items-center gap-1 font-bold uppercase tracking-wider text-[#7B5A3A]">
                <SlidersHorizontal className="h-3 w-3" />
                Typography &amp; Style
              </div>
              <label className="block text-[11px] text-[#5A3A2E]">
                Heading Size: {Math.round(prefs.headingFontScale * 100)}%
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={prefs.headingFontScale}
                  onChange={(e) => updatePref('headingFontScale', Number(e.target.value))}
                  className="mt-0.5 w-full accent-[#3D0D0D]"
                />
              </label>
              <label className="block text-[11px] text-[#5A3A2E]">
                Item Size: {Math.round(prefs.itemFontScale * 100)}%
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={prefs.itemFontScale}
                  onChange={(e) => updatePref('itemFontScale', Number(e.target.value))}
                  className="mt-0.5 w-full accent-[#3D0D0D]"
                />
              </label>
              <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#4A2E24]">
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={prefs.autoTitleCase}
                    onChange={(e) => updatePref('autoTitleCase', e.target.checked)}
                    className="accent-[#3D0D0D]"
                  />
                  Title Case
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={prefs.showChefHat}
                    onChange={(e) => updatePref('showChefHat', e.target.checked)}
                    className="accent-[#3D0D0D]"
                  />
                  Logo
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={prefs.showSocialFooter}
                    onChange={(e) => updatePref('showSocialFooter', e.target.checked)}
                    className="accent-[#3D0D0D]"
                  />
                  Contact Footer
                </label>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] font-semibold text-[#5A3A2E]">Bullets:</span>
                {(['clean', 'bullet', 'number'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updatePref('itemStyle', st)}
                    className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold capitalize ${
                      prefs.itemStyle === st
                        ? 'border-[#3D0D0D] bg-[#3D0D0D] text-white'
                        : 'border-[#D4BD98] bg-[#FCF9F4] text-[#5A3A2E]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Brand & Contact fields */}
            <div className="space-y-2 border-t border-[#E5D7C2] pt-3">
              <div className="font-bold uppercase tracking-wider text-[#7B5A3A]">
                Card Branding
              </div>
              <input
                type="text"
                value={prefs.brandName}
                onChange={(e) => updatePref('brandName', e.target.value)}
                placeholder="Brand Name"
                className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={prefs.brandSub}
                onChange={(e) => updatePref('brandSub', e.target.value)}
                placeholder="Subtitle"
                className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={eventMeta}
                onChange={(e) => setEventMeta(e.target.value)}
                placeholder="Event line (e.g. Nikah · 25 Dec 2026)"
                className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={prefs.contactPhone}
                  onChange={(e) => updatePref('contactPhone', e.target.value)}
                  placeholder="Phone"
                  className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={prefs.instaHandle}
                  onChange={(e) => updatePref('instaHandle', e.target.value)}
                  placeholder="@instagram"
                  className="w-full rounded-lg border border-[#D4BD98] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT PREVIEW CANVAS */}
        <div
          ref={previewAreaRef}
          className={`flex-1 overflow-auto bg-[#E5DBC8] p-3 sm:p-5 lg:block ${
            mobilePane === 'preview' ? 'block' : 'hidden'
          }`}
          style={{
            backgroundImage:
              'radial-gradient(circle at 2px 2px, rgba(145,112,67,0.12) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        >
          {viewMode === 'single' && (
            <div className="flex flex-col items-center gap-3">
              <ScaledCardFrame scale={singleScale}>
                <LuxuryMenuCard
                  theme={activeTheme}
                  brandName={prefs.brandName}
                  brandSub={prefs.brandSub}
                  tagline={prefs.tagline}
                  menuLabel={prefs.menuLabel}
                  eventMeta={eventMeta}
                  contactPhone={prefs.contactPhone}
                  instaHandle={prefs.instaHandle}
                  contactEmail={prefs.contactEmail}
                  showSocialFooter={prefs.showSocialFooter}
                  sections={parsedSections}
                  columnsMode={prefs.columnsMode}
                  itemStyle={prefs.itemStyle}
                  showChefHat={prefs.showChefHat}
                  logoSrc="/chef-hat-logo.png"
                  qrSrc="/insta-qr.png"
                  fontPreset={activeFont}
                  itemFontScale={prefs.itemFontScale}
                  headingFontScale={prefs.headingFontScale}
                />
              </ScaledCardFrame>
            </div>
          )}

          {viewMode === 'pages' && (
            <div className="flex flex-wrap justify-center gap-5">
              {pages.map((pg) => {
                const pgTheme =
                  MENU_CARD_THEMES.find((t) => t.id === (pg.themeId || prefs.themeId)) ||
                  activeTheme;
                const pgSections = parseMenuText(pg.text);
                return (
                  <div
                    key={pg.id}
                    className="flex flex-col items-center gap-2 rounded-2xl border border-[#C9AE80]/70 bg-[#FCF9F4]/85 p-3 shadow-md"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-[#3D0D0D]">
                        {pg.label}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleExportSingle('png', pgTheme, pg)}
                          className="rounded-md bg-[#B38A56] px-2 py-0.5 text-[10px] font-bold text-[#270A0A] hover:bg-[#C69C65]"
                        >
                          PNG
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleExportSingle('share', pgTheme, pg)}
                          className="rounded-md bg-[#1E7A50] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#176340]"
                        >
                          Share
                        </button>
                      </div>
                    </div>
                    <ScaledCardFrame scale={pageScale}>
                      <LuxuryMenuCard
                        theme={pgTheme}
                        brandName={prefs.brandName}
                        brandSub={prefs.brandSub}
                        tagline={prefs.tagline}
                        menuLabel={prefs.menuLabel}
                        eventMeta={eventMeta}
                        contactPhone={prefs.contactPhone}
                        instaHandle={prefs.instaHandle}
                        contactEmail={prefs.contactEmail}
                        showSocialFooter={prefs.showSocialFooter}
                        sections={pgSections}
                        isCounterCard={pg.isCounter}
                        counterLines={pg.counterLines}
                        columnsMode={prefs.columnsMode}
                        itemStyle={prefs.itemStyle}
                        showChefHat={prefs.showChefHat}
                        logoSrc="/chef-hat-logo.png"
                        qrSrc="/insta-qr.png"
                        fontPreset={activeFont}
                        itemFontScale={prefs.itemFontScale}
                        headingFontScale={prefs.headingFontScale}
                      />
                    </ScaledCardFrame>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'all' && (
            <div className="flex flex-wrap justify-center gap-4">
              {MENU_CARD_THEMES.map((t) => {
                const selected = t.id === prefs.themeId;
                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      updatePref('themeId', t.id);
                      setViewMode('single');
                    }}
                    className={`cursor-pointer rounded-2xl border bg-[#FCF9F4] p-2.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${
                      selected ? 'border-[#3D0D0D] ring-2 ring-[#3D0D0D]' : 'border-[#D4BD98]'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#3D0D0D]">{t.name}</span>
                      <span className="text-[9.5px] text-[#7A614A]">{t.subtitleTag}</span>
                    </div>
                    <ScaledCardFrame scale={galleryScale}>
                      <LuxuryMenuCard
                        theme={t}
                        brandName={prefs.brandName}
                        brandSub={prefs.brandSub}
                        tagline={prefs.tagline}
                        menuLabel={prefs.menuLabel}
                        eventMeta={eventMeta}
                        contactPhone={prefs.contactPhone}
                        instaHandle={prefs.instaHandle}
                        contactEmail={prefs.contactEmail}
                        showSocialFooter={prefs.showSocialFooter}
                        sections={parsedSections}
                        columnsMode={prefs.columnsMode}
                        itemStyle={prefs.itemStyle}
                        showChefHat={prefs.showChefHat}
                        logoSrc="/chef-hat-logo.png"
                        qrSrc="/insta-qr.png"
                        fontPreset={activeFont}
                        itemFontScale={prefs.itemFontScale}
                        headingFontScale={prefs.headingFontScale}
                      />
                    </ScaledCardFrame>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* OFFSCREEN FULL-RESOLUTION EXPORT NODE */}
      {exportState && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-12000px',
            top: 0,
            width: '560px',
            pointerEvents: 'none',
            opacity: 1,
          }}
        >
          <div ref={exportNodeRef} style={{ width: '560px' }}>
            <LuxuryMenuCard
              theme={exportState.theme}
              brandName={prefs.brandName}
              brandSub={prefs.brandSub}
              tagline={prefs.tagline}
              menuLabel={prefs.menuLabel}
              eventMeta={eventMeta}
              contactPhone={prefs.contactPhone}
              instaHandle={prefs.instaHandle}
              contactEmail={prefs.contactEmail}
              showSocialFooter={prefs.showSocialFooter}
              sections={exportState.sections}
              isCounterCard={exportState.isCounter}
              counterLines={exportState.counterLines}
              columnsMode={prefs.columnsMode}
              itemStyle={prefs.itemStyle}
              showChefHat={prefs.showChefHat}
              isFullExport
              logoSrc="/chef-hat-logo.png"
              qrSrc="/insta-qr.png"
              fontPreset={activeFont}
              itemFontScale={prefs.itemFontScale}
              headingFontScale={prefs.headingFontScale}
            />
          </div>
        </div>
      )}
    </div>
  );
}
