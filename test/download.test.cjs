const test = require('node:test'); const assert = require('node:assert'); const path = require('path'); const fs = require('fs'); const crypto = require('crypto');
const { makeHandler, CHUNK } = require('../api/download'); const { canDl } = require('../api/_auth-core');
const DIR = path.join(__dirname, '..', 'api', '_files');
const users = { adm: { role: 'admin' }, yes: { role: 'teacher', canDownload: true }, no: { role: 'teacher' }, strict: { role: 'teacher', canDownload: 'true' }, off: { role: 'teacher', canDownload: false } };
const h = makeHandler(async () => ({}), async (s, t) => users[t] || null, DIR);
const call = async (body, method = 'POST') => { const r = { code: 0, headers: {}, body: null, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } }; Object.defineProperty(r, 'statusCode', { set(v) { r.code = v; }, get() { return r.code; } }); await h({ method, body }, r); return r; };
test('grant logic: admin always, teacher only with explicit true', () => { assert.ok(canDl(users.adm) && canDl(users.yes)); assert.ok(!canDl(users.no) && !canDl(users.strict) && !canDl(users.off) && !canDl(null)); });
test('server refuses without a grant (403), without login (401)', async () => {
  for (const t of ['no', 'strict', 'off']) for (const b of [{ deck: 'triggers', kind: 'pdf' }, { deck: 'triggers', kind: 'pdf', part: 0 }]) assert.equal((await call({ token: t, ...b })).code, 403);
  assert.equal((await call({ token: 'zzz', deck: 'triggers', kind: 'pdf', part: 0 })).code, 401);
  assert.equal((await call({ deck: 'triggers', kind: 'pdf', part: 0 })).code, 401);
});
test('granted users get every file back byte-for-byte in chunks', async () => {
  for (const t of ['yes', 'adm']) for (const deck of ['triggers', 'lecture']) for (const kind of ['pdf', 'pptx']) {
    const info = JSON.parse((await call({ token: t, deck, kind })).body);
    const orig = fs.readFileSync(path.join(DIR, deck + '.' + kind)); assert.equal(info.size, orig.length);
    const bufs = []; for (let p = 0; p < info.parts; p++) { const r = await call({ token: t, deck, kind, part: p }); assert.equal(r.code, 200); assert.ok(r.body.length <= CHUNK); bufs.push(r.body); }
    assert.equal(crypto.createHash('sha256').update(Buffer.concat(bufs)).digest('hex'), crypto.createHash('sha256').update(orig).digest('hex'));
  }
});
test('hostile input rejected for granted users', async () => {
  for (const b of [{ deck: '../_auth-core', kind: 'pdf' }, { deck: 'triggers', kind: 'js' }, { deck: 'triggers', kind: '__proto__' }, { deck: 'triggers', kind: 'pdf', part: -1 }, { deck: 'triggers', kind: 'pdf', part: 99 }, { deck: 'triggers', kind: 'pdf', part: '1/../x' }, { deck: 'nope', kind: 'pdf' }])
    assert.equal((await call({ token: 'yes', ...b })).code, 400, JSON.stringify(b));
  assert.equal((await call({}, 'GET')).code, 405);
});
