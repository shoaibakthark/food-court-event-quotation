// Cloudflare Worker entry for Food Court — Malayalam & English Voice Quotation
// Serves /api/auth/*, /api/users/* (D1-backed phone+PIN RBAC),
// /api/status, and /api/parse (authenticated, when GEMINI_API_KEY secret is configured),
// and delegates all UI & static assets to Workers Static Assets (env.ASSETS).

import {
  getAuthenticatedSession,
  handleAuthRoutes,
  handleUsersRoutes,
  isSameOriginRequest,
  jsonResponse,
} from './auth.mjs';
import { handleEventsRoutes } from './events.mjs';
import {
  handleOutsideStaffRoute,
  handleStaffListRoute,
  handleWorkLogsRoutes,
} from './workLogs.mjs';

const MAX_BODY_BYTES = 25 * 1024 * 1024; // ~18MB audio file after base64 encoding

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

function buildSystemInstruction(language) {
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
    '8. For relative dates like "നാളെ"/"tomorrow" or "ഡിസംബർ 25", resolve date to YYYY-MM-DD when possible.',
    '9. Never invent dishes or prices that were not mentioned. Only return fields/items mentioned in THIS message.',
    '10. Classify each item into category: "welcome_drinks" | "starters" | "main_course" | "breads" | "sp_salad" | "desserts" | "settings_others", put any parenthetical sub-description in "detail", and if a categorized menu or lump-sum total is spoken set suggestedLayout: "package" and totalAmount to that INR integer.',
    'Return ONLY valid JSON matching the requested schema.',
  ].join('\n');
}

async function handleApiParse(request, env) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: 'Cross-site request blocked.' }, 403);
  }

  // Require an authenticated Owner or Admin session before spending server GEMINI_API_KEY quota
  const session = await getAuthenticatedSession(request, env);
  if (!session?.user) {
    return jsonResponse({ error: 'Please sign in to use voice AI parsing.' }, 401);
  }
  if (session.user.role === 'staff' || session.user.role === 'manager') {
    return jsonResponse({ error: 'Only Owner and Admin can access quotation AI.' }, 403);
  }

  const apiKey = env.GEMINI_API_KEY || '';
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY secret is not configured on the server. Add your key in Settings.' },
      503
    );
  }

  const contentLen = Number(request.headers.get('content-length') || '0');
  if (contentLen > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Payload too large (max ~18MB audio file).' }, 413);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';
  const outputLanguage = typeof body.outputLanguage === 'string' ? body.outputLanguage : 'both';
  const contextHint = typeof body.contextHint === 'string' ? body.contextHint.trim() : '';
  const model =
    typeof body.model === 'string' && body.model.trim()
      ? body.model.trim()
      : env.GEMINI_MODEL || 'gemini-2.5-flash';

  if (!text && !audioBase64) {
    return jsonResponse({ error: 'Provide either voice audio or transcript text.' }, 400);
  }

  const ctxBlock = contextHint
    ? `\nCurrent event quotation context (for reference only — only output fields/items/removals spoken in this new message):\n${contextHint}\n`
    : '';
  const parts = [];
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

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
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

    const payload = await geminiRes.json();
    if (!geminiRes.ok) {
      const errMsg = payload?.error?.message || `Gemini API error (${geminiRes.status})`;
      return jsonResponse({ error: errMsg }, geminiRes.status);
    }

    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return jsonResponse({ error: 'Gemini returned an empty response.' }, 502);
    }

    const parsed = JSON.parse(rawText);
    return jsonResponse({ parsed }, 200);
  } catch (err) {
    console.error(JSON.stringify({ event: 'api_parse_error', message: String(err) }));
    return jsonResponse({ error: 'Failed to parse with Gemini.' }, 500);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/status' && request.method === 'GET') {
      return jsonResponse({
        serverKeyConfigured: Boolean(env.GEMINI_API_KEY),
        defaultModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
        authConfigured: Boolean(env.DB),
      });
    }

    if (pathname.startsWith('/api/auth/')) {
      return handleAuthRoutes(request, env, ctx, pathname);
    }

    if (pathname === '/api/users' || pathname.startsWith('/api/users/')) {
      return handleUsersRoutes(request, env, pathname);
    }

    if (pathname === '/api/staff-list') {
      return handleStaffListRoute(request, env);
    }

    if (pathname === '/api/events' || pathname.startsWith('/api/events/')) {
      return handleEventsRoutes(request, env, pathname);
    }

    if (pathname === '/api/outside-staff') {
      return handleOutsideStaffRoute(request, env);
    }

    if (pathname === '/api/work-logs' || pathname.startsWith('/api/work-logs/')) {
      return handleWorkLogsRoutes(request, env, pathname);
    }

    if (pathname === '/api/parse' && request.method === 'POST') {
      return handleApiParse(request, env);
    }

    if (pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'API route not found.' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
