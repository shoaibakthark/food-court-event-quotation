export interface OutsideStaffMember {
  id: string;
  name: string;
  phone: string;
  role: string;
  wage: string; // digits string or ''
}

export const OUTSIDE_ROLE_OPTIONS = [
  '',
  'Serving',
  'Kitchen',
  'Setting',
  'Driver',
  'Cleaning',
  'Counter',
  'Helper',
];

function makeRowId(idx: number, seed: string): string {
  return `os-${idx}-${seed.slice(0, 12).replace(/\W+/g, '')}`;
}

export function cleanPhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits.slice(0, 15);
}

export function formatShortPhone(phone: string): string {
  const digits = cleanPhoneDigits(phone);
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return digits || phone.trim();
}

export function parseOutsideStaffLine(rawLine: string, idx = 0): OutsideStaffMember | null {
  let line = rawLine.trim();
  if (!line) return null;

  // Strip leading list numbering like "1. ", "2) ", "- ", "• "
  line = line.replace(/^(?:\d+[.)]\s*|[-*•]\s*)/, '').trim();
  if (!line) return null;

  let role = '';
  let wage = '';

  // Parse pipe-separated extras written by our formatter: "Name — 9876543210 | Serving | ₹800"
  const segments = line.split('|').map((s) => s.trim()).filter(Boolean);
  let mainPart = segments[0] || '';
  for (let i = 1; i < segments.length; i += 1) {
    const seg = segments[i];
    if (/^(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?$/i.test(seg)) {
      wage = seg.replace(/[^\d]/g, '');
    } else if (!role) {
      role = seg;
    }
  }

  // Extract phone number (supports +91 98765 43210, 98765-43210, 10-digit numbers)
  let phone = '';
  const phoneMatch = mainPart.match(/(?:\+?91[\s-]?)?[0-9][0-9\s-]{8,13}[0-9]/);
  if (phoneMatch) {
    const digits = cleanPhoneDigits(phoneMatch[0]);
    if (digits.length >= 10) {
      phone = digits;
      mainPart = mainPart.replace(phoneMatch[0], ' ');
    }
  }

  // Clean dangling separators & wrapping parens/dashes around the name
  const name = mainPart
    .replace(/[()]/g, ' ')
    .replace(/[\s—–:,-]+$/g, '')
    .replace(/^[\s—–:,-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!name && !phone) return null;

  return {
    id: makeRowId(idx, name || phone),
    name: name || 'Outside Staff',
    phone,
    role,
    wage,
  };
}

export function parseOutsideStaffText(text: string): OutsideStaffMember[] {
  if (!text || !text.trim()) return [];
  const rows: OutsideStaffMember[] = [];
  const lines = text.split('\n');
  lines.forEach((raw, idx) => {
    const parsed = parseOutsideStaffLine(raw, idx);
    if (parsed) rows.push(parsed);
  });
  return rows;
}

export function formatOutsideStaffLine(m: OutsideStaffMember): string {
  const parts: string[] = [];
  const head = m.phone ? `${m.name.trim()} — ${formatShortPhone(m.phone)}` : m.name.trim();
  parts.push(head);
  if (m.role.trim()) parts.push(m.role.trim());
  if (m.wage.trim()) {
    const num = Math.round(Number(m.wage.replace(/\D/g, '')));
    if (Number.isFinite(num) && num > 0) parts.push(`₹${num}`);
  }
  return parts.join(' | ');
}

export function serializeOutsideStaff(list: OutsideStaffMember[]): string {
  return list
    .filter((m) => m.name.trim().length > 0)
    .map(formatOutsideStaffLine)
    .join('\n');
}

export function sumOutsideStaffWages(list: OutsideStaffMember[]): number {
  return list.reduce((sum, m) => {
    const n = Math.round(Number(String(m.wage || '').replace(/\D/g, '')));
    return sum + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);
}

export function buildOutsideStaffWhatsAppText(
  list: OutsideStaffMember[],
  opts?: { includeHeader?: boolean; title?: string; dateLabel?: string; venue?: string }
): string {
  const out: string[] = [];
  if (opts?.includeHeader) {
    const headerParts = [opts.title, opts.dateLabel, opts.venue].filter(Boolean);
    if (headerParts.length > 0) out.push(headerParts.join(' — '));
    out.push(`Outside Staff (${list.length}):`);
  }
  list.forEach((m, idx) => {
    const extras: string[] = [];
    if (m.phone) extras.push(formatShortPhone(m.phone));
    if (m.role) extras.push(m.role);
    if (m.wage && Number(m.wage) > 0) extras.push(`₹${m.wage}`);
    out.push(`${idx + 1}. ${m.name}${extras.length > 0 ? ` — ${extras.join(' · ')}` : ''}`);
  });
  const total = sumOutsideStaffWages(list);
  if (opts?.includeHeader && total > 0) {
    out.push(`Total: ₹${total.toLocaleString('en-IN')}`);
  }
  return out.join('\n');
}
