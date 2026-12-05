// Single place where the backend is wired. Contract: POST {BASE}/api/access  body {action, ...}  -> JSON {ok, ...}
// Actions: enter, init, add, revoke, activate, revokeAll, enableAll, list, logs, health (GET /api/health).
export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
export const API_URL = `${API_BASE}/api/access`;

export async function api(body, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}
export const health = () => fetch(`${API_BASE}/api/health`).then((r) => r.json());

// ---- Server-side generation (assumed contract, adjust here only if the backend differs) ----
// GET  /api/models   -> {ok, models:[{id,label?}|string], default?}
// POST /api/generate {code, model, parts:[{text}|{inlineData:{mimeType,data}}]} -> {ok, text, model, fellBack?} | {ok:false, error}
export const getModels = () => fetch(`${API_BASE}/api/models`).then((r) => r.json());
export async function generateRemote({ code, model, parts }) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 60000);
  try {
    const r = await fetch(`${API_BASE}/api/generate`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, model, parts }), signal: ctrl.signal,
    });
    return await r.json();
  } finally { clearTimeout(t); }
}
