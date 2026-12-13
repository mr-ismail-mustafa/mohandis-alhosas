import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HOOK_PROMPT_AR } from '../src/lib/hook-prompt.js';

const panel = fs.readFileSync('src/ui/HookPanel.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');

/* البرومبت مرجع المعلم: يُعرض ويُنسخ حرفياً، وأي تعديل عليه عيب */
test('the teacher prompt is stored verbatim', () => {
  assert.ok(HOOK_PROMPT_AR.length > 10000, 'prompt too short: ' + HOOK_PROMPT_AR.length);
  assert.ok(HOOK_PROMPT_AR.startsWith('اعتمد على ملف خطة مهندس الحصص'));
  assert.ok(!HOOK_PROMPT_AR.includes('\r'));
  assert.ok(HOOK_PROMPT_AR.trimEnd().endsWith('CONNECTED TO THE NEXT ACTIVITY.'));
  const must = ['Attention Spark Plan', 'Google Flow', '8 ثوانٍ', 'HERO PRODUCT:', 'ANCHOR QUESTION:',
    'WHY THIS QUESTION WORKS:', 'FINAL GOOGLE FLOW PROMPT', '14 | الترابط مع الخطوة التالية',
    '1 | استخرج من الخطة أولًا', 'ONE HERO PRODUCT.', 'POST-VIDEO MICRO TASK'];
  for (const s of must) assert.ok(HOOK_PROMPT_AR.includes(s), 'missing in prompt: ' + s);
});

test('prompt carries no unfilled placeholder', () => {
  assert.doesNotMatch(HOOK_PROMPT_AR, /\{\{|\}\}|\[\[|\]\]/);
});

test('panel shows the prompt and copies it, and never calls a model', () => {
  assert.match(panel, /HOOK_PROMPT_AR/);
  assert.match(panel, /نسخ البرومبت/);
  assert.match(panel, /كيف تستخدمه/);
  assert.match(panel, /Attention Spark Plan/);
  assert.doesNotMatch(panel, /fetch\(|generateRemote|generateHook|\/api\//);
});

test('toolbar button opens the panel next to the plan actions', () => {
  assert.match(planner, /icon="video" onClick=\{\(\) => setHookOpen\(true\)\}/);
  assert.match(planner, /<HookPanel open=\{hookOpen\}/);
});
