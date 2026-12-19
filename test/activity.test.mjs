import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ACTIVITY_PROMPT_AR, ACTIVITY_GOAL_HEAD_AR, ACTIVITY_WORKFLOW_AR } from '../src/lib/activity-prompt.js';
import { buildActivityPrompt, lessonBrief, planObjectives, videoFacts } from '../src/lib/lesson-brief.js';
import { ACTIVITY_LAYOUT_AR } from '../src/lib/activity-layout.js';
import { buildActivityMessage, buildActivityParts, buildActivityPlan, buildVideoBlock, extractImagePrompt, ACTIVITY_SEP } from '../src/lib/activity-step.js';
import { HOOK_SEP } from '../src/lib/hook-step.js';

const panel = fs.readFileSync('src/ui/ActivityPanel.jsx', 'utf8');
const hookPanel = fs.readFileSync('src/ui/HookPanel.jsx', 'utf8');
const shell = fs.readFileSync('src/layout/AppShell.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');

/* تعليمات المعلم الثابتة: حرفية كما أرسلها، بلا أي تفاصيل درس بعينه */
test('the fixed part of the prompt is the teacher text, verbatim and lesson-free', () => {
  assert.ok(ACTIVITY_PROMPT_AR.length > 9000, 'prompt too short: ' + ACTIVITY_PROMPT_AR.length);
  assert.ok(ACTIVITY_PROMPT_AR.startsWith('اعتمد على ملف خطة مهندس الحصص Attention Spark Plan المرفق'));
  assert.ok(ACTIVITY_PROMPT_AR.trimEnd().endsWith('وعلى فيديو الـHook الذي سبقه.'));
  assert.ok(!ACTIVITY_PROMPT_AR.includes('\r'));
  assert.doesNotMatch(ACTIVITY_PROMPT_AR, /\{\{|\}\}|\[\[|\]\]/);
  const must = ['POST-VIDEO MICRO TASK', 'FINAL IMAGE PROMPT', '1 | استخرج من الخطة', '4 | قاعدة الاختيارات',
    '5 | حافظ على الاستمرارية البصرية مع الفيديو', '10 | TEACHER SCRIPT', '11 | لا تكشف الإجابة',
    '13 | مثال القاعدة وليس المحتوى', '14 | الترابط مع باقي الـWorkflow', 'ONE MICRO TASK.', '16:9'];
  for (const s of must) assert.ok(ACTIVITY_PROMPT_AR.includes(s), 'missing in prompt: ' + s);
  /* بأمره ١٤ ديسمبر: آخر فقرة عامة، بلا تفاصيل درس إبداء الرأي */
  for (const bad of ['ابداي', 'ابداي الرأي', 'رمي بقايا الطعام', 'قطع غصن', 'الباعة الجوالين', 'لوحتين فنيتين', 'التواصل الشفهي']) {
    assert.ok(!ACTIVITY_PROMPT_AR.includes(bad), 'lesson detail left in the fixed text: ' + bad);
  }
  assert.ok(ACTIVITY_GOAL_HEAD_AR.startsWith('الهدف النهائي:'));
  assert.ok(ACTIVITY_GOAL_HEAD_AR.trimEnd().endsWith('من الدرس المرفق.'));
  assert.equal(ACTIVITY_WORKFLOW_AR, 'VIDEO\n→ FREEZE\n→ MICRO TASK\n→ STUDENT CHOICE\n→ JUSTIFY\n→ CONTINUE THE LESSON');
});

/* الملخص التلقائي: يتغيّر مع الدرس والخطة والفيديو، ولا يحمل تفاصيل درس غيره */
const MATH_PLAN = '# خطة حصة: الجمع مع إعادة التجميع\n\n## الأهداف\n١) يجمع الطالب عددين مع إعادة التجميع.\n٢) يستخدم الطالب مكعبات العشرة.\n\n## التهيئة والأدوات\n- مكعبات\n';
const AR_PLAN = '# خطة حصة: إبداء الرأي\n\n## الأهداف\n١) يعرّف الطالب مفهوم إبداء الرأي.\n\n## التهيئة والأدوات\n- بطاقات\n';
const MATH_FORM = { lesson: 'الجمع مع إعادة التجميع', subject: 'رياضيات', grade: 'الثاني الابتدائي', duration: '٤٥', phases: { open: ['curiosity'], refocus: ['debate'] } };
const AR_FORM = { lesson: 'إبداء الرأي', subject: 'لغتي', grade: 'الرابع الابتدائي', duration: '٤٥', phases: { open: ['anticipation'] } };
const VIDEO = 'HERO PRODUCT:\nصينية فيها سبعة مكعبات\nANCHOR QUESTION:\nأيُّ الصينيّتين فيها سبعةُ مكعبات؟\nFINAL GOOGLE FLOW PROMPT\n...';

test('objectives and video facts are read from the plan and the video prompt', () => {
  assert.deepEqual(planObjectives(MATH_PLAN), ['يجمع الطالب عددين مع إعادة التجميع.', 'يستخدم الطالب مكعبات العشرة.']);
  assert.deepEqual(planObjectives('لا يوجد قسم'), []);
  assert.deepEqual(videoFacts(VIDEO), { hero: 'صينية فيها سبعة مكعبات', anchor: 'أيُّ الصينيّتين فيها سبعةُ مكعبات؟' });
  assert.deepEqual(videoFacts('HERO PRODUCT: قطرة ماء\nANCHOR QUESTION: ماذا لاحظت؟'), { hero: 'قطرة ماء', anchor: 'ماذا لاحظت؟' });
  assert.deepEqual(videoFacts(''), { hero: '', anchor: '' });
});

test('the brief follows the lesson, the plan and the video', () => {
  const math = buildActivityPrompt({ form: MATH_FORM, plan: MATH_PLAN, videoPrompt: VIDEO });
  const ar = buildActivityPrompt({ form: AR_FORM, plan: AR_PLAN });
  assert.ok(math.includes('- الدرس: الجمع مع إعادة التجميع'));
  assert.ok(math.includes('- المادة: رياضيات') && math.includes('- الصف: الثاني الابتدائي'));
  assert.ok(math.includes('• يجمع الطالب عددين مع إعادة التجميع.'));
  assert.ok(math.includes('HERO PRODUCT: صينية فيها سبعة مكعبات'));
  assert.ok(math.includes('ANCHOR QUESTION: أيُّ الصينيّتين فيها سبعةُ مكعبات؟'));
  assert.ok(math.includes('المحفزات المختارة: شرارة البداية: الفضول، إعادة التركيز: رأيك ضد رأيي'));
  assert.ok(math.startsWith(ACTIVITY_PROMPT_AR) && math.trimEnd().endsWith(ACTIVITY_WORKFLOW_AR));
  assert.ok(ar.includes('- الدرس: إبداء الرأي') && ar.includes('- المادة: لغتي'));
  assert.ok(!ar.includes('سبعة مكعبات'), 'the other lesson must not leak in');
  assert.ok(!math.includes('إبداء الرأي'));
  assert.ok(!math.includes('ابداي'));
  assert.ok(buildActivityPrompt({}).includes('HERO PRODUCT: نفس المنتج البطل في برومبت الفيديو'));
  assert.equal(lessonBrief({ form: MATH_FORM, plan: MATH_PLAN }).includes('•'), true);
});

test('the image layout follows the teacher reference: bands, cards, numbered steps', () => {
  for (const s of ['تخطيط الصورة النهائية المطلوب', 'شريط عنوان', 'ANCHOR QUESTION', 'لوحة المشهد', 'بطاقات الاختيار', 'ثلاث خطوات قصيرة', 'ما دليلك؟']) {
    assert.ok(ACTIVITY_LAYOUT_AR.includes(s), 'missing in layout: ' + s);
  }
});

/* الرسالة الجاهزة = الخطة + ملف الدرس + برومبت الفيديو + التخطيط + البرومبت كما هو في آخرها */
test('ready message carries the plan, the lesson file, the video and the prompt untouched', () => {
  const plan = '## خطة الحصة\n- شرارة البداية: محفز الفضول';
  const video = 'FINAL GOOGLE FLOW PROMPT: hero product = food waste on grass';
  const msg = buildActivityMessage({ plan, files: [{ name: 'book.pdf', pg: 12 }, { name: 'page.jpg' }], videoPrompt: video });
  assert.ok(msg.startsWith('ملف الخطة الكامل'), msg.slice(0, 40));
  assert.ok(msg.includes(plan));
  assert.ok(msg.includes('book.pdf (صفحة ١٢)'));
  assert.ok(msg.includes('مصدر الدرس: book.pdf (صفحة ١٢)'));
  assert.ok(msg.includes(video));
  assert.ok(msg.includes(ACTIVITY_LAYOUT_AR));
  assert.ok(msg.endsWith(ACTIVITY_WORKFLOW_AR), 'the composed prompt must be the last block');
  assert.ok(msg.includes(ACTIVITY_PROMPT_AR), 'the teacher text stays inside it, verbatim');
  assert.ok(msg.indexOf(plan) < msg.indexOf(video));
  assert.ok(msg.indexOf(video) < msg.indexOf(ACTIVITY_PROMPT_AR));
  assert.equal(ACTIVITY_SEP, HOOK_SEP);
  assert.ok(buildActivityPlan({ plan }).endsWith(plan));
});

test('ready message with a video frame, a pasted lesson text and with nothing attached', () => {
  const withFrame = buildActivityMessage({ plan: '## خطة', frame: { name: 'frame.jpg' }, videoPrompt: 'v' });
  assert.ok(withFrame.includes('لقطة من الفيديو مرفقة في المحادثة: frame.jpg'));
  const withText = buildActivityMessage({ plan: '## خطة', files: [], lessonText: 'نص الدرس' });
  assert.ok(withText.includes('نص الدرس الملصق داخل الخطة'));
  assert.ok(withText.endsWith(ACTIVITY_WORKFLOW_AR));
  const bare = buildActivityMessage({});
  assert.ok(bare.includes('(لا توجد خطة بعد)'));
  assert.ok(bare.includes('(لم يُرفق برومبت الفيديو'));
  assert.ok(bare.endsWith(ACTIVITY_WORKFLOW_AR));
  assert.ok(buildVideoBlock('').includes('ابنِ النشاط على الخطة'));
});

test('generation parts keep the prompt last and carry every input', () => {
  const parts = buildActivityParts({
    plan: '## خطة', lessonText: 'نص الدرس', videoPrompt: 'flow prompt',
    files: [{ name: 'a.pdf', kind: 'text', text: 'lesson text' }, { name: 'p.jpg', kind: 'image', mime: 'image/jpeg', data: 'AAA' }],
    frame: { name: 'frame.jpg', mime: 'image/jpeg', data: 'BBB' },
  });
  assert.ok(parts.at(-1).text.startsWith(ACTIVITY_PROMPT_AR));
  assert.ok(parts.at(-1).text.trimEnd().endsWith(ACTIVITY_WORKFLOW_AR));
  assert.ok(parts.some((x) => x.text?.includes('خطة')));
  assert.ok(parts.some((x) => x.text?.includes('نص الدرس')));
  assert.ok(parts.some((x) => x.text?.includes('محتوى ملف الدرس «a.pdf»')));
  assert.ok(parts.some((x) => x.text?.includes('flow prompt')));
  assert.ok(parts.some((x) => x.text?.includes('تخطيط التصميم المطلوب')));
  assert.equal(parts.filter((x) => x.inlineData).length, 2, 'lesson image + video frame');
  assert.equal(parts[0].text.includes('المرفقات معلومات للدرس فقط'), true);
});

test('FINAL IMAGE PROMPT is lifted out of the reply for the image tool', () => {
  const reply = 'POST-VIDEO MICRO TASK:\nكلمة ورأي\n\nSTUDENT ACTION:\nيختار موقفاً\n\nFINAL IMAGE PROMPT\nA bright 16:9 educational visual, header band in gold, five picture cards, three numbered steps, big bold Arabic, no answer revealed.';
  const out = extractImagePrompt(reply);
  assert.ok(out.startsWith('A bright 16:9'), out.slice(0, 30));
  assert.ok(!out.includes('STUDENT ACTION'));
  assert.equal(extractImagePrompt('لا يوجد عنوان'), 'لا يوجد عنوان');
  assert.equal(extractImagePrompt('FINAL IMAGE PROMPT\nshort'), 'FINAL IMAGE PROMPT\nshort');
  assert.equal(extractImagePrompt(''), '');
});

/* الخطوة الخامسة: نفس مسارات خطوة الفيديو، والصورة تُنشأ عند المعلم */
test('the activity step offers the same two paths and copies what each one needs', () => {
  assert.match(panel, /buildActivityParts/);
  assert.match(panel, /buildActivityPrompt/);
  assert.match(panel, /lessonBrief/);
  assert.match(panel, /ملخص الدرس الذي يُضاف تلقائياً/);
  assert.match(panel, /ACTIVITY_LAYOUT_AR/);
  assert.match(panel, /extractImagePrompt/);
  assert.match(panel, /generateRemote/);
  assert.match(panel, /ملفات وبرومبت منفصل/);
  assert.doesNotMatch(panel, /رسالة كاملة مرة واحدة/);
  assert.doesNotMatch(panel, /'combined'/);
  assert.match(panel, /إنشاء البرومبت للنشاط/);
  assert.match(panel, /create image/);
  assert.doesNotMatch(panel, /gemini/i); // Gemini is gone from this step; the external AI is ChatGPT
  assert.match(panel, /chatgpt\.com/);
  assert.doesNotMatch(panel, /تنزيل الخطة|نسخ الخطة/); // الخطة تُنزّل من شاشة الخطة فقط
  assert.doesNotMatch(panel, /generativelanguage\.googleapis\.com|api\.groq\.com|openrouter\.ai\/api/);
});

test('the activity step shows the teacher reference as a labelled sample', () => {
  for (const f of ['activity-sample.jpg', 'activity-sample-math-opinion.jpg', 'activity-sample-math-challenge.jpg']) {
    assert.match(panel, new RegExp(f.replace(/\./g, '\\.')), 'panel is missing ' + f);
    assert.ok(fs.existsSync('public/' + f), 'missing file ' + f);
    const bytes = fs.statSync('public/' + f).size;
    assert.ok(bytes > 40000 && bytes < 200000, 'sample must stay light on a phone: ' + f + ' = ' + bytes);
  }
  assert.match(panel, /ثلاثة نماذج/);
  assert.match(panel, /مثال لغتي/);
  assert.match(panel, /مثال رياضيات/);
  assert.match(hookPanel, /شكل الفيديو/);
});

test('the rail holds the video icon and the activity entry right under it', () => {
  const nav = shell.slice(shell.indexOf('export const NAV'), shell.indexOf('];', shell.indexOf('export const NAV')));
  const iVideo = nav.indexOf("id: 'video'");
  const iAct = nav.indexOf("id: 'activity'");
  const iCreate = nav.indexOf("id: 'create'");
  assert.ok(iCreate > -1 && iVideo > iCreate, 'video entry sits after create');
  assert.ok(iAct > iVideo, 'activity entry sits directly under the video entry');
  assert.match(nav, /panel: 'video'/);
  assert.match(nav, /panel: 'activity'/);
  assert.match(shell, /requestStep\(n\.panel\)/);
});

test('the steps open over the create screen so the plan and files are there', () => {
  assert.match(planner, /steps\??\.request === 'video'/);
  assert.match(planner, /steps\??\.request === 'activity'/);
  assert.match(planner, /<ActivityPanel open=\{actOpen\}[\s\S]{0,300}?plan=\{plan\}/);
  assert.match(planner, /icon="image" onClick=\{\(\) => setActOpen\(true\)\}/);
  assert.match(planner, /٥ · النشاط التابع للفيديو/);
});

test('the video step hands its prompt to the activity step', () => {
  assert.match(hookPanel, /useSteps/);
  assert.match(hookPanel, /steps\?\.setVideoPrompt\?\.\(parsed\.full\)/);
  assert.match(planner, /videoPrompt=\{steps\?\.videoPrompt \|\| ''\}/);
});
