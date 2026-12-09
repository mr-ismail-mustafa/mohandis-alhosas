import test from 'node:test';
import assert from 'node:assert/strict';
import EN from '../src/i18n/en.js';
import { SCENARIOS, buildReadyPrompt, isAiDown, isRetryable, generateWithRetry } from '../src/lib/fallback.js';
import { buildParts } from '../src/lib/plan.js';
import { PREP, MOVE, PART } from '../src/lib/lesson-extras.js';
import { TRIGGERS } from '../src/lib/constants.js';
import { ONLINE_EXTRA, triggersFor } from '../src/lib/modes.js';
import { setCurrentLang } from '../src/lib/i18n-core.js';

const form = { subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: 'الجمع', duration: '٤٥', notes: '', lessonText: 'نص الدرس هنا', prep: 'balanced', move: 'moderate', part: 'flex', count: 3 };
const act = new Set(TRIGGERS.map((t) => t.id));

test('five scenarios, all ids valid for their mode', () => {
  assert.equal(SCENARIOS.length, 5);
  for (const sc of SCENARIOS) {
    assert.ok(PREP.some((x) => x.id === sc.s.prep) && MOVE.some((x) => x.id === sc.s.move) && PART.some((x) => x.id === sc.s.part), sc.id);
    const ok = new Set(triggersFor(sc.s.base).map((t) => t.id).concat(sc.s.base === 'online' ? ONLINE_EXTRA.map((t) => t.id) : []));
    for (const ids of Object.values(sc.s.phases)) for (const id of ids) assert.ok(ok.has(id), sc.id + ':' + id);
    assert.ok(sc.name in EN && sc.hint in EN);
  }
});

test('ready prompt equals the prompt sent to the AI, plus file content', () => {
  const sent = buildParts(form, act, []).map((p) => p.text || '').join('');
  assert.equal(buildReadyPrompt(form, act, []), sent);
  assert.ok(sent.includes('نص الدرس هنا'));
  const withFile = buildReadyPrompt(form, act, [{ kind: 'pdf', name: 'lesson.pdf', mime: 'application/pdf', data: 'AA==' }]);
  assert.ok(withFile.includes('lesson.pdf'));
  assert.ok(buildReadyPrompt(form, act, [{ kind: 'image', name: 'a.png', mime: 'image/png', data: 'AA==' }], 'en').includes('attach'));
});

test('English prompt works', () => {
  setCurrentLang('en');
  const p = buildReadyPrompt({ ...form, lang: 'en' }, act, [], 'en');
  setCurrentLang('ar');
  assert.ok(p.length > 200);
});

test('down classification', () => {
  for (const e of ['busy', 'rate_limited', 'quota', 'model_unavailable', 'not_configured']) assert.equal(isAiDown({ ok: false, error: e }), true, e);
  for (const e of ['unauthorized', 'forbidden', 'revoked', 'validation']) assert.equal(isAiDown({ ok: false, error: e }), false, e);
  assert.equal(isAiDown({ ok: true }), false);
  assert.equal(isAiDown(null, new Error('net')), true);
  assert.equal(isRetryable({ ok: false, error: 'quota' }), false);
  assert.equal(isRetryable({ ok: false, error: 'busy' }), true);
});

test('retry: recovers on 2nd try, reports each retry, stops on non-retryable', async () => {
  let n = 0; const seen = []; const sleeps = [];
  const r = await generateWithRetry(async () => (++n < 2 ? { ok: false, error: 'busy' } : { ok: true, text: 'x' }), { onRetry: (i) => seen.push(i), sleep: async (ms) => sleeps.push(ms) });
  assert.equal(r.result.ok, true); assert.equal(n, 2); assert.deepEqual(seen, [2]); assert.deepEqual(sleeps, [4000]);
  n = 0;
  const a = await generateWithRetry(async () => { n++; return { ok: false, error: 'rate_limited' }; }, { sleep: async () => {} });
  assert.equal(n, 3); assert.equal(a.result.error, 'rate_limited');
  n = 0;
  await generateWithRetry(async () => { n++; return { ok: false, error: 'unauthorized' }; }, { sleep: async () => {} });
  assert.equal(n, 1);
  n = 0;
  const e = await generateWithRetry(async () => { n++; throw new Error('offline'); }, { sleep: async () => {} });
  assert.equal(n, 3); assert.ok(e.err);
});

import { SOURCE_RULE_AR, sourceRuleAr, hasSource } from '../src/lib/plan.js';
test('binding source rule appears only with a lesson source, in both languages and in the ready prompt', () => {
  const f = { subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: 'الطرح', duration: '٤٥', notes: '', lessonText: '', prep: 'balanced', move: 'moderate', part: 'flex', count: '', mode: 'inperson', lang: 'ar', attn: false, phases: {}, phaseModes: {} };
  const img = [{ kind: 'image', name: 'p144.jpg', mime: 'image/jpeg', data: 'AA==' }];
  const verbatim = 'قاعدة ملزمة: ملف الدرس المرفق (صفحات كتاب الرياضيات للدرس) هو المصدر الوحيد للدرس. ابنِ الخطة على أمثله ومداه ومفرداته كما هي، والتزم بحدوده في الأعداد والخطوات، ولا تضف أي محتوى من خارج الملف.';
  assert.ok(SOURCE_RULE_AR.startsWith(verbatim));
  assert.ok(!buildReadyPrompt(f, act, []).includes('قاعدة ملزمة'));
  const withFile = buildReadyPrompt(f, act, img);
  assert.ok(withFile.includes(verbatim) && withFile.includes('p144.jpg'));
  assert.ok(buildReadyPrompt({ ...f, lessonText: 'نص' }, act, []).includes('نص الدرس المكتوب أعلاه هو المصدر الوحيد للدرس'));
  assert.ok(buildParts(f, act, img)[0].text.includes(verbatim) && buildParts(f, act, img)[1].inlineData);
  assert.ok(buildReadyPrompt({ ...f, lang: 'en' }, act, img, 'en').includes('Binding rule'));
  assert.equal(hasSource(f, []), false);
});

test('binding rule is subject-neutral outside maths and file footer lists each file once', () => {
  const f = { subject: 'علوم', grade: 'الثالث الابتدائي', lesson: 'دورة الماء', duration: '٤٥', notes: '', lessonText: 'نص', prep: 'balanced', move: 'moderate', part: 'flex', mode: 'inperson' };
  const r = sourceRuleAr('علوم');
  assert.ok(!r.includes('الرياضيات') && !r.includes('الأعداد'));
  assert.ok(r.includes('هو المصدر الوحيد للدرس') && r.includes('ولا تضف أي محتوى من خارج الملف'));
  assert.equal(sourceRuleAr('رياضيات'), SOURCE_RULE_AR);
  const pages = [1, 2].map((i) => ({ kind: 'image', name: 'book.pdf', pg: i, mime: 'image/jpeg', data: 'AA==' }));
  const rp = buildReadyPrompt(f, act, pages);
  assert.ok(rp.includes(r) && !rp.includes(SOURCE_RULE_AR));
  assert.equal(rp.split('book.pdf').length - 1, 1);
});

import { stripLeak } from '../src/lib/plan.js';
test('stripLeak cuts an appended copy of our own instructions', () => {
  const plan = '## الأهداف\n' + 'س'.repeat(400);
  assert.equal(stripLeak(plan + '\n\nأنت مصمم تعليمي خبير في التدريس ...'), plan);
  assert.equal(stripLeak(plan), plan);
});
