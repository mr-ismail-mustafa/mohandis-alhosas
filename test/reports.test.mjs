import test from 'node:test';
import assert from 'node:assert/strict';
import EN from '../src/i18n/en.js';
import { setCurrentLang } from '../src/lib/i18n-core.js';
import {
  PRESETS, TYPE_LABELS, ACTION_KEYS, dayKey, shiftDay, presetRange, rangeQuery, shortDay, fmtTime,
  maxOf, pct, teacherRows, filterRows, sortRows, csvOf, csvName, fmtNum,
} from '../src/lib/reports.js';

const NOW = new Date('2026-12-25T10:00:00+03:00');

test('presets map to Riyadh days', () => {
  assert.deepEqual(presetRange('today', NOW), { from: '2026-12-25', to: '2026-12-25', all: false });
  assert.deepEqual(presetRange('7', NOW), { from: '2026-12-19', to: '2026-12-25', all: false });
  assert.deepEqual(presetRange('30', NOW), { from: '2026-11-26', to: '2026-12-25', all: false });
  assert.deepEqual(presetRange('all', NOW), { from: '', to: '2026-12-25', all: true });
  assert.equal(presetRange('30', NOW).to, presetRange('30').to === '' ? '' : presetRange('30', NOW).to);
  assert.deepEqual(rangeQuery({ all: true }), { from: 'all', to: '' });
  assert.deepEqual(rangeQuery({ from: '2026-12-01', to: '2026-12-25' }), { from: '2026-12-01', to: '2026-12-25' });
});

test('day key is Riyadh time, not UTC', () => {
  /* ٢٢:٠٠ UTC يوم ٢٤ = ٠١:٠٠ يوم ٢٥ في الرياض */
  assert.equal(dayKey(new Date('2026-12-24T22:00:00Z')), '2026-12-25');
  assert.equal(dayKey(new Date('2026-12-24T20:59:00Z')), '2026-12-24');
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDay('bad', 1), '');
});

test('display helpers', () => {
  setCurrentLang('ar');
  assert.equal(fmtNum(12), '١٢');
  assert.equal(shortDay('2026-12-25'), '٢٥/١٢');
  assert.equal(fmtTime('2026-12-25T09:05:00Z'), '٢٥/١٢ ١٢:٠٥');
  assert.equal(fmtTime('nope'), '—');
  setCurrentLang('en');
  assert.equal(fmtNum(12), '12');
  assert.equal(shortDay('2026-12-25'), '25/12');
  setCurrentLang('ar');
});

test('chart geometry never divides by zero', () => {
  assert.equal(maxOf([], (x) => x), 1);
  assert.equal(maxOf([{ n: 0 }, { n: 7 }], (x) => x.n), 7);
  assert.equal(pct(0, 0), 0);
  assert.equal(pct(5, 10), 50);
  assert.equal(pct(10, 10), 100);
});

const REPORT = {
  range: { from: '2026-12-22', to: '2026-12-25', all: false, days: 4 },
  totals: { teachers: 2, active: 1, pending: 0, revoked: 1, loggedIn: 2, logins: 4, logouts: 1, actions: 3, events: 8, avgLogins: 2 },
  teachers: [
    { name: 'معلم أول', email: 't1@example.com', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين', status: 'active', logins: 2, logouts: 0, actions: 2, lastLogin: '2026-12-23T09:00:00.000Z', lastAction: '2026-12-23T09:20:00.000Z', byType: { plan: 1, video: 1 } },
    { name: 'معلم ثانٍ', email: 't2@example.com', school: 'مدارس الرقي', stage: 'متوسطة', section: 'بنات', status: 'revoked', logins: 2, logouts: 1, actions: 1, lastLogin: '2026-12-25T01:00:00.000Z', lastAction: '2026-12-23T10:05:00.000Z', byType: { deck: 1 } },
  ],
};

test('teacher rows carry the action breakdown and a total', () => {
  const rows = teacherRows(REPORT);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].actionsBreakdown.map((b) => b.type), ['plan', 'video']);
  assert.equal(rows[0].total, 4);
  assert.deepEqual(teacherRows({}), []);
  assert.deepEqual(teacherRows(null), []);
});

test('filter and sort', () => {
  const rows = teacherRows(REPORT);
  assert.equal(filterRows(rows, 'ثانٍ').length, 1);
  assert.equal(filterRows(rows, 't1@').length, 1);
  assert.equal(filterRows(rows, 'مدارس').length, 2);
  assert.equal(filterRows(rows, '  ').length, 2);
  assert.deepEqual(sortRows(rows, 'logins', 'desc').map((r) => r.email), ['t1@example.com', 't2@example.com']);
  assert.deepEqual(sortRows(rows, 'name', 'asc').map((r) => r.name), ['معلم أول', 'معلم ثانٍ']);
  assert.deepEqual(sortRows(rows, 'lastLogin', 'desc').map((r) => r.email), ['t2@example.com', 't1@example.com']);
});

test('CSV: BOM, header, one row per teacher, per-type columns, escaping', () => {
  const csv = csvOf(REPORT, { name: 'الاسم', email: 'البريد', logins: 'الدخولات' });
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  assert.ok(lines[0].startsWith('الاسم,البريد'));
  assert.ok(lines[0].includes('توليد خطة') && lines[0].includes('تنزيل'));
  assert.equal(lines.length, 5); /* رأس + معلمان + سطر فاضي + إجمالي */
  assert.ok(lines[1].startsWith('معلم أول,t1@example.com,مدارس الرقي'));
  assert.ok(lines[1].includes('نشط'));
  assert.ok(lines[4].includes('الإجمالي'));
  /* الفاصلة داخل قيمة تُحاط بعلامات تنصيص */
  const esc = csvOf({ range: REPORT.range, teachers: [{ ...REPORT.teachers[0], name: 'اسم, بفاصلة' }], totals: {} }, {});
  assert.ok(esc.includes('"اسم, بفاصلة"'));
  assert.equal(csvName(REPORT), 'mohandis-report-2026-12-22_2026-12-25.csv');
  assert.equal(csvName({ range: { from: '2026-12-25', to: '2026-12-25' } }), 'mohandis-report-2026-12-25.csv');
});

test('every report label has an English entry', () => {
  for (const k of Object.keys(TYPE_LABELS)) assert.ok(TYPE_LABELS[k] in EN, 'missing: ' + TYPE_LABELS[k]);
  for (const p of PRESETS) assert.ok(p.label in EN, 'missing: ' + p.label);
  for (const k of ACTION_KEYS) assert.ok(k in TYPE_LABELS, 'no label for ' + k);
  for (const [k, v] of Object.entries(EN)) if (k.startsWith('تقرير') || k.startsWith('مخطط') || k.startsWith('توزيع')) assert.ok(!/[\u0600-\u06FF]/.test(v), 'arabic in english: ' + k);
});
