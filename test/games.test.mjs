import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { GAMES_SOURCES, GAMES_TARGETS, gamesSource, gamesTarget, lineDirection } from '../src/lib/games-step.js';

const raw = fs.readFileSync('src/data/games-prompt.txt', 'utf8');
const panel = fs.readFileSync('src/ui/GamesPanel.jsx', 'utf8');
const shell = fs.readFileSync('src/layout/AppShell.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');

/* أمر المعلم مرجع يُعرض ويُنسخ حرفياً. البصمة المحفوظة هي بصمة نصه كما أرسله،
   فلا يمر تغيير حرف واحد: لا تصحيح إملائي، لا اختصار، لا تحويل لعلامات تنصيص ذكية. */
test('the games prompt is stored verbatim, byte for byte', () => {
  /* ١٧٦٧٨ حرفاً عربياً، و٨ إيموجي داخل النص تُحسب وحدتين لكل منها: الطول في جافاسكربت ١٧٦٨٦ */
  assert.equal(raw.length, 17686);
  assert.equal((raw.match(/[\u{10000}-\u{10FFFF}]/gu) || []).length, 8, 'his emoji survive untouched');
  assert.equal(crypto.createHash('sha256').update(raw, 'utf8').digest('hex'),
    '1690c9592c8d9488fa05f07d5455fa71f88c343519c0dcc0000cbd2359d6b7c2');
  assert.ok(raw.startsWith('اعتمد على الملفات المرفقة بالفعل في هذه المحادثة:'), raw.slice(0, 40));
  assert.ok(raw.trimEnd().endsWith('READY FOR SMART BOARD.'), 'the ending is intact');
  assert.ok(!raw.includes('\r'), 'no CRLF');
  assert.ok(!raw.includes('"'), 'no straight quote may be added or substituted');
  assert.equal((raw.match(/[“”]/g) || []).length, 4, 'his own curly quotes stay as he typed them');
  assert.ok(raw.includes('━━━━━━━━━━━━━━━━━━') && raw.includes('→'), 'separators and arrows kept');
  assert.ok(raw.split('\n').length === 1313, 'line count kept');
});

test('the prompt lives in a data file, not inlined in the screen', () => {
  assert.ok(panel.includes("from '../data/games-prompt.txt?raw'"));
  assert.ok(!panel.includes('اعتمد على الملفات المرفقة بالفعل'), 'prompt must not be pasted into the component');
  assert.ok(panel.includes('className="deck-prompt games-prompt"'), 'readable prompt box');
  assert.ok(panel.includes('نسخ الأمر'), 'copy button');
  assert.doesNotMatch(panel, /\.slice\(\s*0\s*,\s*\d+/, 'the prompt is never cut to a fixed length');
  assert.doesNotMatch(panel, /substring|substr\(|truncat/i, 'no truncation anywhere in the panel');
});

test('each line of the prompt gets its own reading direction, without touching the text', () => {
  /* السطر العربي يُقرأ من اليمين، والسطر الإنجليزي من اليسار، والمختلط يتبع أكثره */
  assert.equal(lineDirection('اعتمد على الملفات المرفقة بالفعل في هذه المحادثة:'), 'rtl');
  assert.equal(lineDirection('- ملف الدرس الأصلي.'), 'rtl');
  assert.equal(lineDirection('Triggers'), 'ltr');
  assert.equal(lineDirection('Micro Games'), 'ltr');
  assert.equal(lineDirection('Attention Spark Plan = المرجع الأساسي والنهائي لكل:'), 'rtl');
  assert.equal(lineDirection('- Attention Spark Plan الخاصة بنفس الدرس.'), 'ltr');
  assert.equal(lineDirection(''), 'auto');
  assert.equal(lineDirection('   '), 'auto');
  /* العرض وحده تغيّر: النص نفسه يُعرض سطراً سطراً بلا حرف زائد */
  assert.match(panel, /prompt\.split\('\\n'\)\.map/);
  assert.match(panel, /<span key=\{i\} className="gp-line" dir=\{lineDirection\(line\)\}>\{line\}<\/span>/);
  assert.ok(!panel.includes('\u200b'), 'no invisible character is added to his text');
});

test('the copy action hands over the whole prompt', () => {
  assert.match(panel, /writeClipboard\(prompt\)/, 'copies the full prompt value');
  /* بأمر المعلم ٢٢ ديسمبر: يُضاف قبل أمره كتلة أمثلة المحفزات في مادة الدرس، وأمره يبقى كاملاً بعده كما هو */
  assert.ok(panel.includes('String(GAMES_PROMPT || \'\')'), 'his prompt read whole from the data file');
  assert.match(panel, /\[examples, EXAMPLES_END_AR, String\(GAMES_PROMPT/, 'examples first, his prompt whole after them');
});

test('his four steps are written in formal Arabic, in his order', () => {
  const i1 = panel.indexOf('انسخ الأمر.');
  const i2 = panel.indexOf('ضعه في ChatGPT في نفس المحادثة التي تحتوي على ملف الخطة وملف الدرس.');
  const i3 = panel.indexOf('ستحصل على أمر احترافي لتصميم الألعاب وتجميعها.');
  const i4 = panel.indexOf('خذ الأمر الناتج وضعه في Claude أو Gemini للحصول على اللعبة.');
  assert.ok(i1 > 0 && i2 > i1 && i3 > i2 && i4 > i3, 'the four steps in order');
  assert.ok(panel.includes('الأمر طويل بقصد، فانسخه كاملاً دون اختصار.'), 'the length warning is there');
  /* فصحى لا عامية: كلمات مصرية شائعة ممنوعة في نصوص هذه الخطوة */
  const stepsBlock = panel.slice(i1, i4 + 120);
  for (const w of ['هتعمل', 'هتلاقي', 'خد ', 'بتاع', 'كده', 'دلوقتي', 'مش ']) assert.ok(!stepsBlock.includes(w), 'dialect word: ' + w);
});

test('the step sits after the presentation step and opens from the shell', () => {
  const nav = shell.slice(shell.indexOf('export const NAV'), shell.indexOf('export default function AppShell'));
  assert.ok(nav.indexOf("id: 'deck'") < nav.indexOf("id: 'games'"), 'games comes after the presentation step');
  assert.ok(nav.includes("panel: 'games'"));
  assert.ok(planner.includes("steps.request === 'games'"));
  assert.ok(planner.includes('<GamesPanel'));
  assert.ok(planner.includes("tr('٨ · تصميم الألعاب')"), 'reaches the plan screen toolbar');
  assert.ok(panel.includes("tr('٨ تصميم الألعاب')"), 'numbered eighth in the chain, after the explainer step');
});

test('the step is hidden until a lesson plan exists', () => {
  assert.match(shell, /needsPlan: true/);
  assert.match(shell, /\(!n\.needsPlan \|\| hasPlan\)/, 'navigation drops it without a plan');
  assert.match(planner, /steps\?\.setHasPlan\?\.\(Boolean\(plan\.trim\(\)\)\)/, 'the plan state is shared');
  assert.match(panel, /if \(!open\) return null;/);
  assert.ok(panel.includes("tr('لا توجد خطة بعد: ولّد الخطة أولاً ثم عد إلى هذه الخطوة.')"), 'and it never shows a bare prompt');
});

test('the route list opens ChatGPT first, then Claude or Gemini', () => {
  assert.equal(gamesSource('chatgpt').url, 'https://chatgpt.com/');
  assert.equal(gamesTarget('claude').url, 'https://claude.ai/new');
  assert.equal(gamesTarget('gemini').url, 'https://gemini.google.com/app');
  assert.equal(gamesSource('missing').id, GAMES_SOURCES[0].id);
  assert.equal(gamesTarget('missing').id, GAMES_TARGETS[0].id);
  for (const p of [...GAMES_SOURCES, ...GAMES_TARGETS]) for (const k of ['id', 'name', 'url']) assert.ok(p[k], p.id + ' missing ' + k);
  assert.match(panel, /GAMES_SOURCES\.map/, 'sources render from the list');
  assert.match(panel, /GAMES_TARGETS\.map/, 'targets render from the list');
  const chat = panel.indexOf('GAMES_SOURCES.map');
  const claude = panel.indexOf('GAMES_TARGETS.map');
  assert.ok(chat > 0 && claude > chat, 'ChatGPT comes before the game makers');
  const tail = panel.slice(claude, claude + 400);
  assert.match(tail, /target="_blank"/);
  assert.match(tail, /rel="noopener noreferrer"/);
});
