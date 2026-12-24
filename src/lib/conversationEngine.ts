import type {
  EventConversation,
  MenuItem,
  MessageChangesSummary,
  OutputLanguage,
  ParsedQuotationResult,
  QuotationData,
} from '../types/quotation';
import { calculateTotal, formatDisplayDate, makeId, parseToISODate } from './formatters';
import { findDishMatch, findEventMatch } from './malayalamParser';
import { classifyMenuCategory } from './categoryClassifier';
import {
  hasMalayalamScript,
  translateKnownEnglishToMalayalam,
  translateMalayalamTextToEnglish,
  translateTermLine,
} from './malayalamTransliterate';

function normalizeItemKey(raw: string): string {
  const hit = findDishMatch(raw);
  if (hit) return `dish:${hit.dish.en.toLowerCase()}`;
  return `text:${raw.toLowerCase().replace(/[^a-z0-9\u0D00-\u0D7F]+/g, ' ').trim()}`;
}

export function deriveAutoTitle(q: QuotationData, fallback = 'New Event'): string {
  const parts = [q.clientName.trim(), q.event.trim()].filter(Boolean);
  if (parts.length > 0) return parts.join(' — ');
  if (q.venue.trim()) return q.venue.trim();
  return fallback;
}

export interface MergeResult {
  nextConversation: EventConversation;
  changes: MessageChangesSummary;
  undoSnapshot: QuotationData;
  undoMeta: { title: string; customTitle: boolean; eventDate: string };
}

export function mergeParsedIntoConversation(
  conv: EventConversation,
  parsed: ParsedQuotationResult,
  options?: { allowAutoPrice?: boolean }
): MergeResult {
  const allowAutoPrice = Boolean(options?.allowAutoPrice);
  const prevQ = conv.quotation;
  const undoSnapshot: QuotationData = {
    ...prevQ,
    items: prevQ.items.map((i) => ({ ...i })),
    terms: [...prevQ.terms],
  };
  const undoMeta = {
    title: conv.title,
    customTitle: conv.customTitle,
    eventDate: conv.eventDate,
  };

  const changes: MessageChangesSummary = {
    addedItems: [],
    updatedItems: [],
    removedItems: [],
    termsAdded: [],
    totalAfter: 0,
    itemCount: 0,
  };

  const nextQ: QuotationData = {
    ...prevQ,
    items: prevQ.items.map((i) => ({ ...i })),
    terms: [...prevQ.terms],
    sourceTranscript: parsed.transcript,
    updatedAt: new Date().toISOString(),
  };

  let nextEventDate = conv.eventDate;

  if (parsed.clientName && parsed.clientName !== prevQ.clientName) {
    nextQ.clientName = parsed.clientName;
    changes.clientName = parsed.clientName;
  }
  if (parsed.event && parsed.event !== prevQ.event) {
    nextQ.event = parsed.event;
    changes.event = parsed.event;
  }
  if (parsed.venue && parsed.venue !== prevQ.venue) {
    nextQ.venue = parsed.venue;
    changes.venue = parsed.venue;
  }
  if (parsed.guestCount && String(parsed.guestCount) !== prevQ.guestCount) {
    nextQ.guestCount = String(parsed.guestCount);
    changes.guestCount = String(parsed.guestCount);
  }
  if (parsed.date) {
    const iso = parseToISODate(parsed.date);
    if (iso) {
      nextEventDate = iso;
      const disp = formatDisplayDate(iso);
      if (disp !== prevQ.date) {
        nextQ.date = disp;
        changes.eventDate = disp;
      }
    } else if (parsed.date !== prevQ.date) {
      nextQ.date = parsed.date;
      changes.eventDate = parsed.date;
    }
  }

  // Clear menu command
  if (parsed.clearMenu && nextQ.items.length > 0) {
    nextQ.items = [];
    changes.clearedMenu = true;
  }

  // Remove items mentioned for removal
  if (parsed.removeItems && parsed.removeItems.length > 0) {
    const removeKeys = new Set(parsed.removeItems.map((r) => normalizeItemKey(r)));
    const remaining: MenuItem[] = [];
    for (const item of nextQ.items) {
      const k = normalizeItemKey(item.name);
      const textHit = parsed.removeItems.some(
        (r) => r.trim().length > 1 && item.name.toLowerCase().includes(r.trim().toLowerCase())
      );
      if (removeKeys.has(k) || textHit) {
        changes.removedItems!.push(item.name);
      } else {
        remaining.push(item);
      }
    }
    nextQ.items = remaining;
  }

  // Switch to Package Menu layout automatically if structured sections or package total detected
  if (parsed.suggestedLayout === 'package' && nextQ.layoutMode !== 'package') {
    nextQ.layoutMode = 'package';
    changes.switchedToPackage = true;
  }

  // Explicit package lump-sum total amount (only when auto-add prices is turned on in Settings)
  if (allowAutoPrice && typeof parsed.totalAmount === 'number' && parsed.totalAmount > 0) {
    nextQ.totalAmountOverride = Math.round(parsed.totalAmount);
    changes.totalOverride = nextQ.totalAmountOverride;
  }

  // Smart merge menu items: update matching dish, else append new dish
  for (const rawIncoming of parsed.items) {
    const incoming = allowAutoPrice
      ? rawIncoming
      : { ...rawIncoming, price: null, qty: null, rate: null };
    const incomingKey = normalizeItemKey(incoming.name);
    const existingIdx = nextQ.items.findIndex((i) => normalizeItemKey(i.name) === incomingKey);
    const resolvedCategory = incoming.category || classifyMenuCategory(incoming.name);

    if (existingIdx >= 0) {
      const existing = nextQ.items[existingIdx];
      const oldPrice = existing.price;
      const newPrice =
        incoming.price !== null && incoming.price !== undefined ? incoming.price : existing.price;
      const updatedItem: MenuItem = {
        ...existing,
        name: incoming.name || existing.name,
        detail: incoming.detail || existing.detail,
        category: incoming.category || existing.category || resolvedCategory,
        price: newPrice,
        qty:
          incoming.qty !== undefined && incoming.qty !== null
            ? incoming.qty
            : incoming.price !== null
              ? null
              : existing.qty,
        rate:
          incoming.rate !== undefined && incoming.rate !== null
            ? incoming.rate
            : incoming.price !== null
              ? null
              : existing.rate,
      };
      nextQ.items[existingIdx] = updatedItem;
      if (oldPrice !== newPrice) {
        changes.updatedItems!.push({
          name: updatedItem.name,
          oldPrice,
          newPrice,
        });
      }
    } else {
      nextQ.items.push({
        id: makeId(),
        name: incoming.name,
        detail: incoming.detail,
        category: resolvedCategory,
        price: incoming.price,
        qty: incoming.qty ?? null,
        rate: incoming.rate ?? null,
      });
      changes.addedItems!.push({
        name: incoming.name,
        category: resolvedCategory,
        price: incoming.price,
        qty: incoming.qty ?? null,
        rate: incoming.rate ?? null,
      });
    }
  }

  // Add new terms if spoken
  if (parsed.terms && parsed.terms.length > 0) {
    for (const term of parsed.terms) {
      const clean = term.trim();
      if (clean && !nextQ.terms.some((t) => t.toLowerCase() === clean.toLowerCase())) {
        nextQ.terms.push(clean);
        changes.termsAdded!.push(clean);
      }
    }
  }

  changes.totalAfter = calculateTotal(nextQ.items, nextQ.totalAmountOverride);
  changes.itemCount = nextQ.items.length;

  const nextTitle = conv.customTitle ? conv.title : deriveAutoTitle(nextQ, conv.title);

  return {
    nextConversation: {
      ...conv,
      title: nextTitle,
      eventDate: nextEventDate,
      quotation: nextQ,
      updatedAt: new Date().toISOString(),
    },
    changes,
    undoSnapshot,
    undoMeta,
  };
}

export function buildBotSummaryText(changes: MessageChangesSummary): string {
  const parts: string[] = [];
  if (changes.clientName) parts.push(`Client → ${changes.clientName}`);
  if (changes.event) parts.push(`Event → ${changes.event}`);
  if (changes.eventDate) parts.push(`Date → ${changes.eventDate}`);
  if (changes.venue) parts.push(`Venue → ${changes.venue}`);
  if (changes.guestCount) parts.push(`Guests → ${changes.guestCount}`);
  if (changes.clearedMenu) parts.push('Cleared menu');
  if (changes.totalOverride) parts.push(`Total → ₹${changes.totalOverride}`);
  if (changes.switchedToPackage) parts.push('Switched to Package Menu');
  if (changes.addedItems?.length) parts.push(`Added ${changes.addedItems.length} item(s)`);
  if (changes.updatedItems?.length) parts.push(`Updated ${changes.updatedItems.length} item(s)`);
  if (changes.removedItems?.length) parts.push(`Removed ${changes.removedItems.length} item(s)`);

  if (parts.length === 0) {
    return 'I listened, but didn’t find new event details, dish prices, or changes. Try mentioning a dish and amount (e.g., "പായസം 20000 രൂപ").';
  }
  return 'Quotation updated!';
}

function formatEntryByLang(entry: { en: string; ml: string }, lang: OutputLanguage): string {
  if (lang === 'ml') return entry.ml;
  if (lang === 'both') return `${entry.en} (${entry.ml})`;
  return entry.en;
}

/**
 * Translates an existing event quotation (client, event, venue, menu items, terms, and auto-title)
 * cleanly between English ('en'), Malayalam ('ml'), and bilingual ('both').
 */
export function translateConversationQuotation(
  conv: EventConversation,
  targetLang: OutputLanguage
): EventConversation {
  const prevQ = conv.quotation;

  const translateItemName = (raw: string): string => {
    const hit = findDishMatch(raw);
    if (hit) return formatEntryByLang(hit.dish, targetLang);
    // Custom item not in dictionary
    const bilingualMatch = raw.match(/^(.+?)\s*\(([\u0D00-\u0D7F].*?)\)\s*$/);
    if (bilingualMatch) {
      if (targetLang === 'en') return bilingualMatch[1].trim();
      if (targetLang === 'ml') return bilingualMatch[2].trim();
      return raw;
    }
    if (targetLang === 'en' && hasMalayalamScript(raw)) {
      return translateMalayalamTextToEnglish(raw);
    }
    if (targetLang === 'both' && hasMalayalamScript(raw)) {
      return `${translateMalayalamTextToEnglish(raw)} (${raw})`;
    }
    if (targetLang === 'ml' && !hasMalayalamScript(raw)) {
      return translateKnownEnglishToMalayalam(raw);
    }
    return raw;
  };

  const eventHit = prevQ.event ? findEventMatch(prevQ.event) : null;
  const nextEvent = eventHit
    ? formatEntryByLang(eventHit, targetLang)
    : targetLang === 'en'
      ? translateMalayalamTextToEnglish(prevQ.event)
      : targetLang === 'ml'
        ? translateKnownEnglishToMalayalam(prevQ.event)
        : prevQ.event;

  const nextClient =
    targetLang === 'en' || targetLang === 'both'
      ? translateMalayalamTextToEnglish(prevQ.clientName)
      : translateKnownEnglishToMalayalam(prevQ.clientName);

  const nextVenue =
    targetLang === 'en' || targetLang === 'both'
      ? translateMalayalamTextToEnglish(prevQ.venue)
      : translateKnownEnglishToMalayalam(prevQ.venue);

  const nextItems = prevQ.items.map((item) => ({
    ...item,
    name: translateItemName(item.name),
    category: item.category || classifyMenuCategory(item.name),
  }));

  const nextTerms = prevQ.terms.map((t) => translateTermLine(t, targetLang));

  const nextQ: QuotationData = {
    ...prevQ,
    clientName: nextClient,
    event: nextEvent,
    venue: nextVenue,
    items: nextItems,
    terms: nextTerms,
    updatedAt: new Date().toISOString(),
  };

  const nextTitle = conv.customTitle ? conv.title : deriveAutoTitle(nextQ, conv.title);

  return {
    ...conv,
    title: nextTitle,
    quotation: nextQ,
    updatedAt: new Date().toISOString(),
  };
}
