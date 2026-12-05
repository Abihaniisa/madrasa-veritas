/**
 * INTEGRATION LAYER
 * -----------------
 * This is the ONLY file in the project that knows Veritas exists.
 *
 * The school management system (server.js) never imports anything
 * from here. This file imports from server.js, not the other way around.
 * Delete this file and remove the one require() line from server.js,
 * and the whole school system keeps working exactly as before.
 *
 * Responsibilities:
 *   1. Push a citizen pointer to Veritas when a student is enrolled
 *      (or when their NIN or phone changes).
 *   2. Register our fetch URL with Veritas once, at boot.
 *   3. Expose GET /veritas/fetch?nin=... so Veritas can pull the
 *      citizen's current admission letter from this school.
 */

import { readStudents } from './server.js';

// ── Configuration ──────────────────────────────────────────────────
const VERITAS_API_URL = 'https://veritas-backend-production-aa12.up.railway.app';
const VERITAS_API_KEY = process.env.VERITAS_API_KEY || '';
const VERITAS_FETCH_URL = 'https://madrasa-veritas-production.up.railway.app/veritas/fetch';
const REQUEST_TIMEOUT_MS = 8000;
// ───────────────────────────────────────────────────────────────────

async function callVeritas(path, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${VERITAS_API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: VERITAS_API_KEY, ...body }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      console.warn(`[veritas] ${path} failed: ${res.status}`);
      return { ok: false };
    }
    return { ok: true, data: await res.json().catch(() => ({})) };
  } catch (e) {
    console.warn(`[veritas] ${path} error: ${e.message}`);
    return { ok: false };
  } finally {
    clearTimeout(t);
  }
}

/**
 * Register a citizen pointer with Veritas.
 * Called after enrollment and after any NIN/phone change.
 * Fire-and-forget safe: it never throws.
 */
export async function registerCitizen(nin, phone) {
  const r = await callVeritas('/api/register', { nin, phone });
  if (r.ok) console.log(`[veritas] registered pointer for NIN ${nin.slice(0, 3)}***`);
}

/**
 * Register our fetch URL with Veritas once at boot. Idempotent.
 */
export async function registerFetchUrl() {
  const r = await callVeritas('/api/set-fetch-url', { url: VERITAS_FETCH_URL });
  if (r.ok) console.log('[veritas] fetch URL registered');
}

/**
 * Shape a school student record into the credential format
 * Veritas expects from GET /veritas/fetch.
 */
function toCredential(student) {
  return {
    title: 'Admission Letter',
    name: student.name,
    fields: [
      { label: 'Admission No.', value: student.regNo },
      { label: 'Class', value: student.className },
      { label: 'Gender', value: student.gender },
      { label: 'Mode', value: student.mode },
      { label: 'Session', value: student.session },
      { label: 'Admission Date', value: student.enrolledAt },
    ],
    issued_at: student.enrolledAt,
  };
}

/**
 * Mount the /veritas/* routes onto the given Express app.
 * This is the only place where we attach Veritas behaviour.
 */
export function mountVeritasRoutes(app) {
  app.get('/veritas/fetch', (req, res) => {
    const nin = String(req.query.nin || '');
    const student = readStudents().find((s) => s.nin === nin);
    if (!student) return res.json({ credentials: [] });
    res.json({ credentials: [toCredential(student)] });
  });

  registerFetchUrl();
}
