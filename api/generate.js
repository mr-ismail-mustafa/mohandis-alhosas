/*
 * Vercel serverless function: POST /api/generate  {token, model?, parts[]}
 * Server-side Gemini generation behind the account auth. See api/_generate-core.js.
 *
 * طبقة HTTP هنا تحمي ما يخصّ المالك وحده (٢١ ديسمبر ٢٠٢٦):
 *  - اختيار النموذج للمسؤول فقط؛ طلب المعلم لا يغيّر ترتيب السلسلة مهما أرسل.
 *  - من أين جاء الرد (provider) وهل بدّل المفتاح (usedSecondKey/fellBack) لا يخرج للمعلم.
 * الحذف هنا لا في النواة، لتبقى اختبارات ترتيب السلسلة وتبديل المفاتيح كما هي.
 */
const { getStore } = require('./_db');
const gen = require('./_generate-core');
const keys = require('./_gemini-keys');
const { tokenAuth, userByToken } = require('./_auth-core');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') { res.status(200).json({ ok: false, error: 'invalid_input' }); return; }
  var d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { res.status(200).json({ ok: false, error: 'invalid_input' }); return; } }
  if (!d || typeof d !== 'object') { res.status(200).json({ ok: false, error: 'invalid_input' }); return; }
  try {
    const store = await getStore();
    await require('./_auth-core').ensureAdmin(store);
    // Isolated projects for this app only (each project = its own daily free quota).
    // The chain tries every key in turn: a key at its daily limit or refused is skipped and
    // the request continues on the next project, so a teacher never sees a quota error while
    // any project still has room. See api/_gemini-keys.js.
    const own = keys.ownKeys();
    const legacy = keys.legacyKeys();
    const u = await userByToken(store, d.token);
    const isAdmin = !!(u && u.role === 'admin');
    const body = { ...d };
    if (!isAdmin) delete body.model;
    const out = await gen.handle(store, fetch, own.length ? own : legacy, body, tokenAuth);
    if (!isAdmin && out && typeof out === 'object') {
      delete out.provider;
      delete out.fellBack;
      delete out.usedSecondKey;
    }
    res.status(200).json(out);
  } catch (e) {
    res.status(200).json({ ok: false, error: 'server_error' });
  }
};
