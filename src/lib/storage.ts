import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type EventConversation,
  type QuotationData,
} from '../types/quotation';
import {
  buildEmptyQuotation,
  buildQuotationNo,
  formatDisplayDate,
  makeId,
  parseToISODate,
  todayISO,
} from './formatters';

const KEYS = {
  settings: 'foodcourt_voice_settings_v1',
  saved: 'foodcourt_saved_quotations_v1',
  draft: 'foodcourt_current_draft_v1',
  conversations: 'foodcourt_event_chats_v1',
  activeChatId: 'foodcourt_active_chat_id_v1',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultTerms:
        Array.isArray(parsed.defaultTerms) && parsed.defaultTerms.length > 0
          ? parsed.defaultTerms
          : [...DEFAULT_SETTINGS.defaultTerms],
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveChatId(): string | null {
  try {
    return localStorage.getItem(KEYS.activeChatId);
  } catch {
    return null;
  }
}

export function saveActiveChatId(id: string): void {
  try {
    localStorage.setItem(KEYS.activeChatId, id);
  } catch {
    // ignore
  }
}

export function createNewEventConversation(
  quotationNo: string,
  terms: string[] = ['Prices are subject to final guest count.'],
  opts?: { title?: string; eventDate?: string }
): EventConversation {
  const now = new Date().toISOString();
  const isoDate = opts?.eventDate || todayISO();
  const q = buildEmptyQuotation(quotationNo, terms);
  q.date = formatDisplayDate(isoDate);

  return {
    id: makeId(),
    title: opts?.title || 'New Event',
    customTitle: Boolean(opts?.title),
    eventDate: isoDate,
    booking: {
      status: 'enquiry',
      clientPhone: '',
      payments: [],
      notes: '',
    },
    quotation: q,
    messages: [
      {
        id: makeId(),
        role: 'bot',
        kind: 'system',
        text: 'Send a Malayalam or English voice/text message (or mix both!), or attach a WhatsApp audio note. Every event auto-saves separately.',
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

function quotationToConversation(q: QuotationData): EventConversation {
  const isoDate = parseToISODate(q.date) || todayISO();
  const parts = [q.clientName.trim(), q.event.trim()].filter(Boolean);
  const title = parts.length > 0 ? parts.join(' — ') : q.quotationNo || 'Saved Event';
  const now = q.updatedAt || new Date().toISOString();

  return {
    id: q.id || makeId(),
    title,
    customTitle: false,
    eventDate: isoDate,
    booking: {
      status: 'enquiry',
      clientPhone: '',
      payments: [],
      notes: '',
    },
    quotation: { ...q, date: q.date || formatDisplayDate(isoDate) },
    messages: [
      {
        id: makeId(),
        role: 'bot',
        kind: 'system',
        text: `Imported quotation ${q.quotationNo || ''}. Send a Malayalam voice or text message to add or update items for this event.`,
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadEventConversations(settings: AppSettings): EventConversation[] {
  try {
    const raw = localStorage.getItem(KEYS.conversations);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as EventConversation[];
      }
    }

    // One-time migration from legacy saved quotations / draft if present
    const migrated: EventConversation[] = [];
    const seenIds = new Set<string>();

    const rawDraft = localStorage.getItem(KEYS.draft);
    if (rawDraft) {
      const draft = JSON.parse(rawDraft) as QuotationData;
      if (draft && (draft.clientName || draft.event || draft.venue || draft.items?.length > 0)) {
        seenIds.add(draft.id);
        migrated.push(quotationToConversation(draft));
      }
    }

    const rawSaved = localStorage.getItem(KEYS.saved);
    if (rawSaved) {
      const saved = JSON.parse(rawSaved);
      if (Array.isArray(saved)) {
        for (const item of saved as QuotationData[]) {
          if (item && !seenIds.has(item.id)) {
            seenIds.add(item.id);
            migrated.push(quotationToConversation(item));
          }
        }
      }
    }

    if (migrated.length > 0) {
      saveEventConversations(migrated);
      return migrated;
    }
  } catch {
    // ignore corrupt storage
  }

  // Default starter event chat
  return [
    createNewEventConversation(
      buildQuotationNo(settings.quotationPrefix, settings.nextSequence),
      settings.defaultTerms
    ),
  ];
}

export function saveEventConversations(list: EventConversation[]): void {
  try {
    // Strip oversized undo snapshots older than 12 messages per chat to keep localStorage lightweight
    const trimmed = list.map((conv) => ({
      ...conv,
      messages: conv.messages.slice(-60).map((m, idx, arr) => {
        if (idx < arr.length - 12 && m.undoSnapshot) {
          const { undoSnapshot, undoMeta, ...rest } = m;
          return rest;
        }
        return m;
      }),
    }));
    localStorage.setItem(KEYS.conversations, JSON.stringify(trimmed));
  } catch {
    // fallback: drop undo snapshots if quota is tight
    try {
      const compact = list.map((conv) => ({
        ...conv,
        messages: conv.messages.slice(-30).map(({ undoSnapshot, undoMeta, ...rest }) => rest),
      }));
      localStorage.setItem(KEYS.conversations, JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
}
