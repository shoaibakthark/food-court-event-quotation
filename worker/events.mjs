// Food Court Operational Events API (Cloudflare D1)
// Accessible to Owner, Admin, and Manager (strictly 403 for Staff).
// Stores NO quotation prices or client payment info — only event metadata + per-event outside staff list.

import {
  getAuthenticatedSession,
  isSameOriginRequest,
  jsonResponse,
  sanitizeName,
} from './auth.mjs';

const VALID_EVENT_STATUSES = new Set(['upcoming', 'ongoing', 'completed', 'cancelled']);
const MAX_JSON_BYTES = 24 * 1024;

function isValidIsoDate(raw) {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw);
}

function sanitizeShortText(raw, maxLen = 160) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function parseGuestCount(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1000000) return null;
  return Math.round(n);
}

function countNonEmptyLines(text) {
  if (typeof text !== 'string' || !text.trim()) return 0;
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean).length;
}

async function readSmallJson(request) {
  const contentLen = Number(request.headers.get('content-length') || '0');
  if (contentLen > MAX_JSON_BYTES) {
    return { error: 'Request body too large.', status: 413 };
  }
  let text = '';
  try {
    text = await request.text();
  } catch {
    return { error: 'Could not read request body.', status: 400 };
  }
  if (text.length > MAX_JSON_BYTES) {
    return { error: 'Request body too large.', status: 413 };
  }
  try {
    const data = text ? JSON.parse(text) : {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { error: 'Expected a JSON object.', status: 400 };
    }
    return { data };
  } catch {
    return { error: 'Invalid JSON request body.', status: 400 };
  }
}

function toPublicEvent(row) {
  const outsideText = typeof row.outside_staff_text === 'string' ? row.outside_staff_text : '';
  return {
    id: row.id,
    title: row.title,
    eventDate: row.event_date,
    venue: row.venue || '',
    guestCount: row.guest_count === null || row.guest_count === undefined ? null : Number(row.guest_count),
    status: VALID_EVENT_STATUSES.has(row.status) ? row.status : 'upcoming',
    notes: row.notes || '',
    outsideStaffText: outsideText,
    outsideStaffCount: countNonEmptyLines(outsideText),
    outsideStaffUpdatedBy: row.outside_staff_updated_by || '',
    outsideStaffUpdatedAt: row.outside_staff_updated_at || null,
    staffLogCount: Number(row.staff_log_count || 0),
    totalWages: Number(row.total_wages || 0),
    paidWages: Number(row.paid_wages || 0),
    pendingWages: Number(row.pending_wages || 0),
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function handleDbError(err, route) {
  const message = err instanceof Error ? err.message : String(err);
  if (/no such table|no such column/i.test(message)) {
    console.error(JSON.stringify({ event: 'events_missing_schema', route, message }));
    return jsonResponse(
      { error: 'Events database schema is not initialized. Apply migrations/0004_events.sql to D1.' },
      503
    );
  }
  console.error(JSON.stringify({ event: 'events_db_error', route, message }));
  return jsonResponse({ error: 'Events service error.' }, 500);
}

export async function handleEventsRoutes(request, env, pathname) {
  if (!env.DB) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: 'Cross-site request blocked.' }, 403);
  }

  try {
    const session = await getAuthenticatedSession(request, env);
    if (!session?.user) {
      return jsonResponse({ error: 'Please sign in to continue.' }, 401);
    }

    const actor = session.user;
    if (actor.role === 'staff') {
      return jsonResponse({ error: 'Forbidden.' }, 403);
    }

    const method = request.method.toUpperCase();

    // GET /api/events — list all events with aggregated work_logs stats (role-scoped!)
    if (pathname === '/api/events' && method === 'GET') {
      const roleCase =
        actor.role === 'manager'
          ? "u.role = 'staff'"
          : actor.role === 'admin'
            ? "u.role IN ('manager', 'staff')"
            : 'u.id IS NOT NULL';

      const { results } = await env.DB.prepare(
        `SELECT e.*,
                COALESCE(SUM(CASE WHEN ${roleCase} THEN 1 ELSE 0 END), 0) AS staff_log_count,
                COALESCE(SUM(CASE WHEN ${roleCase} THEN w.wage_amount ELSE 0 END), 0) AS total_wages,
                COALESCE(SUM(CASE WHEN ${roleCase} AND w.status = 'paid' THEN w.wage_amount ELSE 0 END), 0) AS paid_wages,
                COALESCE(SUM(CASE WHEN ${roleCase} AND w.status = 'pending' THEN w.wage_amount ELSE 0 END), 0) AS pending_wages
           FROM events e
           LEFT JOIN work_logs w ON w.event_id = e.id
           LEFT JOIN users u ON u.id = w.user_id
          GROUP BY e.id
          ORDER BY e.event_date DESC, e.created_at DESC
          LIMIT 300`
      ).all();

      return jsonResponse({ events: (results || []).map(toPublicEvent) });
    }

    // POST /api/events
    if (pathname === '/api/events' && method === 'POST') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const title = sanitizeName(parsed.data.title);
      const eventDate = typeof parsed.data.eventDate === 'string' ? parsed.data.eventDate.trim() : '';
      const venue = sanitizeShortText(parsed.data.venue, 120);
      const guestCount = parseGuestCount(parsed.data.guestCount);
      const status =
        typeof parsed.data.status === 'string' && VALID_EVENT_STATUSES.has(parsed.data.status)
          ? parsed.data.status
          : 'upcoming';
      const notes = sanitizeShortText(parsed.data.notes, 240);
      const outsideStaffText =
        typeof parsed.data.outsideStaffText === 'string'
          ? parsed.data.outsideStaffText.replace(/\r\n/g, '\n').slice(0, 8000)
          : '';

      if (title.length < 2) {
        return jsonResponse({ error: 'Enter the event name (at least 2 characters).' }, 400);
      }
      if (!isValidIsoDate(eventDate)) {
        return jsonResponse({ error: 'Enter a valid event date (YYYY-MM-DD).' }, 400);
      }

      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const outsideBy = outsideStaffText.trim() ? actor.name : null;
      const outsideAt = outsideStaffText.trim() ? nowIso : null;

      await env.DB.prepare(
        `INSERT INTO events (
           id, title, event_date, venue, guest_count, status, notes,
           outside_staff_text, outside_staff_updated_by, outside_staff_updated_at,
           created_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          title,
          eventDate,
          venue || null,
          guestCount,
          status,
          notes || null,
          outsideStaffText,
          outsideBy,
          outsideAt,
          actor.id,
          nowIso,
          nowIso
        )
        .run();

      console.log(JSON.stringify({ event: 'event_created', actorId: actor.id, eventId: id }));
      return jsonResponse(
        {
          event: toPublicEvent({
            id,
            title,
            event_date: eventDate,
            venue,
            guest_count: guestCount,
            status,
            notes,
            outside_staff_text: outsideStaffText,
            outside_staff_updated_by: outsideBy,
            outside_staff_updated_at: outsideAt,
            staff_log_count: 0,
            total_wages: 0,
            paid_wages: 0,
            pending_wages: 0,
            created_by: actor.id,
            created_at: nowIso,
            updated_at: nowIso,
          }),
        },
        201
      );
    }

    // Match /api/events/:id
    const idMatch = pathname.match(/^\/api\/events\/([A-Za-z0-9-]+)$/);
    if (!idMatch) return jsonResponse({ error: 'Not found.' }, 404);
    const eventId = idMatch[1];

    const existing = await env.DB.prepare('SELECT * FROM events WHERE id = ? LIMIT 1')
      .bind(eventId)
      .first();
    if (!existing) {
      return jsonResponse({ error: 'Event not found.' }, 404);
    }

    // PATCH /api/events/:id
    if (method === 'PATCH') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const nextTitle =
        parsed.data.title !== undefined ? sanitizeName(parsed.data.title) : existing.title;
      const nextDate =
        parsed.data.eventDate !== undefined ? String(parsed.data.eventDate).trim() : existing.event_date;
      const nextVenue =
        parsed.data.venue !== undefined ? sanitizeShortText(parsed.data.venue, 120) : existing.venue || '';
      const nextGuests =
        parsed.data.guestCount !== undefined ? parseGuestCount(parsed.data.guestCount) : existing.guest_count;
      const nextStatus =
        parsed.data.status !== undefined && VALID_EVENT_STATUSES.has(parsed.data.status)
          ? parsed.data.status
          : existing.status;
      const nextNotes =
        parsed.data.notes !== undefined ? sanitizeShortText(parsed.data.notes, 240) : existing.notes || '';

      const updatingOutside = parsed.data.outsideStaffText !== undefined;
      const nextOutside = updatingOutside
        ? String(parsed.data.outsideStaffText).replace(/\r\n/g, '\n').slice(0, 8000)
        : existing.outside_staff_text || '';
      const nowIso = new Date().toISOString();
      const nextOutsideBy = updatingOutside ? actor.name : existing.outside_staff_updated_by;
      const nextOutsideAt = updatingOutside ? nowIso : existing.outside_staff_updated_at;

      if (nextTitle.length < 2) {
        return jsonResponse({ error: 'Enter the event name (at least 2 characters).' }, 400);
      }
      if (!isValidIsoDate(nextDate)) {
        return jsonResponse({ error: 'Enter a valid event date (YYYY-MM-DD).' }, 400);
      }

      await env.DB.prepare(
        `UPDATE events
            SET title = ?, event_date = ?, venue = ?, guest_count = ?, status = ?, notes = ?,
                outside_staff_text = ?, outside_staff_updated_by = ?, outside_staff_updated_at = ?, updated_at = ?
          WHERE id = ?`
      )
        .bind(
          nextTitle,
          nextDate,
          nextVenue || null,
          nextGuests,
          nextStatus,
          nextNotes || null,
          nextOutside,
          nextOutsideBy,
          nextOutsideAt,
          nowIso,
          eventId
        )
        .run();

      const statsRow = await env.DB.prepare(
        `SELECT COUNT(w.id) AS staff_log_count,
                COALESCE(SUM(w.wage_amount), 0) AS total_wages,
                COALESCE(SUM(CASE WHEN w.status = 'paid' THEN w.wage_amount ELSE 0 END), 0) AS paid_wages,
                COALESCE(SUM(CASE WHEN w.status = 'pending' THEN w.wage_amount ELSE 0 END), 0) AS pending_wages
           FROM work_logs w
          WHERE w.event_id = ?`
      )
        .bind(eventId)
        .first();

      return jsonResponse({
        event: toPublicEvent({
          ...existing,
          title: nextTitle,
          event_date: nextDate,
          venue: nextVenue,
          guest_count: nextGuests,
          status: nextStatus,
          notes: nextNotes,
          outside_staff_text: nextOutside,
          outside_staff_updated_by: nextOutsideBy,
          outside_staff_updated_at: nextOutsideAt,
          staff_log_count: statsRow?.staff_log_count || 0,
          total_wages: statsRow?.total_wages || 0,
          paid_wages: statsRow?.paid_wages || 0,
          pending_wages: statsRow?.pending_wages || 0,
          updated_at: nowIso,
        }),
      });
    }

    // DELETE /api/events/:id (Owner & Admin only)
    if (method === 'DELETE') {
      if (actor.role !== 'owner' && actor.role !== 'admin') {
        return jsonResponse({ error: 'Only Owner or Admin can delete events.' }, 403);
      }
      await env.DB.batch([
        env.DB.prepare('UPDATE work_logs SET event_id = NULL WHERE event_id = ?').bind(eventId),
        env.DB.prepare('DELETE FROM events WHERE id = ?').bind(eventId),
      ]);
      console.log(JSON.stringify({ event: 'event_deleted', actorId: actor.id, eventId }));
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    return handleDbError(err, pathname);
  }
}
