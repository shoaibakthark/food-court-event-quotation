import type { OutputLanguage, ParsedMenuItem, ParsedQuotationResult } from '../types/quotation';
import { AuthApiError } from './authClient';

export interface ServerStatus {
  serverKeyConfigured: boolean;
  defaultModel: string;
}

export async function checkServerStatus(): Promise<ServerStatus> {
  try {
    const res = await fetch('/api/status', { method: 'GET' });
    if (!res.ok) return { serverKeyConfigured: false, defaultModel: 'gemini-2.5-flash' };
    const data = (await res.json()) as Partial<ServerStatus>;
    return {
      serverKeyConfigured: Boolean(data.serverKeyConfigured),
      defaultModel: data.defaultModel || 'gemini-2.5-flash',
    };
  } catch {
    return { serverKeyConfigured: false, defaultModel: 'gemini-2.5-flash' };
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read audio file.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}

function normalizeAudioMimeType(rawMime: string, fileName?: string): string {
  const clean = (rawMime || '').split(';')[0].trim().toLowerCase();
  const aliasMap: Record<string, string> = {
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/mp4a-latm': 'audio/mp4',
    'audio/opus': 'audio/ogg',
    'audio/ogg;codecs=opus': 'audio/ogg',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/x-mp3': 'audio/mp3',
    'audio/mpeg3': 'audio/mp3',
    'audio/mpeg': 'audio/mp3',
    'video/webm': 'audio/webm',
    'video/mp4': 'audio/mp4',
  };
  if (clean && aliasMap[clean]) return aliasMap[clean];
  if (clean && clean !== 'application/octet-stream' && clean.startsWith('audio/')) return clean;

  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    mp3: 'audio/mp3',
    mpeg: 'audio/mp3',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    opus: 'audio/ogg',
    m4a: 'audio/mp4',
    mp4: 'audio/mp4',
    aac: 'audio/aac',
    webm: 'audio/webm',
    flac: 'audio/flac',
    '3gp': 'audio/aac',
    amr: 'audio/aac',
  };
  return map[ext] || 'audio/ogg';
}

function buildSystemInstruction(language: OutputLanguage): string {
  const langRule =
    language === 'ml'
      ? 'Translate and output every menu item name, event type, and special term in clear, natural Malayalam script (e.g., "ചിക്കൻ ദം ബിരിയാണി"). Keep clientName and venue in Malayalam script where natural.'
      : language === 'both'
        ? 'Translate and output every menu item name bilingually in English followed by Malayalam in parentheses, e.g. "Chicken Dum Biryani (ചിക്കൻ ദം ബിരിയാണി)". Transliterate/translate clientName, event, venue, and terms into clean English (or bilingual where helpful).'
        : 'Translate and output EVERY quotation field — menu item names, event type, clientName, venue, and terms — into crisp, professional English (transliterating Kerala names/places like "റഷീദ്" -> "Rasheed", "കാട്ടിലങ്ങാടി ഓഡിറ്റോറിയം" -> "Kattilangadi Auditorium").';

  return [
    'You are an expert catering quotation assistant for "Food Court — Catering & Event Planners" (Kerala & Tamil Nadu catering).',
    'The user speaks or types in Malayalam (including Malabar/Malappuram/Kozhikode dialects), Manglish, or English — or sends a Malayalam WhatsApp voice note.',
    'Extract structured event food quotation data from the audio/text.',
    langRule,
    'Rules:',
    '1. Carefully transcribe what was spoken into "transcript" (preserve Malayalam script for Malayalam speech).',
    '2. Extract clientName, event (e.g. Wedding, Nikah, Reception, Engagement, Birthday, Housewarming), venue, guestCount (integer or null), and date (YYYY-MM-DD if explicitly mentioned, else "").',
    '3. Handle mid-sentence corrections (e.g., "500 alla 600 guest" -> guestCount: 600).',
    '4. Handle removals/deletions (e.g., "ഐസ്ക്രീം ഒഴിവാക്കുക", "remove ice cream", "വെൽക്കം ഡ്രിങ്ക് വേണ്ട") by putting those item names in "removeItems".',
    '5. If the user asks to clear/reset the whole menu ("എല്ലാം ക്ലിയർ ചെയ്യുക", "clear menu"), set clearMenu: true.',
    '6. Handle Indian currency words: "ലക്ഷം"/"lakh"=100000, "ഒന്നര ലക്ഷം"=150000, "ആയിരം"/"k"=1000, "നൂറ്"=100.',
    '7. If an item is priced per plate/person/head (e.g., "ഒരാൾക്ക് 200 രൂപ") and guestCount or qty is known, set qty, rate, and price = qty * rate. Otherwise set price to the total lump-sum INR integer, and qty/rate to null.',
    '8. Resolve relative dates like "നാളെ"/"tomorrow" or "ഡിസംബർ 25" to YYYY-MM-DD when possible.',
    '9. Never invent dishes or prices that were not mentioned. Only return fields/items mentioned in THIS message.',
    '10. Classify each item into category: "welcome_drinks" | "starters" | "main_course" | "breads" | "sp_salad" | "desserts" | "settings_others", put any parenthetical sub-description in "detail" (without parens), and if the message gives a categorized package menu or a lump-sum total amount without per-item prices set suggestedLayout: "package" and totalAmount to that INR integer.',
    'Return ONLY valid JSON matching the requested schema.',
  ].join('\n');
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    transcript: { type: 'STRING' },
    clientName: { type: 'STRING' },
    event: { type: 'STRING' },
    venue: { type: 'STRING' },
    guestCount: { type: 'NUMBER', nullable: true },
    date: { type: 'STRING' },
    suggestedLayout: { type: 'STRING', nullable: true },
    totalAmount: { type: 'NUMBER', nullable: true },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          detail: { type: 'STRING', nullable: true },
          category: { type: 'STRING', nullable: true },
          price: { type: 'NUMBER', nullable: true },
          qty: { type: 'NUMBER', nullable: true },
          rate: { type: 'NUMBER', nullable: true },
        },
        required: ['name'],
      },
    },
    removeItems: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    clearMenu: { type: 'BOOLEAN' },
    terms: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    notes: { type: 'STRING' },
  },
  required: ['transcript', 'items'],
};

function sanitizeParsed(
  raw: Record<string, unknown>,
  fallbackTranscript: string,
  engine: 'gemini-server' | 'gemini-client'
): ParsedQuotationResult {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: ParsedMenuItem[] = rawItems
    .map((entry) => {
      const obj = entry as Record<string, unknown>;
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      const qty = typeof obj.qty === 'number' && Number.isFinite(obj.qty) ? obj.qty : null;
      const rate = typeof obj.rate === 'number' && Number.isFinite(obj.rate) ? obj.rate : null;
      let price = typeof obj.price === 'number' && Number.isFinite(obj.price) ? Math.round(obj.price) : null;
      if (price === null && qty !== null && rate !== null) {
        price = Math.round(qty * rate);
      }
      return {
        name,
        detail: typeof obj.detail === 'string' && obj.detail.trim() ? obj.detail.trim() : undefined,
        category:
          typeof obj.category === 'string' && obj.category.trim()
            ? (obj.category.trim() as ParsedMenuItem['category'])
            : undefined,
        price,
        qty,
        rate,
      };
    })
    .filter((i) => i.name.length > 0);

  return {
    transcript: typeof raw.transcript === 'string' && raw.transcript.trim() ? raw.transcript.trim() : fallbackTranscript,
    clientName: typeof raw.clientName === 'string' ? raw.clientName.trim() : '',
    event: typeof raw.event === 'string' ? raw.event.trim() : '',
    venue: typeof raw.venue === 'string' ? raw.venue.trim() : '',
    guestCount:
      typeof raw.guestCount === 'number' && Number.isFinite(raw.guestCount) ? Math.round(raw.guestCount) : null,
    date: typeof raw.date === 'string' ? raw.date.trim() : '',
    suggestedLayout:
      raw.suggestedLayout === 'package' || raw.suggestedLayout === 'itemized'
        ? raw.suggestedLayout
        : undefined,
    totalAmount:
      typeof raw.totalAmount === 'number' && Number.isFinite(raw.totalAmount)
        ? Math.round(raw.totalAmount)
        : null,
    items,
    removeItems: Array.isArray(raw.removeItems)
      ? raw.removeItems.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [],
    clearMenu: Boolean(raw.clearMenu),
    terms: Array.isArray(raw.terms)
      ? raw.terms.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [],
    notes: typeof raw.notes === 'string' ? raw.notes.trim() : '',
    engine,
  };
}

export interface GeminiParseParams {
  text?: string;
  audioBlob?: Blob;
  audioFileName?: string;
  contextHint?: string;
  outputLanguage: OutputLanguage;
  model: string;
  clientApiKey?: string;
  serverKeyConfigured?: boolean;
}

export async function parseWithGemini(params: GeminiParseParams): Promise<ParsedQuotationResult> {
  const {
    text = '',
    audioBlob,
    audioFileName,
    contextHint = '',
    outputLanguage,
    model,
    clientApiKey,
    serverKeyConfigured,
  } = params;
  const audioBase64 = audioBlob ? await blobToBase64(audioBlob) : '';
  const mimeType = audioBlob ? normalizeAudioMimeType(audioBlob.type, audioFileName) : '';

  if (serverKeyConfigured) {
    const res = await fetch('/api/parse', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        audioBase64,
        mimeType,
        contextHint,
        outputLanguage,
        model,
      }),
    });
    const data = (await res.json()) as { parsed?: Record<string, unknown>; error?: string };
    if (res.status === 401) {
      throw new AuthApiError(data.error || 'Your session expired. Please sign in again.', 401);
    }
    if (!res.ok || !data.parsed) {
      throw new Error(data.error || `Server Gemini error (${res.status})`);
    }
    return sanitizeParsed(data.parsed, text, 'gemini-server');
  }

  const key = (clientApiKey || '').trim();
  if (!key) {
    throw new Error('No Gemini API key configured. Open Settings to add a key, or use live voice / local parser.');
  }

  const ctxBlock = contextHint
    ? `\nCurrent event quotation context (for reference only — only output fields/items/removals spoken in this new message):\n${contextHint}\n`
    : '';
  const parts: Array<Record<string, unknown>> = [];
  if (audioBase64) {
    parts.push({ inlineData: { mimeType, data: audioBase64 } });
    parts.push({
      text: text
        ? `Listen to this Malayalam/Manglish/English catering voice message and extract changes/items. Extra hint text: ${text}${ctxBlock}`
        : `Listen carefully to this Malayalam/Manglish/English catering voice message and extract event details, menu items, prices, and removals.${ctxBlock}`,
    });
  } else {
    parts.push({
      text: `Extract structured event food quotation updates from this Malayalam/Manglish/English message:\n\n${text}${ctxBlock}`,
    });
  }

  const selectedModel = model.trim() || 'gemini-2.5-flash';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemInstruction(outputLanguage) }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    }
  );

  const payload = (await res.json()) as {
    error?: { message?: string };
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  if (!res.ok) {
    throw new Error(payload?.error?.message || `Gemini API error (${res.status})`);
  }

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  return sanitizeParsed(parsed, text, 'gemini-client');
}
