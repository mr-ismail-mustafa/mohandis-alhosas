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
