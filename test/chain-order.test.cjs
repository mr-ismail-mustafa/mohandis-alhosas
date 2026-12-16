/*
 * سلسلة المزودين بعد توصيات اختبار السعة (١٦ ديسمبر ٢٠٢٦):
 * جوجل أولاً بموديلي الفلاش لايت، ثم Groq محطة صغيرة في الوسط، ثم OpenRouter آخراً
 * بلا موديلي gemma الميتين — والمفتاح الذي يقع يُسلّم نفس الموديل للمفتاح التالي.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const gen = require('../api/_generate-core');

delete process.env.GEMINI_MODELS;
delete process.env.PROVIDER_ORDER;

function mkStore() {
  const logs = [];
  return {
    logs,
    async getConf() { return ''; },
    async addLog(a, b, c) { logs.push(String(c)); },
    async bumpUsage() {},
    async markModelExhausted() {},
    async readUsage() { return []; },
  };
}

function mkFetch(behave) {
  const calls = [];
  const f = async (url, o) => {
    const h = o.headers || {};
    const isGem = url.indexOf('generativelanguage') >= 0;
    const key = isGem ? h['x-goog-api-key'] : String(h.Authorization || '').replace('Bearer ', '');
    const model = isGem
      ? decodeURIComponent(url.split('/models/')[1].split(':')[0])
      : JSON.parse(o.body).model;
    calls.push({ url, key, model });
    const st = behave(url, key, model);
    if (st === 200) {
      return {
        ok: true, status: 200,
        json: async () => (isGem
          ? { candidates: [{ content: { parts: [{ text: 'خطة' }] } }] }
          : { choices: [{ message: { content: 'خطة' } }] }),
      };
    }
    return { ok: false, status: st, text: async () => '{"error":"x"}', json: async () => ({}) };
  };
  f.calls = calls;
  return f;
}

const run = (f, keys) => {
  gen._resetBreakerForTests();
  return gen.handle(mkStore(), f, keys, { parts: [{ text: 'x' }] }, async () => ({ name: 'اختبار' }));
};

test('أول محطتين في القائمة هما موديلا الفلاش لايت', () => {
  const m = gen.models();
  assert.equal(m[0], 'gemini-3.5-flash-lite');
  assert.equal(m[1], 'gemini-3.1-flash-lite');
});

test('أول محطة في السلسلة جوجل فلاش لايت، مش Groq', async () => {
  process.env.GROQ_API_KEY = 'G';
  process.env.OPENROUTER_API_KEY = 'O';
  const f = mkFetch(() => 200);
  const r = await run(f, ['K1']);
  assert.equal(r.ok, true);
  assert.equal(r.provider, 'gemini');
  assert.equal(r.model, 'gemini-3.5-flash-lite');
  assert.equal(f.calls.length, 1, 'المحطة الأولى نجحت: مفيش محاولات تانية');
});

test('مفتاح وقع بحد المعدل: نفس الموديل يكمّل بالمفتاح اللي بعده', async () => {
  process.env.GROQ_API_KEY = 'G';
  process.env.OPENROUTER_API_KEY = 'O';
  const f = mkFetch((url, key) => (key === 'K1' ? 429 : 200));
  const store = mkStore();
  gen._resetBreakerForTests();
  const r = await gen.handle(store, f, ['K1', 'K2'], { parts: [{ text: 'x' }] }, async () => ({ name: 'اختبار' }));
  assert.equal(r.ok, true);
  assert.equal(r.usedSecondKey, true);
  assert.equal(f.calls[0].model, f.calls[1].model, 'نفس الموديل على المفتاحين');
  assert.equal(f.calls[0].key, 'K1');
  assert.equal(f.calls[1].key, 'K2');
  assert.ok(store.logs.some((l) => l.indexOf('مفتاح 2/2') >= 0), 'السجل بيقول إنه حوّل للمفتاح التاني');
});

test('كل مفاتيح المشاريع بتتجرّب قبل ما نسيب الموديل', async () => {
  process.env.GROQ_API_KEY = 'G';
  process.env.OPENROUTER_API_KEY = 'O';
  const f = mkFetch((url, key) => (key === 'K3' ? 200 : 429));
  const r = await run(f, ['K1', 'K2', 'K3']);
  assert.equal(r.ok, true);
  assert.deepEqual(f.calls.map((c) => c.key), ['K1', 'K2', 'K3']);
  assert.ok(f.calls.every((c) => c.model === 'gemini-3.5-flash-lite'));
});

test('Groq في الوسط مش أول محطة: بتوصل له بعد ما جوجل تقع', async () => {
  process.env.GROQ_API_KEY = 'G';
  process.env.OPENROUTER_API_KEY = 'O';
  const f = mkFetch((url) => (url.indexOf('groq') >= 0 ? 200 : 503));
  const r = await run(f, ['K1']);
  assert.equal(r.ok, true);
  assert.equal(r.provider, 'groq');
  const first = f.calls[0];
  assert.ok(first.url.indexOf('generativelanguage') >= 0, 'المحاولة الأولى جوجل');
});

test('OpenRouter آخراً ومعه موديل واحد شغال: مفيش gemma', async () => {
  process.env.GROQ_API_KEY = 'G';
  process.env.OPENROUTER_API_KEY = 'O';
  const f = mkFetch((url) => (url.indexOf('openrouter') >= 0 ? 200 : 429));
  const r = await run(f, ['K1']);
  assert.equal(r.ok, true);
  assert.equal(r.provider, 'openrouter');
  assert.equal(r.model, 'nvidia/nemotron-3-ultra-550b-a55b:free');
  assert.ok(!f.calls.some((c) => /gemma/i.test(c.model)), 'ولا محاولة على موديل gemma');
});

test('صورة الدرس: مفيش موديل gemma في مسار الصور كذلك', async () => {
  process.env.GROQ_API_KEY = 'G';
  process.env.OPENROUTER_API_KEY = 'O';
  const f = mkFetch((url) => (url.indexOf('openrouter') >= 0 ? 200 : 429));
  gen._resetBreakerForTests();
  const r = await gen.handle(mkStore(), f, ['K1'], { parts: [{ inlineData: { mimeType: 'image/png', data: 'AA==' } }] }, async () => ({ name: 'اختبار' }));
  assert.equal(r.ok, true);
  assert.ok(!f.calls.some((c) => /gemma/i.test(c.model)));
});

test('قايمة المفاتيح ما بتقفزش اسم: GEMINI_API_KEY_3 بيتقرا', () => {
  const keysMod = require('../api/_gemini-keys');
  assert.deepEqual(keysMod.OWN.concat(keysMod.LEGACY), [
    'GEMINI_API_KEY_3', 'GEMINI_API_KEY_4', 'GEMINI_API_KEY_5', 'GEMINI_API_KEY_6',
    'GEMINI_API_KEY_7', 'GEMINI_API_KEY_8', 'GEMINI_API_KEY', 'GEMINI_API_KEY_2',
  ]);
  process.env.GEMINI_API_KEY_3 = 'K3';
  try { assert.ok(keysMod.ownKeys().indexOf('K3') >= 0, 'المفتاح الثالث لازم يتقرا'); }
  finally { delete process.env.GEMINI_API_KEY_3; }
});
