/*
 * Vercel serverless function: POST /api/auth  {action, ...}
 * تسجيل/دخول المعلمين بالبريد وكلمة المرور + لوحة المسؤول. See api/_auth-core.js.
 */
const { getStore } = require('./_db');
const auth = require('./_auth-core');

function clientIp(req) {
  const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || String(req.headers['x-real-ip'] || '') || 'unknown';
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') { res.status(200).json({ ok: false, error: 'unknown_action' }); return; }
  var d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { res.status(200).json({ ok: false, error: 'bad_json' }); return; } }
  if (!d || typeof d !== 'object') { res.status(200).json({ ok: false, error: 'bad_json' }); return; }
  try {
    const store = await getStore();
    await auth.ensureAdmin(store);
    res.status(200).json(await auth.handle(store, d, { ip: clientIp(req) }));
  } catch (e) {
    res.status(200).json({ ok: false, error: 'server_error' });
  }
};
