# Food Court — Malayalam Voice AI Event Quotation (WhatsApp-Style Event Chats)

Create and manage **Food Court — Catering & Event Planners** quotations inside a **WhatsApp-style chat workspace** where every event has its own separate chat thread, name, date, and auto-saved quotation.

## Features

- **Separate WhatsApp-Style Chat per Event**: Left sidebar lists every event (`All` / `Today` / `Upcoming` filters + search by name, event, venue, quote no, or date). Switch between events anytime — every message, rename, date change, and menu edit **auto-saves immediately** to browser storage.
- **Conversational Malayalam Voice & Smart Updates**:
  - Tap the green microphone button to dictate live in **Malayalam (`ml-IN`)** or **English (`en-IN`)**, or attach WhatsApp `.ogg`/`.opus`/`.mp3`/`.m4a`/`.wav`/`.webm` voice notes (with Gemini AI).
  - Send follow-up messages inside the same event chat to **add** new dishes, **update** existing dish prices (e.g., `ചിക്കൻ ദം ബിരിയാണി 160000 രൂപ`), **remove** dishes (`വെൽക്കം ഡ്രിങ്ക് ഒഴിവാക്കുക` / `remove ice cream`), or change the **date** / **guest count** / **venue** — each bot reply shows a clear diff summary with **Undo**, **View Sheet**, and **PNG** actions.
  - Supports 75+ Kerala & Malabar dishes, Malayalam numerals (`൦–൯`), spoken Indian amounts (`ഒന്നര ലക്ഷം`, `അമ്പതിനായിരം`, `50k`, `1.5 lakh`), named/relative dates (`ഡിസംബർ 25`, `നാളെ`, `ഇന്ന്`), and automatic per-plate math (`300 പേർ` + `ഒരാൾക്ക് 220 രൂപ` → `300 × ₹220 = ₹66,000`).
- **Live Exact Food Court Quotation Format**: Syncs instantly with your exact Food Court sheet (logo, double gold frame, corner flourishes, maroon bars, 17+ rows, Indian rupee total, terms, signatures, watermark, and `Thank You!` footer). Every field on the sheet is also click-to-edit inline and syncs back to the chat title & date.
- **Export & Share**: Download high-res **PNG** (WhatsApp-ready), **PDF** (A4), **Print**, or copy a formatted **WhatsApp** text summary.
- **Event Calendar & Day Agenda**: Click **Calendar** (desktop toolbar or mobile tab) to view all booked events by month with guest/revenue totals, click any date to inspect or book a new event quotation pre-filled with that date, spot multi-event days at a glance, and reschedule dates directly from the agenda.
- **Responsive Desktop & Mobile**: 3-pane workspace on desktop (collapsible sidebar, Calendar, & sheet toggles) and pinned-composer 4-tab mobile layout (`Events` / `Chat` / `Calendar` / `Sheet`).

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge.

## Optional: Enable Gemini AI for WhatsApp Voice Notes

You can configure Gemini in either of two ways:

1. **In-app Settings**: Click the gear icon in the top-right corner and paste your Gemini API key from Google AI Studio (`aistudio.google.com/apikey`). It is stored locally in your browser.
2. **Local Server `.env.local`** (keeps the key out of the browser during `npm run dev`): copy `.env.example` to `.env.local` and set:

```env
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash
```

## Production Build

```bash
npm run build
npm run preview
```
