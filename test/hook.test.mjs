import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HOOK_PROMPT_AR } from '../src/lib/hook-prompt.js';
import { buildHookMessage, buildHookPlan, buildHookVideoParts, lessonSourceLine, HOOK_SEP } from '../src/lib/hook-step.js';

const panel = fs.readFileSync('src/ui/HookPanel.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');

/* البرومبت مرجع المعلم: يُعرض ويُنسخ حرفياً، وأي تعديل عليه عيب */
test('the teacher prompt includes the scene-specific anchor question rule', () => {
  assert.ok(HOOK_PROMPT_AR.length > 10000, 'prompt too short: ' + HOOK_PROMPT_AR.length);
  assert.ok(HOOK_PROMPT_AR.startsWith('اعتمد على ملف خطة مهندس الحصص'));
  assert.ok(!HOOK_PROMPT_AR.includes('\r'));
  assert.ok(HOOK_PROMPT_AR.includes('استبدال الفيديو بشاشة فارغة'));
  assert.ok(HOOK_PROMPT_AR.includes('أيُّ الصينيّتين فيها سبعةُ مكعبات؟'));
  assert.ok(HOOK_PROMPT_AR.trimEnd().endsWith('CONNECTED TO THE NEXT ACTIVITY.'));
  const must = ['Attention Spark Plan', 'Google Flow', '8 ثوانٍ', 'HERO PRODUCT:', 'ANCHOR QUESTION:',
    'WHY THIS QUESTION WORKS:', 'FINAL GOOGLE FLOW PROMPT', '14 | الترابط مع الخطوة التالية',
    '1 | استخرج من الخطة أولًا', 'ONE HERO PRODUCT.', 'POST-VIDEO MICRO TASK'];
  for (const s of must) assert.ok(HOOK_PROMPT_AR.includes(s), 'missing in prompt: ' + s);
});

test('prompt carries no unfilled placeholder', () => {
  assert.doesNotMatch(HOOK_PROMPT_AR, /\{\{|\}\}|\[\[|\]\]/);
});

/* الرسالة الجاهزة = الخطة الكاملة + سطر ملف الدرس + البرومبت كما هو في آخرها */
test('ready message carries the plan, the lesson file and the prompt untouched', () => {
  const plan = '## خطة الحصة\n- شرارة البداية: محفز الفضول';
  const msg = buildHookMessage({ plan, files: [{ name: 'book.pdf', pg: 12 }, { name: 'page.jpg' }], lessonText: '' });
  assert.ok(msg.startsWith('ملف الخطة الكامل'), msg.slice(0, 40));
  assert.ok(msg.includes(plan));
  assert.ok(msg.includes('book.pdf (صفحة ١٢)'));
  assert.ok(msg.includes('page.jpg'));
  assert.ok(msg.includes('مصدر الدرس: book.pdf (صفحة ١٢)'));
  assert.ok(msg.endsWith(HOOK_PROMPT_AR), 'prompt must be the last block, verbatim');
  assert.ok(msg.indexOf(plan) < msg.indexOf(HOOK_PROMPT_AR));
  assert.ok(buildHookPlan({ plan }).endsWith(plan));
  const videoParts = buildHookVideoParts({ plan, files: [{ name: 'book.pdf', kind: 'text', text: 'lesson' }] });
  assert.equal(videoParts.at(-1).text, HOOK_PROMPT_AR);
  assert.ok(videoParts.some((x) => x.text?.includes('خطة الحصة')));
  assert.ok(videoParts.some((x) => x.text?.includes('محتوى ملف الدرس')));
});

test('ready message with pasted lesson text and with nothing attached', () => {
  const withText = buildHookMessage({ plan: '## خطة', files: [], lessonText: 'نص الدرس' });
  assert.ok(withText.includes('نص الدرس الملصق داخل الخطة'));
  assert.ok(withText.endsWith(HOOK_PROMPT_AR));
  const bare = buildHookMessage({ plan: '## خطة' });
  assert.ok(!bare.includes('ملف الدرس:'));
  assert.ok(bare.endsWith(HOOK_PROMPT_AR));
  assert.equal(lessonSourceLine([], ''), '');
  assert.equal(lessonSourceLine(null, null), '');
  assert.ok(buildHookMessage({}).includes('(لا توجد خطة بعد)'));
});

/* الخطوة الكاملة: تعرض الرسالة وتنسخها وتفتح Gemini وChatGPT ثم Flow وGoogle Vids، بلا أي نداء نموذج */
test('step shows the ready message, copies it and links the video tools', () => {
  assert.match(panel, /buildHookMessage/);
  assert.match(panel, /نسخ البرومبت/);
  assert.match(panel, /ملفات وبرومبت منفصل/);
  assert.match(panel, /رسالة كاملة مرة واحدة/);
  assert.match(panel, /HOOK_PROMPT_AR/);
  assert.match(panel, /تنزيل الخطة/);
  assert.match(panel, /نسخ الرسالة كاملة/);
  assert.match(panel, /ملفات وبرومبت منفصل/);
  assert.match(panel, /رسالة كاملة مرة واحدة/);
  assert.match(panel, /إنشاء البرومبت للفيديو/);
  assert.match(panel, /buildHookVideoParts/);
  assert.match(panel, /generateRemote/);
  assert.match(panel, /فتح Flow/);
  const step = fs.readFileSync('src/lib/hook-step.js', 'utf8');
  assert.match(step, /Attention Spark Plan/);
  assert.match(panel, /gemini\.google\.com\/app/);
  assert.match(panel, /chatgpt\.com/);
  assert.match(panel, /labs\.google\/fx\/tools\/flow/);
  assert.match(panel, /نسخ أمر الفيديو/);
  assert.match(panel, /فتح Google Vids/);
  assert.match(panel, /vids\.google\.com/);
  assert.doesNotMatch(panel, /Veo داخل Gemini/);
  assert.doesNotMatch(panel, /Veo أو Flow/);
  assert.match(panel, /نسخ أمر الفيديو/);
  assert.match(panel, /generateRemote/);
  assert.doesNotMatch(panel, /generativelanguage\.googleapis\.com|api\.groq\.com|openrouter\.ai\/api/);
});

test('the video step is the fourth step, wired next to the plan actions', () => {
  assert.match(planner, /icon="video" onClick=\{\(\) => setHookOpen\(true\)\}/);
  assert.match(planner, /٤ · فيديو الانتباه/);
  assert.match(planner, /<HookPanel open=\{hookOpen\}[\s\S]{0,240}?plan=\{plan\}[\s\S]{0,240}?files=\{files\}/);
});

test('fallback keeps attachment-by-filename guidance, without depending on extracted text', async () => {
  const { buildHookMessage: build } = await import('../src/lib/hook-step.js');
  const message = build({
    plan: '## خطة الحصة\n- الأهداف',
    files: [{ name: 'worksheet.pdf', kind: 'image', pg: 1, extraction: {
      status: 'done', confidence: 'high', exercises: [{ number: '١', printed_text: 'أكمل: ٤ + [ ] = ٧', picture_only: false }], questions: [{ exercise_number: '١', question: 'ما العدد الناقص؟', evidence: '٤ + [ ] = ٧' }], unclear: '',
    } }],
  });
  assert.ok(message.includes('مصدر الدرس: worksheet.pdf'));
  assert.ok(message.includes('مرفق في المحادثة كصور أو PDF.'));
  assert.ok(!message.includes('قراءة التمارين من ملف الدرس'));
  assert.ok(!message.includes('أكمل: ٤ + [ ] = ٧'));
});
