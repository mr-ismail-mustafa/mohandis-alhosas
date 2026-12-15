/* حدّ المحاولات: ٥ محاولات فاشلة لكل بريد و٢٠٠ لكل عنوان إنترنت في ربع ساعة */
const test = require('node:test'); const assert = require('node:assert');
const auth = require('../api/_auth-core'); const memStore = require('./_memstore.cjs');
const bcrypt = require('bcryptjs');
const PW = 'Passw0rdx';
const hash = bcrypt.hashSync(PW, 4);

async function setup() {
  const s = memStore(); const lim = auth.makeLimiter();
  const run = (d, ip = '10.0.0.1') => auth.handle(s, d, { limiter: lim, ip });
  await s.insertUser({ email: 'a@x.sa', name: 'A', passwordHash: hash, role: 'teacher', status: 'active', createdAt: new Date() });
  await s.insertUser({ email: 'b@x.sa', name: 'B', passwordHash: hash, role: 'teacher', status: 'active', createdAt: new Date() });
  await s.insertUser({ email: 'admin@x.sa', name: 'Ad', passwordHash: hash, role: 'admin', status: 'active', createdAt: new Date() });
  return { s, lim, run };
}
const wrong = (run, email, ip) => run({ action: 'login', email, password: 'nope-nope-1' }, ip);
const right = (run, email, ip) => run({ action: 'login', email, password: PW }, ip);

test('خمس محاولات فاشلة تحجب البريد وحده، وبريد آخر من نفس العنوان يدخل', async () => {
  const { run } = await setup();
  for (let i = 0; i < 5; i++) assert.equal((await wrong(run, 'a@x.sa')).error, 'invalid_credentials');
  const blocked = await right(run, 'a@x.sa');
  assert.equal(blocked.ok, false); assert.equal(blocked.error, 'too_many_attempts');
  const other = await right(run, 'b@x.sa');
  assert.equal(other.ok, true); assert.ok(other.token);
});

test('الدخول الناجح يصفّر عدّاد البريد', async () => {
  const { run } = await setup();
  for (let i = 0; i < 4; i++) await wrong(run, 'a@x.sa');
  assert.equal((await right(run, 'a@x.sa')).ok, true);
  for (let i = 0; i < 4; i++) assert.equal((await wrong(run, 'a@x.sa')).error, 'invalid_credentials');
  assert.equal((await right(run, 'a@x.sa')).ok, true);
});

test('المسؤول يخضع لنفس الحد', async () => {
  const { run } = await setup();
  for (let i = 0; i < 5; i++) await wrong(run, 'admin@x.sa');
  const r = await right(run, 'admin@x.sa');
  assert.equal(r.ok, false); assert.equal(r.error, 'too_many_attempts');
});

test('سقف العنوان ٢٠٠ محاولة فاشلة، والحركة العادية لا تلمسه', async () => {
  const { run, s } = await setup();
  /* ٣٠٠ دخول ناجح من نفس العنوان لا يُحجب */
  for (let i = 0; i < 300; i++) assert.equal((await right(run, i % 2 ? 'a@x.sa' : 'b@x.sa')).ok, true);
  /* ٢٠٠ محاولة فاشلة على ٤٠ بريداً من نفس العنوان تصل بالسقف */
  for (let e = 0; e < 40; e++) {
    const email = 'x' + e + '@x.sa';
    await s.insertUser({ email, name: 'X', passwordHash: hash, role: 'teacher', status: 'active', createdAt: new Date() });
    for (let i = 0; i < 5; i++) await wrong(run, email);
  }
  const capped = await right(run, 'a@x.sa');
  assert.equal(capped.ok, false); assert.equal(capped.error, 'too_many_attempts');
  /* عنوان آخر ما زال يدخل */
  assert.equal((await right(run, 'b@x.sa', '10.0.0.9')).ok, true);
});
