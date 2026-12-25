/*
 * تقارير المعلمين على مستوى الـHTTP (٢٥ ديسمبر ٢٠٢٦):
 *  - الدخول والخروج يُسجَّلان من الخادم، والأفعال من الواجهة بحدود نوع.
 *  - /api/reports للمسؤول وحده، والتجميع على السيرفر.
 *  - النطاق الزمني يحكم الأرقام، واليوم بتوقيت الرياض.
 */
const bcrypt = require('bcryptjs');
const memStore = require('./_memstore.cjs');

function stubStore(store) {
  const dbPath = require.resolve('../api/_db.js');
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { getStore: async () => store } };
}
function mockRes() {
  const r = { code: 0, body: null, headers: {} };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}
let n = 0, fails = 0;
function check(label, actual, expected) {
  n++;
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) { fails++; console.log('FAIL ' + label + '\n  expected ' + e + '\n  actual   ' + a); }
  else console.log('ok   ' + label);
}
function ok(label, cond) { check(label, !!cond, true); }

/* حدث في يوم وتوقيت الرياض: نكتب الوقت بتوقيت UTC ونشوف اليوم المحسوب */
const RIYADH = 3 * 3600 * 1000;
const at = (iso) => new Date(iso);

(async () => {
  process.env.ADMIN_EMAIL = 'owner@example.com';
  process.env.ADMIN_PASSWORD = 'owner-pass';
  const store = memStore();
  stubStore(store);
  const auth = require('../api/_auth-core');
  const reportsHandler = require('../api/reports.js');
  const authHandler = require('../api/auth.js');
  const ev = require('../api/_events-core');

  await auth.ensureAdmin(store);
  await store.insertUser({ email: 't1@example.com', name: 'معلم أول', passwordHash: bcrypt.hashSync('p1', 10), role: 'teacher', status: 'active', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين', createdAt: new Date('2026-12-01') });
  await store.insertUser({ email: 't2@example.com', name: 'معلم ثانٍ', passwordHash: bcrypt.hashSync('p2', 10), role: 'teacher', status: 'revoked', school: 'مدارس الرقي', stage: 'متوسطة', section: 'بنات', createdAt: new Date('2026-12-02') });
  await store.insertUser({ email: 't3@example.com', name: 'بانتظار', passwordHash: bcrypt.hashSync('p3', 10), role: 'teacher', status: 'pending', school: 'أخرى', stage: 'ثانوية', section: 'بنين', createdAt: new Date('2026-12-03') });

  const adminLogin = await auth.handle(store, { action: 'login', email: 'owner@example.com', password: 'owner-pass' }, { ip: '1.1.1.1' });
  const adminToken = adminLogin.token;
  ok('admin logged in', adminLogin.ok && adminLogin.role === 'admin');

  /* ==== تسجيل الدخول والخروج من الخادم ==== */
  const t1 = await auth.handle(store, { action: 'login', email: 't1@example.com', password: 'p1' }, { ip: '2.2.2.2' });
  ok('teacher login ok', t1.ok === true);
  const logins = store._events.filter((e) => e.type === 'login' && e.email === 't1@example.com');
  check('login event recorded with name and role', logins.length === 1 && logins[0].name === 'معلم أول' && logins[0].role === 'teacher', true);
  ok('login event carries a Riyadh day key', /^\d{4}-\d{2}-\d{2}$/.test(logins[0].day));

  await auth.handle(store, { action: 'logout', token: t1.token }, { ip: '2.2.2.2' });
  ok('logout event recorded', store._events.some((e) => e.type === 'logout' && e.email === 't1@example.com'));

  const bad = await auth.handle(store, { action: 'login', email: 't1@example.com', password: 'wrong' }, { ip: '2.2.2.2' });
  ok('failed login is not logged', bad.ok === false && store._events.filter((e) => e.type === 'login' && e.email === 't1@example.com').length === 1);

  /* ==== الأفعال من الواجهة ==== */
  const t1b = await auth.handle(store, { action: 'login', email: 't1@example.com', password: 'p1' }, { ip: '2.2.2.2' });
  const act = await auth.handle(store, { action: 'event', token: t1b.token, type: 'plan', meta: { lesson: 'الطرح بالاستلاف', subject: 'رياضيات', password: 'secret' } }, { ip: '2.2.2.2' });
  ok('action event accepted', act.ok === true);
  const planEv = store._events.filter((e) => e.type === 'plan')[0];
  check('action meta is whitelisted only', planEv.meta, { lesson: 'الطرح بالاستلاف', subject: 'رياضيات' });
  check('login type cannot be forged from the client', (await auth.handle(store, { action: 'event', token: t1b.token, type: 'login' })).error, 'bad_type');
  check('unknown type rejected', (await auth.handle(store, { action: 'event', token: t1b.token, type: 'evil' })).error, 'bad_type');
  check('event without token rejected', (await auth.handle(store, { action: 'event', type: 'plan' })).error, 'unauthorized');

  /* ==== /api/reports: المسؤول فقط ==== */
  let res = mockRes();
  await reportsHandler({ method: 'POST', body: { token: t1b.token, from: '2026-12-01', to: '2026-12-31' } }, res);
  check('teacher cannot read reports', res.body, { ok: false, error: 'unauthorized' });

  res = mockRes();
  await reportsHandler({ method: 'GET', body: {} }, res);
  check('GET rejected', res.body, { ok: false, error: 'unknown_action' });

  /* أحداث ثابتة عبر أيام مختلفة: يوم ٢٢ و٢٣ و٢٥ ديسمبر (الرياض) */
  store._events.length = 0;
  const add = (iso, email, name, type, role) => store.addEvent({ at: at(iso), day: ev.dayKey(at(iso)), email, name, type, role: role || 'teacher' });
  await add('2026-12-22T09:00:00Z', 't1@example.com', 'معلم أول', 'login');
  await add('2026-12-22T09:10:00Z', 't1@example.com', 'معلم أول', 'plan');
  await add('2026-12-23T09:00:00Z', 't1@example.com', 'معلم أول', 'login');
  await add('2026-12-23T09:20:00Z', 't1@example.com', 'معلم أول', 'video');
  await add('2026-12-23T10:00:00Z', 't2@example.com', 'معلم ثانٍ', 'login');
  await add('2026-12-23T10:05:00Z', 't2@example.com', 'معلم ثانٍ', 'deck');
  await add('2026-12-23T10:06:00Z', 't2@example.com', 'معلم ثانٍ', 'logout');
  /* ٢٥ ديسمبر ٠١:٠٠ بتوقيت الرياض = ٢٢:٠٠ UTC يوم ٢٤: لازم يُحسب يوم ٢٥ */
  await add('2026-12-24T22:00:00Z', 't2@example.com', 'معلم ثانٍ', 'login');
  await add('2026-12-24T12:00:00Z', 'owner@example.com', 'المسؤول', 'plan', 'admin');

  res = mockRes();
  await reportsHandler({ method: 'POST', body: { token: adminToken, from: '2026-12-22', to: '2026-12-25' } }, res);
  const rep = res.body;
  ok('report ok', rep.ok === true);
  check('range echoed', [rep.range.from, rep.range.to, rep.range.days], ['2026-12-22', '2026-12-25', 4]);
  check('teachers counted from users, not events', rep.totals.teachers, 3);
  check('statuses', [rep.totals.active, rep.totals.pending, rep.totals.revoked], [1, 1, 1]);
  check('logins in range', rep.totals.logins, 4);
  check('logouts in range', rep.totals.logouts, 1);
  check('actions in range (admin excluded)', rep.totals.actions, 3);
  check('admin events excluded', rep.totals.events, 8);
  check('loggedIn distinct teachers', rep.totals.loggedIn, 2);
  check('avg logins per teacher', rep.totals.avgLogins, 1.3);
  check('daily series covers every day of the range', rep.byDay.map((d) => [d.day, d.logins, d.logouts, d.actions]), [
    ['2026-12-22', 1, 0, 1],
    ['2026-12-23', 2, 1, 2],
    ['2026-12-24', 0, 0, 0],
    ['2026-12-25', 1, 0, 0],
  ]);
  const t1row = rep.teachers.find((t) => t.email === 't1@example.com');
  check('teacher row numbers', [t1row.logins, t1row.actions, t1row.status, t1row.school], [2, 2, 'active', 'مدارس الرقي']);
  check('teacher action breakdown', Object.entries(t1row.byType).sort(), [['plan', 1], ['video', 1]]);
  ok('last login iso', /^2026-12-23T09:00:00\.000Z$/.test(t1row.lastLogin));
  const t2row = rep.teachers.find((t) => t.email === 't2@example.com');
  check('teacher with no activity in range keeps a row', [t2row.logins, t2row.actions], [2, 1]);
  const t3row = rep.teachers.find((t) => t.email === 't3@example.com');
  check('teacher with no events shows zeros', [t3row.logins, t3row.actions, t3row.lastLogin], [0, 0, '']);
  check('top 5 sorted by activity', rep.top.map((t) => t.name), ['معلم أول', 'معلم ثانٍ', 'بانتظار']);
  check('no sensitive fields in report', JSON.stringify(rep).includes('passwordHash') || JSON.stringify(rep).includes('resetTokenHash'), false);
  check('log is newest first', rep.log[0].at > rep.log[rep.log.length - 1].at, true);
  check('log excludes admins', rep.log.some((e) => e.email === 'owner@example.com'), false);

  /* نطاق أضيق: يوم واحد */
  res = mockRes();
  await reportsHandler({ method: 'POST', body: { token: adminToken, from: '2026-12-23', to: '2026-12-23' } }, res);
  check('single day range', [res.body.totals.logins, res.body.totals.actions, res.body.byDay.length], [2, 2, 1]);

  /* بلا تواريخ: آخر ٣٠ يوماً */
  res = mockRes();
  await reportsHandler({ method: 'POST', body: { token: adminToken } }, res);
  check('default range is 30 days', res.body.range.days, 30);
  check('default range ends today', res.body.range.to, ev.todayKey());

  /* «الكل»: يبدأ من أول حدث مسجَّل */
  res = mockRes();
  await reportsHandler({ method: 'POST', body: { token: adminToken, from: 'all' } }, res);
  check('all range starts at the first event day', res.body.byDay[0].day, '2026-12-22');
  ok('all range includes today', res.body.byDay[res.body.byDay.length - 1].day === ev.todayKey());

  /* مخطط معلم واحد */
  res = mockRes();
  await reportsHandler({ method: 'POST', body: { token: adminToken, teacher: 't1@example.com', from: '2026-12-22', to: '2026-12-25' } }, res);
  check('single teacher chart', [res.body.ok, res.body.name, res.body.totals.logins, res.body.totals.actions], [true, 'معلم أول', 2, 2]);
  check('single teacher daily series', res.body.byDay.map((d) => d.logins), [1, 1, 0, 0]);

  /* تواريخ غير صالحة: تُعالَج كنطاق افتراضي بلا انفجار */
  res = mockRes();
  await reportsHandler({ method: 'POST', body: { token: adminToken, from: 'xxx', to: 'yyy' } }, res);
  check('bad dates fall back to the default range', res.body.range.days, 30);

  /* النطاق لا يتجاوز ٤٠٠ يوم */
  const wide = ev.normRange('2020-01-01', '2026-12-25');
  ok('range capped at MAX_DAYS', wide.days.length <= ev.MAX_DAYS && wide.days.length === ev.MAX_DAYS);

  /* الدخول الحقيقي يُسجَّل عبر نقطة الـHTTP كذلك */
  store._events.length = 0;
  res = mockRes();
  await authHandler({ method: 'POST', body: { action: 'login', email: 't1@example.com', password: 'p1' }, headers: {} }, res);
  ok('HTTP login ok', res.body.ok === true);
  check('HTTP login logged', store._events.filter((e) => e.type === 'login').length, 1);

  console.log('\n' + (fails ? 'FAILURES: ' + fails + '/' + n : 'all ' + n + ' checks passed'));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
