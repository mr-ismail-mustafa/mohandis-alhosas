/*
 * Vercel serverless function: POST /api/access  { "action": "...", ... }
 * مهندس الحصص — خدمة التحكم في الدخول (MongoDB backend). See api/_access-core.js for the contract logic.
 */
const { getStore } = require('./_db');
const core = require('./_access-core');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') { res.status(200).json({ ok: false, error: 'unknown_action' }); return; }
  var d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { res.status(200).json({ ok: false, error: 'bad_json' }); return; } }
  if (!d || typeof d !== 'object') { res.status(200).json({ ok: false, error: 'bad_json' }); return; }
  try {
    var out = await core.handle(await getStore(), d);
    res.status(200).json(out);
  } catch (e) {
    res.status(200).json({ ok: false, error: 'server_error' });
  }
};
