/*
 * بوابة المالك على مستوى الـHTTP (٢١ ديسمبر ٢٠٢٦):
 *  - GET /api/models: بلا رمز مسؤول = 401 بلا أي بيانات.
 *  - POST /api/generate: رد المعلم لا يحمل provider/fellBack/usedSecondKey، ولا يختار نموذجاً.
 *  - التبديل بين المفاتيح وسلسلة المزودين تبقى كما هي: المعلم لا يرى أثراً، والتوليد لا يتوقف.
 * اختبارات ترتيب السلسلة في chain-order.test.cjs / rotation.test.cjs تبقى على النواة مباشرة.
 */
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

/* مزوّد مزيّف: لكل محاولة نعرف المفتاح والنموذج المستخدمين */
function mockFetch(plan) {
  const calls = [];
  const fn = async (url, opts) => {
    const headers = (opts && opts.headers) || {};
    const key = headers['x-goog-api-key'] || String(headers.Authorization || '').replace('Bearer ', '');
    const model = decodeURIComponent((String(url).match(/models\/([^:]+):/) || [])[1] || '');
    const hit = plan.find((p) => p.key === key && (!p.model || p.model === model)) || plan.find((p) => p.key === key);
    calls.push({ key, model });
    if (!hit || hit.status !== 200) {
      const e = new Error('http_' + ((hit && hit.status) || 429));
      e.status = (hit && hit.status) || 429;
      throw e;
    }
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: hit.text || '## خطة\n## ثانياً\n## ثالثاً\n## رابعاً\n## خامساً' }] } }] }) };
  };
  fn.calls = calls;
  return fn;
}

(async () => {
  process.env.ADMIN_EMAIL = 'owner@example.com';
  process.env.ADMIN_PASSWORD = 'owner-pass';
  process.env.GEMINI_API_KEY_3 = 'key-one';
  process.env.GEMINI_API_KEY_4 = 'key-two';
  delete process.env.GEMINI_API_KEY_5;
  delete process.env.GEMINI_API_KEY_6;
  delete process.env.GEMINI_API_KEY_7;
  delete process.env.GEMINI_API_KEY_8;
  delete process.env.GEMINI_API_KEYS;
  delete process.env.GROQ_API_KEY;
  delete process.env.OPENROUTER_API_KEY;

  const store = memStore();
  stubStore(store);
  const auth = require('../api/_auth-core');
  const gen = require('../api/_generate-core');
  const modelsHandler = require('../api/models.js');
  const generateHandler = require('../api/generate.js');

  /* حسابان: المالك (يُزرع من البيئة) ومعلم نشط */
  await auth.ensureAdmin(store);
  const adminLogin = await auth.handle(store, { action: 'login', email: 'owner@example.com', password: 'owner-pass' }, { ip: '1.1.1.1' });
  ok('admin seeded and logged in', adminLogin.ok === true && adminLogin.role === 'admin');
  await store.insertUser({ email: 'teacher@example.com', name: 'معلم تجريبي', passwordHash: require('bcryptjs').hashSync('t-pass', 10), role: 'teacher', status: 'active', school: 'مدارس الرقي', stage: 'ابتدائي', section: 'بنين', createdAt: new Date() });
  const teacherLogin = await auth.handle(store, { action: 'login', email: 'teacher@example.com', password: 't-pass' }, { ip: '2.2.2.2' });
  ok('test teacher logged in', teacherLogin.ok === true && teacherLogin.role === 'teacher');
  const adminToken = adminLogin.token, teacherToken = teacherLogin.token;

  /* ==== ١) /api/models: للمسؤول وحده ==== */
  let res = mockRes();
  await modelsHandler({ method: 'GET', query: {}, headers: {} }, res);
  check('/api/models with no token is 401', res.code, 401);
  check('/api/models with no token gives no models', res.body && res.body.models, undefined);

  res = mockRes();
  await modelsHandler({ method: 'GET', query: { token: teacherToken }, headers: {} }, res);
  check('/api/models with a teacher token is 401', res.code, 401);
  check('/api/models with a teacher token gives no data', res.body && res.body.models, undefined);

  res = mockRes();
  await modelsHandler({ method: 'GET', query: { token: 'not-a-real-token' }, headers: {} }, res);
  check('/api/models with a bogus token is 401', res.code, 401);

  res = mockRes();
  await modelsHandler({ method: 'GET', query: { token: adminToken }, headers: {} }, res);
  check('/api/models with the admin token is 200', res.code, 200);
  ok('/api/models for admin carries the allowance numbers', res.body && res.body.models && typeof res.body.models[0].limit === 'number' && typeof res.body.models[0].remaining === 'number');
  ok('/api/models for admin has a default model', !!(res.body && res.body.default));

  /* ==== ٢) /api/generate: التوليد للمعلم يعمل بلا أثر للمفاتيح ==== */
  gen._resetBreakerForTests();
  global.fetch = mockFetch([
    { key: 'key-one', status: 200, text: '## خطة\n## ثانياً\n## ثالثاً\n## رابعاً\n## خامساً' },
    { key: 'key-two', status: 200, text: '## خطة\n## ثانياً\n## ثالثاً\n## رابعاً\n## خامساً' },
  ]);
  res = mockRes();
  await generateHandler({ method: 'POST', headers: {}, body: { token: teacherToken, parts: [{ text: 'درس' }] } }, res);
  ok('teacher generation succeeds', res.body && res.body.ok === true && typeof res.body.text === 'string');
  check('teacher response hides provider', res.body.provider, undefined);
  check('teacher response hides usedSecondKey', res.body.usedSecondKey, undefined);
  check('teacher response hides fellBack', res.body.fellBack, undefined);
  check('teacher generation uses the first key', global.fetch.calls[0].key, 'key-one');

  /* ==== ٣) المعلم لا يختار النموذج ولو أرسله ==== */
  gen._resetBreakerForTests();
  global.fetch = mockFetch([{ key: 'key-one', status: 200 }]);
  res = mockRes();
  await generateHandler({ method: 'POST', headers: {}, body: { token: teacherToken, model: 'gemini-4-hydrogen', parts: [{ text: 'درس' }] } }, res);
  check('a teacher-sent model is ignored (chain order kept)', global.fetch.calls[0].model, 'gemini-3.5-flash-lite');
  check('ignoring the model produces no fellBack flag', res.body.fellBack, undefined);

  /* ==== ٤) المالك: يختار النموذج ويرى مصدر الرد ==== */
  gen._resetBreakerForTests();
  global.fetch = mockFetch([{ key: 'key-one', status: 200 }]);
  res = mockRes();
  await generateHandler({ method: 'POST', headers: {}, body: { token: adminToken, model: 'gemini-4-hydrogen', parts: [{ text: 'درس' }] } }, res);
  check('admin model choice reaches the provider chain', global.fetch.calls[0].model, 'gemini-4-hydrogen');
  check('admin response carries the provider', res.body.provider, 'gemini');

  /* ==== ٥) تبديل المفتاح في الخلفية: المعلم لا يرى usedSecondKey ==== */
  gen._resetBreakerForTests();
  global.fetch = mockFetch([
    { key: 'key-one', status: 429 },
    { key: 'key-two', status: 200 },
  ]);
  res = mockRes();
  await generateHandler({ method: 'POST', headers: {}, body: { token: teacherToken, parts: [{ text: 'درس' }] } }, res);
  ok('teacher generation survives a dead first key', res.body && res.body.ok === true);
  check('teacher never sees the key switch', res.body.usedSecondKey, undefined);
  check('the second key served the request', global.fetch.calls[1].key, 'key-two');

  gen._resetBreakerForTests();
  global.fetch = mockFetch([
    { key: 'key-one', status: 429 },
    { key: 'key-two', status: 200 },
  ]);
  res = mockRes();
  await generateHandler({ method: 'POST', headers: {}, body: { token: adminToken, parts: [{ text: 'درس' }] } }, res);
  check('admin still sees the key switch', res.body.usedSecondKey, true);

  /* ==== ٦) رسالة «الخدمة مشغولة» للمعلم تبقى كما هي ==== */
  gen._resetBreakerForTests();
  global.fetch = mockFetch([
    { key: 'key-one', status: 429 },
    { key: 'key-two', status: 429 },
  ]);
  res = mockRes();
  await generateHandler({ method: 'POST', headers: {}, body: { token: teacherToken, parts: [{ text: 'درس' }] } }, res);
  check('teacher still gets the busy/quota reason', res.body && res.body.ok === false && res.body.error, 'rate_limited');

  /* ==== ٧) بلا رمز جلسة: لا توليد ==== */
  gen._resetBreakerForTests();
  global.fetch = mockFetch([{ key: 'key-one', status: 200 }]);
  res = mockRes();
  await generateHandler({ method: 'POST', headers: {}, body: { parts: [{ text: 'درس' }] } }, res);
  check('generation without a session is unauthorized', res.body && res.body.error, 'unauthorized');
  check('no provider call without a session', global.fetch.calls.length, 0);

  console.log(fails ? '\nFAILED ' + fails + '/' + n : '\nall ' + n + ' checks passed');
  process.exit(fails ? 1 : 0);
})();
