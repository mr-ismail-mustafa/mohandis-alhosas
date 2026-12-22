import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  TRIGGER_EXAMPLES, TRIGGER_ORDER, DECK_SUBJECTS, deckSubject,
  triggerExamplesBlock, chosenTriggerIds, EXAMPLES_END_AR,
} from '../src/lib/trigger-examples.js';
import { buildPrompt, buildTemplate } from '../src/lib/plan.js';
import { buildPromptEn } from '../src/lib/plan-en.js';

/* مكتبة أمثلة المحفزات لكل مادة: منقولة من عرض المعلم «عرض المحفزات المحسّن» (٦٩ صفحة).
   سبعة محفزات × ست مواد = ٤٢ مثالاً، ولكل مثال خطوات تنفيذه في الحصة. */
test('every trigger carries an example with steps in every subject of the lecture', () => {
  assert.equal(TRIGGER_EXAMPLES.length, 7);
  assert.deepEqual(TRIGGER_ORDER, ['curiosity', 'mystery', 'anticipation', 'contradict', 'kinesthetic', 'surprise', 'debate']);
  assert.equal(DECK_SUBJECTS.length, 6);
  for (const t of TRIGGER_EXAMPLES) {
    assert.ok(t.name.ar && t.name.en && t.principle.ar && t.principle.en, t.id + ': name and principle in both languages');
    assert.deepEqual(Object.keys(t.examples).sort(), [...DECK_SUBJECTS].sort(), t.id + ': a full subject row');
    for (const s of DECK_SUBJECTS) {
      const e = t.examples[s];
      for (const k of ['title', 'example', 'steps']) {
        assert.ok(e[k] && e[k].ar && e[k].en, `${t.id}/${s}: ${k} missing`);
        assert.ok(e[k].ar.length > 5 && e[k].en.length > 5, `${t.id}/${s}: ${k} too short`);
      }
      assert.ok(e.steps.ar.length > 40, `${t.id}/${s}: execution steps must say how it runs in class`);
      assert.doesNotMatch(e.example.ar, /[\u0000-\u001f]/, `${t.id}/${s}: no control characters`);
    }
  }
});

test('the lecture examples are quoted as they are, not invented: the four maths examples of curiosity and prediction', () => {
  const c = TRIGGER_EXAMPLES.find((t) => t.id === 'curiosity').examples['رياضيات'];
  assert.equal(c.title.ar, 'نتيجة مخفية');
  assert.ok(c.example.ar.includes('٢٨ + ٤٧'));
  assert.ok(c.steps.ar.includes('يرفع إبهامه'));
  const a = TRIGGER_EXAMPLES.find((t) => t.id === 'anticipation').examples['رياضيات'];
  assert.ok(a.example.ar.includes('٦ × ٩'));
  const k = TRIGGER_EXAMPLES.find((t) => t.id === 'kinesthetic').examples['رياضيات'];
  assert.ok(k.example.ar.includes('٤ + ٣'));
});

test('the app subject names map to the lecture subjects', () => {
  assert.equal(deckSubject('رياضيات'), 'رياضيات');
  assert.equal(deckSubject('لغتي'), 'لغتي');
  assert.equal(deckSubject('لغة إنجليزية'), 'إنجليزي');
  assert.equal(deckSubject('دراسات إسلامية'), 'إسلاميات');
  assert.equal(deckSubject('دراسات اجتماعية'), 'دراسات اجتماعية');
  assert.equal(deckSubject('الرياضيات'), 'رياضيات');
  assert.equal(deckSubject('مهارات رقمية'), '');
  assert.equal(deckSubject('أخرى'), '');
});

const PLAN_FORM = {
  subject: 'رياضيات', grade: 'الثالث الابتدائي', lesson: 'الطرح بالاستلاف', duration: '٤٥', notes: '', lessonText: '',
  lang: 'ar', mode: 'inperson', prep: 'balanced', move: 'moderate', part: 'flex', count: '',
  phases: { open: ['curiosity'], rehook: ['kinesthetic'], refocus: ['surprise'] },
};
const ACTIVE = new Set(['curiosity', 'kinesthetic', 'surprise']);

test('the plan prompt carries the examples of the chosen triggers in every subject, and marks the lesson subject', () => {
  const p = buildPrompt(PLAN_FORM, ACTIVE);
  assert.ok(p.includes('أمثلة المحفزات السبعة في كل مادة'), 'examples block present');
  assert.ok(p.includes('رياضيات (مادة هذا الدرس): «نتيجة مخفية»'), 'the lesson subject is marked');
  assert.ok(p.includes('لغتي: «نص بلا نهاية»'), 'other subjects stay available');
  assert.ok(p.includes('علوم: «نبتة بلا ماء»'), 'other subjects stay available');
  /* المحفزات غير المختارة لا تُحشى في الخطة */
  assert.ok(!p.includes('الصندوق المغلق'), 'an unchosen trigger example is not injected');
  /* الأمثلة ليست محتوى الدرس */
  assert.ok(p.includes('هذه الأمثلة ليست محتوى الدرس'), 'the no-copy rule is explicit');
  assert.ok(/9\. أمثلة المحفزات لكل مادة أعلاه من محاضرة المعلم/.test(p), 'a numbered instruction points at them');
});

test('the plan prompt stays general: it works with any lesson and any subject, with no lesson hard-coded', () => {
  for (const subject of ['رياضيات', 'لغتي', 'علوم', 'لغة إنجليزية', 'دراسات إسلامية', 'دراسات اجتماعية', 'مهارات رقمية', 'أخرى']) {
    const p = buildPrompt({ ...PLAN_FORM, subject }, ACTIVE);
    assert.ok(p.includes('أمثلة المحفزات السبعة في كل مادة'), subject + ': examples block missing');
    assert.ok(p.includes('«الطرح بالاستلاف»'), subject + ': the lesson title is the one place the lesson appears');
    assert.ok(p.includes('- المادة: ' + subject), subject + ': subject carried');
  }
  /* مادة بلا مثال في العرض: مثالان من مواد أخرى بخطواتهما، والقياس مطلوب صراحة */
  const digital = buildPrompt({ ...PLAN_FORM, subject: 'مهارات رقمية' }, ACTIVE);
  assert.ok(digital.includes('لا يوجد في المحاضرة مثال لمادة هذا الدرس'), 'analogy note for a subject with no lecture example');
});

test('the English plan prompt carries the examples in English only', () => {
  const p = buildPromptEn({ ...PLAN_FORM, lang: 'en', lesson: 'Subtraction with borrowing' }, ACTIVE);
  assert.ok(p.includes('Examples of the seven triggers in every subject'));
  assert.ok(p.includes('Curiosity'));
  assert.ok(p.includes('Execution steps:'));
  assert.doesNotMatch(p.slice(p.indexOf('Examples of the seven triggers'), p.indexOf('Instructions:')), /[\u0600-\u06FF]/, 'no Arabic inside the English examples block');
});

test('the examples block respects the trigger selection and falls back to all seven', () => {
  assert.deepEqual(chosenTriggerIds({ open: ['mystery'], refocus: ['debate'] }), ['mystery', 'debate']);
  assert.deepEqual(chosenTriggerIds({}), TRIGGER_ORDER);
  assert.deepEqual(chosenTriggerIds({ open: ['mystery'], refocus: ['debate'] }, { only: 'open' }), ['mystery']);
  const one = triggerExamplesBlock({ subject: 'لغتي', triggerIds: ['mystery'], breadth: 'focus' });
  assert.ok(one.includes('لغتي (مادة هذا الدرس): «ظرف الكلمة السرية»'));
  assert.ok(one.includes('مثاله في المواد الأخرى'));
  assert.ok(!one.includes('باب النقاط'), 'other triggers stay out');
  assert.ok(one.includes('مثاله في المواد الأخرى'), 'the other subjects stay as one line');
  assert.ok(!one.includes(EXAMPLES_END_AR), 'the end marker belongs to the panel composition, not the block');
});

test('the ready prompts get the focused block: the plan prompt, the activity prompt and the panels', () => {
  const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');
  for (const panel of ['HookPanel', 'ActivityPanel', 'DeckPanel', 'ExplainerPanel', 'GamesPanel']) {
    assert.ok(planner.includes('<'+panel) && planner.includes('phases={effPhases()}'), panel + ' receives the chosen triggers');
  }
  for (const f of ['src/ui/HookPanel.jsx', 'src/ui/ActivityPanel.jsx', 'src/ui/DeckPanel.jsx', 'src/ui/ExplainerPanel.jsx', 'src/ui/GamesPanel.jsx']) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(src.includes('triggerExamplesBlock'), f + ' injects the examples');
    assert.ok(src.includes("breadth: 'focus'") || src.includes('EXAMPLES_END_AR'), f + ' uses the focused block');
  }
  /* نص المعلم لا يُحرَّر: ملفات البيانات كما هي */
  assert.equal(fs.readFileSync('src/data/deck-prompt.txt', 'utf8').length, 11853);
  assert.ok(fs.readFileSync('src/lib/hook-prompt.js', 'utf8').includes('اعتمد على ملف خطة مهندس الحصص يالمحفزات السبعة'));
  /* القالب بلا إنترنت يبقى كما هو: الأمثلة تُحقن في البرومبتات لا في القالب */
  const tpl = buildTemplate(PLAN_FORM, ACTIVE);
  assert.ok(!tpl.includes('أمثلة المحفزات السبعة في كل مادة'), 'the offline template is untouched');
});
