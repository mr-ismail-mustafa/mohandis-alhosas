/*
 * Vercel serverless function: POST /api/generate  {code, model?, parts[]}
 * Server-side Gemini generation behind the access-code auth. See api/_generate-core.js.
 */
const { getStore } = require('./_db');
const gen = require('./_generate-core');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') { res.status(200).json({ ok: false, error: 'invalid_input' }); return; }
  var d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { res.status(200).json({ ok: false, error: 'invalid_input' }); return; } }
  if (!d || typeof d !== 'object') { res.status(200).json({ ok: false, error: 'invalid_input' }); return; }
  try {
    const out = await gen.handle(await getStore(), fetch, process.env.GEMINI_API_KEY || '', d);
    res.status(200).json(out);
  } catch (e) {
    res.status(200).json({ ok: false, error: 'server_error' });
  }
};
