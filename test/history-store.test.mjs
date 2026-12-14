import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HIST_KEY, addHistory, deleteHistory, loadHistory } from '../src/lib/history-store.js';

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

test('legacy saved plans remain available, reopen as editable records, update in place and delete', async () => {
  globalThis.localStorage = new MemoryStorage();
  globalThis.indexedDB = undefined;
  localStorage.setItem(HIST_KEY, JSON.stringify([{ t: 12, lesson: 'قديم', subj: 'رياضيات', mode: 'inperson', plan: '## خطة قديمة' }]));
  const old = await loadHistory();
  assert.equal(old.length, 1);
  assert.equal(old[0].plan, '## خطة قديمة');
  assert.equal(old[0].lesson, 'قديم');
  const edited = await addHistory({ ...old[0], plan: '## خطة معدّلة', t: 14, form: { lesson: 'قديم' }, files: [] });
  assert.equal(edited.saved, true);
  assert.equal((await loadHistory()).length, 1);
  assert.equal((await loadHistory())[0].plan, '## خطة معدّلة');
  await deleteHistory(edited.id);
  assert.deepEqual(await loadHistory(), []);
});

test('a lesson payload larger than the local-storage quota is excluded; plan metadata still saves with a clear omitted-files status', async () => {
  globalThis.localStorage = new MemoryStorage();
  globalThis.indexedDB = undefined;
  const oversized = { kind: 'image', name: 'book.jpg', mime: 'image/jpeg', data: 'x'.repeat(6 * 1024 * 1024) };
  const saved = await addHistory({ id: 'large', t: 20, lesson: 'درس', subj: 'رياضيات', plan: '## الخطة محفوظة', form: { lesson: 'درس' }, files: [oversized] });
  assert.equal(saved.saved, true);
  assert.equal(saved.filesOmitted, true);
  assert.equal(saved.files.length, 0);
  const raw = localStorage.getItem(HIST_KEY);
  assert.ok(raw.length < 10000);
  assert.ok(!raw.includes(oversized.data.slice(0, 100)));
  assert.equal((await loadHistory())[0].plan, '## الخطة محفوظة');
  const old = await addHistory({ id: 'old', t: 10, lesson: 'قديم', subj: 'رياضيات', plan: '## قديمة محفوظة' });
  assert.equal(old.saved, true);
  assert.ok((await loadHistory()).some((x) => x.plan === '## قديمة محفوظة'));
});

test('quota failure is reported instead of pretending the plan was saved', async () => {
  globalThis.localStorage = new MemoryStorage();
  globalThis.localStorage.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
  globalThis.indexedDB = undefined;
  const saved = await addHistory({ id: 'quota', t: 30, lesson: 'درس', subj: 'رياضيات', plan: '## خطة' });
  assert.equal(saved.saved, false);
});

/* زر «حفظ» كان يمرّر حدث الضغط نفسه كخطة، فيفشل التخزين بلا رسالة (١٤ ديسمبر ٢٠٢٦) */
test('a value that cannot be stored never throws and never pretends the plan was saved', async () => {
  globalThis.localStorage = new MemoryStorage();
  globalThis.indexedDB = undefined;
  const circular = { button: {} };
  circular.button.self = circular;
  const saved = await addHistory({ id: 'bad', t: 40, lesson: 'درس', subj: 'رياضيات', plan: circular });
  assert.equal(saved.saved, false);
  assert.deepEqual(await loadHistory(), []);
});

test('the save button passes no event into saveHist, and saveHist only stores text', () => {
  const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');
  assert.match(planner, /onClick=\{\(\) => saveHist\(\)\}/);
  assert.doesNotMatch(planner, /onClick=\{saveHist\}/);
  assert.match(planner, /const text = typeof planValue === 'string' \? planValue : plan;/);
  assert.match(planner, /plan: text,/);
});
