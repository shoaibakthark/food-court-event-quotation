// Food Court Authentication & Role-Based Access Control (Cloudflare D1 + Web Crypto)
// Phone number + 4-6 digit PIN auth with PBKDF2-SHA256, lockout, and HttpOnly sessions.

export const ROLES = ['owner', 'admin', 'manager', 'staff'];
export const VALID_ROLE_SET = new Set(ROLES);

export const SESSION_COOKIE_NAME = 'fc_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const PBKDF2_ITERATIONS = 100000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
const MAX_JSON_BYTES = 16 * 1024; // 16KB for auth/user endpoints
const DUMMY_SALT_HEX = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const DUMMY_HASH_HEX = '00'.repeat(32);

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const [k, v] of Object.entries(extraHeaders)) {
    headers.set(k, v);
  }
  return new Response(JSON.stringify(data), { status, headers });
}

export function normalizePhone(raw) {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  if (digits.length < 10 || digits.length > 15) {
    return '';
  }
  return digits;
}

export function isValidPin(pin) {
  return typeof pin === 'string' && /^\d{4,6}$/.test(pin);
}

export function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, 80);
}

export function canManageRole(actorRole, targetRole) {
  if (actorRole === 'owner') return VALID_ROLE_SET.has(targetRole);
  if (actorRole === 'admin') return targetRole === 'manager' || targetRole === 'staff';
  return false;
}

export function isSameOriginRequest(request) {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  const secFetchSite = request.headers.get('Sec-Fetch-Site');
  if (secFetchSite === 'cross-site') return false;

  const origin = request.headers.get('Origin');
  if (!origin) return true; // non-browser / same-origin clients omitting Origin

  try {
    const reqUrl = new URL(request.url);
    return new URL(origin).origin === reqUrl.origin;
  } catch {
    return false;
  }
}

function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBytes(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return new Uint8Array(0);
    out[i] = byte;
  }
  return out;
}

function randomHex(byteLength) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function sha256Hex(value) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

async function derivePinHashBytes(pin, saltHex, iterations = PBKDF2_ITERATIONS) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

export async function hashPin(pin) {
  const saltHex = randomHex(16);
  const hashBytes = await derivePinHashBytes(pin, saltHex, PBKDF2_ITERATIONS);
  return {
    pinHash: bytesToHex(hashBytes),
    pinSalt: saltHex,
    pinIterations: PBKDF2_ITERATIONS,
  };
}

export async function verifyPin(pin, expectedHashHex, saltHex, iterations = PBKDF2_ITERATIONS) {
  const derivedBytes = await derivePinHashBytes(pin, saltHex, iterations);
  const expectedBytes = hexToBytes(expectedHashHex);
  if (derivedBytes.length !== expectedBytes.length) return false;
  return crypto.subtle.timingSafeEqual(derivedBytes, expectedBytes);
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

function isHttpsRequest(request) {
  const url = new URL(request.url);
  if (url.protocol === 'https:') return true;
  return request.headers.get('x-forwarded-proto') === 'https';
}

function buildSessionCookie(request, token, maxAge = SESSION_TTL_SECONDS) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isHttpsRequest(request)) parts.push('Secure');
  return parts.join('; ');
}

function buildClearSessionCookie(request) {
  return buildSessionCookie(request, '', 0);
}

function toPublicUser(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    role: row.role,
    active: Boolean(row.active),
    lastLoginAt: row.last_login_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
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

async function cleanupExpiredSessions(db, nowIso) {
  try {
    await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(nowIso).run();
  } catch {
    // Non-fatal cleanup
  }
}

async function createSession(request, db, userId) {
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresIso = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 200) || null;

  await db
    .prepare(
      'INSERT INTO sessions (id, token_hash, user_id, expires_at, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .bind(crypto.randomUUID(), tokenHash, userId, expiresIso, userAgent, nowIso)
    .run();

  return buildSessionCookie(request, rawToken, SESSION_TTL_SECONDS);
}

export async function getAuthenticatedSession(request, env) {
  if (!env.DB) return null;
  const cookies = parseCookies(request.headers.get('Cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 32 || !/^[a-f0-9]+$/i.test(rawToken)) {
    return null;
  }

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.expires_at,
            u.id, u.name, u.phone, u.role, u.active, u.last_login_at, u.created_at, u.updated_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
      LIMIT 1`
  )
    .bind(tokenHash)
    .first();

  if (!row) return { staleCookie: true, user: null, sessionId: null };

  if (!row.active || row.expires_at <= nowIso) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(row.session_id).run();
    return { staleCookie: true, user: null, sessionId: null };
  }

  return { staleCookie: false, user: toPublicUser(row), sessionId: row.session_id, tokenHash };
}

function handleDbError(err, route) {
  const message = err instanceof Error ? err.message : String(err);
  if (/no such table/i.test(message)) {
    console.error(JSON.stringify({ event: 'auth_db_missing_schema', route, message }));
    return jsonResponse(
      { error: 'Auth database is not initialized yet. Apply migrations/0001_auth.sql to D1.' },
      503
    );
  }
  console.error(JSON.stringify({ event: 'auth_db_error', route, message }));
  return jsonResponse({ error: 'Authentication service error.' }, 500);
}

function formatRetryWait(ms) {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0 && secs > 0) return `${mins}m ${secs}s`;
  if (mins > 0) return `${mins} min`;
  return `${secs}s`;
}

export async function handleAuthRoutes(request, env, ctx, pathname) {
  if (!env.DB) {
    return jsonResponse(
      { error: 'D1 database binding (DB) is not configured on this Worker.' },
      503
    );
  }

  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: 'Cross-site request blocked.' }, 403);
  }

  const method = request.method.toUpperCase();

  try {
    // GET /api/auth/me
    if (pathname === '/api/auth/me' && method === 'GET') {
      const session = await getAuthenticatedSession(request, env);
      if (session?.user) {
        return jsonResponse({
          authenticated: true,
          needsSetup: false,
          user: session.user,
        });
      }

      const countRow = await env.DB.prepare('SELECT COUNT(*) AS count FROM users').first();
      const needsSetup = Number(countRow?.count || 0) === 0;
      const headers = session?.staleCookie
        ? { 'Set-Cookie': buildClearSessionCookie(request) }
        : {};

      return jsonResponse(
        {
          authenticated: false,
          needsSetup,
          user: null,
        },
        200,
        headers
      );
    }

    // POST /api/auth/setup — first-time Owner registration (atomic, only when users table is empty)
    if (pathname === '/api/auth/setup' && method === 'POST') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const name = sanitizeName(parsed.data.name);
      const phone = normalizePhone(parsed.data.phone);
      const pin = typeof parsed.data.pin === 'string' ? parsed.data.pin.trim() : '';

      if (name.length < 2) {
        return jsonResponse({ error: 'Enter the Owner name (at least 2 characters).' }, 400);
      }
      if (!phone) {
        return jsonResponse({ error: 'Enter a valid 10-digit mobile number.' }, 400);
      }
      if (!isValidPin(pin)) {
        return jsonResponse({ error: 'PIN must be 4 to 6 digits.' }, 400);
      }

      const countRow = await env.DB.prepare('SELECT COUNT(*) AS count FROM users').first();
      if (Number(countRow?.count || 0) > 0) {
        return jsonResponse(
          { error: 'Initial setup is already completed. Please sign in.' },
          403
        );
      }

      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const { pinHash, pinSalt, pinIterations } = await hashPin(pin);

      const result = await env.DB.prepare(
        `INSERT INTO users (
           id, name, phone, role, pin_hash, pin_salt, pin_iterations,
           active, failed_attempts, locked_until, last_login_at, created_by, created_at, updated_at
         )
         SELECT ?, ?, ?, 'owner', ?, ?, ?, 1, 0, NULL, ?, NULL, ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM users)`
      )
        .bind(id, name, phone, pinHash, pinSalt, pinIterations, nowIso, nowIso, nowIso)
        .run();

      if (!result.meta?.changes) {
        return jsonResponse(
          { error: 'Initial setup is already completed. Please sign in.' },
          403
        );
      }

      const cookie = await createSession(request, env.DB, id);
      ctx.waitUntil(cleanupExpiredSessions(env.DB, nowIso));

      console.log(JSON.stringify({ event: 'auth_owner_setup', userId: id, role: 'owner' }));
      return jsonResponse(
        {
          user: {
            id,
            name,
            phone,
            role: 'owner',
            active: true,
            lastLoginAt: nowIso,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        },
        201,
        { 'Set-Cookie': cookie }
      );
    }

    // POST /api/auth/login
    if (pathname === '/api/auth/login' && method === 'POST') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const phone = normalizePhone(parsed.data.phone);
      const pin = typeof parsed.data.pin === 'string' ? parsed.data.pin.trim() : '';

      if (!phone || !isValidPin(pin)) {
        return jsonResponse({ error: 'Enter a valid mobile number and 4–6 digit PIN.' }, 400);
      }

      const user = await env.DB.prepare(
        `SELECT id, name, phone, role, pin_hash, pin_salt, pin_iterations,
                active, failed_attempts, locked_until, last_login_at, created_at, updated_at
           FROM users
          WHERE phone = ?
          LIMIT 1`
      )
        .bind(phone)
        .first();

      if (!user) {
        // Constant-ish work to deter timing-based phone enumeration
        await verifyPin(pin, DUMMY_HASH_HEX, DUMMY_SALT_HEX, PBKDF2_ITERATIONS);
        return jsonResponse({ error: 'Invalid mobile number or PIN.' }, 401);
      }

      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      const lockedUntilMs = user.locked_until ? Date.parse(user.locked_until) : 0;

      if (lockedUntilMs && lockedUntilMs > now) {
        const remainingMs = lockedUntilMs - now;
        return jsonResponse(
          {
            error: `Too many wrong PIN attempts. Try again in ${formatRetryWait(remainingMs)}.`,
            retryAfterSeconds: Math.ceil(remainingMs / 1000),
          },
          429,
          { 'Retry-After': String(Math.ceil(remainingMs / 1000)) }
        );
      }

      const valid = await verifyPin(pin, user.pin_hash, user.pin_salt, user.pin_iterations || PBKDF2_ITERATIONS);
      if (!valid) {
        const priorAttempts = lockedUntilMs && lockedUntilMs <= now ? 0 : Number(user.failed_attempts || 0);
        const nextAttempts = priorAttempts + 1;

        if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
          const lockIso = new Date(now + LOCKOUT_MS).toISOString();
          await env.DB.prepare(
            'UPDATE users SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE id = ?'
          )
            .bind(nextAttempts, lockIso, nowIso, user.id)
            .run();
          console.log(JSON.stringify({ event: 'auth_lockout', userId: user.id }));
          return jsonResponse(
            {
              error: 'Too many wrong PIN attempts. Account locked for 5 minutes.',
              retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1000),
            },
            429,
            { 'Retry-After': String(Math.ceil(LOCKOUT_MS / 1000)) }
          );
        }

        await env.DB.prepare(
          'UPDATE users SET failed_attempts = ?, locked_until = NULL, updated_at = ? WHERE id = ?'
        )
          .bind(nextAttempts, nowIso, user.id)
          .run();

        const left = MAX_FAILED_ATTEMPTS - nextAttempts;
        return jsonResponse(
          {
            error: `Invalid mobile number or PIN. (${left} attempt${left === 1 ? '' : 's'} left before lockout)`,
          },
          401
        );
      }

      // Only disclose deactivated status after PIN matches
      if (!user.active) {
        return jsonResponse(
          { error: 'This account is disabled. Please contact the Owner or Admin.' },
          403
        );
      }

      await env.DB.prepare(
        'UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?'
      )
        .bind(nowIso, nowIso, user.id)
        .run();

      const cookie = await createSession(request, env.DB, user.id);
      ctx.waitUntil(cleanupExpiredSessions(env.DB, nowIso));

      console.log(JSON.stringify({ event: 'auth_login', userId: user.id, role: user.role }));
      return jsonResponse(
        { user: toPublicUser({ ...user, last_login_at: nowIso, updated_at: nowIso }) },
        200,
        { 'Set-Cookie': cookie }
      );
    }

    // POST /api/auth/logout
    if (pathname === '/api/auth/logout' && method === 'POST') {
      const session = await getAuthenticatedSession(request, env);
      if (session?.sessionId) {
        await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.sessionId).run();
      }
      return jsonResponse(
        { ok: true },
        200,
        { 'Set-Cookie': buildClearSessionCookie(request) }
      );
    }

    // POST /api/auth/change-pin
    if (pathname === '/api/auth/change-pin' && method === 'POST') {
      const session = await getAuthenticatedSession(request, env);
      if (!session?.user) {
        return jsonResponse(
          { error: 'Please sign in to continue.' },
          401,
          session?.staleCookie ? { 'Set-Cookie': buildClearSessionCookie(request) } : {}
        );
      }

      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const currentPin = typeof parsed.data.currentPin === 'string' ? parsed.data.currentPin.trim() : '';
      const newPin = typeof parsed.data.newPin === 'string' ? parsed.data.newPin.trim() : '';

      if (!isValidPin(currentPin) || !isValidPin(newPin)) {
        return jsonResponse({ error: 'Both current and new PIN must be 4 to 6 digits.' }, 400);
      }
      if (currentPin === newPin) {
        return jsonResponse({ error: 'Choose a different new PIN.' }, 400);
      }

      const row = await env.DB.prepare(
        'SELECT id, pin_hash, pin_salt, pin_iterations FROM users WHERE id = ? LIMIT 1'
      )
        .bind(session.user.id)
        .first();
      if (!row) {
        return jsonResponse({ error: 'User not found.' }, 404);
      }

      const ok = await verifyPin(currentPin, row.pin_hash, row.pin_salt, row.pin_iterations || PBKDF2_ITERATIONS);
      if (!ok) {
        return jsonResponse({ error: 'Current PIN is incorrect.' }, 401);
      }

      const nowIso = new Date().toISOString();
      const { pinHash, pinSalt, pinIterations } = await hashPin(newPin);
      await env.DB.batch([
        env.DB.prepare(
          'UPDATE users SET pin_hash = ?, pin_salt = ?, pin_iterations = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?'
        ).bind(pinHash, pinSalt, pinIterations, nowIso, session.user.id),
        env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(session.user.id),
      ]);

      const cookie = await createSession(request, env.DB, session.user.id);
      console.log(JSON.stringify({ event: 'auth_pin_changed', userId: session.user.id }));
      return jsonResponse({ ok: true }, 200, { 'Set-Cookie': cookie });
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  } catch (err) {
    return handleDbError(err, pathname);
  }
}

export async function handleUsersRoutes(request, env, pathname) {
  if (!env.DB) {
    return jsonResponse(
      { error: 'D1 database binding (DB) is not configured on this Worker.' },
      503
    );
  }

  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: 'Cross-site request blocked.' }, 403);
  }

  try {
    const session = await getAuthenticatedSession(request, env);
    if (!session?.user) {
      return jsonResponse(
        { error: 'Please sign in to continue.' },
        401,
        session?.staleCookie ? { 'Set-Cookie': buildClearSessionCookie(request) } : {}
      );
    }

    const actor = session.user;
    if (actor.role !== 'owner' && actor.role !== 'admin') {
      return jsonResponse({ error: 'Only Owner or Admin can manage team accounts.' }, 403);
    }

    const method = request.method.toUpperCase();

    // GET /api/users (Admin only sees Manager & Staff; Owner sees all 4 roles)
    if (pathname === '/api/users' && method === 'GET') {
      const whereClause =
        actor.role === 'admin' ? "WHERE role IN ('manager', 'staff')" : '';
      const { results } = await env.DB.prepare(
        `SELECT id, name, phone, role, active, last_login_at, created_at, updated_at
           FROM users
           ${whereClause}
          ORDER BY
            CASE role
              WHEN 'owner' THEN 1
              WHEN 'admin' THEN 2
              WHEN 'manager' THEN 3
              ELSE 4
            END,
            active DESC,
            LOWER(name) ASC`
      ).all();

      return jsonResponse({ users: (results || []).map(toPublicUser) });
    }

    // POST /api/users
    if (pathname === '/api/users' && method === 'POST') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const name = sanitizeName(parsed.data.name);
      const phone = normalizePhone(parsed.data.phone);
      const role = typeof parsed.data.role === 'string' ? parsed.data.role.trim().toLowerCase() : '';
      const pin = typeof parsed.data.pin === 'string' ? parsed.data.pin.trim() : '';

      if (name.length < 2) {
        return jsonResponse({ error: 'Enter a name (at least 2 characters).' }, 400);
      }
      if (!phone) {
        return jsonResponse({ error: 'Enter a valid 10-digit mobile number.' }, 400);
      }
      if (!VALID_ROLE_SET.has(role)) {
        return jsonResponse({ error: 'Invalid role. Use owner, admin, manager, or staff.' }, 400);
      }
      if (!canManageRole(actor.role, role)) {
        return jsonResponse(
          { error: 'Admins can only create Manager or Staff accounts.' },
          403
        );
      }
      if (!isValidPin(pin)) {
        return jsonResponse({ error: 'PIN must be 4 to 6 digits.' }, 400);
      }

      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const { pinHash, pinSalt, pinIterations } = await hashPin(pin);

      try {
        await env.DB.prepare(
          `INSERT INTO users (
             id, name, phone, role, pin_hash, pin_salt, pin_iterations,
             active, failed_attempts, locked_until, last_login_at, created_by, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, NULL, NULL, ?, ?, ?)`
        )
          .bind(id, name, phone, role, pinHash, pinSalt, pinIterations, actor.id, nowIso, nowIso)
          .run();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/UNIQUE constraint/i.test(msg)) {
          return jsonResponse(
            { error: 'A user with this mobile number already exists.' },
            409
          );
        }
        throw err;
      }

      console.log(
        JSON.stringify({ event: 'user_created', actorId: actor.id, targetId: id, role })
      );
      return jsonResponse(
        {
          user: {
            id,
            name,
            phone,
            role,
            active: true,
            lastLoginAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        },
        201
      );
    }

    // Match /api/users/:id
    const idMatch = pathname.match(/^\/api\/users\/([A-Za-z0-9-]+)$/);
    if (!idMatch) {
      return jsonResponse({ error: 'Not found.' }, 404);
    }
    const targetId = idMatch[1];

    const target = await env.DB.prepare(
      `SELECT id, name, phone, role, active, last_login_at, created_at, updated_at
         FROM users
        WHERE id = ?
        LIMIT 1`
    )
      .bind(targetId)
      .first();

    if (!target) {
      return jsonResponse({ error: 'User not found.' }, 404);
    }

    if (!canManageRole(actor.role, target.role)) {
      return jsonResponse(
        { error: 'You do not have permission to modify this account.' },
        403
      );
    }

    // PATCH /api/users/:id
    if (method === 'PATCH') {
      const parsed = await readSmallJson(request);
      if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

      const nextName =
        parsed.data.name !== undefined ? sanitizeName(parsed.data.name) : target.name;
      const nextPhone =
        parsed.data.phone !== undefined ? normalizePhone(parsed.data.phone) : target.phone;
      const nextRole =
        parsed.data.role !== undefined
          ? String(parsed.data.role).trim().toLowerCase()
          : target.role;
      const nextActive =
        parsed.data.active !== undefined ? (parsed.data.active ? 1 : 0) : Number(target.active);
      const hasNewPin = parsed.data.pin !== undefined && parsed.data.pin !== '';
      const nextPin = hasNewPin ? String(parsed.data.pin).trim() : '';

      if (nextName.length < 2) {
        return jsonResponse({ error: 'Enter a name (at least 2 characters).' }, 400);
      }
      if (!nextPhone) {
        return jsonResponse({ error: 'Enter a valid 10-digit mobile number.' }, 400);
      }
      if (!VALID_ROLE_SET.has(nextRole)) {
        return jsonResponse({ error: 'Invalid role.' }, 400);
      }
      if (!canManageRole(actor.role, nextRole)) {
        return jsonResponse(
          { error: 'Admins can only assign Manager or Staff roles.' },
          403
        );
      }
      if (hasNewPin && !isValidPin(nextPin)) {
        return jsonResponse({ error: 'PIN must be 4 to 6 digits.' }, 400);
      }

      const nowIso = new Date().toISOString();
      let pinClause = '';
      const params = [nextName, nextPhone, nextRole, nextActive];

      if (hasNewPin) {
        const { pinHash, pinSalt, pinIterations } = await hashPin(nextPin);
        pinClause =
          ', pin_hash = ?, pin_salt = ?, pin_iterations = ?, failed_attempts = 0, locked_until = NULL';
        params.push(pinHash, pinSalt, pinIterations);
      }

      params.push(nowIso, target.id, nextRole, nextActive, target.id);

      let updateResult;
      try {
        updateResult = await env.DB.prepare(
          `UPDATE users
              SET name = ?, phone = ?, role = ?, active = ?${pinClause}, updated_at = ?
            WHERE id = ?
              AND (
                role != 'owner'
                OR active != 1
                OR (? = 'owner' AND ? = 1)
                OR (SELECT COUNT(*) FROM users WHERE role = 'owner' AND active = 1 AND id != ?) >= 1
              )`
        )
          .bind(...params)
          .run();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/UNIQUE constraint/i.test(msg)) {
          return jsonResponse(
            { error: 'Another user already uses this mobile number.' },
            409
          );
        }
        throw err;
      }

      if (!updateResult.meta?.changes) {
        return jsonResponse(
          { error: 'Cannot disable or demote the last active Owner account.' },
          400
        );
      }

      // Immediately revoke sessions if deactivated, role changed, or PIN reset
      const shouldRevokeSessions =
        !nextActive || hasNewPin || nextRole !== target.role;
      let extraHeaders = {};
      if (shouldRevokeSessions) {
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id).run();
        if (target.id === actor.id && nextActive && hasNewPin) {
          // Keep current actor signed in after resetting their own PIN from Team panel
          const refreshedCookie = await createSession(request, env.DB, actor.id);
          extraHeaders = { 'Set-Cookie': refreshedCookie };
        } else if (target.id === actor.id && !nextActive) {
          extraHeaders = { 'Set-Cookie': buildClearSessionCookie(request) };
        }
      }

      console.log(
        JSON.stringify({
          event: 'user_updated',
          actorId: actor.id,
          targetId: target.id,
          role: nextRole,
          active: Boolean(nextActive),
          pinReset: hasNewPin,
        })
      );

      return jsonResponse(
        {
          user: {
            id: target.id,
            name: nextName,
            phone: nextPhone,
            role: nextRole,
            active: Boolean(nextActive),
            lastLoginAt: target.last_login_at || null,
            createdAt: target.created_at,
            updatedAt: nowIso,
          },
        },
        200,
        extraHeaders
      );
    }

    // DELETE /api/users/:id
    if (method === 'DELETE') {
      if (target.id === actor.id) {
        return jsonResponse({ error: 'You cannot delete your own account.' }, 400);
      }

      const deleteResult = await env.DB.prepare(
        `DELETE FROM users
          WHERE id = ?
            AND (
              role != 'owner'
              OR active != 1
              OR (SELECT COUNT(*) FROM users WHERE role = 'owner' AND active = 1 AND id != ?) >= 1
            )`
      )
        .bind(target.id, target.id)
        .run();

      if (!deleteResult.meta?.changes) {
        return jsonResponse(
          { error: 'Cannot delete the last active Owner account.' },
          400
        );
      }

      await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id).run();

      console.log(
        JSON.stringify({ event: 'user_deleted', actorId: actor.id, targetId: target.id })
      );
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    return handleDbError(err, pathname);
  }
}
