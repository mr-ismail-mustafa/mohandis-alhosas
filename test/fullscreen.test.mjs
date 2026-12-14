import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { enterFullscreen, exitFullscreen, toggleFullscreen, fsElement, fsSupported } from '../src/lib/fullscreen.js';

/* مستند وهمي: يسمح أو يرفض أو لا يوفر الواجهة، حتى نفحص الحالات الثلاث بلا متصفح */
const fakeDoc = (behaviour) => {
  const doc = { fullscreenElement: null };
  doc.documentElement = {
    requestFullscreen: behaviour === 'missing' ? undefined : () => {
      if (behaviour === 'refuse') return Promise.reject(new Error('denied'));
      doc.fullscreenElement = doc.documentElement;
      return Promise.resolve();
    },
  };
  doc.exitFullscreen = () => { doc.fullscreenElement = null; return Promise.resolve(); };
  return doc;
};

test('enter, exit and toggle report what happened', async () => {
  const allow = fakeDoc('allow');
  assert.equal(fsSupported(allow), true);
  assert.deepEqual(await enterFullscreen(allow), { ok: true });
  assert.equal(fsElement(allow), allow.documentElement);
  assert.deepEqual(await exitFullscreen(allow), { ok: true });
  assert.equal(fsElement(allow), null);
  assert.deepEqual(await toggleFullscreen(allow), { ok: true });
});

test('a browser without the API and a refused request are both reported, never silent', async () => {
  const none = fakeDoc('missing');
  assert.equal(fsSupported(none), false);
  assert.deepEqual(await enterFullscreen(none), { ok: false, reason: 'unsupported' });
  const no = fakeDoc('refuse');
  assert.deepEqual(await enterFullscreen(no), { ok: false, reason: 'refused' });
  assert.deepEqual(await exitFullscreen(none), { ok: true }); // لا شيء للخروج منه، وليس خطأ
});

test('the toggle sits on the shell and inside the three lesson steps', () => {
  const shell = fs.readFileSync('src/layout/AppShell.jsx', 'utf8');
  assert.match(shell, /<FullscreenButton \/>/);
  assert.doesNotMatch(shell, /desk-only/, 'the shell button is not hidden on phones');
  assert.match(fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8'), /<FullscreenButton \/>/, 'plan screen');
  for (const f of ['src/ui/HookPanel.jsx', 'src/ui/ActivityPanel.jsx', 'src/ui/DeckPanel.jsx']) {
    const s = fs.readFileSync(f, 'utf8');
    assert.match(s, /<FullscreenButton \/>/, f);
  }
  const btn = fs.readFileSync('src/ui/FullscreenButton.jsx', 'utf8');
  assert.match(btn, /toggleFullscreen/);
  assert.match(btn, /'maximize'/);
  assert.match(btn, /'minimize'/);
  assert.match(btn, /unsupported/); // رسالة واضحة حين يرفض المتصفح
});
