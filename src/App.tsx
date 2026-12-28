import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Printer,
  Share2,
  Settings,
  MessageSquarePlus,
  PanelLeft,
  PanelRight,
  ZoomIn,
  ZoomOut,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Info,
  MessagesSquare,
  FileSpreadsheet,
  CalendarDays,
  Palette,
  Smartphone,
  Wallet,
  Users,
  LogOut,
  Briefcase,
  Crown,
  ShieldCheck,
  UserCog,
  UserCheck,
} from 'lucide-react';
import { ROLE_META, type AuthUser, type UserRole } from './types/auth';
import { AuthApiError, fetchAuthMe, logoutSession } from './lib/authClient';
import { getRolePermissions } from './lib/permissions';
import type {
  AppSettings,
  BookingInfo,
  ChatMessage,
  EventConversation,
  OutputLanguage,
  ParsedQuotationResult,
  QuotationData,
} from './types/quotation';
import {
  buildQuotationNo,
  buildReceiptNo,
  buildWhatsAppSummary,
  calculateTotal,
  formatDisplayDate,
  formatINRPlain,
  getBookingStatusMeta,
  makeId,
  normalizeBooking,
  parseToISODate,
} from './lib/formatters';
import {
  createNewEventConversation,
  loadActiveChatId,
  loadEventConversations,
  loadSettings,
  saveActiveChatId,
  saveEventConversations,
  saveSettings,
} from './lib/storage';
import { checkServerStatus, parseWithGemini } from './lib/geminiParser';
import { deleteVoiceClips, saveVoiceClip } from './lib/audioStore';
import { parseMalayalamLocally } from './lib/malayalamParser';
import {
  buildBotSummaryText,
  deriveAutoTitle,
  mergeParsedIntoConversation,
  translateConversationQuotation,
} from './lib/conversationEngine';
import { exportQuotationAsPdf, exportQuotationAsPng } from './lib/exportQuotation';
import { EventChatsSidebar } from './components/EventChatsSidebar';
import { EventCalendarView } from './components/EventCalendarView';
import { MenuCardStudio } from './components/MenuCardStudio';
import { WhatsAppChatPane, type SendMessagePayload } from './components/WhatsAppChatPane';
import { QuotationTemplate } from './components/QuotationTemplate';
import { SettingsModal } from './components/SettingsModal';
import { PaymentTrackerModal } from './components/PaymentTrackerModal';
import { LoginScreen } from './components/LoginScreen';
import { UserManagementModal } from './components/UserManagementModal';
import { StaffPortalView } from './components/StaffPortalView';
import { ManagerPortalView } from './components/ManagerPortalView';
import { AdminPortalView } from './components/AdminPortalView';
import { WorkLogManagerModal } from './components/WorkLogManagerModal';
import { EventsPageView } from './components/EventsPageView';

const ROLE_ICON: Record<UserRole, typeof Crown> = {
  owner: Crown,
  admin: ShieldCheck,
  manager: UserCog,
  staff: UserCheck,
};

interface ToastState {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'info';
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const SHEET_BASE_WIDTH = 760;

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [conversations, setConversations] = useState<EventConversation[]>(() => {
    const s = loadSettings();
    return loadEventConversations(s);
  });

  const [activeId, setActiveId] = useState<string>(() => {
    const s = loadSettings();
    const list = loadEventConversations(s);
    const savedActive = loadActiveChatId();
    if (savedActive && list.some((c) => c.id === savedActive)) return savedActive;
    return list[0]?.id || '';
  });

  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authLoadError, setAuthLoadError] = useState<string | null>(null);
  const [accountModal, setAccountModal] = useState<{
    open: boolean;
    tab: 'team' | 'account';
  }>({ open: false, tab: 'account' });
  const [workLogsOpen, setWorkLogsOpen] = useState(false);
  const [workLogsSubTab, setWorkLogsSubTab] = useState<'events' | 'all'>('events');
  const [mobileView, setMobileView] = useState<
    'chats' | 'chat' | 'calendar' | 'sheet' | 'menu' | 'logs'
  >('chat');
  const [showSidebar, setShowSidebar] = useState(true);
  const [showSheet, setShowSheet] = useState(true);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showMenuCards, setShowMenuCards] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    eventId: string | null;
    initialTab: 'tracker' | 'receipt';
  }>({ open: false, eventId: null, initialTab: 'tracker' });
  const receiptSeqRef = useRef<number>(settings.nextReceiptSequence || 1);
  const [fitMode, setFitMode] = useState(true);
  const [sheetScale, setSheetScale] = useState(0.8);
  const [isSending, setIsSending] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [sessionAudioUrls, setSessionAudioUrls] = useState<Record<string, string>>({});
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [sheetNaturalHeight, setSheetNaturalHeight] = useState(1140);

  const activeConversation =
    conversations.find((c) => c.id === activeId) || conversations[0];

  const showToast = useCallback((message: string, kind: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, message, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const perms = getRolePermissions(authUser?.role);

  const checkSession = useCallback(async () => {
    setAuthLoading(true);
    setAuthLoadError(null);
    try {
      const me = await fetchAuthMe();
      setAuthUser(me.authenticated ? me.user : null);
      setNeedsSetup(me.needsSetup);
    } catch (err) {
      setAuthUser(null);
      setAuthLoadError(
        err instanceof Error
          ? err.message
          : 'Could not reach the login server. Please try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleSessionExpired = useCallback(() => {
    setAuthUser(null);
    setSettingsOpen(false);
    setWorkLogsOpen(false);
    setAccountModal({ open: false, tab: 'account' });
    setPaymentModal({ open: false, eventId: null, initialTab: 'tracker' });
    setAuthNotice('Your session expired or was revoked. Please sign in again.');
    void checkSession();
  }, [checkSession]);

  const handleAuthenticated = useCallback(
    (user: AuthUser) => {
      setAuthUser(user);
      setNeedsSetup(false);
      setAuthNotice(null);
      setAuthLoadError(null);
      showToast(`Signed in as ${user.name} (${ROLE_META[user.role].label})`, 'success');
    },
    [showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      // Clear local auth view even if offline
    }
    setAuthUser(null);
    setSettingsOpen(false);
    setWorkLogsOpen(false);
    setAccountModal({ open: false, tab: 'account' });
    setPaymentModal({ open: false, eventId: null, initialTab: 'tracker' });
    setShowCalendar(false);
    setShowMenuCards(false);
    setAuthNotice('You have signed out.');
    void checkSession();
  }, [checkSession]);

  // Detect optional server-side GEMINI_API_KEY in .env.local
  useEffect(() => {
    checkServerStatus().then((status) => {
      setServerKeyConfigured(status.serverKeyConfigured);
    });
  }, []);

  // Capture browser PWA install prompt when eligible (Chrome / Edge / Android)
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      showToast('Food Court app installed!', 'success');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast]);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  };

  // Auto-save every event conversation immediately on any change
  useEffect(() => {
    saveEventConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    if (activeId) saveActiveChatId(activeId);
  }, [activeId]);

  // Keep sheet scale responsive to pane toggles & viewport resizes
  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    const recalc = () => {
      if (!fitMode) {
        setSheetScale(1);
        return;
      }
      const availW = container.clientWidth - 32;
      const next = availW > 0 ? Math.min(1, Math.max(0.4, availW / SHEET_BASE_WIDTH)) : 0.8;
      setSheetScale(next);
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(container);
    return () => ro.disconnect();
  }, [fitMode, showSidebar, showSheet, mobileView]);

  // Track sheet rendered height
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const updateH = () => setSheetNaturalHeight(el.offsetHeight || 1140);
    updateH();
    const ro = new ResizeObserver(updateH);
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    activeConversation?.quotation.items.length,
    activeConversation?.quotation.terms.length,
    settings.minRows,
    showSheet,
    mobileView,
  ]);

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  useEffect(() => {
    receiptSeqRef.current = Math.max(receiptSeqRef.current, settings.nextReceiptSequence || 1);
  }, [settings.nextReceiptSequence]);

  const allocateReceiptNo = useCallback((): string => {
    const used = new Set<string>();
    for (const c of conversations) {
      for (const p of c.booking?.payments || []) {
        if (p.receiptNo) used.add(p.receiptNo);
      }
    }
    let seq = receiptSeqRef.current;
    let candidate = buildReceiptNo(settings.receiptPrefix, seq);
    while (used.has(candidate)) {
      seq += 1;
      candidate = buildReceiptNo(settings.receiptPrefix, seq);
    }
    receiptSeqRef.current = seq + 1;
    setSettings((prev) => {
      const next = { ...prev, nextReceiptSequence: seq + 1 };
      saveSettings(next);
      return next;
    });
    return candidate;
  }, [conversations, settings.receiptPrefix]);

  const handleUpdateBooking = (eventId: string, nextBooking: BookingInfo) => {
    const now = new Date().toISOString();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === eventId ? { ...c, booking: nextBooking, updatedAt: now } : c
      )
    );
  };

  const openPaymentsFor = (eventId: string, initialTab: 'tracker' | 'receipt' = 'tracker') => {
    setPaymentModal({ open: true, eventId, initialTab });
  };

  // Switch output language AND immediately translate the active event quotation sheet
  const handleChangeMenuLanguage = (lang: OutputLanguage) => {
    handleUpdateSettings({ ...settings, outputLanguage: lang });
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? translateConversationQuotation(c, lang) : c))
    );
    const label =
      lang === 'en' ? 'English' : lang === 'ml' ? 'Malayalam' : 'English + Malayalam';
    showToast(`Quotation translated to ${label}`, 'info');
  };

  const handleNewEvent = (targetDate?: string) => {
    if (!perms.canCreateEvent) {
      showToast('Your role cannot create new events.', 'error');
      return;
    }
    const usedNos = new Set(conversations.map((c) => c.quotation.quotationNo));
    let seq = settings.nextSequence;
    let candidate = buildQuotationNo(settings.quotationPrefix, seq);
    while (usedNos.has(candidate)) {
      seq += 1;
      candidate = buildQuotationNo(settings.quotationPrefix, seq);
    }

    const fresh = createNewEventConversation(
      candidate,
      settings.defaultTerms,
      targetDate ? { eventDate: targetDate } : undefined
    );
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    handleUpdateSettings({ ...settings, nextSequence: seq + 1 });
    setShowCalendar(false);
    setShowMenuCards(false);
    setWorkLogsOpen(false);
    setMobileView('chat');
    showToast(
      targetDate
        ? `Booked new event ${candidate} for ${formatDisplayDate(targetDate)}`
        : `Started new event ${candidate}`,
      'info'
    );
  };

  const handleSelectEvent = (id: string) => {
    setActiveId(id);
    setShowCalendar(false);
    setWorkLogsOpen(false);
    setMobileView((v) => (v === 'menu' ? 'menu' : 'chat'));
  };

  const handleRescheduleEvent = (id: string, isoDate: string) => {
    if (!isoDate) return;
    const display = formatDisplayDate(isoDate);
    const now = new Date().toISOString();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              eventDate: isoDate,
              quotation: { ...c.quotation, date: display, updatedAt: now },
              updatedAt: now,
            }
          : c
      )
    );
    showToast(`Event rescheduled to ${display}`, 'info');
  };

  const handleDuplicateEvent = (id: string) => {
    if (!perms.canDuplicateEvent) {
      showToast('Your role cannot duplicate events.', 'error');
      return;
    }
    const source = conversations.find((c) => c.id === id);
    if (!source) return;
    const usedNos = new Set(conversations.map((c) => c.quotation.quotationNo));
    let seq = settings.nextSequence;
    let candidate = buildQuotationNo(settings.quotationPrefix, seq);
    while (usedNos.has(candidate)) {
      seq += 1;
      candidate = buildQuotationNo(settings.quotationPrefix, seq);
    }

    const now = new Date().toISOString();
    const copy: EventConversation = {
      ...source,
      id: makeId(),
      title: `${source.title} (Copy)`,
      customTitle: true,
      booking: {
        status: 'enquiry',
        clientPhone: source.booking?.clientPhone || '',
        payments: [],
        notes: '',
      },
      quotation: {
        ...source.quotation,
        id: makeId(),
        quotationNo: candidate,
        items: source.quotation.items.map((i) => ({ ...i, id: makeId() })),
        terms: [...source.quotation.terms],
        updatedAt: now,
      },
      messages: [
        {
          id: makeId(),
          role: 'bot',
          kind: 'system',
          text: `Copied from "${source.title}". Changes here save separately under ${candidate}.`,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    setConversations((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    handleUpdateSettings({ ...settings, nextSequence: seq + 1 });
    showToast(`Duplicated as ${candidate}`, 'success');
  };

  const handleDeleteEvent = (id: string) => {
    if (!perms.canDeleteEvent) {
      showToast('Only Owner or Admin can delete events.', 'error');
      return;
    }
    if (conversations.length <= 1) {
      // Replace last chat cleanly with a fresh blank event
      const seq = settings.nextSequence;
      const no = buildQuotationNo(settings.quotationPrefix, seq);
      const fresh = createNewEventConversation(no, settings.defaultTerms);
      setConversations([fresh]);
      setActiveId(fresh.id);
      handleUpdateSettings({ ...settings, nextSequence: seq + 1 });
      showToast('Cleared event & started a fresh chat', 'info');
      return;
    }

    const victim = conversations.find((c) => c.id === id);
    if (victim) {
      const clipIds = victim.messages.filter((m) => m.hasAudioClip).map((m) => m.id);
      if (clipIds.length > 0) void deleteVoiceClips(clipIds);
    }

    const nextList = conversations.filter((c) => c.id !== id);
    setConversations(nextList);
    if (activeId === id) {
      setActiveId(nextList[0].id);
    }
    showToast('Deleted event chat', 'info');
  };

  const handleRenameEvent = (newTitle: string) => {
    if (!activeConversation) return;
    const now = new Date().toISOString();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, title: newTitle, customTitle: true, updatedAt: now }
          : c
      )
    );
  };

  const handleChangeEventDate = (isoDate: string) => {
    if (!activeConversation || !isoDate) return;
    const display = formatDisplayDate(isoDate);
    const now = new Date().toISOString();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              eventDate: isoDate,
              quotation: { ...c.quotation, date: display, updatedAt: now },
              updatedAt: now,
            }
          : c
      )
    );
  };

  // Toggle between Itemized 17-row table and Categorized 2-column Package Menu
  const handleToggleLayoutMode = (mode: 'itemized' | 'package') => {
    if (!activeConversation) return;
    const now = new Date().toISOString();
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConversation.id) return c;
        const currentTotal = calculateTotal(c.quotation.items, c.quotation.totalAmountOverride);
        return {
          ...c,
          quotation: {
            ...c.quotation,
            layoutMode: mode,
            // Preserve the sum as editable override when switching itemized -> package if no override yet
            totalAmountOverride:
              mode === 'package' && !c.quotation.totalAmountOverride && currentTotal > 0
                ? currentTotal
                : c.quotation.totalAmountOverride,
            updatedAt: now,
          },
          updatedAt: now,
        };
      })
    );
    showToast(
      mode === 'package' ? 'Switched to Package Menu format' : 'Switched to Itemized Prices format',
      'info'
    );
  };

  // Inline edits made directly on the Food Court Quotation Sheet sync right back to the chat list!
  const handleSheetChange = (updatedQuotation: QuotationData) => {
    if (!activeConversation) return;
    const now = new Date().toISOString();
    const parsedIso = parseToISODate(updatedQuotation.date);

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConversation.id) return c;
        const nextTitle = c.customTitle ? c.title : deriveAutoTitle(updatedQuotation, c.title);
        return {
          ...c,
          title: nextTitle,
          eventDate: parsedIso || c.eventDate,
          quotation: { ...updatedQuotation, updatedAt: now },
          updatedAt: now,
        };
      })
    );
  };

  const handleSendMessage = async (payload: SendMessagePayload) => {
    if (!activeConversation) return;
    const targetId = activeConversation.id;
    const now = new Date().toISOString();
    const userMsgId = makeId();

    let hasAudioClip = false;
    if (payload.audioBlob) {
      hasAudioClip = true;
      const objUrl = URL.createObjectURL(payload.audioBlob);
      setSessionAudioUrls((prev) => ({ ...prev, [userMsgId]: objUrl }));
      void saveVoiceClip(userMsgId, payload.audioBlob);
    }

    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      kind: payload.kind,
      text: payload.text,
      timestamp: now,
      audioName: payload.audioName,
      audioDurationSec: payload.audioDurationSec,
      hasAudioClip,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetId ? { ...c, messages: [...c.messages, userMsg], updatedAt: now } : c
      )
    );

    const aiAvailable = serverKeyConfigured || Boolean(settings.geminiApiKey.trim());

    if (payload.audioBlob && !aiAvailable) {
      const botMsg: ChatMessage = {
        id: makeId(),
        role: 'bot',
        kind: 'system',
        text: perms.canManageSettings
          ? 'To transcribe WhatsApp / recorded audio files automatically, add a free Gemini API key in Settings (gear icon). Or tap the green mic icon to dictate live in Malayalam with no API key!'
          : 'Voice clip AI is not configured yet. Ask your Owner or Admin to add a Gemini API key, or use live dictation in Chrome/Edge.',
        timestamp: new Date().toISOString(),
      };
      setConversations((prev) =>
        prev.map((c) => (c.id === targetId ? { ...c, messages: [...c.messages, botMsg] } : c))
      );
      if (perms.canManageSettings) setSettingsOpen(true);
      return;
    }

    setIsSending(true);
    try {
      const snapshotConv = conversations.find((c) => c.id === targetId) || activeConversation;
      const contextHint = [
        snapshotConv.quotation.clientName ? `Client: ${snapshotConv.quotation.clientName}` : '',
        snapshotConv.quotation.event ? `Event: ${snapshotConv.quotation.event}` : '',
        snapshotConv.quotation.date ? `Date: ${snapshotConv.quotation.date}` : '',
        snapshotConv.quotation.venue ? `Venue: ${snapshotConv.quotation.venue}` : '',
        snapshotConv.quotation.guestCount ? `Guests: ${snapshotConv.quotation.guestCount}` : '',
        snapshotConv.quotation.items.length > 0
          ? `Current items: ${snapshotConv.quotation.items
              .map((i) => `${i.name} (${i.price !== null ? `₹${formatINRPlain(i.price)}` : 'no price'})`)
              .join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      let parsed: ParsedQuotationResult;
      if (payload.audioBlob || aiAvailable) {
        try {
          parsed = await parseWithGemini({
            text: payload.text,
            audioBlob: payload.audioBlob,
            audioFileName: payload.audioName,
            contextHint,
            outputLanguage: settings.outputLanguage,
            model: settings.geminiModel,
            clientApiKey: settings.geminiApiKey,
            serverKeyConfigured,
          });
        } catch (err) {
          if (err instanceof AuthApiError && err.status === 401) {
            handleSessionExpired();
            return;
          }
          if (!payload.audioBlob && payload.text) {
            const knownGuests = Number(snapshotConv.quotation.guestCount) || null;
            parsed = parseMalayalamLocally(payload.text, settings.outputLanguage, knownGuests);
            const reason = err instanceof Error ? err.message : '';
            showToast(
              /api key not valid/i.test(reason)
                ? 'Gemini API key is invalid — update it in Settings (used local parser).'
                : reason
                  ? `AI error (${reason.slice(0, 60)}) — used local parser.`
                  : 'Used local Malayalam parser fallback',
              'error'
            );
          } else {
            throw err;
          }
        }
      } else {
        const knownGuests = Number(snapshotConv.quotation.guestCount) || null;
        parsed = parseMalayalamLocally(payload.text, settings.outputLanguage, knownGuests);
      }

      const replyTime = new Date().toISOString();

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== targetId) return c;
          const merged = mergeParsedIntoConversation(c, parsed, {
            allowAutoPrice: perms.canAutoPriceFromChat && Boolean(settings.autoAddPrices),
          });
          const updatedUserMessages = c.messages.map((m) =>
            m.id === userMsgId && payload.audioBlob && parsed.transcript && !m.text
              ? { ...m, text: parsed.transcript }
              : m
          );
          const botReply: ChatMessage = {
            id: makeId(),
            role: 'bot',
            kind: 'quotation-update',
            text: buildBotSummaryText(merged.changes),
            timestamp: replyTime,
            engine: parsed.engine,
            changes: merged.changes,
            undoSnapshot: merged.undoSnapshot,
            undoMeta: merged.undoMeta,
          };
          return {
            ...merged.nextConversation,
            messages: [...updatedUserMessages, botReply],
            updatedAt: replyTime,
          };
        })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to parse message.';
      const errReply: ChatMessage = {
        id: makeId(),
        role: 'bot',
        kind: 'system',
        text: `Could not process audio: ${msg}`,
        timestamp: new Date().toISOString(),
      };
      setConversations((prev) =>
        prev.map((c) => (c.id === targetId ? { ...c, messages: [...c.messages, errReply] } : c))
      );
      showToast(msg, 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleUndoMessage = (messageId: string) => {
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConversation.id) return c;
        const msg = c.messages.find((m) => m.id === messageId);
        if (!msg || !msg.undoSnapshot || msg.undone) return c;
        return {
          ...c,
          title: msg.undoMeta?.title ?? c.title,
          customTitle: msg.undoMeta?.customTitle ?? c.customTitle,
          eventDate: msg.undoMeta?.eventDate ?? c.eventDate,
          quotation: msg.undoSnapshot,
          messages: c.messages.map((m) => (m.id === messageId ? { ...m, undone: true } : m)),
          updatedAt: new Date().toISOString(),
        };
      })
    );
    showToast('Reverted last quotation update', 'info');
  };

  const handleExportPng = async () => {
    if (!activeConversation) return;
    if (!sheetRef.current) {
      setShowSheet(true);
      setMobileView('sheet');
      showToast('Opening quotation sheet — click PNG again to download.', 'info');
      return;
    }
    setExporting('png');
    try {
      const file = await exportQuotationAsPng(
        sheetRef.current,
        activeConversation.quotation.quotationNo,
        activeConversation.quotation.clientName || activeConversation.title
      );
      showToast(`Downloaded ${file}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PNG export failed', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    if (!activeConversation) return;
    if (!sheetRef.current) {
      setShowSheet(true);
      setMobileView('sheet');
      showToast('Opening quotation sheet — click PDF again to download.', 'info');
      return;
    }
    setExporting('pdf');
    try {
      const file = await exportQuotationAsPdf(
        sheetRef.current,
        activeConversation.quotation.quotationNo,
        activeConversation.quotation.clientName || activeConversation.title
      );
      showToast(`Downloaded ${file}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF export failed', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleCopyWhatsApp = async () => {
    if (!activeConversation) return;
    try {
      await navigator.clipboard.writeText(
        buildWhatsAppSummary(
          activeConversation.quotation,
          perms.canViewPayments ? activeConversation.booking : undefined
        )
      );
      showToast('Copied WhatsApp quotation summary!', 'success');
    } catch {
      showToast('Could not copy automatically — please try again.', 'error');
    }
  };

  const activeBookingMeta = getBookingStatusMeta(
    normalizeBooking(activeConversation?.booking).status
  );
  const paymentModalConversation =
    (paymentModal.eventId && conversations.find((c) => c.id === paymentModal.eventId)) ||
    activeConversation ||
    null;

  if (authLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#EFE7D8] p-6 text-[#3D0D0D]">
        <img
          src="/food-court-logo.png"
          alt="Food Court"
          className="h-14 w-14 rounded-full ring-2 ring-[#B38A56] shadow-md"
        />
        <div className="mt-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5A3A2E]">
          <Loader2 className="h-4 w-4 animate-spin text-[#B38A56]" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  if (authLoadError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#EFE7D8] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#B38A56] bg-[#FCF9F4] p-6 text-center shadow-xl">
          <img
            src="/food-court-logo.png"
            alt="Food Court"
            className="mx-auto h-14 w-14 rounded-full ring-2 ring-[#B38A56]"
          />
          <h1 className="font-quotation-serif mt-3 text-lg font-bold text-[#3D0D0D]">
            Login Service Unavailable
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6E5C4B]">{authLoadError}</p>
          <button
            type="button"
            onClick={() => void checkSession()}
            className="mt-4 rounded-xl bg-[#3D0D0D] px-5 py-2 text-xs font-bold text-[#FCF7EE] hover:bg-[#521515]"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginScreen
        needsSetup={needsSetup}
        notice={authNotice}
        onAuthenticated={handleAuthenticated}
        onRefreshStatus={() => void checkSession()}
      />
    );
  }

  // Staff accounts ONLY see their own Work Log, Total Wages, and Change Password / PIN
  // Manager accounts ONLY see Events, Staff Work Logs, Staff Directory, Menu Cards, and PIN
  // Admin accounts ONLY see Staff Pending & Details Dashboard, Events, Work Logs, Staff/Team Management, and PIN
  if (!perms.canAccessQuotations) {
    const portal =
      authUser.role === 'admin' ? (
        <AdminPortalView
          user={authUser}
          onCurrentUserUpdated={(updated) => setAuthUser(updated)}
          onLogout={() => void handleLogout()}
          onSessionExpired={handleSessionExpired}
          onToast={showToast}
        />
      ) : authUser.role === 'manager' ? (
        <ManagerPortalView
          user={authUser}
          onLogout={() => void handleLogout()}
          onSessionExpired={handleSessionExpired}
          onToast={showToast}
        />
      ) : (
        <StaffPortalView
          user={authUser}
          onLogout={() => void handleLogout()}
          onSessionExpired={handleSessionExpired}
          onToast={showToast}
        />
      );
    return (
      <>
        {portal}
        {toast && (
          <button
            type="button"
            onClick={() => setToast(null)}
            className={`no-print fixed right-3 bottom-4 left-3 z-[60] mx-auto flex max-w-sm items-center gap-2 rounded-xl border px-4 py-2.5 text-left text-xs font-semibold shadow-xl transition-all sm:top-16 sm:right-4 sm:bottom-auto sm:left-auto sm:mx-0 ${
              toast.kind === 'error'
                ? 'border-red-300 bg-[#5C1515] text-white'
                : toast.kind === 'info'
                  ? 'border-[#C9AE80] bg-[#3D0D0D] text-[#FCF7EE]'
                  : 'border-emerald-300 bg-emerald-800 text-white'
            }`}
          >
            {toast.kind === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : toast.kind === 'info' ? (
              <Info className="h-4 w-4 shrink-0 text-[#DFC08A]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </button>
        )}
      </>
    );
  }

  const currentRoleMeta = ROLE_META[authUser.role];
  const CurrentRoleIcon = ROLE_ICON[authUser.role];

  return (
    <div className="print-root flex h-dvh flex-col overflow-hidden bg-[#EFE7D8]">
      {/* TOP BRAND HEADER */}
      <header className="no-print z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#C9AE80] bg-[#3D0D0D] px-3 py-2 text-[#FCF7EE] shadow-md sm:px-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowSidebar((s) => !s)}
            className="hidden rounded-lg border border-[#C9AE80]/35 bg-white/5 p-1.5 text-[#DFC08A] transition hover:bg-white/15 lg:inline-flex"
            title={showSidebar ? 'Hide event chats list' : 'Show event chats list'}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <img
            src="/food-court-logo.png"
            alt="Food Court"
            className="h-8 w-8 rounded-full ring-1 ring-[#D5B988]"
          />
          <div className="leading-tight">
            <h1 className="font-quotation-serif text-[14.5px] font-bold tracking-wide text-[#FCF7EE] sm:text-[15.5px]">
              Food Court <span className="font-normal text-[#DFC08A]">Event Chats</span>
            </h1>
            <p className="text-[10px] tracking-wide text-[#DFC08A]/90">
              Malayalam &amp; English Voice · Auto-Saved Per Event
            </p>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DFC08A]/70 bg-[#DFC08A]/20 px-2.5 py-1.5 text-xs font-semibold text-[#FCF7EE] transition hover:bg-[#DFC08A]/35"
              title="Install Food Court as an app on this device"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#DFC08A]" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          {perms.canCreateEvent && (
            <button
              type="button"
              onClick={() => handleNewEvent()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-[#1E7A50] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#176340]"
              title="New Event Chat"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Event</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowMenuCards(false);
              setWorkLogsOpen(false);
              setShowCalendar((v) => {
                const next = !v;
                if (next) setMobileView('calendar');
                else setMobileView('chat');
                return next;
              });
            }}
            className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition lg:inline-flex ${
              showCalendar
                ? 'border-[#DFC08A] bg-[#DFC08A] text-[#2B0909]'
                : 'border-[#C9AE80]/40 bg-white/5 text-[#FCF7EE] hover:bg-white/15'
            }`}
            title="Toggle Event Calendar"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Calendar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowCalendar(false);
              setWorkLogsOpen(false);
              setShowMenuCards((v) => {
                const next = !v;
                if (next) setMobileView('menu');
                else setMobileView('chat');
                return next;
              });
            }}
            className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition lg:inline-flex ${
              showMenuCards
                ? 'border-[#DFC08A] bg-[#DFC08A] text-[#2B0909]'
                : 'border-[#C9AE80]/40 bg-white/5 text-[#FCF7EE] hover:bg-white/15'
            }`}
            title="Generate Luxury Menu Cards from this Event"
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Menu Cards</span>
          </button>

          {perms.canViewPayments && (
            <button
              type="button"
              disabled={!activeConversation}
              onClick={() => activeConversation && openPaymentsFor(activeConversation.id, 'tracker')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9AE80]/55 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#FCF7EE] transition hover:bg-white/20 disabled:opacity-50"
              title="Booking Status, Advance Paid, Balance Due & Payment Receipt/PDF"
            >
              <span
                className="h-2 w-2 rounded-full ring-1 ring-white/50"
                style={{ backgroundColor: activeBookingMeta.dotColor }}
              />
              <Wallet className="h-3.5 w-3.5 text-[#DFC08A]" />
              <span className="hidden sm:inline">Payments</span>
            </button>
          )}

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3B482] bg-[#B38A56] px-2.5 py-1.5 text-xs font-bold text-[#270A0A] transition hover:bg-[#C69C65] disabled:opacity-60"
            title="Download High-Res PNG (WhatsApp ready)"
          >
            {exporting === 'png' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>PNG</span>
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3B482] bg-[#FCF7EE] px-2.5 py-1.5 text-xs font-bold text-[#3D0D0D] transition hover:bg-[#EFE4D1] disabled:opacity-60"
            title="Download A4 PDF"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden items-center gap-1.5 rounded-lg border border-[#C9AE80]/40 bg-white/5 px-2.5 py-1.5 text-xs font-medium transition hover:bg-white/15 sm:inline-flex"
            title="Print"
          >
            <Printer className="h-3.5 w-3.5 text-[#DFC08A]" />
            <span className="hidden xl:inline">Print</span>
          </button>

          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-700/85 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
            title="Copy WhatsApp Summary"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSheet((s) => !s)}
            className="hidden rounded-lg border border-[#C9AE80]/40 bg-white/5 p-1.5 text-[#DFC08A] transition hover:bg-white/15 lg:inline-flex"
            title={showSheet ? 'Hide quotation sheet' : 'Show quotation sheet'}
          >
            <PanelRight className="h-4 w-4" />
          </button>

          {perms.canManageWorkLogs && (
            <button
              type="button"
              onClick={() => {
                setShowCalendar(false);
                setShowMenuCards(false);
                setWorkLogsOpen((v) => {
                  const next = !v;
                  if (next) setMobileView('logs');
                  else setMobileView('chat');
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                workLogsOpen
                  ? 'border-[#DFC08A] bg-[#DFC08A] text-[#2B0909]'
                  : 'border-[#DFC08A]/55 bg-[#1E7A50]/85 text-white hover:bg-[#176340]'
              }`}
              title="Open Staff Work Logs & Wages section"
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Work Logs</span>
            </button>
          )}

          {perms.canManageUsers && (
            <button
              type="button"
              onClick={() => setAccountModal({ open: true, tab: 'team' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9AE80]/45 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#FCF7EE] transition hover:bg-white/20"
              title="Manage Owner, Admin, Manager & Staff accounts"
            >
              <Users className="h-3.5 w-3.5 text-[#DFC08A]" />
              <span className="hidden xl:inline">Team</span>
            </button>
          )}

          {perms.canManageSettings && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center justify-center rounded-lg border border-[#C9AE80]/40 bg-white/5 p-1.5 transition hover:bg-white/15"
              title="AI & Quotation Settings"
            >
              <Settings className="h-4 w-4 text-[#DFC08A]" />
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setAccountModal({ open: true, tab: perms.canManageUsers ? 'team' : 'account' })
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFC08A]/55 bg-white/10 py-1 pl-1.5 pr-2.5 text-[11px] font-bold text-[#FCF7EE] transition hover:bg-white/20"
            title={`${authUser.name} (${currentRoleMeta.label}) — Account & Role`}
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DFC08A] text-[10px] font-extrabold text-[#2B0909]">
              <CurrentRoleIcon className="h-3 w-3" />
            </span>
            <span className="hidden max-w-[78px] truncate md:inline">
              {authUser.name.split(/\s+/)[0]}
            </span>
            <span className="rounded-full bg-[#FCF7EE]/15 px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wide text-[#F5DFB0]">
              {currentRoleMeta.shortLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="hidden items-center justify-center rounded-lg border border-[#C9AE80]/35 bg-white/5 p-1.5 text-[#DFC08A] transition hover:bg-red-900/50 hover:text-white sm:inline-flex"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* MOBILE / TABLET TAB BAR */}
      <div
        className={`no-print grid border-b border-[#D4BD98] bg-[#E8DDCA] p-1 lg:hidden ${
          perms.canManageWorkLogs ? 'grid-cols-6' : 'grid-cols-5'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setShowMenuCards(false);
            setWorkLogsOpen(false);
            setMobileView('chats');
          }}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold transition ${
            mobileView === 'chats' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#4A2E24]'
          }`}
        >
          <MessagesSquare className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Events</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowMenuCards(false);
            setWorkLogsOpen(false);
            setMobileView('chat');
          }}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold transition ${
            mobileView === 'chat' ? 'bg-[#1E7A50] text-white' : 'text-[#4A2E24]'
          }`}
        >
          <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Chat</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowMenuCards(false);
            setWorkLogsOpen(false);
            setMobileView('calendar');
          }}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold transition ${
            mobileView === 'calendar' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#4A2E24]'
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Cal</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowMenuCards(false);
            setWorkLogsOpen(false);
            setMobileView('sheet');
          }}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold transition ${
            mobileView === 'sheet' ? 'bg-[#3D0D0D] text-[#FCF7EE]' : 'text-[#4A2E24]'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Sheet</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowCalendar(false);
            setWorkLogsOpen(false);
            setShowMenuCards(true);
            setMobileView('menu');
          }}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold transition ${
            mobileView === 'menu' ? 'bg-[#B38A56] text-[#270A0A]' : 'text-[#4A2E24]'
          }`}
        >
          <Palette className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Menu</span>
        </button>
        {perms.canManageWorkLogs && (
          <button
            type="button"
            onClick={() => {
              setShowCalendar(false);
              setShowMenuCards(false);
              setWorkLogsOpen(true);
              setMobileView('logs');
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold transition ${
              mobileView === 'logs' ? 'bg-[#1E7A50] text-white' : 'text-[#4A2E24]'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Logs</span>
          </button>
        )}
      </div>

      {/* MAIN 3-PANE WHATSAPP + LIVE QUOTATION / CALENDAR WORKSPACE */}
      <main className="flex min-h-0 flex-1 overflow-hidden">
        {/* PANE 1: Event Chats List (like WhatsApp left sidebar) */}
        <aside
          className={`no-print min-h-0 w-full shrink-0 border-r border-[#DCD0BD] lg:w-[252px] xl:w-[272px] ${
            showSidebar ? 'lg:block' : 'lg:hidden'
          } ${mobileView === 'chats' ? 'block' : 'hidden'}`}
        >
          <EventChatsSidebar
            conversations={conversations}
            activeId={activeConversation?.id || ''}
            onSelect={handleSelectEvent}
            onNewEvent={() => handleNewEvent()}
            onDuplicateEvent={handleDuplicateEvent}
            onDeleteEvent={handleDeleteEvent}
            canCreateEvent={perms.canCreateEvent}
            canDuplicateEvent={perms.canDuplicateEvent}
            canDeleteEvent={perms.canDeleteEvent}
            canViewPayments={perms.canViewPayments}
          />
        </aside>

        {/* EVENT CALENDAR VIEW (desktop toggle / mobile Calendar tab) */}
        <section
          className={`no-print min-h-0 min-w-0 flex-1 ${
            showCalendar && !showMenuCards && !workLogsOpen ? 'lg:flex' : 'lg:hidden'
          } ${mobileView === 'calendar' ? 'flex' : 'hidden'}`}
        >
          <EventCalendarView
            conversations={conversations}
            activeId={activeConversation?.id || ''}
            onOpenChat={(id) => {
              setActiveId(id);
              setShowCalendar(false);
              setShowMenuCards(false);
              setMobileView('chat');
            }}
            onOpenSheet={(id) => {
              setActiveId(id);
              setShowCalendar(false);
              setShowMenuCards(false);
              setShowSheet(true);
              setMobileView('sheet');
            }}
            onOpenPayments={(id) => openPaymentsFor(id, 'tracker')}
            onCreateEventOnDate={(iso) => handleNewEvent(iso)}
            onRescheduleEvent={handleRescheduleEvent}
            canCreateEvent={perms.canCreateEvent}
            canViewPayments={perms.canViewPayments}
            canReschedule={perms.canEditQuotationDetails}
            onClose={() => {
              setShowCalendar(false);
              setMobileView('chat');
            }}
          />
        </section>

        {/* LUXURY MENU CARD GENERATOR (desktop toggle / mobile Menu tab) */}
        {activeConversation && (
          <section
            className={`no-print min-h-0 min-w-0 flex-1 ${
              showMenuCards && !workLogsOpen ? 'lg:flex' : 'lg:hidden'
            } ${mobileView === 'menu' ? 'flex' : 'hidden'}`}
          >
            <MenuCardStudio
              quotation={activeConversation.quotation}
              eventTitle={activeConversation.title}
              onToast={showToast}
              onClose={() => {
                setShowMenuCards(false);
                setMobileView('chat');
              }}
            />
          </section>
        )}

        {/* MANAGER / ADMIN / OWNER: DEDICATED EVENTS + WORK LOGS SECTION */}
        {perms.canManageWorkLogs && (
          <section
            className={`no-print min-h-0 min-w-0 flex-1 flex-col ${
              workLogsOpen ? 'lg:flex' : 'lg:hidden'
            } ${mobileView === 'logs' ? 'flex' : 'hidden'}`}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#D4BD98] bg-[#EDE3D3] px-3 py-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWorkLogsSubTab('events')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                    workLogsSubTab === 'events'
                      ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                      : 'bg-white/70 text-[#4A2E24] hover:bg-white'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>By Event</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkLogsSubTab('all')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                    workLogsSubTab === 'all'
                      ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                      : 'bg-white/70 text-[#4A2E24] hover:bg-white'
                  }`}
                >
                  <Briefcase className="h-3.5 w-3.5" />
                  <span>All Work Logs</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWorkLogsOpen(false);
                  setMobileView('chat');
                }}
                className="rounded-lg border border-[#C9AE80] bg-white px-2.5 py-1 text-[11px] font-bold text-[#3D0D0D] hover:bg-[#FAF4EA]"
              >
                Back
              </button>
            </div>

            {workLogsSubTab === 'events' ? (
              <EventsPageView
                currentUser={authUser}
                onSessionExpired={handleSessionExpired}
                onToast={showToast}
                onSwitchToAllLogs={() => setWorkLogsSubTab('all')}
              />
            ) : (
              <WorkLogManagerModal
                open={workLogsOpen || mobileView === 'logs'}
                variant="page"
                hideBackButton
                currentUser={authUser}
                eventSuggestions={Array.from(
                  new Set(
                    conversations
                      .map((c) => c.title.trim())
                      .filter((t) => t && t !== 'New Event')
                  )
                )}
                onSessionExpired={handleSessionExpired}
                onToast={showToast}
                onClose={() => {
                  setWorkLogsOpen(false);
                  setMobileView('chat');
                }}
              />
            )}
          </section>
        )}

        {/* PANE 2: Active Event WhatsApp Chat Thread */}
        <section
          className={`no-print min-h-0 min-w-0 flex-1 border-r border-[#DCD0BD] ${
            showSheet ? 'lg:max-w-[520px] xl:max-w-[560px]' : ''
          } ${showCalendar || showMenuCards || workLogsOpen ? 'lg:hidden' : ''} ${
            mobileView === 'chat'
              ? 'flex flex-col'
              : showCalendar || showMenuCards || workLogsOpen
                ? 'hidden'
                : 'hidden lg:flex lg:flex-col'
          }`}
        >
          {activeConversation && (
            <WhatsAppChatPane
              conversation={activeConversation}
              settings={settings}
              serverKeyConfigured={serverKeyConfigured}
              isSending={isSending}
              sessionAudioUrls={sessionAudioUrls}
              showBackButton
              onBack={() => setMobileView('chats')}
              onRenameEvent={handleRenameEvent}
              onChangeEventDate={handleChangeEventDate}
              onChangeMenuLanguage={handleChangeMenuLanguage}
              onSendMessage={handleSendMessage}
              onUndoMessage={handleUndoMessage}
              onOpenSheet={() => {
                setShowCalendar(false);
                setShowSheet(true);
                setMobileView('sheet');
              }}
              onOpenPayments={() => openPaymentsFor(activeConversation.id, 'tracker')}
              onExportPng={handleExportPng}
              onOpenSettings={() => setSettingsOpen(true)}
              onToast={showToast}
              canViewPayments={perms.canViewPayments}
              canManageSettings={perms.canManageSettings}
              canEditEventMeta={perms.canEditQuotationDetails}
            />
          )}
        </section>

        {/* PANE 3: Live Food Court Quotation Sheet */}
        <section
          ref={previewContainerRef}
          className={`print-only-container relative flex-1 overflow-auto bg-[#E5DBC8] p-3 sm:p-4 ${
            showCalendar || showMenuCards || workLogsOpen
              ? 'lg:hidden'
              : showSheet
                ? 'lg:block'
                : 'lg:hidden'
          } ${mobileView === 'sheet' ? 'block' : 'hidden'}`}
          style={{
            backgroundImage:
              'radial-gradient(circle at 2px 2px, rgba(145,112,67,0.12) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        >
          {/* Floating zoom + layout mode toggle */}
          <div className="no-print mx-auto mb-2.5 flex w-fit flex-wrap items-center justify-center gap-2 rounded-full border border-[#C9AE80] bg-[#FCF9F4]/95 px-2.5 py-1 text-[11px] font-medium text-[#5A3A2E] shadow-sm backdrop-blur-sm">
            {activeConversation && (
              <div className="inline-flex overflow-hidden rounded-full border border-[#D4BD98] bg-[#F2EAE0] p-[1px]">
                <button
                  type="button"
                  onClick={() => handleToggleLayoutMode('package')}
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                    activeConversation.quotation.layoutMode === 'package'
                      ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                      : 'text-[#6B5644] hover:text-[#3D0D0D]'
                  }`}
                >
                  Package Menu
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleLayoutMode('itemized')}
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                    activeConversation.quotation.layoutMode !== 'package'
                      ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                      : 'text-[#6B5644] hover:text-[#3D0D0D]'
                  }`}
                >
                  Itemized
                </button>
              </div>
            )}
            <span className="h-3.5 w-[1px] bg-[#D8C5A5]" />
            <span>{Math.round(sheetScale * 100)}%</span>
            <button
              type="button"
              onClick={() => setFitMode((f) => !f)}
              className="inline-flex items-center gap-1 rounded-full bg-[#3D0D0D]/10 px-2 py-0.5 font-semibold text-[#3D0D0D] hover:bg-[#3D0D0D]/20"
            >
              {fitMode ? <ZoomIn className="h-3 w-3" /> : <ZoomOut className="h-3 w-3" />}
              {fitMode ? 'Full Size' : 'Fit Pane'}
            </button>
          </div>

          {activeConversation && (
            <div
              className="mx-auto w-fit"
              style={{
                width: `${Math.ceil(SHEET_BASE_WIDTH * sheetScale)}px`,
                height: `${Math.ceil(sheetNaturalHeight * sheetScale) + 20}px`,
              }}
            >
              <div
                className="quotation-scale-wrapper origin-top-left"
                style={{
                  width: `${SHEET_BASE_WIDTH}px`,
                  transform: `scale(${sheetScale})`,
                }}
              >
                <QuotationTemplate
                  ref={sheetRef}
                  quotation={activeConversation.quotation}
                  booking={perms.canViewPayments ? activeConversation.booking : undefined}
                  outputLanguage={settings.outputLanguage}
                  minRows={settings.minRows}
                  interactive={perms.canEditQuotationDetails}
                  onChange={handleSheetChange}
                />
              </div>
            </div>
          )}
        </section>
      </main>

      {/* BOOKING STATUS & PAYMENT TRACKER MODAL */}
      {perms.canViewPayments && (
        <PaymentTrackerModal
          open={paymentModal.open}
          initialTab={paymentModal.initialTab}
          conversation={paymentModalConversation}
          allocateReceiptNo={allocateReceiptNo}
          onUpdateBooking={handleUpdateBooking}
          onToast={showToast}
          onClose={() => setPaymentModal((s) => ({ ...s, open: false }))}
          canDeletePayments={perms.canDeletePayments}
        />
      )}

      {/* SETTINGS MODAL */}
      {perms.canManageSettings && (
        <SettingsModal
          open={settingsOpen}
          settings={settings}
          serverKeyConfigured={serverKeyConfigured}
          onSave={(next) => {
            handleUpdateSettings(next);
            showToast('Settings saved', 'success');
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* ACCOUNT & TEAM MANAGEMENT MODAL */}
      <UserManagementModal
        open={accountModal.open}
        initialTab={accountModal.tab}
        currentUser={authUser}
        onCurrentUserUpdated={(updated) => setAuthUser(updated)}
        onLogout={() => void handleLogout()}
        onSessionExpired={handleSessionExpired}
        onToast={showToast}
        onClose={() => setAccountModal((s) => ({ ...s, open: false }))}
      />

      {/* TOAST NOTIFICATION */}
      {toast && (
        <button
          type="button"
          onClick={() => setToast(null)}
          className={`no-print fixed right-3 bottom-16 left-3 z-[60] mx-auto flex max-w-sm items-center gap-2 rounded-xl border px-4 py-2.5 text-left text-xs font-semibold shadow-xl transition-all sm:top-14 sm:right-4 sm:bottom-auto sm:left-auto sm:mx-0 ${
            toast.kind === 'error'
              ? 'border-red-300 bg-[#5C1515] text-white'
              : toast.kind === 'info'
                ? 'border-[#C9AE80] bg-[#3D0D0D] text-[#FCF7EE]'
                : 'border-emerald-300 bg-emerald-800 text-white'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : toast.kind === 'info' ? (
            <Info className="h-4 w-4 shrink-0 text-[#DFC08A]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </button>
      )}
    </div>
  );
}

export default App;
