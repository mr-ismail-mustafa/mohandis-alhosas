const test = require('node:test');
const assert = require('node:assert/strict');
const quota = require('../api/_quota');
const gen = require('../api/_generate-core');
const memStore = require('./_memstore.cjs');

const authOk = async () => ({ name: 'اختبار' });
const P = { parts: [{ text: 'x' }] };
const day = () => quota.dayKey(new Date());

test('day key follows Google reset: midnight Pacific = 11:00 Riyadh', () => {
  assert.equal(quota.dayKey(new Date('2026-12-15T20:30:00Z')), '2026-12-15');
  assert.equal(quota.dayKey(new Date('2026-12-15T08:01:00Z')), '2026-12-15');
  /* 07:59Z = 23:59 في المحيط الهادئ يوم ١٤، أي قبل التصفير بدقيقتين */
  assert.equal(quota.dayKey(new Date('2026-12-15T07:59:00Z')), '2026-12-14');
});

test('per-model daily limits: measured defaults, env override, multiplied by projects', () => {
  delete process.env.GEMINI_DAILY_LIMITS;
  assert.equal(quota.perModelLimit('gemini-3.5-flash-lite'), 500);
  assert.equal(quota.perModelLimit('gemini-3.8-flash'), 20);
  assert.deepEqual(quota.limitsFor(['gemini-3.5-flash-lite', 'gemini-3.8-flash'], 4), { 'gemini-3.5-flash-lite': 2000, 'gemini-3.8-flash': 80 });
  assert.deepEqual(quota.limitsFor(['gemini-3.8-flash'], 0), { 'gemini-3.8-flash': 20 });
  process.env.GEMINI_DAILY_LIMITS = 'gemini-3.8-flash=50, nonsense';
  assert.equal(quota.perModelLimit('gemini-3.8-flash'), 50);
  delete process.env.GEMINI_DAILY_LIMITS;
});

test('snapshot: counts today only, remaining falls, exhausted at the limit or by provider word', async () => {
  const s = memStore();
  const models = ['gemini-3.5-flash-lite'];
  await quota.recordSuccess(s, 'gemini-3.5-flash-lite', new Date('2026-12-15T12:00:00Z'));
  await quota.recordSuccess(s, 'gemini-3.5-flash-lite', new Date('2026-12-15T12:01:00Z'));
  const snap = await quota.snapshot(s, models, 2, new Date('2026-12-15T12:05:00Z'));
  assert.deepEqual(snap['gemini-3.5-flash-lite'], { used: 2, limit: 1000, remaining: 998, exhausted: false });
  /* يوم آخر لا يختلط بهذا اليوم */
  const other = await quota.snapshot(s, models, 2, new Date('2026-12-16T12:05:00Z'));
  assert.equal(other['gemini-3.5-flash-lite'].used, 0);
  await quota.markExhausted(s, 'gemini-3.5-flash-lite', new Date('2026-12-15T12:10:00Z'));
  const after = await quota.snapshot(s, models, 2, new Date('2026-12-15T12:11:00Z'));
  assert.equal(after['gemini-3.5-flash-lite'].exhausted, true);
  assert.equal(after['gemini-3.5-flash-lite'].remaining, 998);
});

test('shape: teacher gets no numbers at all, admin gets used/limit/remaining', () => {
  const models = [{ id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' }];
  const snap = { 'gemini-3.5-flash-lite': { used: 160, limit: 500, remaining: 340, exhausted: false } };
  const t = quota.shape(models, snap, false)[0];
  assert.deepEqual(Object.keys(t).sort(), ['exhausted', 'id', 'label']);
  assert.equal(JSON.stringify(t).includes('340'), false);
  assert.equal(JSON.stringify(t).includes('500'), false);
  const a = quota.shape(models, snap, true)[0];
  assert.equal(a.remaining, 340);
  assert.equal(a.limit, 500);
  assert.equal(a.used, 160);
});

test('a per-day quota error from Google marks the model exhausted and the next model serves', async () => {
  const s = memStore();
  const calls = [];
  const f = async (url) => {
    const model = decodeURIComponent(String(url).split('/models/')[1].split(':')[0]);
    calls.push(model);
    if (model === 'gemini-3.5-flash-lite') {
      return { ok: false, status: 429, text: async () => JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } }) };
    }
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'خطة' }] } }] }) };
  };
  process.env.GEMINI_MODELS = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite';
  delete process.env.GROQ_API_KEY; delete process.env.OPENROUTER_API_KEY;
  gen._resetBreakerForTests();
  const r = await gen.handle(s, f, ['K1'], P, authOk);
  assert.equal(r.ok, true);
  assert.equal(r.model, 'gemini-3.1-flash-lite');
  const rows = await s.readUsage(day());
  assert.ok(rows.some((x) => x.model === 'gemini-3.5-flash-lite' && x.exhausted));
  assert.ok(rows.some((x) => x.model === 'gemini-3.1-flash-lite' && x.ok === 1));
  delete process.env.GEMINI_MODELS;
});

test('a per-minute rate limit does not mark the model exhausted for the day', async () => {
  const s = memStore();
  const f = async () => ({ ok: false, status: 429, text: async () => JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', details: [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel' }] }] } }) });
  process.env.GEMINI_MODELS = 'gemini-3.5-flash-lite';
  delete process.env.GROQ_API_KEY; delete process.env.OPENROUTER_API_KEY;
  gen._resetBreakerForTests();
  const r = await gen.handle(s, f, ['K1'], P, authOk);
  assert.equal(r.ok, false);
  const rows = await s.readUsage(day());
  assert.equal(rows.some((x) => x.exhausted), false);
  delete process.env.GEMINI_MODELS;
});

test('an exhausted model is tried last, never dropped', async () => {
  const s = memStore();
  await s.markModelExhausted(day(), 'gemini-3.5-flash-lite');
  const calls = [];
  const f = async (url) => {
    const model = decodeURIComponent(String(url).split('/models/')[1].split(':')[0]);
    calls.push(model);
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'خطة' }] } }] }) };
  };
  process.env.GEMINI_MODELS = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite';
  delete process.env.GROQ_API_KEY; delete process.env.OPENROUTER_API_KEY;
  gen._resetBreakerForTests();
  const r = await gen.handle(s, f, ['K1'], P, authOk);
  assert.equal(r.ok, true);
  assert.equal(calls[0], 'gemini-3.1-flash-lite');
  delete process.env.GEMINI_MODELS;
});
