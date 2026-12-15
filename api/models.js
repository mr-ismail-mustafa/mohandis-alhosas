/*
 * Vercel serverless function: GET /api/models[?token=...]
 * قائمة نماذج Gemini التي يعرضها الاختيار (الأول = الافتراضي)، مع حالة الحصة اليومية.
 *
 * الحصة: الأرقام (المستخدم/الحد/المتبقي) تظهر للمسؤول وحده حين يمرّر رمز جلسته،
 * والمعلم لا يرى رقماً واحداً — يرى فقط أن النموذج المنتهي «غير متاح اليوم».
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
  let out = base;
  try {
    const store = await getStore();
    const projects = keys.ownKeys().length || keys.legacyKeys().length || 1;
    const snap = await quota.snapshot(store, base.models.map((m) => m.id), projects);
    const token = String((req && req.query && req.query.token) || '');
    const u = token ? await auth.userByToken(store, token) : null;
    const isAdmin = !!(u && u.role === 'admin');
    const shaped = quota.shape(base.models, snap, isAdmin);
    const free = shaped.filter((m) => !m.exhausted);
    out = { ok: true, models: shaped, default: (free[0] || shaped[0] || {}).id };
  } catch (e) {
    /* تعذّر قراءة الحصة: نعطي القائمة كما هي ولا نعطّل الاختيار */
    out = { ok: true, models: quota.shape(base.models, null, false), default: base.default };
  }
  res.status(200).json(out);
};
