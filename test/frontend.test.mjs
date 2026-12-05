import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toAr, fromAr, TRIGGERS } from '../src/lib/constants.js';
import { renderMarkdown } from '../src/lib/markdown.js';
import { buildTemplate, buildPrompt, stripEmoji } from '../src/lib/plan.js';
import { resolveInitialTheme } from '../src/lib/theme.js';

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
  const files = [...walk('src'), 'index.html'].filter((f) => /\.(jsx?|css|html)$/.test(f));
  for (const f of files) {
    const bad = fs.readFileSync(f, 'utf8').split('\n').findIndex((l) => re.test(l));
    // plan.js holds the emoji-stripping regex as escapes, so literal emoji must still be absent
    assert.equal(bad, -1, `emoji found in ${f}:${bad + 1}`);
  }
});
