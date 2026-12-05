/**
 * THE WEBSITE
 * -----------
 * Pure school management system.
 * It does not know that Veritas exists.
 *
 * Provides:
 *   - Admin login / logout / session
 *   - Student CRUD (enroll, list, get, update, delete)
 *   - A plain readStudents() used by the integration layer
 *   - Static hosting of the built frontend
 *
 * The ONLY Veritas-related line in this file is the single
 * `mountVeritasRoutes(app)` call at the bottom. That is intentional:
 * one integration seam. Remove it and the school system is unchanged.
 */

import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'students.json');
const PORT = process.env.PORT || 8080;

// ── Admin credentials (hardcoded for the pilot) ────────────────────
const ADMIN_EMAIL = 'madrasa@gmail.com';
const ADMIN_PASSWORD = '123456';
// ───────────────────────────────────────────────────────────────────

// ── Storage ────────────────────────────────────────────────────────
fs.mkdirSync(DATA_DIR, { recursive: true });

export function readStudents() {
  if (!fs.existsSync(DATA_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeStudents(rows) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(rows, null, 2));
}

// ── Auto-derivation helpers ────────────────────────────────────────
function nextRegNo(rows) {
  const year = new Date().getFullYear();
  const prefix = `${year}-MS-`;
  const nums = rows
    .filter((r) => r.regNo?.startsWith(prefix))
    .map((r) => parseInt(r.regNo.slice(prefix.length), 10))
    .filter((n) => !isNaN(n));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return prefix + String(next).padStart(4, '0');
}

function currentSession(today = new Date()) {
  const y = today.getFullYear();
  const m = today.getMonth() + 1; // 1–12
  return m >= 9 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// ── Express setup ──────────────────────────────────────────────────
const app = express();
app.use(express.json());
app.use(cookieParser());

// ── Session tokens (in memory) ─────────────────────────────────────
const sessions = new Set();

function auth(req, res, next) {
  const t = req.cookies?.sid;
  if (!t || !sessions.has(t)) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// ── Auth routes ────────────────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  sessions.add(token);
  res.cookie('sid', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 864e5,
  });
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => {
  const t = req.cookies?.sid;
  if (t) sessions.delete(t);
  res.clearCookie('sid').json({ ok: true });
});

app.get('/api/me', auth, (_req, res) => res.json({ email: ADMIN_EMAIL }));

// ── Student routes ─────────────────────────────────────────────────
app.get('/api/students', auth, (_req, res) => {
  res.json(readStudents());
});

app.get('/api/students/:id', auth, (req, res) => {
  const s = readStudents().find((r) => r.id === req.params.id);
  if (!s) return res.status(404).json({ error: 'Not found' });
  res.json(s);
});

app.post('/api/students', auth, async (req, res) => {
  const { name, nin, phone, gender, className } = req.body || {};

  if (!name || !nin || !phone || !gender || !className) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  if (!/^\d{11}$/.test(nin)) {
    return res.status(400).json({ error: 'NIN must be 11 digits' });
  }
  if (!['Male', 'Female'].includes(gender)) {
    return res.status(400).json({ error: 'Gender must be Male or Female' });
  }

  const rows = readStudents();
  if (rows.some((r) => r.nin === nin)) {
    return res.status(400).json({ error: 'NIN already enrolled' });
  }

  const student = {
    id: crypto.randomUUID(),
    name: name.trim(),
    nin,
    phone: phone.trim(),
    gender,
    className,
    // auto-derived below
    regNo: nextRegNo(rows),
    enrolledAt: todayIso(),
    session: currentSession(),
    mode: 'Online',
  };

  rows.push(student);
  writeStudents(rows);

  // Tell the integration layer a new citizen exists.
  // This is fire-and-forget; failure here does not block enrollment.
  notifyIntegration('enrolled', student);

  res.json(student);
});

app.put('/api/students/:id', auth, async (req, res) => {
  const rows = readStudents();
  const idx = rows.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const prev = rows[idx];
  const next = {
    ...prev,
    ...req.body,
    id: prev.id,
    regNo: prev.regNo,        // regNo is immutable
    enrolledAt: prev.enrolledAt, // date is immutable
    session: prev.session,    // session is immutable
    mode: 'Online',           // mode is immutable
  };

  if (!/^\d{11}$/.test(next.nin)) {
    return res.status(400).json({ error: 'NIN must be 11 digits' });
  }
  if (!['Male', 'Female'].includes(next.gender)) {
    return res.status(400).json({ error: 'Gender must be Male or Female' });
  }
  if (rows.some((r, i) => i !== idx && r.nin === next.nin)) {
    return res.status(400).json({ error: 'NIN already enrolled' });
  }

  rows[idx] = next;
  writeStudents(rows);

  notifyIntegration('updated', next, prev);
  res.json(next);
});

app.delete('/api/students/:id', auth, (req, res) => {
  const rows = readStudents();
  const filtered = rows.filter((r) => r.id !== req.params.id);
  if (filtered.length === rows.length) {
    return res.status(404).json({ error: 'Not found' });
  }
  writeStudents(filtered);
  res.json({ ok: true });
});



// ── Boot ───────────────────────────────────────────────────────────
// ── Boot ───────────────────────────────────────────────────────────
app.listen(Number(PORT), '0.0.0.0', async () => {
  console.log(`Institution server on port ${PORT}`);
  await loadIntegration();
  
  // ── Static frontend (MUST be after Veritas routes) ────────────────
  const distDir = path.join(__dirname, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }
});

/**
 * Integration seam.
 * Deliberately lazy and isolated. The school system never awaits it.
 * If ./veritas.js is absent or fails to load, this logs and continues.
 */
async function loadIntegration() {
  try {
    const { mountVeritasRoutes, registerCitizen } = await import('./veritas.js');
    if (typeof mountVeritasRoutes === 'function') mountVeritasRoutes(app);
    globalThis.__veritasRegisterCitizen = registerCitizen;
    console.log('[integration] veritas layer attached');
  } catch (e) {
    console.log('[integration] not attached:', e.message);
  }
}

function notifyIntegration(kind, next, prev) {
  const reg = globalThis.__veritasRegisterCitizen;
  if (!reg) return;

  if (kind === 'enrolled') {
    reg(next.nin, next.phone);
    return;
  }
  if (kind === 'updated' && prev) {
    if (prev.nin !== next.nin || prev.phone !== next.phone) {
      reg(next.nin, next.phone);
    }
  }
}
