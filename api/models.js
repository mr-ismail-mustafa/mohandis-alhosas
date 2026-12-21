/*
 * Vercel serverless function: GET /api/models[?token=...]
 * قائمة نماذج Gemini التي يعرضها الاختيار (الأول = الافتراضي)، مع حالة الحصة اليومية.
 *
 * للمسؤول وحده: بلا رمز جلسة مسؤول صالح يردّ 401 ولا يعطي أي بيانات (٢١ ديسمبر ٢٠٢٦)،
 * بعد أن كان مفتوحاً لكل من يعرف الرابط. الواجهة لا تناديه إلا بحساب المسؤول.
 * سبب ذلك طلب صاحب البرنامج (١٥ ديسمبر ٢٠٢٦): «خليها تظهر لي أنا بس، ما تظهرش للمعلمين».
 */
const { getStore } = require('./_db');
const gen = require('./_generate-core');
const keys = require('./_gemini-keys');
const quota = require('./_quota');
const auth = require('./_auth-core');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const base = gen.modelsResponse();
  const token = String((req && req.query && req.query.token) || '');
  /* بوابة المسؤول أولاً: لا قائمة ولا أرقام حصة بلا رمز جلسة مسؤول */
  let store = null;
  try {
    store = await getStore();
  } catch (e) {
    res.status(200).json({ ok: false, error: 'server_error' });
    return;
  }
  let u = null;
  try { u = token ? await auth.userByToken(store, token) : null; } catch (e) { u = null; }
  if (!u || u.role !== 'admin') { res.status(401).json({ ok: false, error: 'unauthorized' }); return; }
  let out;
  try {
    const projects = keys.ownKeys().length || keys.legacyKeys().length || 1;
    const snap = await quota.snapshot(store, base.models.map((m) => m.id), projects);
    const shaped = quota.shape(base.models, snap, true);
    const free = shaped.filter((m) => !m.exhausted);
    out = { ok: true, models: shaped, default: (free[0] || shaped[0] || {}).id };
  } catch (e) {
    /* تعذّر قراءة الحصة: نعطي القائمة كما هي ولا نعطّل الاختيار */
    out = { ok: true, models: quota.shape(base.models, null, true), default: base.default };
  }
  res.status(200).json(out);
};
