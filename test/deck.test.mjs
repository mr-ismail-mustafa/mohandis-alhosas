import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { DECK_PATHS, DECK_LINKS, deckPath } from '../src/lib/deck-step.js';

const raw = fs.readFileSync('src/data/deck-prompt.txt', 'utf8');
const panel = fs.readFileSync('src/ui/DeckPanel.jsx', 'utf8');
const shell = fs.readFileSync('src/layout/AppShell.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');

/* البرومبت مرجع المعلم: يُعرض ويُنسخ حرفياً، وأي تعديل عليه عيب.
   البصمة المحفوظة هي بصمة النص كما أرسله، فلا يمر تغيير حرف واحد. */
test('the deck prompt is stored verbatim, byte for byte', () => {
  assert.equal(raw.length, 11853);
  assert.equal(crypto.createHash('sha256').update(raw, 'utf8').digest('hex'),
    'a31cc32ed11e307b91cff3db654ef120208a841a58dc439d087cb36d376d125c');
  assert.ok(raw.startsWith('سأرفع لك ملفين:'), raw.slice(0, 30));
  assert.ok(raw.trimEnd().endsWith('ONE COHERENT ATTENTION-DRIVEN LESSON EXPERIENCE.'));
  assert.ok(!raw.includes('\r'), 'no CRLF');
  assert.ok(raw.includes('→') && raw.includes('—'), 'arrows and dashes kept');
  assert.ok(raw.includes('FINAL REVEAL') && raw.includes('HOOK CONTINUATION'), 'english headings kept');
});

test('the prompt lives in a data file, not inlined in the screen', () => {
  assert.ok(panel.includes("from '../data/deck-prompt.txt?raw'"));
  assert.ok(!panel.includes('سأرفع لك ملفين'), 'prompt must not be pasted into the component');
  assert.ok(panel.includes('className="deck-prompt"'), 'readable panel');
  assert.ok(panel.includes('نسخ البرومبت'), 'copy button');
  assert.ok(panel.includes('path.url'), 'primary button opens the route');
  assert.doesNotMatch(panel, /تنزيل الخطة|نسخ الخطة/); // no plan download inside the step
});

test('the step sits after the follow-up activity and opens from the shell', () => {
  const nav = shell.slice(shell.indexOf('export const NAV'), shell.indexOf('export default function AppShell'));
  assert.ok(nav.indexOf("id: 'activity'") < nav.indexOf("id: 'deck'"), 'deck comes after activity');
  assert.ok(nav.includes("panel: 'deck'"));
  assert.ok(planner.includes("steps.request === 'deck'"));
  assert.ok(planner.includes('<DeckPanel'));
});

test('the NotebookLM link sits beside the Claude one with the exact url he sent', () => {
  const nb = DECK_LINKS.find((l) => l.id === 'notebooklm');
  assert.ok(nb, 'notebooklm link missing');
  assert.equal(nb.url, 'https://notebook.google.com');
  assert.match(panel, /DECK_LINKS\.map/, 'links render from the list');
  const claude = panel.indexOf('href={path.url}');
  const others = panel.indexOf('<a key={l.id}');
  assert.ok(claude > 0 && others > claude, 'notebooklm comes right after the route link');
  const tail = panel.slice(others, others + 400);
  assert.match(tail, /target="_blank"/);
  assert.match(tail, /rel="noopener noreferrer"/);
  assert.match(tail, /className="btn primary"/, 'same visual weight as the Claude link');
});

test('a second design route can be added without rewriting the screen', () => {
  assert.ok(Array.isArray(DECK_PATHS) && DECK_PATHS.length >= 1);
  assert.equal(deckPath('claude').url, 'https://claude.ai/new');
  assert.equal(deckPath('missing').id, DECK_PATHS[0].id);
  for (const p of DECK_PATHS) for (const k of ['id', 'name', 'url']) assert.ok(p[k], p.id + ' missing ' + k);
  assert.ok(/DECK_PATHS\.map/.test(panel), 'paths render from the list');
});
