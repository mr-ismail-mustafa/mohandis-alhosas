/*
 * الحصة اليومية لكل نموذج في قائمة الاختيار.
 *
 * جوجل تحسب الحد المجاني لكل مشروع ولكل نموذج، ويُصفَّر عند منتصف ليل المحيط الهادئ
 * (الساعة ١١:٠٠ صباحاً بتوقيت الرياض). لا توجد عند جوجل نقطة نسألها عن المتبقي، فنعدّ
 * نحن ما نجح من توليدات كل نموذج في اليوم ونقارنه بالحد المعروف لكل مشروع، مضروباً في
 * عدد المشاريع الموصولة (مفاتيح التوليد). وإن ردّت جوجل خطأ «تجاوز الحصة اليومية»
 * (RESOURCE_EXHAUSTED ... PerDay) نعلّم النموذج منتهياً لبقية اليوم مهما قال العدّاد،
 * لأن ردّها هو الحقيقة.
 *
 * الأرقام الافتراضية من قياس فعلي على حساباته (١٣ ديسمبر ٢٠٢٦): نحو ١٠٠٠ طلب يومياً
 * لكل مشروع على نموذجَي Lite (٥٠٠ لكل نموذج)، ونحو ٢٠ لكل نموذج آخر. تُضبط من البيئة:
 * GEMINI_DAILY_LIMITS="model=limit,model=limit" (الحد لكل مشروع لكل يوم).
 *
 * الأرقام تظهر للمسؤول وحده (models.js)، والمعلم يرى فقط أن النموذج غير متاح اليوم.
 */
const DAY_TZ = 'America/Los_Angeles';
const DEFAULT_LITE = 500;
const DEFAULT_OTHER = 20;

const DAY_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: DAY_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/* مفتاح اليوم بتوقيت جوجل (المحيط الهادئ)، وليس بتوقيت الخادم */
function dayKey(now) {
  const parts = DAY_FMT.formatToParts(now || new Date());
  const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
  return get('year') + '-' + get('month') + '-' + get('day');
}

function envLimits() {
  const out = {};
  String(process.env.GEMINI_DAILY_LIMITS || '').split(',').forEach((pair) => {
    const bits = String(pair || '').split('=');
    const k = String(bits[0] || '').trim();
    const n = Number(String(bits[1] || '').trim());
    if (k && Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
  });
  return out;
}

/* الحد اليومي لنموذج واحد في مشروع واحد */
function perModelLimit(model, env) {
  const e = env || envLimits();
  const id = String(model || '');
  if (e[id]) return e[id];
  return /lite/i.test(id) ? DEFAULT_LITE : DEFAULT_OTHER;
}

/* الحد الكلي لكل نموذج = حد المشروع × عدد المشاريع */
function limitsFor(models, projects) {
  const env = envLimits();
  const mult = Math.max(1, Number(projects) || 1);
  const out = {};
  (models || []).forEach((id) => { out[id] = perModelLimit(id, env) * mult; });
  return out;
}

async function recordSuccess(store, model, now) {
  try {
    if (!store || typeof store.bumpUsage !== 'function' || !model) return;
    await store.bumpUsage(dayKey(now), model, 1);
  } catch (e) { /* عدّاد الفشل لا يوقف التوليد */ }
}

async function markExhausted(store, model, now) {
  try {
    if (!store || typeof store.markModelExhausted !== 'function' || !model) return;
    await store.markModelExhausted(dayKey(now), model);
  } catch (e) { /* سجل الحصة لا يوقف التوليد */ }
}

/* حالة كل نموذج اليوم: المستخدم، الحد، المتبقي، ومنتهٍ أم لا */
async function snapshot(store, models, projects, now) {
  const day = dayKey(now);
  const limits = limitsFor(models, projects);
  let rows = [];
  try { rows = (store && typeof store.readUsage === 'function') ? await store.readUsage(day) : []; } catch (e) { rows = []; }
  const by = {};
  (rows || []).forEach((r) => { if (r && r.model) by[r.model] = r; });
  const out = {};
  (models || []).forEach((id) => {
    const r = by[id] || { ok: 0, exhausted: false };
    const limit = limits[id];
    const used = Math.max(0, Number(r.ok) || 0);
    out[id] = { used, limit, remaining: Math.max(0, limit - used), exhausted: !!r.exhausted || used >= limit };
  });
  return out;
}

/* شكل الرد: الأرقام للمسؤول وحده، والمعلم يعرف فقط أن النموذج غير متاح */
function shape(models, snap, isAdmin) {
  return (models || []).map((m) => {
    const base = typeof m === 'string' ? { id: m, label: m } : { ...m };
    const q = (snap && snap[base.id]) || { used: 0, limit: 0, remaining: 0, exhausted: false };
    if (isAdmin) return { ...base, used: q.used, limit: q.limit, remaining: q.remaining, exhausted: !!q.exhausted };
    return { ...base, exhausted: !!q.exhausted };
  });
}

function exhaustedSet(snap) {
  const s = new Set();
  Object.keys(snap || {}).forEach((k) => { if (snap[k] && snap[k].exhausted) s.add(k); });
  return s;
}

module.exports = { dayKey, perModelLimit, limitsFor, recordSuccess, markExhausted, snapshot, shape, exhaustedSet, DEFAULT_LITE, DEFAULT_OTHER, DAY_TZ };
