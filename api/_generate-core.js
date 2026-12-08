/*
 * mohandis server-side Gemini generation — auth + model fallback chain.
 * Contract: POST /api/generate {code, model?, parts[]}
 *   → {ok:true, text, model, fellBack?:true}
 *   → {ok:false, error:'unauthorized'|'revoked'|'all_revoked'|'invalid_input'|'not_configured'|'rate_limited'|'quota'|'busy'|'model_unavailable'}
 * The model chain defaults below are adjusted from the AI Studio free-tier report; GEMINI_MODELS (comma-separated) overrides without a redeploy.
 */
const DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'];
const PER_ATTEMPT_MS = 20000;
const DEADLINE_MS = 45000; // stop starting new attempts before Vercel's 60s cap

function models() {
  const env = (process.env.GEMINI_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
  return env.length ? env : DEFAULT_MODELS;
}

function label(id) {
  return id.replace(/^gemini-/, 'Gemini ').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function modelsResponse() {
  const m = models();
  return { ok: true, models: m.map(id => ({ id, label: label(id) })), default: m[0] };
}

function classify(status, err) {
  if (status === 429) return 'rate_limited';
  if (status === 403) return 'quota';
  if (status === 404 || status === 400) return 'model_unavailable';
  /* ضغط Google المؤقت (503/502/500) أو تعليق الطلب حتى انتهاء المهلة: الخدمة مزدحمة، وليست حصة منتهية */
  if (status === 500 || status === 502 || status === 503) return 'busy';
  if (err && err.name === 'AbortError') return 'busy';
  return 'model_unavailable';
}

async function callGemini(fetchImpl, key, model, parts) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), PER_ATTEMPT_MS);
  try {
    const r = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.75, maxOutputTokens: 8192 } }),
      signal: ctrl.signal,
    });
    if (!r.ok) { const e = new Error('http_' + r.status); e.status = r.status; throw e; }
    const j = await r.json();
    const text = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    const out = text.map(p => p.text || '').join('');
    if (!out.trim()) { const e = new Error('empty'); e.status = 0; throw e; }
    return out;
  } finally { clearTimeout(t); }
}

async function codeAuth(store, d) {
  /* نفس منطق الدخول: الرمز يُتحقق كما في enter */
  if (!d.code) return { ok: false, error: 'unauthorized' };
  const master = await store.getConf('master');
  if (master && String(d.code) === String(master)) return { name: 'المسؤول' };
  if ((await store.getConf('allRevoked')) === 'yes') return { ok: false, error: 'all_revoked' };
  const f = await store.findCode(d.code);
  if (!f) return { ok: false, error: 'unauthorized' };
  if (f.status === 'revoked') return { ok: false, error: 'revoked', name: f.name };
  return { name: f.name };
}

async function handle(store, fetchImpl, key, d, resolveAuth) {
  const auth = await (resolveAuth || codeAuth)(store, d);
  if (auth.ok === false) return auth;
  const name = auth.name;
  if (!Array.isArray(d.parts) || !d.parts.length) return { ok: false, error: 'invalid_input' };
  if (!key) return { ok: false, error: 'not_configured' };

  const chain = models();
  const order = d.model && chain.includes(d.model) ? [d.model, ...chain.filter(m => m !== d.model)] : chain;
  const t0 = Date.now();
  const counts = {};
  for (const m of order) {
    if (Date.now() - t0 > DEADLINE_MS) break;
    try {
      const text = await callGemini(fetchImpl, key, m, d.parts);
      await store.addLog(name, '', 'توليد خطة بالذكاء الاصطناعي — ' + m);
      const res = { ok: true, text, model: m };
      if (d.model && m !== d.model) res.fellBack = true;
      return res;
    } catch (e) {
      const c = classify(e.status, e);
      counts[c] = (counts[c] || 0) + 1;
    }
  }
  /* نظهر للمعلم السبب الأكثر تكراراً، وعند التعادل نقدّم الأدق وصفاً: حد الحصة ثم رفض المفتاح ثم الازدحام */
  const finalErr = ['rate_limited', 'quota', 'busy', 'model_unavailable']
    .reduce((best, k) => ((counts[k] || 0) > (counts[best] || 0) ? k : best), 'model_unavailable');
  try { await store.addLog(name, '', 'تعذر توليد الخطة — السبب: ' + finalErr); } catch (e) { /* فشل السجل لا يغيّر الرد */ }
  return { ok: false, error: finalErr };
}

module.exports = { handle, modelsResponse, models };
