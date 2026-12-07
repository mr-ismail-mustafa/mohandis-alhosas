/*
 * POST /api/slide  {token, deck, n}  -> image/jpeg (one slide)
 * POST /api/slide  {token, action:'list'} -> {ok, decks:{id:count}}
 * الشرائح محمية بجلسة صالحة ولا تُخدَّم كملفات عامة (تقع تحت api/_slides خارج public).
 */
const fs = require('fs');
const path = require('path');
const { getStore } = require('./_db');
const { tokenAuth } = require('./_auth-core');

const DECKS = { triggers: 67, lecture: 79 };
const DIR = path.join(__dirname, '_slides');

function makeHandler(getStoreFn, authFn, dir) {
  return async function handler(req, res) {
    const json = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
    if (req.method !== 'POST') return json(405, { ok: false, error: 'invalid_input' });
    let d = req.body;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!d || typeof d !== 'object') return json(400, { ok: false, error: 'invalid_input' });
    try {
      const store = await getStoreFn();
      const a = await authFn(store, d);
      if (!a || a.ok === false) return json(401, { ok: false, error: 'unauthorized' });
      if (d.action === 'list') return json(200, { ok: true, decks: DECKS });
      const total = Object.prototype.hasOwnProperty.call(DECKS, d.deck) ? DECKS[d.deck] : 0;
      const n = Number(d.n);
      if (!total || !Number.isInteger(n) || n < 1 || n > total) return json(400, { ok: false, error: 'invalid_input' });
      const file = path.join(dir, d.deck, 's-' + String(n).padStart(2, '0') + '.jpg');
      const buf = fs.readFileSync(file);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Content-Length', buf.length);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'inline');
      res.end(buf);
    } catch (e) { json(500, { ok: false, error: 'server_error' }); }
  };
}

module.exports = makeHandler(getStore, tokenAuth, DIR);
module.exports.makeHandler = makeHandler;
module.exports.DECKS = DECKS;
