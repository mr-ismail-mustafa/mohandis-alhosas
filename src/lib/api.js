// Backend wiring: POST /api/auth (accounts), POST /api/generate, GET /api/models, GET /api/health.
// Actions: enter, init, add, revoke, activate, revokeAll, enableAll, list, logs, health (GET /api/health).
export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
const post = async (path, body, timeoutMs = 9000) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${API_BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    return await r.json();
  } finally { clearTimeout(t); }
};
// All account operations: POST /api/auth {action, ...}
export const auth = (body) => post('/api/auth', body);
export const health = () => fetch(`${API_BASE}/api/health`).then((r) => r.json());

// ---- Server-side generation (assumed contract, adjust here only if the backend differs) ----
// GET  /api/models   -> {ok, models:[{id,label?}|string], default?}
// POST /api/generate {token, model?, parts:[{text}|{inlineData:{mimeType,data}}]} -> {ok, text, model} | {ok:false, error}
//   (provider / fellBack / usedSecondKey تخص المسؤول وحده؛ الخادم يحذفها من رد المعلم)
/* قائمة النماذج للمسؤول وحده: الخادم يردّ 401 بلا رمز مسؤول صالح */
export const getModels = (token) => fetch(`${API_BASE}/api/models` + (token ? `?token=${encodeURIComponent(token)}` : '')).then((r) => r.json());
export async function generateRemote({ token, model, parts }) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 60000);
  try {
    const r = await fetch(`${API_BASE}/api/generate`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      /* لا نرسل نموذجاً إن لم يكن هناك اختيار (المعلم): الخادم يأخذ ترتيبه الافتراضي */
      body: JSON.stringify(model ? { token, model, parts } : { token, parts }), signal: ctrl.signal,
    });
    return await r.json();
  } finally { clearTimeout(t); }
}

// Slides (login-protected, no public file URLs): POST /api/slide {token, deck, n} -> image/jpeg
export async function fetchSlide({ token, deck, n, signal }) {
  const r = await fetch(`${API_BASE}/api/slide`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, deck, n }), signal });
  if (r.status === 401) { const e = new Error('unauthorized'); e.code = 'unauthorized'; throw e; }
  if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) { const e = new Error('failed'); e.code = 'failed'; throw e; }
  return r.blob();
}

// Downloads (server enforces the admin grant: 403 without it). Chunked to stay under the serverless response limit.
export async function downloadDeckFile({ token, deck, kind, onProgress }) {
  const call = (body) => fetch(`${API_BASE}/api/download`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, deck, kind, ...body }) });
  const r = await call({});
  if (r.status === 403) { const e = new Error('forbidden'); e.code = 'forbidden'; throw e; }
  if (r.status === 401) { const e = new Error('unauthorized'); e.code = 'unauthorized'; throw e; }
  const info = await r.json().catch(() => ({}));
  if (!r.ok || !info.ok) { const e = new Error('failed'); e.code = 'failed'; throw e; }
  const parts = [];
  for (let p = 0; p < info.parts; p++) {
    const c = await call({ part: p });
    if (c.status === 403) { const e = new Error('forbidden'); e.code = 'forbidden'; throw e; }
    if (!c.ok) { const e = new Error('failed'); e.code = 'failed'; throw e; }
    parts.push(await c.arrayBuffer());
    if (onProgress) onProgress((p + 1) / info.parts);
  }
  return { blob: new Blob(parts), name: info.name };
}

// ---- سجل الأحداث والتقارير (٢٥ ديسمبر ٢٠٢٦) ----
// تسجيل فعل مهم: بلا انتظار وبلا إفشال للفعل نفسه لو الشبكة سقطت.
export function logEvent(token, type, meta) {
  if (!token || !type) return;
  try {
    post('/api/auth', { action: 'event', token, type, meta: meta || {} }, 6000).catch(() => {});
  } catch { /* السجل لا يوقف الفعل */ }
}

// تقارير المعلمين: للمسؤول وحده، والتجميع على السيرفر.
export const reports = (body) => post('/api/reports', body, 25000);
