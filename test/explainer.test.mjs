import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  EXPLAINER_SUBJECTS, EXPLAINER_STAGES, EXPLAINER_APPS, EXPLAINER_FEATURES,
  buildExplainerPrompt, explainerSeed, gradesOf, isSubject, stageOfGradeAr,
} from '../src/lib/explainer-step.js';
import { EXPLAINER_EXAMPLES, explainerExample } from '../src/lib/explainer-examples.js';

const tpl = fs.readFileSync('src/data/explainer-prompt.txt', 'utf8');
const panel = fs.readFileSync('src/ui/ExplainerPanel.jsx', 'utf8');
const shell = fs.readFileSync('src/layout/AppShell.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');
const games = fs.readFileSync('src/ui/GamesPanel.jsx', 'utf8');

/* البرومبت نص المعلم: يُنسخ كما هو، ولا يبقى فيه أي علامة.
   الفحص هنا على البناء لا على صياغة بعينها، فتبديل نص البرومبت بنسخة أحدث يعني تبديل ملف البيانات وحده. */
test('the prompt is built clean, with no placeholder left behind', () => {
  const out = buildExplainerPrompt(tpl, { lesson: 'جمع ثلاثة أعداد', subject: 'الرياضيات', stage: 'الابتدائي', grade: 'الثاني الابتدائي', audience: 'بنين' });
  assert.doesNotMatch(out, /\{\{|\}\}/);
  assert.ok(out.length > 2000, 'a full prompt, not a stub');
  assert.ok(out.startsWith('الدرس: جمع ثلاثة أعداد'), out.slice(0, 40));
  assert.ok(out.includes('الثاني الابتدائي') && out.includes('بنين'));
  assert.doesNotMatch(out, /[ \t]+$/m, 'no trailing spaces on any line');
});

test('the five choices fill the header and the body the same way as the platform panel', () => {
  const math = buildExplainerPrompt(tpl, { lesson: 'جمع ثلاثة أعداد', subject: 'الرياضيات', stage: 'الابتدائي', grade: 'السادس الابتدائي', audience: 'بنين' });
  assert.match(math, /^الدرس: جمع ثلاثة أعداد\nالمادة: الرياضيات\nالمرحلة: الابتدائي\nالصف: السادس الابتدائي\nالفئة: بنين/);
  assert.ok(math.includes('المرحلة الابتدائية، السادس الابتدائي، الطلاب'), 'stage adjective, grade and students in the brief');
  assert.ok(math.includes('خاطب الطلاب'), 'boys wording');

  const arabic = buildExplainerPrompt(tpl, { lesson: 'اسم الآلة', subject: 'لغتي', stage: 'الابتدائي', grade: 'السادس الابتدائي', audience: 'بنات' });
  assert.ok(arabic.includes('المادة: لغتي'), 'the subject is لغتي');
  assert.ok(arabic.includes('الطالبات') && !arabic.includes('خاطب الطلاب'), 'girls wording');

  const secondary = buildExplainerPrompt(tpl, { lesson: 'العطف', subject: 'لغتي', stage: 'الثانوي', grade: 'الثاني الثانوي', audience: 'بنات' });
  assert.ok(secondary.includes('المادة: لغتي'));
  assert.ok(secondary.includes('المرحلة الثانوية'));
  assert.ok(secondary.includes('لغة أدق'), 'the stage tone line');
});

test('an empty lesson name falls back to a readable placeholder, never to an empty line', () => {
  const out = buildExplainerPrompt(tpl, { lesson: '   ', subject: 'العلوم', stage: 'المتوسط', grade: 'الأول المتوسط', audience: 'بنين' });
  assert.ok(out.startsWith('الدرس: الدرس'));
});

test('stage, grades and subjects follow the list he approved', () => {
  assert.deepEqual(EXPLAINER_STAGES.map((s) => s.id), ['الابتدائي', 'المتوسط', 'الثانوي']);
  assert.equal(gradesOf('الثانوي').length, 3);
  assert.equal(gradesOf('لا شيء')[0], 'الأول الابتدائي');
  assert.equal(stageOfGradeAr('الثالث المتوسط'), 'المتوسط');
  assert.equal(stageOfGradeAr('غير محدد'), 'الابتدائي');
  /* الاجتماعيات والمهارات الحياتية والأسرية محذوفتان، واللغة العربية صارت لغتي */
  assert.equal(EXPLAINER_SUBJECTS.length, 12);
  assert.ok(!EXPLAINER_SUBJECTS.includes('الاجتماعيات'));
  assert.ok(!EXPLAINER_SUBJECTS.some((x) => x.includes('الأسرية')));
  assert.ok(!EXPLAINER_SUBJECTS.includes('اللغة العربية'));
  assert.ok(EXPLAINER_SUBJECTS.includes('لغتي'));
  assert.ok(isSubject('لغتي') && !isSubject('الاجتماعيات'));
});

test('the panel starts from the lesson details already on the create screen', () => {
  const seed = explainerSeed({ subject: 'لغتي', grade: 'الثالث الابتدائي', lesson: 'الرياض والملك الشجاع' });
  assert.equal(seed.subject, 'لغتي');
  assert.equal(seed.stage, 'الابتدائي');
  assert.equal(seed.grade, 'الثالث الابتدائي');
  assert.equal(seed.audience, 'بنين');
  assert.equal(seed.lesson, 'الرياض والملك الشجاع');

  const science = explainerSeed({ subject: 'علوم', grade: 'الثاني الثانوي' });
  assert.equal(science.subject, 'العلوم');
  assert.equal(science.stage, 'الثانوي');
  assert.equal(science.grade, 'الثاني الثانوي');
  assert.equal(science.lesson, '');
});

test('the school and the stage come from the teacher account, and stay editable', () => {
  const seed = explainerSeed({ subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: 'جمع' }, { school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنات', name: 'إسماعيل مصطفى' });
  assert.equal(seed.school, 'مدارس الرقي');
  assert.equal(seed.stage, 'الابتدائي');
  assert.equal(seed.audience, 'بنات');
  assert.equal(seed.teacher, 'إسماعيل مصطفى');

  const out = buildExplainerPrompt(tpl, seed);
  assert.ok(out.includes('المدرسة: مدارس الرقي'), 'school goes into the prompt header');
  assert.ok(out.includes('المعلم: إسماعيل مصطفى'), 'teacher name too');
  assert.doesNotMatch(out, /\{\{/);

  const noAccount = explainerSeed({ subject: 'علوم', grade: 'الأول المتوسط' });
  assert.equal(noAccount.school, '');
  const bare = buildExplainerPrompt(tpl, noAccount);
  assert.ok(bare.includes('المدرسة: غير محددة'), 'an account without a school still reads cleanly');
});

test('the five examples are the ones on the platform, with a real screenshot and a public file', () => {
  assert.equal(EXPLAINER_EXAMPLES.length, 5);
  assert.deepEqual(EXPLAINER_EXAMPLES.map((e) => e.title), ['طرح الأعداد من رقمين', 'الحروف الناسخة', 'بنية النص الإعلاني', 'الرياض والملك الشجاع', 'صوم رمضان']);
  for (const ex of EXPLAINER_EXAMPLES) {
    for (const k of ['slug', 'title', 'desc', 'meta', 'img', 'file']) assert.ok(ex[k], ex.slug + ' missing ' + k);
    assert.match(ex.img, /^\/imgs\/gemini-[a-z0-9-]+\.webp$/, 'screenshot path');
    assert.match(ex.file, /^\/programs\/gemini-[a-z0-9-]+\.html$/, 'public file path');
    assert.ok(fs.existsSync('public' + ex.img), 'missing image: ' + ex.img);
    assert.ok(fs.existsSync('public' + ex.file), 'missing program: ' + ex.file);
    assert.ok(fs.statSync('public' + ex.img).size > 5000, 'a real screenshot, not a stub');
  }
  assert.equal(explainerExample('ramadan').file, '/programs/gemini-ramadan.html');
});

test('the cards show the screenshot, then the name and description, then the download button', () => {
  assert.ok(panel.includes('EXPLAINER_EXAMPLES.map'), 'cards render from the list');
  assert.ok(panel.includes('className="ex-shot"') && panel.includes('<img'), 'a picture, not an icon');
  assert.ok(panel.includes('target="_blank"'), 'the picture opens the program');
  assert.ok(panel.includes('download'), 'the button downloads the file');
  const shot = panel.indexOf('className="ex-shot"');
  const title = panel.indexOf('className="ex-title"');
  const dl = panel.indexOf('className="btn ex-dl"');
  assert.ok(shot > 0 && title > shot && dl > title, 'picture, then name, then download');
});

test('the prompt lives in a data file, not inlined in the screen', () => {
  assert.ok(panel.includes("from '../data/explainer-prompt.txt?raw'"));
  assert.ok(!panel.includes('أنت مصمم برامج تعليمية تفاعلية'), 'prompt must not be pasted into the component');
  assert.ok(panel.includes('className="deck-prompt"'), 'readable prompt box');
  assert.ok(panel.includes('نسخ البرومبت'), 'copy button');
  assert.ok(panel.includes('EXPLAINER_APPS.map'), 'the Gemini button renders from the list');
  assert.doesNotMatch(panel, /تنزيل الخطة|نسخ الخطة/);
});

test('Gemini is the only app the prompt is pasted into', () => {
  assert.equal(EXPLAINER_APPS.length, 1);
  assert.equal(EXPLAINER_APPS[0].url, 'https://gemini.google.com/app');
  for (const p of EXPLAINER_APPS) for (const k of ['id', 'name', 'url']) assert.ok(p[k], p.id + ' missing ' + k);
  assert.equal(EXPLAINER_FEATURES.length, 4);
});

test('the step sits right after the presentation and before the games', () => {
  const nav = shell.slice(shell.indexOf('export const NAV'), shell.indexOf('export default function AppShell'));
  assert.ok(nav.indexOf("id: 'deck'") < nav.indexOf("id: 'explainer'"), 'explainer comes after the presentation');
  assert.ok(nav.indexOf("id: 'explainer'") < nav.indexOf("id: 'games'"), 'explainer comes before the games');
  assert.ok(nav.includes("panel: 'explainer'"));
  assert.ok(planner.includes("steps.request === 'explainer'"));
  assert.ok(planner.includes('<ExplainerPanel'));
  assert.ok(planner.includes("tr('٧ · برنامج الشرح')"));
});

test('the games step moves to eight so the numbering stays in order', () => {
  assert.ok(games.includes("tr('٨ تصميم الألعاب')"));
  assert.ok(games.includes("tr('٧ برنامج الشرح')"));
  assert.ok(!games.includes("tr('٧ تصميم الألعاب')"));
});

test('the prompt text carries no em dash and no carriage returns', () => {
  assert.ok(!tpl.includes('\u2014'));
  assert.ok(!tpl.includes('\r'));
});
