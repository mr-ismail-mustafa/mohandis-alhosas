const test = require('node:test'); const assert = require('node:assert');
const auth = require('../api/_auth-core'); const memStore = require('./_memstore.cjs');
const bcrypt = require('bcryptjs');
test('download grant: default off, admin-only switch, shows in me and list, revoke works, bad input refused', async () => {
  const s = memStore(); const lim = auth.makeLimiter(); const run = (d) => auth.handle(s, d, { limiter: lim, ip: '1' });
  await s.insertUser({ email: 'a@x.sa', name: 'A', passwordHash: bcrypt.hashSync('Passw0rdx', 4), role: 'admin', status: 'active', createdAt: new Date() });
  await s.insertUser({ email: 't@x.sa', name: 'T', passwordHash: bcrypt.hashSync('Passw0rdx', 4), role: 'teacher', status: 'active', createdAt: new Date() });
  const A = (await run({ action: 'login', email: 'a@x.sa', password: 'Passw0rdx' })).token, T = (await run({ action: 'login', email: 't@x.sa', password: 'Passw0rdx' })).token;
  assert.ok(A && T);
  assert.equal((await run({ action: 'me', token: T })).canDownload, false);
  assert.equal((await run({ action: 'me', token: A })).canDownload, true);
  assert.equal((await run({ action: 'setDownload', token: T, email: 't@x.sa', allow: true })).ok, false);
  assert.equal((await run({ action: 'me', token: T })).canDownload, false);
  assert.equal((await run({ action: 'setDownload', token: A, email: 't@x.sa', allow: 'yes' })).ok, false);
  assert.equal((await run({ action: 'setDownload', token: A, email: 'a@x.sa', allow: true })).ok, false);
  assert.equal((await run({ action: 'setDownload', token: A, email: 'nobody@x.sa', allow: true })).ok, false);
  assert.equal((await run({ action: 'setDownload', token: A, email: 't@x.sa', allow: true })).ok, true);
  assert.equal((await run({ action: 'me', token: T })).canDownload, true);
  assert.equal((await run({ action: 'teachers', token: A })).users[0].canDownload, true);
  assert.equal((await run({ action: 'setDownload', token: A, email: 't@x.sa', allow: false })).ok, true);
  assert.equal((await run({ action: 'me', token: T })).canDownload, false);
  assert.equal((await run({ action: 'teachers', token: A })).users[0].canDownload, false);
});
test('mongo store maps canDownload on every user read (regression: grant was written but never read back)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'api', '_db.js'), 'utf8');
  const lines = src.split('\n').filter((l) => l.includes('school: d.school'));
  assert.ok(lines.length >= 2);
  for (const l of lines) assert.match(l, /canDownload: d\.canDownload === true/);
});
