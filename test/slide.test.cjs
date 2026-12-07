const test = require('node:test'); const assert = require('node:assert');
const path = require('path'); const fs = require('fs');
const { makeHandler, DECKS } = require('../api/slide');
const DIR = path.join(__dirname, '..', 'api', '_slides');
const auth = async (s, d) => (d.token === 'good' ? { name: 'T' } : { ok: false, error: 'unauthorized' });
const h = makeHandler(async () => ({}), auth, DIR);
const call = async (method, body) => { const r = { code: 0, headers: {}, body: null, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } }; Object.defineProperty(r, 'statusCode', { set(v) { r.code = v; }, get() { return r.code; } }); await h({ method, body }, r); return r; };

test('slides need a valid token', async () => {
  for (const b of [{}, { token: 'bad', deck: 'triggers', n: 1 }, { deck: 'triggers', n: 1 }]) assert.equal((await call('POST', b)).code, 401);
  assert.equal((await call('GET', {})).code, 405);
});
test('every slide of every deck exists and is a jpeg; counts match', async () => {
  for (const [deck, total] of Object.entries(DECKS)) {
    assert.equal(fs.readdirSync(path.join(DIR, deck)).length, total);
    for (const n of [1, total]) { const r = await call('POST', { token: 'good', deck, n }); assert.equal(r.code, 200); assert.equal(r.headers['Content-Type'], 'image/jpeg'); assert.equal(r.body[0], 0xff); assert.equal(r.body[1], 0xd8); assert.match(r.headers['Cache-Control'], /no-store/); }
  }
});
test('hostile input rejected', async () => {
  for (const b of [{ deck: '../_auth-core', n: 1 }, { deck: 'triggers', n: 0 }, { deck: 'triggers', n: 68 }, { deck: 'lecture', n: 80 }, { deck: 'triggers', n: '1/../../x' }, { deck: 'triggers', n: 1.5 }, { deck: 'nope', n: 1 }, { deck: '__proto__', n: 1 }, { deck: 'constructor', n: 1 }])
    assert.equal((await call('POST', { token: 'good', ...b })).code, 400, JSON.stringify(b));
  assert.deepEqual(JSON.parse((await call('POST', { token: 'good', action: 'list' })).body).decks, DECKS);
});
