/*
 * mohandis server-side AI generation — auth + multi-provider fallback chain.
 * Contract: POST /api/generate {code, model?, parts[]}
 *   → {ok:true, text, model, provider, fellBack?:true}
 *   → {ok:false, error:'unauthorized'|'revoked'|'all_revoked'|'invalid_input'|'not_configured'|'rate_limited'|'quota'|'busy'|'model_unavailable'}
 *
 * Provider order: PROVIDER_ORDER env (comma-separated) overrides the default
 * ['gemini','groq','openrouter'] — Google AI Studio first, because its two Flash
 * Lite models carry the real free capacity (about 500 requests a day each per
 * project, measured 16 Dec 2026) and they served every request in the capacity
 * test without stopping. Groq is a small middle station, not a main one: its
 * real limit is 100 requests a day per model and one key is shared with
 * مهندس الألعاب. OpenRouter is the last resort (50 requests a day for the whole
 * account, and its gemma models are down at the provider). A provider without
 * its API key env is skipped; if none are configured → not_configured.
 * Text vs photo lessons: parts with inlineData route to each provider's
 * vision models (*_VISION_MODELS envs), everything else to its text models
 * (GEMINI_MODELS / GROQ_MODELS / OPENROUTER_MODELS, comma-separated).
 * A provider that fails twice in a row is skipped for BREAKER_MS (per warm
 * instance) so a congested provider costs one fast attempt, not a long hang.
 */
const DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'];
const quota = require('./_quota');
const PER_ATTEMPT_MS = 20000;
const DEADLINE_MS = 45000; // stop starting new attempts before Vercel's 60s cap
const BREAKER_MS = 60000;
const BREAKER_TRIP = 2;

const PROVIDERS = {
  groq: {
    kind: 'openai', base: 'https://api.groq.com/openai/v1',
    keyEnv: 'GROQ_API_KEY', textEnv: 'GROQ_MODELS', textDefault: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
    visionEnv: 'GROQ_VISION_MODELS', visionDefault: ['qwen/qwen3.8-27b'],
  },
  gemini: { kind: 'gemini', keyEnv: null, textEnv: 'GEMINI_MODELS', textDefault: DEFAULT_MODELS, visionEnv: null, visionDefault: null },
  openrouter: {
    kind: 'openai', base: 'https://openrouter.ai/api/v1',
    /* gemma-4-31b / gemma-4-26b removed 16 Dec 2026: the provider itself refuses them
       (upstream 429) and they never served a request. Only the model that works is left. */
    keyEnv: 'OPENROUTER_API_KEY', textEnv: 'OPENROUTER_MODELS', textDefault: ['nvidia/nemotron-3-ultra-550b-a55b:free'],
    visionEnv: 'OPENROUTER_VISION_MODELS', visionDefault: ['nvidia/nemotron-3.5-super-vl:free'],
  },
};
const DEFAULT_ORDER = ['gemini', 'groq', 'openrouter'];

/* مفتّاح القاطع لكل مزود (ذاكرة النسخة الدافئة فقط): فشلان متتاليان = تخطٍّ لدقيقة */
const breaker = {};

function envList(name) {
  return (process.env[name] || '').split(',').map(s => s.trim()).filter(Boolean);
}

function order() {
  const env = envList('PROVIDER_ORDER').filter(p => PROVIDERS[p]);
  return env.length ? env : DEFAULT_ORDER;
}

function models() {
  const env = envList('GEMINI_MODELS');
  return env.length ? env : DEFAULT_MODELS;
}

function providerChain(hasImage, geminiKey) {
  const chain = [];
  for (const id of order()) {
    const def = PROVIDERS[id];
    /* Gemini: مفتاح أساسي ثم ثانوي (من الإعدادات فقط). غيره: مفتاح واحد */
    const keys = def.kind === 'gemini' ? [].concat(geminiKey || []).map(k => String(k || '').trim()).filter(Boolean) : [process.env[def.keyEnv] || ''].filter(Boolean);
    if (!keys.length) continue;
    const key = keys[0];
    let list;
    if (def.kind === 'gemini') list = models();
    else {
      const env = envList(hasImage ? def.visionEnv : def.textEnv);
      list = env.length ? env : (hasImage ? def.visionDefault : def.textDefault);
    }
    if (list.length) chain.push({ id, def, key, keys, models: list });
  }
  return chain;
}

function breakerOpen(id) {
  const b = breaker[id];
  return !!(b && b.skipUntil && b.skipUntil > Date.now());
}
function breakerFail(id) {
  const b = breaker[id] || (breaker[id] = { count: 0, skipUntil: 0 });
  b.count += 1;
  if (b.count >= BREAKER_TRIP) { b.skipUntil = Date.now() + BREAKER_MS; b.count = 0; }
}
function breakerOk(id) {
  if (breaker[id]) { breaker[id].count = 0; breaker[id].skipUntil = 0; }
}

function label(id) {
  return id.replace(/^gemini-/, 'Gemini ').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function modelsResponse() {
  const m = models();
  return { ok: true, models: m.map(id => ({ id, label: label(id) })), default: m[0] };
}

/* سبب مقروء للسجل + جهة الفشل: أخطاء HTTP من المزود، والمهلة/الاستجابة الفارغة من جهتنا */
function failInfo(status, err) {
  if (err && err.name === 'AbortError') return { code: 'busy', side: 'جهتنا', why: 'مهلة الطلب' };
  if (status === 429) return { code: 'rate_limited', side: 'المزود', why: 'حد المعدل (429)' };
  if (status === 403) return { code: 'quota', side: 'المزود', why: 'رفض المفتاح أو الحصة (403)' };
  if (status === 401 || typeof status === 'string') return { code: 'auth', side: 'جهتنا', why: 'رفض المزود الطلب — تحقق من مفتاح API أو الإعدادات' };
  if (status === 500 || status === 502 || status === 503) return { code: 'busy', side: 'المزود', why: 'ازدحام الخادم (' + status + ')' };
  if (status === 404 || status === 400) return { code: 'model_unavailable', side: 'المزود', why: 'النموذج غير متاح (' + status + ')' };
  return { code: 'model_unavailable', side: 'جهتنا', why: 'استجابة فارغة أو غير صالحة' };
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
    if (!r.ok) {
      /* جسم الخطأ يقول هل السبب حصة يومية (PerDay) أم حد معدل لحظي */
      let body = '';
      try { body = String(await r.text()); } catch (e2) { body = ''; }
      const e = new Error('http_' + r.status); e.status = r.status; e.perDay = /PerDay/i.test(body); throw e;
    }
    const j = await r.json();
    const text = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    const out = text.map(p => p.text || '').join('');
    if (!out.trim()) { const e = new Error('empty'); e.status = 0; throw e; }
    return out;
  } finally { clearTimeout(t); }
}

async function callOpenAI(fetchImpl, base, key, model, parts) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), PER_ATTEMPT_MS);
  try {
    const content = parts.map(p => p.text
      ? { type: 'text', text: p.text }
      : { type: 'image_url', image_url: { url: 'data:' + p.inlineData.mimeType + ';base64,' + p.inlineData.data } });
    const r = await fetchImpl(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({ model, messages: [{ role: 'user', content }], temperature: 0.75, max_completion_tokens: 8192 }),
      signal: ctrl.signal,
    });
    if (!r.ok) { const e = new Error('http_' + r.status); e.status = r.status; throw e; }
    const j = await r.json();
    const out = ((((j.choices || [])[0] || {}).message) || {}).content || '';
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

async function handle(store, fetchImpl, geminiKey, d, resolveAuth) {
  const auth = await (resolveAuth || codeAuth)(store, d);
  if (auth.ok === false) return auth;
  const name = auth.name;
  if (!Array.isArray(d.parts) || !d.parts.length) return { ok: false, error: 'invalid_input' };

  const hasImage = d.parts.some(p => p && p.inlineData && p.inlineData.data);
  const chain = providerChain(hasImage, geminiKey);
  if (!chain.length) return { ok: false, error: 'not_configured' };

  /* تفضيل المعلم لنموذج Gemini معيّن يتقدم داخل سلسلة Gemini فقط */
  for (const p of chain) {
    if (p.def.kind === 'gemini' && d.model && p.models.includes(d.model)) {
      p.models = [d.model, ...p.models.filter(m => m !== d.model)];
    }
  }

  /* النماذج المنتهية اليوم تبقى في السلسلة لكن في آخرها: لا نمنع المعلم من خطة أبداً */
  try {
    const gem = chain.find(p => p.def.kind === 'gemini');
    const projects = gem && gem.keys ? gem.keys.length : 1;
    const snap = await quota.snapshot(store, models(), projects);
    const spent = quota.exhaustedSet(snap);
    if (spent.size) {
      for (const p of chain) {
        if (p.def.kind !== 'gemini') continue;
        const free = p.models.filter(m => !spent.has(m));
        const used = p.models.filter(m => spent.has(m));
        if (free.length) p.models = [...free, ...used];
      }
    }
  } catch (e) { /* تعذّر قراءة الحصة: نكمل بالسلسلة كما هي */ }

  const t0 = Date.now();
  const counts = {};
  let served = null;
  let attempts = 0;
  /* القاطع يعيد الترتيب فقط ولا يحجب الكل: إن كان كل المزودين متعثرين نحاولهم جميعاً */
  const active = chain.filter(p => !breakerOpen(p.id));
  const loopChain = active.length ? active : chain;
  for (const p of chain) {
    if (!active.includes(p)) {
      try { await store.addLog(name, '', 'تخطي مزود مؤقتاً — ' + p.id + ' — قاطع الفشل (فشلان متتاليان آخر دقيقة)'); } catch (e) { /* تجاهل */ }
    }
  }
  for (const p of loopChain) {
    for (const m of p.models) {
      if (Date.now() - t0 > DEADLINE_MS) break;
      const a0 = Date.now();
      /* المفاتيح بالترتيب: الأساسي أولاً، وعند حد المعدل أو الحصة أو الازدحام ننتقل للثانوي لنفس النموذج */
      const keyList = p.keys && p.keys.length ? p.keys : [p.key];
      let keyFailedOnce = false;
      for (let ki = 0; ki < keyList.length; ki++) {
        const kTag = keyList.length > 1 ? ' [مفتاح ' + (ki + 1) + '/' + keyList.length + ']' : '';
        const a1 = Date.now();
        try {
          const text = p.def.kind === 'gemini'
            ? await callGemini(fetchImpl, keyList[ki], m, d.parts)
            : await callOpenAI(fetchImpl, p.def.base, keyList[ki], m, d.parts);
          breakerOk(p.id);
          await quota.recordSuccess(store, m);
          const note = 'توليد خطة بالذكاء الاصطناعي — ' + p.id + ':' + m + kTag + ' — ' + (Date.now() - a1) + 'ms'
            + (attempts ? ' — نجح بعد ' + attempts + ' محاولة فاشلة (تحويل تلقائي)' : '');
          await store.addLog(name, '', note);
          served = { ok: true, text, model: m, provider: p.id };
          if (d.model && m !== d.model) served.fellBack = true;
          if (ki > 0) served.usedSecondKey = true;
          return served;
        } catch (e) {
          attempts++;
          const fi = failInfo(e.status, e);
          counts[fi.code] = (counts[fi.code] || 0) + 1;
          try {
            await store.addLog(name, '', 'فشلت محاولة توليد — ' + p.id + ':' + m + kTag + ' — ' + fi.why + ' — ' + (Date.now() - a1) + 'ms — جهة الفشل: ' + fi.side);
          } catch (e2) { /* فشل السجل لا يوقف السلسلة */ }
          if (e.perDay) await quota.markExhausted(store, m);
          keyFailedOnce = true;
          /* أي فشل نجرّب معه المفتاح التالي (مفتاح غير صالح يعطي 400 أيضاً) */
        }
      }
      if (keyFailedOnce) breakerFail(p.id);
    }
  }
  /* نظهر للمعلم السبب الأكثر تكراراً، وعند التعادل نقدّم الأدق وصفاً: حد الحصة ثم رفض المفتاح ثم الازدحام */
  const finalErr = ['rate_limited', 'quota', 'busy', 'model_unavailable']
    .reduce((best, k) => ((counts[k] || 0) > (counts[best] || 0) ? k : best), 'model_unavailable');
  try { await store.addLog(name, '', 'تعذر توليد الخطة — السبب: ' + finalErr); } catch (e) { /* فشل السجل لا يغيّر الرد */ }
  return { ok: false, error: finalErr };
}

function _resetBreakerForTests() { for (const k of Object.keys(breaker)) delete breaker[k]; }

module.exports = { handle, modelsResponse, models, _resetBreakerForTests };
