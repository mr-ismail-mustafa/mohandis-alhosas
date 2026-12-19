import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toAr, fromAr, TRIGGERS } from '../src/lib/constants.js';
import { renderMarkdown } from '../src/lib/markdown.js';
import { buildTemplate, buildPrompt, stripEmoji, chosen } from '../src/lib/plan.js';
import { resolveInitialTheme } from '../src/lib/theme.js';
import { writeClipboard } from '../src/lib/clipboard.js';

test('Arabic digit helpers round-trip', () => {
  assert.equal(toAr('45 min'), '٤٥ min');
  assert.equal(fromAr('٤٥'), '45');
  assert.equal(fromAr(toAr(120)), '120');
});

test('theme: stored choice wins, else device preference', () => {
  assert.equal(resolveInitialTheme('day', false), 'day');
  assert.equal(resolveInitialTheme('night', true), 'night');
  assert.equal(resolveInitialTheme(null, true), 'day');
  assert.equal(resolveInitialTheme('junk', false), 'night');
});

test('stripEmoji removes emoji and keeps Arabic text', () => {
  assert.equal(stripEmoji('مرحبا \u{1F600} بكم \u2728'), 'مرحبا  بكم ');
  assert.equal(stripEmoji('خطة الحصة'), 'خطة الحصة');
});

test('markdown renders headings, lists, tables and escapes html', () => {
  const h = renderMarkdown('## عنوان\n- بند\n\n<script>x</script>');
  assert.match(h, /<h2/);
  assert.match(h, /<li/);
  assert.doesNotMatch(h, /<script>/);
});

test('template plan contains all seven triggers and no emoji', () => {
  const t = buildTemplate({ subject: 'رياضيات', grade: 'الثاني', lesson: 'الجمع', duration: '٤٥', notes: '', lessonText: '' }, new Set(TRIGGERS.map((x) => x.id)));
  assert.equal(TRIGGERS.length, 7);
  assert.doesNotMatch(t, /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u);
  assert.match(buildPrompt({ subject: 'رياضيات', grade: 'الثاني', lesson: 'الجمع', duration: '٤٥', notes: '', lessonText: '' }, new Set(TRIGGERS.map((x) => x.id))), /إيموجي/);
});

test('no emoji anywhere in src/ or index.html', () => {
  const re = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{FE0F}]/u;
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  /* ملفات ألعاب المعلم (src/data/games) محتوى ألعابه كما وصلت، وليست واجهة البرنامج */
  const files = [...walk('src'), 'index.html'].filter((f) => /\.(jsx?|css|html)$/.test(f)).filter((f) => !f.includes('src/data/games/'));
  for (const f of files) {
    const bad = fs.readFileSync(f, 'utf8').split('\n').findIndex((l) => re.test(l));
    // plan.js holds the emoji-stripping regex as escapes, so literal emoji must still be absent
    assert.equal(bad, -1, `emoji found in ${f}:${bad + 1}`);
  }
});

import { MODES, triggersFor, ONLINE_EXTRA, allTriggers } from '../src/lib/modes.js';
const base = { subject: 'رياضيات', grade: 'الثاني', lesson: 'الجمع', duration: '٤٥', notes: '', lessonText: '' };

test('modes: in-person shows the seven, online shows adapted seven plus extras', () => {
  assert.equal(MODES.length, 2);
  assert.equal(triggersFor('inperson').length, 7);
  const on = triggersFor('online');
  assert.ok(on.length > 7);
  assert.equal(on.length, 7 + ONLINE_EXTRA.length);
  assert.notEqual(on[0].desc, triggersFor('inperson')[0].desc, 'online descriptions are adapted');
  assert.equal(new Set(allTriggers().map((t) => t.id)).size, allTriggers().length, 'trigger ids are unique');
});

test('prompt adapts to the chosen mode', () => {
  const all = (m) => new Set(triggersFor(m).map((t) => t.id));
  const inp = buildPrompt({ ...base, mode: 'inperson' }, all('inperson'));
  const onl = buildPrompt({ ...base, mode: 'online' }, all('online'));
  assert.match(inp, /حضوري/);
  assert.doesNotMatch(inp, /سباق الدردشة/);
  assert.match(onl, /أونلاين/);
  assert.match(onl, /سباق الدردشة/);
  assert.match(onl, /الغرف المصغرة/);
  assert.equal(buildPrompt(base, all('inperson')), inp, 'mode defaults to in-person');
});

test('chosen() falls back to the mode list and ignores other modes ids', () => {
  assert.equal(chosen(new Set(), 'online').length, triggersFor('online').length);
  assert.equal(chosen(new Set(['chatrace']), 'inperson').length, 7);
  assert.deepEqual(chosen(new Set(['chatrace']), 'online').map((t) => t.id), ['chatrace']);
});

import { SCHOOLS, OTHER_SCHOOL, STAGES, SECTIONS } from '../src/lib/constants.js';
import { groupTeachers, stageName, UNSPECIFIED } from '../src/lib/teachers.js';

test('registration constants: AlRoqi first, three stages, two sections', () => {
  assert.equal(SCHOOLS[0], 'مدارس الرقي');
  assert.equal(OTHER_SCHOOL, 'أخرى');
  assert.deepEqual(STAGES.map((x) => x.id), ['ابتدائية', 'متوسطة', 'ثانوية']);
  assert.deepEqual(SECTIONS, ['بنين', 'بنات']);
});

const T = (name, school, section, stage) => ({ name, email: name + '@s.sa', status: 'active', school, section, stage });

test('groupTeachers nests school -> section -> stage with counts', () => {
  const g = groupTeachers([
    T('أ', 'مدارس الرقي', 'بنين', 'ابتدائية'),
    T('ب', 'مدارس الرقي', 'بنين', 'ابتدائية'),
    T('ج', 'مدارس الرقي', 'بنات', 'ثانوية'),
    T('د', 'مدارس النور', 'بنين', 'متوسطة'),
  ]);
  assert.equal(g.length, 2);
  assert.equal(g[0].school, 'مدارس الرقي', 'AlRoqi first');
  assert.equal(g[0].count, 3);
  assert.deepEqual(g[0].sections.map((x) => x.section), ['بنين', 'بنات'], 'boys before girls');
  assert.equal(g[0].sections[0].stages[0].count, 2);
  assert.equal(g[1].school, 'مدارس النور');
  assert.equal(g[1].sections[0].stages[0].stage, 'متوسطة');
});

test('groupTeachers: legacy users without fields fall under UNSPECIFIED last', () => {
  const g = groupTeachers([T('قديم', '', '', ''), T('أ', 'مدارس الرقي', 'بنين', 'ابتدائية')]);
  assert.equal(g[0].school, 'مدارس الرقي');
  assert.equal(g[1].school, UNSPECIFIED);
  assert.equal(g[1].sections[0].section, UNSPECIFIED);
  assert.equal(g[1].sections[0].stages[0].stage, UNSPECIFIED);
  assert.equal(g[1].sections[0].stages[0].users[0].name, 'قديم');
});

test('groupTeachers: stages ordered primary -> middle -> high, unknown last', () => {
  const g = groupTeachers([T('أ', 'مدارس الرقي', 'بنين', 'ثانوية'), T('ب', 'مدارس الرقي', 'بنين', 'ابتدائية'), T('ج', 'مدارس الرقي', 'بنين', 'متوسطة')]);
  assert.deepEqual(g[0].sections[0].stages.map((x) => x.stage), ['ابتدائية', 'متوسطة', 'ثانوية']);
});

test('groupTeachers: empty input and stageName helper', () => {
  assert.deepEqual(groupTeachers([]), []);
  assert.deepEqual(groupTeachers(null), []);
  assert.equal(stageName('ابتدائية'), 'الابتدائية');
  assert.equal(stageName(''), UNSPECIFIED);
});

import { validateRegister, serverField, REQUIRED } from '../src/lib/register.js';

const okReg = { name: 'محمد أحمد علي الغامدي', email: 'm@s.sa', school: 'مدارس الرقي', otherSchool: '', stage: 'ابتدائية', section: 'بنين', pw: 'pass12345', pw2: 'pass12345' };

test('validateRegister: complete data passes', () => {
  assert.deepEqual(validateRegister(okReg), {});
  assert.deepEqual(validateRegister({ ...okReg, school: 'أخرى', otherSchool: 'مدارس النور' }), {});
});

test('validateRegister: every missing field gets its own required message', () => {
  assert.equal(validateRegister({ ...okReg, name: '' }).name, REQUIRED);
  assert.equal(validateRegister({ ...okReg, name: '   ' }).name, REQUIRED);
  assert.equal(validateRegister({ ...okReg, email: '' }).email, REQUIRED);
  assert.equal(validateRegister({ ...okReg, email: 'notanemail' }).email, 'اكتب بريداً صحيحاً');
  assert.equal(validateRegister({ ...okReg, school: 'أخرى', otherSchool: '' }).school, REQUIRED);
  assert.equal(validateRegister({ ...okReg, school: 'أخرى', otherSchool: '  ' }).school, REQUIRED);
  assert.equal(validateRegister({ ...okReg, stage: '' }).stage, REQUIRED);
  assert.equal(validateRegister({ ...okReg, section: '' }).section, REQUIRED);
  assert.equal(validateRegister({ ...okReg, pw: '' }).pw, REQUIRED);
  assert.equal(validateRegister({ ...okReg, pw: 'short' }).pw, undefined); // أي كلمة غير فارغة تُقبل
  assert.equal(validateRegister({ ...okReg, pw2: '' }).pw2, REQUIRED);
  assert.equal(validateRegister({ ...okReg, pw2: 'different1' }).pw2, 'كلمتا المرور غير متطابقتين');
});

test('validateRegister: empty form flags every field at once', () => {
  const e = validateRegister({ name: '', email: '', school: 'أخرى', otherSchool: '', stage: '', section: '', pw: '', pw2: '' });
  assert.deepEqual(Object.keys(e).sort(), ['email', 'name', 'pw', 'pw2', 'school', 'section', 'stage']);
});

test('serverField maps backend field names to UI keys', () => {
  assert.equal(serverField('name'), 'name');
  assert.equal(serverField('password'), 'pw');
  assert.equal(serverField('stage'), 'stage');
  assert.equal(serverField('unknown'), '');
});

import { PLAN_STAGES, stageOfGrade, GRADES as ALL_GRADES } from '../src/lib/constants.js';
test('plan stages: each stage lists only its own grades, together all 12', () => {
  assert.deepEqual(PLAN_STAGES.map((s) => s.grades.length), [6, 3, 3]);
  assert.deepEqual(PLAN_STAGES.flatMap((s) => s.grades), ALL_GRADES);
  assert.ok(PLAN_STAGES[0].grades.every((g) => g.includes('الابتدائي')));
  assert.ok(PLAN_STAGES[1].grades.every((g) => g.includes('المتوسط')));
  assert.ok(PLAN_STAGES[2].grades.every((g) => g.includes('الثانوي')));
  assert.equal(stageOfGrade('الثاني المتوسط'), 'متوسط');
  assert.equal(stageOfGrade('الثالث الثانوي'), 'ثانوي');
  assert.equal(stageOfGrade('غير معروف'), 'ابتدائي');
});

import { normalizeAr, filterTeachers, filterOptions, FILTER_ALL, matchesQuery } from '../src/lib/teachers.js';

const U = (name, school, section, stage, email) => ({ name, email: email || name.replace(/\s/g, '') + '@s.sa', status: 'active', school, section, stage });
const roster = [
  U('أحمد محمد', 'مدارس الرقي', 'بنين', 'ابتدائية', 'ahmed@s.sa'),
  U('إسماعيل مصطفى عامر', 'مدارس الرقي', 'بنين', 'متوسطة', 'ismail@s.sa'),
  U('آمنة علي', 'مدارس الرقي', 'بنات', 'ابتدائية', 'amna@s.sa'),
  U('فاطمة الزهراء', 'مدارس النور', 'بنات', 'ثانوية', 'fatma@noor.sa'),
  U('معلم قديم', '', '', '', 'old@s.sa'),
  U('أحمد القديم', '', '', '', 'old2@s.sa'),
];
const names = (r) => r.map((u) => u.name);

test('normalizeAr: hamza, taa marbuta, yaa, diacritics, tatweel, digits, case', () => {
  assert.equal(normalizeAr('إسماعيل'), normalizeAr('اسماعيل'));
  assert.equal(normalizeAr('أحمد'), normalizeAr('احمد'));
  assert.equal(normalizeAr('فاطمة'), normalizeAr('فاطمه'));
  assert.equal(normalizeAr('مصطفى'), normalizeAr('مصطفي'));
  assert.equal(normalizeAr('مُحَمَّد'), normalizeAr('محمد'));
  assert.equal(normalizeAr('مـــحمد'), 'محمد');
  assert.equal(normalizeAr('معلم ١٢'), 'معلم 12');
  assert.equal(normalizeAr('  A  B '), 'a b');
  assert.equal(normalizeAr(null), '');
});

test('search: partial names and any word order', () => {
  assert.deepEqual(names(filterTeachers(roster, { query: 'اسماع' })), ['إسماعيل مصطفى عامر']);
  assert.deepEqual(names(filterTeachers(roster, { query: 'عامر اسماعيل' })), ['إسماعيل مصطفى عامر']);
  assert.deepEqual(names(filterTeachers(roster, { query: 'احمد' })), ['أحمد محمد', 'أحمد القديم']);
  assert.deepEqual(names(filterTeachers(roster, { query: 'امنه' })), ['آمنة علي']);
});

test('search: matches email too and ignores case', () => {
  assert.deepEqual(names(filterTeachers(roster, { query: 'NOOR.SA' })), ['فاطمة الزهراء']);
});

test('search: empty query returns everyone; whitespace-only too', () => {
  assert.equal(filterTeachers(roster, { query: '' }).length, 6);
  assert.equal(filterTeachers(roster, { query: '   ' }).length, 6);
  assert.equal(filterTeachers(roster).length, 6);
});

test('search: no match gives empty result; null input safe', () => {
  assert.deepEqual(filterTeachers(roster, { query: 'زززز' }), []);
  assert.deepEqual(filterTeachers(null, { query: 'أ' }), []);
  assert.equal(matchesQuery({}, 'أ'), false);
  assert.equal(matchesQuery({}, ''), true);
});

test('filters: school, stage and section each narrow the list, and combine', () => {
  assert.deepEqual(names(filterTeachers(roster, { school: 'مدارس الرقي' })), ['أحمد محمد', 'إسماعيل مصطفى عامر', 'آمنة علي']);
  assert.deepEqual(names(filterTeachers(roster, { stage: 'ابتدائية' })), ['أحمد محمد', 'آمنة علي']);
  assert.deepEqual(names(filterTeachers(roster, { section: 'بنات' })), ['آمنة علي', 'فاطمة الزهراء']);
  assert.deepEqual(names(filterTeachers(roster, { school: 'مدارس الرقي', stage: 'ابتدائية' })), ['أحمد محمد', 'آمنة علي']);
  assert.deepEqual(names(filterTeachers(roster, { school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنات' })), ['آمنة علي']);
  assert.deepEqual(names(filterTeachers(roster, { school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' })), ['أحمد محمد']);
  assert.deepEqual(filterTeachers(roster, { school: 'مدارس النور', stage: 'ابتدائية' }), []);
  assert.deepEqual(names(filterTeachers(roster, { school: UNSPECIFIED })), ['معلم قديم', 'أحمد القديم']);
  assert.equal(filterTeachers(roster, { school: FILTER_ALL, stage: FILTER_ALL, section: FILTER_ALL }).length, 6);
});

test('filters + query combine, and a filter never widens the search', () => {
  assert.deepEqual(names(filterTeachers(roster, { query: 'احمد', school: 'مدارس الرقي' })), ['أحمد محمد']);
  assert.deepEqual(names(filterTeachers(roster, { query: 'احمد', school: 'مدارس الرقي', section: 'بنات' })), []);
  assert.deepEqual(names(filterTeachers(roster, { query: 'فاطمة', school: 'مدارس الرقي' })), []);
  assert.deepEqual(names(filterTeachers(roster, { query: 'امنه', stage: 'ابتدائية', section: 'بنات' })), ['آمنة علي']);
});

test('legacy accounts with no school/stage/section stay reachable', () => {
  assert.deepEqual(names(filterTeachers(roster, { school: UNSPECIFIED, section: UNSPECIFIED })), ['معلم قديم', 'أحمد القديم']);
  assert.equal(filterTeachers([U('س', 'مدارس الرقي', 'مختلط', 'ابتدائية')], { section: UNSPECIFIED }).length, 1);
});

test('filterOptions: every real value with a count, legacy included', () => {
  const o = filterOptions(roster);
  assert.deepEqual(o.school.map((x) => x.value), ['مدارس الرقي', 'مدارس النور', UNSPECIFIED]);
  assert.deepEqual(o.school.map((x) => x.count), [3, 1, 2]);
  assert.deepEqual(o.stage.map((x) => x.label), ['الابتدائية', 'المتوسطة', 'الثانوية', UNSPECIFIED]);
  assert.deepEqual(o.stage.map((x) => x.value), ['ابتدائية', 'متوسطة', 'ثانوية', UNSPECIFIED]);
  assert.deepEqual(o.section.map((x) => x.value), ['بنين', 'بنات', UNSPECIFIED]);
  assert.deepEqual(o.section.map((x) => x.count), [2, 2, 2]);
  assert.deepEqual(o.all, { school: 6, stage: 6, section: 6 });
});

test('filterOptions: counts follow the other filters, and the lists never hide a value', () => {
  const f = filterOptions(roster, { school: 'مدارس الرقي' });
  // a school never counts itself out, so switching school still shows what you would get
  assert.deepEqual(f.school.map((x) => x.count), [3, 1, 2]);
  assert.deepEqual(f.stage.map((x) => x.count), [2, 1, 0, 0]);
  assert.deepEqual(f.section.map((x) => x.count), [2, 1, 0]);
  assert.equal(f.all.stage, 3);
  assert.equal(f.all.school, 6);
  // an empty combination: the chosen values stay listed with 0 and «الكل» says 0 too
  const g = filterOptions(roster, { school: 'مدارس النور', stage: 'ابتدائية', section: 'بنين' });
  assert.equal(g.all.section, 0);
  assert.ok(g.school.some((x) => x.value === 'مدارس النور' && x.count === 0));
});

test('filterOptions: the search narrows the lists and keeps the chosen value', () => {
  const q = filterOptions(roster, { query: 'احمد' });
  assert.deepEqual(q.school.map((x) => x.value), ['مدارس الرقي', UNSPECIFIED]);
  assert.deepEqual(q.school.map((x) => x.count), [1, 1]);
  assert.deepEqual(q.section.map((x) => x.value), ['بنين', UNSPECIFIED]);
  const g = filterOptions(roster, { query: 'فاطمة', school: 'مدارس الرقي' });
  assert.deepEqual(g.school.map((x) => x.value), ['مدارس الرقي', 'مدارس النور']);
  assert.deepEqual(g.school.map((x) => x.count), [0, 1]);
  assert.deepEqual(filterOptions([]), { all: { school: 0, stage: 0, section: 0 }, school: [], stage: [], section: [] });
});

test('clipboard: a hanging writeText times out and still copies via execCommand', async () => {
  let usedFallback = false;
  const doc = { createElement: () => ({ style: {}, setAttribute() {}, select() {}, remove() {} }), body: { appendChild() {} }, execCommand: () => { usedFallback = true; return true; } };
  const nav = { clipboard: { writeText: () => new Promise(() => {}) } };
  const ok = await writeClipboard('خطة الحصة', { timeoutMs: 30, nav, doc });
  assert.equal(ok, true);
  assert.equal(usedFallback, true);
});

test('clipboard: a rejected writeText falls back too', async () => {
  const doc = { createElement: () => ({ style: {}, setAttribute() {}, select() {}, remove() {} }), body: { appendChild() {} }, execCommand: () => true };
  const nav = { clipboard: { writeText: () => Promise.reject(new Error('denied')) } };
  assert.equal(await writeClipboard('x', { nav, doc }), true);
});

test('clipboard: a working writeText is enough and never touches the document', async () => {
  let seen = null;
  const nav = { clipboard: { writeText: (v) => { seen = v; return Promise.resolve(); } } };
  const doc = { createElement: () => { throw new Error('should not fall back'); } };
  assert.equal(await writeClipboard('خطة', { nav, doc }), true);
  assert.equal(seen, 'خطة');
});

test('clipboard: both paths failing reports false so the toast can say so', async () => {
  const doc = { createElement: () => ({ style: {}, setAttribute() {}, select() {}, remove() {} }), body: { appendChild() {} }, execCommand: () => { throw new Error('nope'); } };
  const nav = { clipboard: { writeText: () => Promise.reject(new Error('denied')) } };
  assert.equal(await writeClipboard('x', { nav, doc }), false);
});
