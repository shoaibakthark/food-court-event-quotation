// Food Court Staff Work Logs & Wages API (Cloudflare D1)
// - Staff: strictly read-only view of THEIR OWN work_logs + wage totals.
// - Manager: list/create/edit work_logs for staff accounts (no delete, no marking paid).
// - Owner & Admin: full CRUD + mark paid/pending + bulk pay pending.
//   (Admin can manage Manager & Staff logs; Owner can manage all roles.)

import {
  canManageRole,
  getAuthenticatedSession,
  isSameOriginRequest,
  jsonResponse,
  sanitizeName,
} from './auth.mjs';

const VALID_UNIT_TYPES = new Set(['day', 'hour', 'event']);
const VALID_STATUSES = new Set(['pending', 'paid']);
const MAX_JSON_BYTES = 16 * 1024;

function isValidIsoDate(raw) {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw);
}

function isValidMonth(raw) {
  return typeof raw === 'string' && /^\d{4}-\d{2}$/.test(raw);
}

function sanitizeShortText(raw, maxLen = 120) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function parseNonNegInt(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 10000000) return null;
  return Math.round(n);
}

function parsePositiveUnits(raw) {
  if (raw === null || raw === undefined || raw === '') return 1;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) return null;
  return Math.round(n * 100) / 100;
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

function canLogWorkForRole(actorRole, targetRole) {
  if (actorRole === 'owner') return true;
  if (actorRole === 'admin') return targetRole === 'manager' || targetRole === 'staff';
  if (actorRole === 'manager') return targetRole === 'staff';
  return false;
}

function toPublicLog(row) {
  return {
    id: row.id,
    eventId: row.event_id || null,
    userId: row.user_id,
    userName: row.user_name || '',
    userPhone: row.user_phone || '',
    userRole: row.user_role || 'staff',
    workDate: row.work_date,
    eventName: row.event_name,
    workType: row.work_type || '',
    unitType: row.unit_type || 'day',
    units: Number(row.units ?? 1),
    rate: Number(row.rate ?? 0),
    wageAmount: Number(row.wage_amount ?? 0),
    status: row.status === 'paid' ? 'paid' : 'pending',
    paidAt: row.paid_at || null,
    paymentNote: row.payment_note || '',
    notes: row.notes || '',
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function computeSummary(logs, currentMonth) {
  let totalEarned = 0;
  let totalPaid = 0;
  let totalPending = 0;
  let totalUnits = 0;
  let thisMonthEarned = 0;
  let thisMonthCount = 0;
  const byUserMap = new Map();

  for (const log of logs) {
    const amt = Number(log.wageAmount || 0);
    totalEarned += amt;
    totalUnits += Number(log.units || 0);
    if (log.status === 'paid') totalPaid += amt;
    else totalPending += amt;

    if (currentMonth && log.workDate.startsWith(currentMonth)) {
      thisMonthEarned += amt;
      thisMonthCount += 1;
    }

    const existing = byUserMap.get(log.userId) || {
      userId: log.userId,
      userName: log.userName,
      userPhone: log.userPhone,
      userRole: log.userRole,
      totalEarned: 0,
      totalPaid: 0,
      totalPending: 0,
      entryCount: 0,
    };
    existing.totalEarned += amt;
    if (log.status === 'paid') existing.totalPaid += amt;
    else existing.totalPending += amt;
    existing.entryCount += 1;
    byUserMap.set(log.userId, existing);
  }

  return {
    totalEarned,
    totalPaid,
    totalPending,
    entryCount: logs.length,
    totalUnits: Math.round(totalUnits * 100) / 100,
    thisMonthEarned,
    thisMonthCount,
    byUser: Array.from(byUserMap.values()).sort((a, b) => b.totalPending - a.totalPending || a.userName.localeCompare(b.userName)),
  };
}

function handleDbError(err, route) {
  const message = err instanceof Error ? err.message : String(err);
  if (/no such table|no such column/i.test(message)) {
    console.error(JSON.stringify({ event: 'work_logs_missing_schema', route, message }));
    return jsonResponse(
      { error: 'Work logs database schema is not initialized. Apply migrations/0002_staff_work_logs.sql to D1.' },
      503
    );
  }
  console.error(JSON.stringify({ event: 'work_logs_db_error', route, message }));
  return jsonResponse({ error: 'Work logs service error.' }, 500);
}

export async function handleStaffListRoute(request, env) {
  if (!env.DB) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }
  if (request.method.toUpperCase() !== 'GET') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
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

    let query = `SELECT id, name, phone, role, active FROM users WHERE 1=1`;
    if (actor.role === 'manager') {
      query += ` AND role = 'staff'`;
    } else if (actor.role === 'admin') {
      query += ` AND role IN ('manager', 'staff')`;
    }
    query += ` ORDER BY active DESC, CASE role WHEN 'staff' THEN 1 WHEN 'manager' THEN 2 WHEN 'admin' THEN 3 ELSE 4 END, LOWER(name) ASC`;

    const { results } = await env.DB.prepare(query).all();
    return jsonResponse({
      staff: (results || []).map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone,
        role: r.role,
        active: Boolean(r.active),
      })),
    });
  } catch (err) {
    return handleDbError(err, '/api/staff-list');
  }
}

export async function handleOutsideStaffRoute(request, env) {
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
    const url = new URL(request.url);

    const readSavedLists = async () => {
      const row = await env.DB.prepare(
        'SELECT content FROM shared_notes WHERE key = ? LIMIT 1'
      )
        .bind('outside_staff_saved')
        .first();
      if (!row?.content) return [];
      try {
        const parsed = JSON.parse(row.content);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    if (method === 'GET') {
      const [row, manualLists, eventRows] = await Promise.all([
        env.DB.prepare(
          'SELECT content, updated_by_name, updated_at FROM shared_notes WHERE key = ? LIMIT 1'
        )
          .bind('outside_staff')
          .first(),
        readSavedLists(),
        env.DB.prepare(
          `SELECT id, title, event_date, outside_staff_text, outside_staff_updated_by, outside_staff_updated_at, updated_at
             FROM events
            WHERE TRIM(COALESCE(outside_staff_text, '')) != ''
            ORDER BY event_date DESC, updated_at DESC
            LIMIT 30`
        )
          .all()
          .catch(() => ({ results: [] })),
      ]);

      const eventSavedLists = (eventRows?.results || []).map((ev) => {
        const content = String(ev.outside_staff_text || '');
        const count = content
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean).length;
        return {
          id: `event-${ev.id}`,
          eventId: ev.id,
          source: 'event',
          title: ev.title,
          date: ev.event_date,
          content,
          count,
          updatedByName: ev.outside_staff_updated_by || '',
          updatedAt: ev.outside_staff_updated_at || ev.updated_at,
        };
      });

      const savedLists = [...eventSavedLists, ...manualLists];
      return jsonResponse({
        content: row?.content || '',
        updatedByName: row?.updated_by_name || '',
        updatedAt: row?.updated_at || null,
        savedLists,
      });
    }

    if (method === 'PUT' || method === 'POST') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const content =
        typeof parsed.data.content === 'string'
          ? parsed.data.content.replace(/\r\n/g, '\n').slice(0, 4000)
          : '';
      const nowIso = new Date().toISOString();

      await env.DB.prepare(
        `INSERT INTO shared_notes (key, content, updated_by, updated_by_name, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           content = excluded.content,
           updated_by = excluded.updated_by,
           updated_by_name = excluded.updated_by_name,
           updated_at = excluded.updated_at`
      )
        .bind('outside_staff', content, actor.id, actor.name, nowIso)
        .run();

      let savedLists = await readSavedLists();
      let savedEntry = null;

      if (parsed.data.saveAsList) {
        const lines = content
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length === 0) {
          return jsonResponse({ error: 'Add at least one staff name before saving.' }, 400);
        }
        const dateStr = isValidIsoDate(parsed.data.date)
          ? parsed.data.date
          : nowIso.slice(0, 10);
        const title =
          sanitizeShortText(parsed.data.title, 80) || `Outside Staff (${dateStr})`;
        const existingIdx = savedLists.findIndex(
          (item) =>
            item &&
            String(item.title || '').toLowerCase() === title.toLowerCase() &&
            item.date === dateStr
        );

        savedEntry = {
          id: existingIdx >= 0 ? savedLists[existingIdx].id : crypto.randomUUID(),
          title,
          date: dateStr,
          content,
          count: lines.length,
          updatedByName: actor.name,
          updatedAt: nowIso,
        };

        if (existingIdx >= 0) {
          savedLists.splice(existingIdx, 1);
        }
        savedLists = [savedEntry, ...savedLists].slice(0, 30);

        await env.DB.prepare(
          `INSERT INTO shared_notes (key, content, updated_by, updated_by_name, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET
             content = excluded.content,
             updated_by = excluded.updated_by,
             updated_by_name = excluded.updated_by_name,
             updated_at = excluded.updated_at`
        )
          .bind('outside_staff_saved', JSON.stringify(savedLists), actor.id, actor.name, nowIso)
          .run();
      }

      return jsonResponse({
        content,
        updatedByName: actor.name,
        updatedAt: nowIso,
        savedLists,
        savedEntry,
      });
    }

    if (method === 'DELETE') {
      const targetId = url.searchParams.get('id') || '';
      if (!targetId || !/^[A-Za-z0-9-]+$/.test(targetId)) {
        return jsonResponse({ error: 'Valid saved list ID is required.' }, 400);
      }
      const savedLists = await readSavedLists();
      const nextLists = savedLists.filter((item) => item?.id !== targetId);
      const nowIso = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO shared_notes (key, content, updated_by, updated_by_name, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           content = excluded.content,
           updated_by = excluded.updated_by,
           updated_by_name = excluded.updated_by_name,
           updated_at = excluded.updated_at`
      )
        .bind('outside_staff_saved', JSON.stringify(nextLists), actor.id, actor.name, nowIso)
        .run();

      return jsonResponse({ ok: true, savedLists: nextLists });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    return handleDbError(err, '/api/outside-staff');
  }
}

export async function handleWorkLogsRoutes(request, env, pathname) {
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
    const method = request.method.toUpperCase();
    const url = new URL(request.url);
    const currentMonth = new Date().toISOString().slice(0, 7);

    // GET /api/work-logs
    if (pathname === '/api/work-logs' && method === 'GET') {
      const conditions = [];
      const params = [];

      // CRITICAL: Staff can ONLY ever read their own work logs!
      if (actor.role === 'staff') {
        conditions.push('w.user_id = ?');
        params.push(actor.id);
      } else {
        if (actor.role === 'manager') {
          conditions.push("u.role = 'staff'");
        } else if (actor.role === 'admin') {
          conditions.push("u.role IN ('manager', 'staff')");
        }

        const filterUserId = url.searchParams.get('userId');
        if (filterUserId && /^[A-Za-z0-9-]+$/.test(filterUserId)) {
          conditions.push('w.user_id = ?');
          params.push(filterUserId);
        }
      }

      const filterStatus = url.searchParams.get('status');
      if (filterStatus && VALID_STATUSES.has(filterStatus)) {
        conditions.push('w.status = ?');
        params.push(filterStatus);
      }

      const filterMonth = url.searchParams.get('month');
      if (filterMonth && isValidMonth(filterMonth)) {
        conditions.push("w.work_date LIKE ? || '%'");
        params.push(filterMonth);
      }

      const filterEventId = url.searchParams.get('eventId');
      if (filterEventId && actor.role !== 'staff' && /^[A-Za-z0-9-]+$/.test(filterEventId)) {
        conditions.push('w.event_id = ?');
        params.push(filterEventId);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const sql = `
        SELECT w.*, u.name AS user_name, u.phone AS user_phone, u.role AS user_role
          FROM work_logs w
          JOIN users u ON u.id = w.user_id
          ${whereClause}
         ORDER BY w.work_date DESC, w.created_at DESC
         LIMIT 500
      `;

      const stmt = params.length > 0 ? env.DB.prepare(sql).bind(...params) : env.DB.prepare(sql);
      const { results } = await stmt.all();
      const logs = (results || []).map(toPublicLog);
      const summary = computeSummary(logs, filterMonth && isValidMonth(filterMonth) ? filterMonth : currentMonth);

      return jsonResponse({ logs, summary });
    }

    // Staff cannot create, update, or delete work logs
    if (actor.role === 'staff') {
      return jsonResponse({ error: 'Only Owner, Admin, or Manager can modify work logs.' }, 403);
    }

    // POST /api/work-logs/mark-paid (bulk settle pending entries for a staff member; Owner/Admin only)
    if (pathname === '/api/work-logs/mark-paid' && method === 'POST') {
      if (actor.role !== 'owner' && actor.role !== 'admin') {
        return jsonResponse({ error: 'Only Owner or Admin can mark wages as paid.' }, 403);
      }

      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const userId = typeof parsed.data.userId === 'string' ? parsed.data.userId.trim() : '';
      const paymentNote = sanitizeShortText(parsed.data.paymentNote, 100);
      if (!userId || !/^[A-Za-z0-9-]+$/.test(userId)) {
        return jsonResponse({ error: 'Valid staff user ID is required.' }, 400);
      }

      const targetUser = await env.DB.prepare('SELECT id, role FROM users WHERE id = ? LIMIT 1')
        .bind(userId)
        .first();
      if (!targetUser) return jsonResponse({ error: 'User not found.' }, 404);
      if (!canManageRole(actor.role, targetUser.role)) {
        return jsonResponse({ error: 'You cannot mark wages paid for this role.' }, 403);
      }

      const nowIso = new Date().toISOString();
      const result = await env.DB.prepare(
        `UPDATE work_logs
            SET status = 'paid', paid_at = ?, payment_note = ?, updated_at = ?
          WHERE user_id = ? AND status = 'pending'`
      )
        .bind(nowIso, paymentNote || 'Settled', nowIso, userId)
        .run();

      console.log(
        JSON.stringify({
          event: 'work_logs_bulk_paid',
          actorId: actor.id,
          targetUserId: userId,
          updated: result.meta?.changes || 0,
        })
      );
      return jsonResponse({ ok: true, updated: result.meta?.changes || 0 });
    }

    // POST /api/work-logs/bulk (log the same event/shift for multiple staff in one submit)
    if (pathname === '/api/work-logs/bulk' && method === 'POST') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const userIds = Array.isArray(parsed.data.userIds)
        ? Array.from(
            new Set(
              parsed.data.userIds.filter((id) => typeof id === 'string' && /^[A-Za-z0-9-]+$/.test(id))
            )
          ).slice(0, 50)
        : [];
      const workDate = typeof parsed.data.workDate === 'string' ? parsed.data.workDate.trim() : '';
      const eventName = sanitizeName(parsed.data.eventName);
      const workType = sanitizeShortText(parsed.data.workType, 40);
      const unitType =
        typeof parsed.data.unitType === 'string' && VALID_UNIT_TYPES.has(parsed.data.unitType)
          ? parsed.data.unitType
          : 'day';
      const units = parsePositiveUnits(parsed.data.units);
      const rateOverride = parseNonNegInt(parsed.data.rate);
      const notes = sanitizeShortText(parsed.data.notes, 200);
      const paymentNote = sanitizeShortText(parsed.data.paymentNote, 100);
      const requestedStatus =
        parsed.data.status === 'paid' && (actor.role === 'owner' || actor.role === 'admin')
          ? 'paid'
          : 'pending';

      if (userIds.length === 0) {
        return jsonResponse({ error: 'Select at least one staff member.' }, 400);
      }
      if (!isValidIsoDate(workDate)) {
        return jsonResponse({ error: 'Enter a valid work date (YYYY-MM-DD).' }, 400);
      }
      if (eventName.length < 2) {
        return jsonResponse({ error: 'Enter the event or work title.' }, 400);
      }
      if (units === null) {
        return jsonResponse({ error: 'Units must be a positive number.' }, 400);
      }

      const placeholders = userIds.map(() => '?').join(', ');
      const { results: targetUsers } = await env.DB.prepare(
        `SELECT id, name, phone, role FROM users WHERE id IN (${placeholders})`
      )
        .bind(...userIds)
        .all();

      if (!targetUsers || targetUsers.length !== userIds.length) {
        return jsonResponse({ error: 'One or more selected staff accounts were not found.' }, 404);
      }

      for (const u of targetUsers) {
        if (!canLogWorkForRole(actor.role, u.role)) {
          return jsonResponse({ error: 'You cannot add work logs for one or more selected roles.' }, 403);
        }
      }

      const nowIso = new Date().toISOString();
      const paidAt = requestedStatus === 'paid' ? nowIso : null;
      const statements = [];
      const createdLogs = [];

      const eventId =
        typeof parsed.data.eventId === 'string' && /^[A-Za-z0-9-]+$/.test(parsed.data.eventId.trim())
          ? parsed.data.eventId.trim()
          : null;

      for (const u of targetUsers) {
        const id = crypto.randomUUID();
        const effectiveRate = rateOverride !== null ? rateOverride : 0;
        const wageAmount = Math.round(units * effectiveRate);

        statements.push(
          env.DB.prepare(
            `INSERT INTO work_logs (
               id, event_id, user_id, work_date, event_name, work_type, unit_type, units, rate,
               wage_amount, status, paid_at, payment_note, notes, created_by, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            id,
            eventId,
            u.id,
            workDate,
            eventName,
            workType || null,
            unitType,
            units,
            effectiveRate,
            wageAmount,
            requestedStatus,
            paidAt,
            paymentNote || null,
            notes || null,
            actor.id,
            nowIso,
            nowIso
          )
        );
        createdLogs.push(
          toPublicLog({
            id,
            event_id: eventId,
            user_id: u.id,
            user_name: u.name,
            user_phone: u.phone,
            user_role: u.role,
            work_date: workDate,
            event_name: eventName,
            work_type: workType,
            unit_type: unitType,
            units,
            rate: effectiveRate,
            wage_amount: wageAmount,
            status: requestedStatus,
            paid_at: paidAt,
            payment_note: paymentNote,
            notes,
            created_by: actor.id,
            created_at: nowIso,
            updated_at: nowIso,
          })
        );
      }

      await env.DB.batch(statements);
      console.log(
        JSON.stringify({
          event: 'work_logs_bulk_created',
          actorId: actor.id,
          count: createdLogs.length,
        })
      );

      return jsonResponse({ logs: createdLogs, count: createdLogs.length }, 201);
    }

    // POST /api/work-logs
    if (pathname === '/api/work-logs' && method === 'POST') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const userId = typeof parsed.data.userId === 'string' ? parsed.data.userId.trim() : '';
      const workDate = typeof parsed.data.workDate === 'string' ? parsed.data.workDate.trim() : '';
      const eventName = sanitizeName(parsed.data.eventName);
      const workType = sanitizeShortText(parsed.data.workType, 40);
      const unitType =
        typeof parsed.data.unitType === 'string' && VALID_UNIT_TYPES.has(parsed.data.unitType)
          ? parsed.data.unitType
          : 'day';
      const units = parsePositiveUnits(parsed.data.units);
      const rate = parseNonNegInt(parsed.data.rate) ?? 0;
      const wageOverride = parseNonNegInt(parsed.data.wageAmount);
      const notes = sanitizeShortText(parsed.data.notes, 200);
      const paymentNote = sanitizeShortText(parsed.data.paymentNote, 100);
      const requestedStatus =
        parsed.data.status === 'paid' && (actor.role === 'owner' || actor.role === 'admin')
          ? 'paid'
          : 'pending';

      if (!userId || !/^[A-Za-z0-9-]+$/.test(userId)) {
        return jsonResponse({ error: 'Select a staff member.' }, 400);
      }
      if (!isValidIsoDate(workDate)) {
        return jsonResponse({ error: 'Enter a valid work date (YYYY-MM-DD).' }, 400);
      }
      if (eventName.length < 2) {
        return jsonResponse({ error: 'Enter the event or work title.' }, 400);
      }
      if (units === null) {
        return jsonResponse({ error: 'Units must be a positive number.' }, 400);
      }

      const wageAmount = wageOverride !== null ? wageOverride : Math.round(units * rate);
      if (wageAmount < 0 || wageAmount > 10000000) {
        return jsonResponse({ error: 'Enter a valid wage amount.' }, 400);
      }

      const targetUser = await env.DB.prepare(
        'SELECT id, name, phone, role FROM users WHERE id = ? LIMIT 1'
      )
        .bind(userId)
        .first();
      if (!targetUser) {
        return jsonResponse({ error: 'Selected user not found.' }, 404);
      }
      if (!canLogWorkForRole(actor.role, targetUser.role)) {
        return jsonResponse({ error: 'You cannot add work logs for this role.' }, 403);
      }

      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const paidAt = requestedStatus === 'paid' ? nowIso : null;
      const eventId =
        typeof parsed.data.eventId === 'string' && /^[A-Za-z0-9-]+$/.test(parsed.data.eventId.trim())
          ? parsed.data.eventId.trim()
          : null;

      await env.DB.prepare(
        `INSERT INTO work_logs (
           id, event_id, user_id, work_date, event_name, work_type, unit_type, units, rate,
           wage_amount, status, paid_at, payment_note, notes, created_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          eventId,
          targetUser.id,
          workDate,
          eventName,
          workType || null,
          unitType,
          units,
          rate,
          wageAmount,
          requestedStatus,
          paidAt,
          paymentNote || null,
          notes || null,
          actor.id,
          nowIso,
          nowIso
        )
        .run();

      console.log(
        JSON.stringify({ event: 'work_log_created', actorId: actor.id, logId: id, userId: targetUser.id })
      );

      return jsonResponse(
        {
          log: toPublicLog({
            id,
            event_id: eventId,
            user_id: targetUser.id,
            user_name: targetUser.name,
            user_phone: targetUser.phone,
            user_role: targetUser.role,
            work_date: workDate,
            event_name: eventName,
            work_type: workType,
            unit_type: unitType,
            units,
            rate,
            wage_amount: wageAmount,
            status: requestedStatus,
            paid_at: paidAt,
            payment_note: paymentNote,
            notes,
            created_by: actor.id,
            created_at: nowIso,
            updated_at: nowIso,
          }),
        },
        201
      );
    }

    // Match /api/work-logs/:id
    const idMatch = pathname.match(/^\/api\/work-logs\/([A-Za-z0-9-]+)$/);
    if (!idMatch) return jsonResponse({ error: 'Not found.' }, 404);
    const logId = idMatch[1];

    const existing = await env.DB.prepare(
      `SELECT w.*, u.name AS user_name, u.phone AS user_phone, u.role AS user_role
         FROM work_logs w
         JOIN users u ON u.id = w.user_id
        WHERE w.id = ?
        LIMIT 1`
    )
      .bind(logId)
      .first();

    if (!existing) {
      return jsonResponse({ error: 'Work log entry not found.' }, 404);
    }
    if (!canLogWorkForRole(actor.role, existing.user_role)) {
      return jsonResponse({ error: 'You do not have permission to modify this work log.' }, 403);
    }

    // PATCH /api/work-logs/:id
    if (method === 'PATCH') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const nextDate =
        parsed.data.workDate !== undefined ? String(parsed.data.workDate).trim() : existing.work_date;
      const nextEventName =
        parsed.data.eventName !== undefined ? sanitizeName(parsed.data.eventName) : existing.event_name;
      const nextWorkType =
        parsed.data.workType !== undefined
          ? sanitizeShortText(parsed.data.workType, 40)
          : existing.work_type || '';
      const nextUnitType =
        parsed.data.unitType !== undefined && VALID_UNIT_TYPES.has(parsed.data.unitType)
          ? parsed.data.unitType
          : existing.unit_type;
      const nextUnits =
        parsed.data.units !== undefined ? parsePositiveUnits(parsed.data.units) : Number(existing.units);
      const nextRate =
        parsed.data.rate !== undefined ? parseNonNegInt(parsed.data.rate) ?? 0 : Number(existing.rate);

      let nextWageAmount =
        parsed.data.wageAmount !== undefined
          ? parseNonNegInt(parsed.data.wageAmount)
          : Number(existing.wage_amount);

      if (parsed.data.wageAmount === undefined && (parsed.data.units !== undefined || parsed.data.rate !== undefined) && nextUnits !== null) {
        nextWageAmount = Math.round(nextUnits * nextRate);
      }

      const nextNotes =
        parsed.data.notes !== undefined
          ? sanitizeShortText(parsed.data.notes, 200)
          : existing.notes || '';
      const nextPaymentNote =
        parsed.data.paymentNote !== undefined
          ? sanitizeShortText(parsed.data.paymentNote, 100)
          : existing.payment_note || '';

      let nextStatus = existing.status;
      let nextPaidAt = existing.paid_at;
      if (parsed.data.status !== undefined) {
        if (actor.role !== 'owner' && actor.role !== 'admin') {
          return jsonResponse({ error: 'Only Owner or Admin can change wage payment status.' }, 403);
        }
        if (!VALID_STATUSES.has(parsed.data.status)) {
          return jsonResponse({ error: 'Invalid status. Use pending or paid.' }, 400);
        }
        nextStatus = parsed.data.status;
        nextPaidAt = nextStatus === 'paid' ? (existing.paid_at || new Date().toISOString()) : null;
      }

      if (!isValidIsoDate(nextDate)) {
        return jsonResponse({ error: 'Enter a valid work date (YYYY-MM-DD).' }, 400);
      }
      if (nextEventName.length < 2) {
        return jsonResponse({ error: 'Enter the event or work title.' }, 400);
      }
      if (nextUnits === null) {
        return jsonResponse({ error: 'Units must be a positive number.' }, 400);
      }
      if (nextWageAmount === null) {
        return jsonResponse({ error: 'Enter a valid wage amount.' }, 400);
      }

      const nowIso = new Date().toISOString();
      await env.DB.prepare(
        `UPDATE work_logs
            SET work_date = ?, event_name = ?, work_type = ?, unit_type = ?, units = ?, rate = ?,
                wage_amount = ?, status = ?, paid_at = ?, payment_note = ?, notes = ?, updated_at = ?
          WHERE id = ?`
      )
        .bind(
          nextDate,
          nextEventName,
          nextWorkType || null,
          nextUnitType,
          nextUnits,
          nextRate,
          nextWageAmount,
          nextStatus,
          nextPaidAt,
          nextPaymentNote || null,
          nextNotes || null,
          nowIso,
          logId
        )
        .run();

      return jsonResponse({
        log: toPublicLog({
          ...existing,
          work_date: nextDate,
          event_name: nextEventName,
          work_type: nextWorkType,
          unit_type: nextUnitType,
          units: nextUnits,
          rate: nextRate,
          wage_amount: nextWageAmount,
          status: nextStatus,
          paid_at: nextPaidAt,
          payment_note: nextPaymentNote,
          notes: nextNotes,
          updated_at: nowIso,
        }),
      });
    }

    // DELETE /api/work-logs/:id (Owner & Admin only)
    if (method === 'DELETE') {
      if (actor.role !== 'owner' && actor.role !== 'admin') {
        return jsonResponse({ error: 'Only Owner or Admin can delete work log entries.' }, 403);
      }
      await env.DB.prepare('DELETE FROM work_logs WHERE id = ?').bind(logId).run();
      console.log(JSON.stringify({ event: 'work_log_deleted', actorId: actor.id, logId }));
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    return handleDbError(err, pathname);
  }
}
