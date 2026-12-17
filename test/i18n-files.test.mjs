import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import EN from '../src/i18n/en.js';
import { tr, trIn, setCurrentLang, dirOf, normLang } from '../src/lib/i18n-core.js';
import { TRIGGERS, GRADES, SUBJECTS, toAr } from '../src/lib/constants.js';
import { ONLINE_EXTRA, triggersFor, MODES } from '../src/lib/modes.js';
import { buildPromptEn, buildTemplateEn } from '../src/lib/plan-en.js';
import { buildTemplate } from '../src/lib/plan.js';
import { serializeProject, parseProject, projectFileName } from '../src/lib/project.js';

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk('src').filter((f) => /\.jsx?$/.test(f) && !f.includes('i18n') && !f.endsWith('plan-en.js'));

test('every tr() literal in src has an English entry', () => {
  const missing = new Set();
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\btr\(\s*'((?:[^'\\]|\\.)*)'/g)) {
      const k = m[1].replace(/\\'/g, "'");
      if (/[؀-ۿ]|^[0-9]+$/.test(k) && !(k in EN)) missing.add(k);
    }
  }
  assert.deepEqual([...missing], []);
});

test('data labels and triggers all translate; Arabic never leaks into English values', () => {
  const all = [...GRADES, ...SUBJECTS, ...TRIGGERS.flatMap((t) => [t.name, t.desc]), ...ONLINE_EXTRA.flatMap((t) => [t.name, t.desc]),
    ...MODES.flatMap((m) => [m.label, m.hint]), ...triggersFor('online').map((t) => t.desc)];
  for (const k of all) { assert.ok(k in EN, 'missing: ' + k); assert.ok(!/[؀-ۿ]/.test(EN[k]), 'arabic in english: ' + k); }
  for (const [k, v] of Object.entries(EN)) assert.ok(!/[؀-ۿ]/.test(v) || k === 'لغتي', 'arabic in value: ' + k);
});

test('reference wording for the seven triggers', () => {
  assert.equal(trIn('en', TRIGGERS[0].name), 'Discovery Gap');
  assert.equal(trIn('en', TRIGGERS[6].desc), 'Attention comes from social friction, disagreement and evidence.');
  assert.equal(TRIGGERS.length, 7);
});

test('tr: Arabic default is untouched, vars fill, unknown falls back', () => {
  setCurrentLang('ar');
  assert.equal(tr('إلغاء'), 'إلغاء');
  assert.equal(tr('قسم {name}', { name: 'بنين' }), 'قسم بنين');
  assert.equal(toAr('45'), '٤٥');
  setCurrentLang('en');
  assert.equal(tr('إلغاء'), 'Cancel');
  assert.equal(tr('قسم {name}', { name: 'Boys' }), 'Boys section');
  assert.equal(tr('نص غير موجود'), 'نص غير موجود');
  assert.equal(toAr('45'), '45');
  setCurrentLang('ar');
  assert.equal(dirOf('en'), 'ltr'); assert.equal(dirOf('ar'), 'rtl'); assert.equal(normLang('xx'), 'ar');
});

test('English plan builders produce English, Arabic builder unchanged by lang', () => {
  const f = { subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: 'Fractions', duration: '45', notes: '', lessonText: '', mode: 'inperson', lang: 'en' };
  const act = new Set(TRIGGERS.slice(0, 2).map((t) => t.id));
  const tpl = buildTemplate(f, act);
  assert.equal(tpl, buildTemplateEn(f, act));
  assert.ok(!/[؀-ۿ]/.test(tpl), 'template has arabic');
  assert.ok(tpl.includes('Discovery Gap'));
  assert.ok(buildTemplate({ ...f, lang: 'ar' }, act).includes('الفضول'));
  assert.ok(typeof buildPromptEn === 'function');
});

test('project file round trip and hostile input', () => {
  const form = { subject: 'علوم', grade: 'الثالث المتوسط', lesson: 'درس', duration: '٤٥', notes: 'ملاحظة', lessonText: 'نص' };
  const txt = serializeProject({ form, mode: 'online', active: new Set(['curiosity', 'chatrace']), plan: '# خطة', lang: 'en' });
  const r = parseProject(txt);
  assert.ok(r.ok);
  assert.deepEqual(r.project.form, { ...form, prep: 'balanced', move: 'moderate', part: 'flex', count: '' });
  assert.equal(r.project.mode, 'online'); assert.equal(r.project.lang, 'en'); assert.equal(r.project.plan, '# خطة');
  assert.deepEqual(r.project.triggers, ['curiosity', 'chatrace']);
  assert.equal(parseProject('').error, 'empty');
  assert.equal(parseProject('not json{').error, 'not_json');
  assert.equal(parseProject('[1,2]').error, 'not_project');
  assert.equal(parseProject('{"app":"other","version":1}').error, 'not_project');
  assert.equal(parseProject('{"app":"mohandis-alhosas","version":99}').error, 'newer_version');
  assert.equal(parseProject('x'.repeat(2 * 1024 * 1024 + 1)).error, 'too_big');
  const bad = parseProject(JSON.stringify({ app: 'mohandis-alhosas', version: 1, mode: 'zzz', form: { grade: 'x', lesson: 5, notes: 'a'.repeat(5000) }, triggers: ['curiosity', 'evil', 7], plan: 9 }));
  assert.ok(bad.ok);
  assert.equal(bad.project.mode, 'inperson'); assert.equal(bad.project.form.grade, 'الثاني الابتدائي');
  assert.equal(bad.project.form.notes.length, 1000); assert.deepEqual(bad.project.triggers, ['curiosity']);
  assert.equal(parseProject('\uFEFF' + txt).ok, true);
});

test('project file name is safe', () => {
  const n = projectFileName('جمع/طرح: "درس"?', new Date('2026-12-06T10:00:00Z'));
  assert.match(n, /^mohandis-[^\\/:*?"<>|]+-2026-12-06\.json$/);
  assert.equal(projectFileName('', new Date('2026-12-06T10:00:00Z')), 'mohandis-plan-2026-12-06.json');
});

test('attention engineering is add-only: off = unchanged, on = original plus extra sections', async () => {
  const { buildPrompt } = await import('../src/lib/plan.js');
  const { ATTN_SECTIONS_AR, ATTN_SECTIONS_EN } = await import('../src/lib/attention.js');
  const base = { subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: 'الكسور', duration: '٤٥', notes: '', lessonText: '', mode: 'inperson' };
  const act = new Set(TRIGGERS.map((t) => t.id));
  const off = buildPrompt(base, act);
  assert.equal(buildPrompt({ ...base, attn: false }, act), off);
  const on = buildPrompt({ ...base, attn: true }, act);
  assert.ok(on.startsWith(off));
  for (const h of ATTN_SECTIONS_AR) assert.ok(on.includes('## ' + h), h);
  const onEn = buildPrompt({ ...base, attn: true, lang: 'en' }, act);
  for (const h of ATTN_SECTIONS_EN) assert.ok(onEn.includes('## ' + h), h);
  assert.ok(onEn.includes('Anchor Question') && on.includes('السؤال المرساة'));
  const t0 = buildTemplate(base, act); const t1 = buildTemplate({ ...base, attn: true }, act);
  assert.ok(t1.startsWith(t0) && t1.length > t0.length);
  const t2 = buildTemplate({ ...base, lesson: 'Fractions', attn: true, lang: 'en' }, act);
  assert.ok(!/[؀-ۿ]/.test(t2.slice(buildTemplate({ ...base, lesson: 'Fractions', lang: 'en' }, act).length)));
  assert.equal(parseProject(serializeProject({ form: base, mode: 'inperson', active: [], plan: '', lang: 'ar', attn: false })).project.attn, false);
  assert.equal(parseProject(JSON.stringify({ app: 'mohandis-alhosas', version: 1 })).project.attn, true);
});

test('lesson extras: defaults change nothing, choices add lines in both languages, bad values are cleaned', async () => {
  const { buildPrompt } = await import('../src/lib/plan.js');
  const { normExtras, normPhases, normCount, extrasPrompt } = await import('../src/lib/lesson-extras.js');
  const base = { subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: 'الكسور', duration: '٤٥', notes: '', lessonText: '', mode: 'inperson' };
  const act = new Set(TRIGGERS.map((t) => t.id));
  const plain = buildPrompt(base, act);
  assert.equal(buildPrompt({ ...base, prep: 'balanced', move: 'moderate', part: 'flex', count: '', phases: {} }, act), plain);
  const on = buildPrompt({ ...base, prep: 'wow', move: 'active', part: 'pairs', count: '٢٥', phases: { open: ['curiosity', 'mystery'], refocus: ['debate'] }, phaseModes: { open: 'online' } }, act);
  assert.ok(on.startsWith(plain) && on.includes('عدد الطلاب: 25') && on.includes('شرارة البداية (أونلاين): الفضول + الغموض') && on.includes('إعادة التركيز: رأيك ضد رأيي'));
  const en = extrasPrompt('en', { prep: 'low', move: 'calm', part: 'group', count: '30' }, { rehook: ['mystery', 'chatrace'] });
  assert.ok(en.includes('Low prep') && en.includes('Number of students: 30') && en.includes('Re-Hook: Mystery File + Chat Race') && !/[؀-ۿ]/.test(en));
  assert.deepEqual(normExtras({ prep: 'x', move: 5, part: null, count: '0' }), { prep: 'balanced', move: 'moderate', part: 'flex', count: '' });
  assert.equal(normCount('١٢٣٤٥'), '123'); assert.equal(normCount('abc'), '');
  assert.deepEqual(normPhases({ open: 'curiosity', rehook: 'zzz', refocus: 7 }), { open: ['curiosity'] });
  assert.deepEqual(normPhases({ open: ['curiosity', 'curiosity', 'x', 'debate'] }), { open: ['curiosity', 'debate'] });
  assert.deepEqual(normPhases({ open: 'chatrace' }, ['curiosity']), {});
  const r = parseProject(serializeProject({ form: { ...base, prep: 'wow', move: 'calm', part: 'solo', count: '20' }, mode: 'inperson', active: [], plan: '', lang: 'ar', phases: { open: ['mystery'] }, phaseModes: { open: 'both', rehook: 'zz' } }));
  assert.equal(r.project.form.prep, 'wow'); assert.equal(r.project.form.count, '20'); assert.deepEqual(r.project.phases, { open: ['mystery'] }); assert.deepEqual(r.project.phaseModes, { open: 'both' });
});

test('derived lesson mode: online only when all three phases are online', async () => {
  const { deriveMode } = await import('../src/lib/lesson-extras.js');
  assert.equal(deriveMode({ open: 'online', rehook: 'online', refocus: 'online' }), 'online');
  assert.equal(deriveMode({ open: 'online', rehook: 'both', refocus: 'online' }), 'inperson');
  assert.equal(deriveMode({}), 'inperson');
  assert.equal(deriveMode(undefined), 'inperson');
  // old project files (no phaseModes, mode online) still open
  const r = parseProject(JSON.stringify({ app: 'mohandis-alhosas', version: 1, mode: 'online', form: {}, triggers: ['curiosity'] }));
  assert.ok(r.ok); assert.equal(r.project.mode, 'online'); assert.deepEqual(r.project.phaseModes, {}); assert.deepEqual(r.project.phases, {});
});

test('teacher filter labels all translate', async () => {
  const { filterOptions } = await import('../src/lib/teachers.js');
  const U = (school, section, stage) => ({ name: 'x', email: 'x@y.z', status: 'active', school, section, stage });
  const o = filterOptions([U('مدارس الرقي', 'بنين', 'ابتدائية'), U('', '', ''), U('مدارس الرقي', 'بنات', 'ثانوية')]);
  const labels = [...o.school, ...o.stage, ...o.section].map((x) => x.label);
  for (const l of labels) assert.ok(l in EN || !/[؀-ۿ]/.test(l), 'untranslated: ' + l);
  for (const l of ['كل المدارس', 'كل المراحل', 'بنين وبنات', 'مسح الفلاتر', 'فلترة المعلمين', 'المدرسة', 'المرحلة']) assert.ok(l in EN, 'missing: ' + l);
});
