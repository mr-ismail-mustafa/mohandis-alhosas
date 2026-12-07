/*
 * POST /api/download {token, deck, kind:'pdf'|'pptx', part?}
 *   - بدون part: {ok, size, parts} (معلومات الملف)
 *   - مع part (من ٠): جزء ثنائي ≤ ٣ ميجا (حد حجم رد Vercel ٤٫٥ ميجا)
 * يشترط جلسة صالحة ومنحة تنزيل (المسؤول دائماً، المعلم فقط إذا منحه المسؤول). بدونها ٤٠٣ من الخادم نفسه.
 */
const fs = require('fs');
const path = require('path');
const { getStore } = require('./_db');
const { userByToken, canDl } = require('./_auth-core');

const DECKS = ['triggers', 'lecture'];
const KINDS = { pdf: 'application/pdf', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
const NAMES = { triggers: 'attention-triggers-7', lecture: 'attention-lecture-1' };
const CHUNK = 3 * 1024 * 1024;
const DIR = path.join(__dirname, '_files');

function makeHandler(getStoreFn, userFn, dir) {
  return async function handler(req, res) {
    const json = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
    if (req.method !== 'POST') return json(405, { ok: false, error: 'invalid_input' });
    let d = req.body;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!d || typeof d !== 'object') return json(400, { ok: false, error: 'invalid_input' });
    try {
      const store = await getStoreFn();
      const u = await userFn(store, d.token);
      if (!u) return json(401, { ok: false, error: 'unauthorized' });
      if (!canDl(u)) return json(403, { ok: false, error: 'forbidden' });
      const deck = DECKS.includes(d.deck) ? d.deck : null;
      const kind = Object.prototype.hasOwnProperty.call(KINDS, d.kind) ? d.kind : null;
      if (!deck || !kind) return json(400, { ok: false, error: 'invalid_input' });
      const file = path.join(dir, deck + '.' + kind);
      const size = fs.statSync(file).size;
      const parts = Math.ceil(size / CHUNK);
      if (d.part === undefined) return json(200, { ok: true, size, parts, name: NAMES[deck] + '.' + kind });
      const p = Number(d.part);
      if (!Number.isInteger(p) || p < 0 || p >= parts) return json(400, { ok: false, error: 'invalid_input' });
      const fd = fs.openSync(file, 'r');
      const len = Math.min(CHUNK, size - p * CHUNK);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, p * CHUNK); fs.closeSync(fd);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', len);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end(buf);
    } catch (e) { json(500, { ok: false, error: 'server_error' }); }
  };
}

module.exports = makeHandler(getStore, userByToken, DIR);
module.exports.makeHandler = makeHandler;
module.exports.CHUNK = CHUNK;
module.exports.KINDS = KINDS;
