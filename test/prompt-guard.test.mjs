import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLessonLang, languageLock, strengthenBlock, guardBlocks } from '../src/lib/prompt-guard.js';
import { buildActivityPrompt } from '../src/lib/lesson-brief.js';
import { buildHookMessage, buildHookVideoParts } from '../src/lib/hook-step.js';
import { HOOK_PROMPT_AR } from '../src/lib/hook-prompt.js';
import { ACTIVITY_PROMPT_AR } from '../src/lib/activity-prompt.js';

const AR_LESSON = { lesson: 'الطرح بالاستلاف', lessonText: 'يجمع الطالب عددين مع إعادة التجميع باستخدام مكعبات العشرة.' };
const EN_LESSON = { lesson: 'Subtraction with borrowing', lessonText: 'The student subtracts two-digit numbers with borrowing using place-value blocks.' };
const FORM_AR = { lesson: 'الطرح بالاستلاف', subject: 'رياضيات', grade: 'الثاني الابتدائي', duration: '٤٥', phases: { open: ['curiosity'] } };
const FORM_EN = { lesson: 'Subtraction with borrowing', subject: 'Math', grade: 'Grade 2', duration: '45', phases: { open: ['curiosity'] } };

/* اللغة والأرقام تتبع ملف الدرس، بأمره ١٤ ديسمبر ٢٠٢٦ */
test('the lesson language is read from the lesson text, then the file, then the title', () => {
  assert.equal(detectLessonLang({ ...AR_LESSON }), 'ar');
  assert.equal(detectLessonLang({ ...EN_LESSON }), 'en');
  assert.equal(detectLessonLang({ lesson: 'درس عربي', lessonText: 'English lesson text here', lang: 'ar' }), 'en', 'the lesson text wins over the title');
  assert.equal(detectLessonLang({ files: [{ kind: 'text', name: 'book.txt', text: 'An English page about fractions' }], lang: 'ar' }), 'en');
  assert.equal(detectLessonLang({ lesson: 'الكسور', plan: '## Objectives\nEnglish plan', lang: 'ar' }), 'ar', 'the title comes before the plan');
  assert.equal(detectLessonLang({ lang: 'en' }), 'en', 'nothing to read: follow the interface language');
  assert.equal(detectLessonLang({}), 'ar');
});

test('the language lock names the numerals explicitly in both languages', () => {
  assert.match(languageLock('ar'), /الأرقام العربية الهندية/);
  assert.match(languageLock('ar'), /٠١٢٣٤٥٦٧٨٩/);
  assert.match(languageLock('ar'), /ممنوع أي رقم لاتيني/);
  assert.match(languageLock('en'), /Western numerals/);
  assert.doesNotMatch(languageLock('en'), /[؀-ۿ]/);
  assert.match(strengthenBlock('image', 'ar'), /مواصفة تنفيذ/);
  assert.match(strengthenBlock('video', 'ar'), /تايم لاين من ٠ إلى ٨/);
  assert.match(strengthenBlock('image', 'en'), /execution spec/);
  assert.equal(guardBlocks({ kind: 'image', lang: 'ar' }).length, 2);
});

test('the guard sits before the teacher text and never changes it', () => {
  const ar = buildActivityPrompt({ form: FORM_AR, ...AR_LESSON, guard: guardBlocks({ kind: 'image', lang: 'ar' }) });
  assert.ok(ar.startsWith('قاعدة اللغة والأرقام (ملزمة)'), ar.slice(0, 60));
  assert.ok(ar.includes(ACTIVITY_PROMPT_AR), 'his instructions stay inside, verbatim');
  assert.ok(ar.includes('- لغة النشاط: العربية'));
  assert.ok(ar.trimEnd().endsWith('CONTINUE THE LESSON'));
  const en = buildActivityPrompt({ form: FORM_EN, ...EN_LESSON, lang: 'en', guard: guardBlocks({ kind: 'image', lang: 'en' }) });
  assert.ok(en.startsWith('Language and numerals rule'));
  assert.ok(en.includes('- لغة النشاط: الإنجليزية'));
  assert.ok(en.includes(ACTIVITY_PROMPT_AR), 'his instructions are never translated');
});

test('the video message keeps the teacher prompt last, with the guard before it', () => {
  const guard = guardBlocks({ kind: 'video', lang: 'ar' });
  const msg = buildHookMessage({ plan: '## خطة', ...AR_LESSON, guard });
  assert.ok(msg.includes('قاعدة اللغة والأرقام (ملزمة)'));
  assert.ok(msg.endsWith(HOOK_PROMPT_AR), 'his prompt is still the final block');
  assert.ok(msg.indexOf('قاعدة اللغة والأرقام') < msg.indexOf(HOOK_PROMPT_AR));
  const parts = buildHookVideoParts({ plan: '## خطة', ...AR_LESSON, guard });
  assert.ok(parts.at(-1).text.startsWith('قاعدة اللغة والأرقام'));
  assert.ok(parts.at(-1).text.endsWith(HOOK_PROMPT_AR));
  const plain = buildHookVideoParts({ plan: '## خطة', ...AR_LESSON });
  assert.equal(plain.at(-1).text, HOOK_PROMPT_AR, 'without a guard the part is untouched');
});

/* بأمره ١٤ ديسمبر ٢٠٢٦: قفل اللغة يخص النص الظاهر والمنطوق فقط، ومتن برومبت Flow يبقى إنجليزي كما كان */
test('the guard locks on-screen and spoken text, not the Flow prompt body', () => {
  const video = guardBlocks({ kind: 'video', lang: 'ar' }).join('\n');
  assert.doesNotMatch(video, /FINAL GOOGLE FLOW PROMPT نفسه بلغة الدرس/, 'the flow prompt body stays as the teacher prompt asks');
  assert.doesNotMatch(video, /تلغي أي تعليم مضاد/, 'no override clause against his original prompt');
  assert.match(video, /كل النصوص عربية فصحى/, 'the on-screen and spoken text still follows the lesson');
  assert.match(video, /أسماء الأقسام المطلوبة/, 'section names stay English');
  const image = guardBlocks({ kind: 'image', lang: 'ar' }).join('\n');
  assert.doesNotMatch(image, /FINAL IMAGE PROMPT نفسه بلغة الدرس/);
  assert.doesNotMatch(guardBlocks({ kind: 'video', lang: 'en' }).join('\n'), /[؀-ۿ]/);
});

test('the attention section demands a lesson-language video description, with no English sentences', async () => {
  const { attentionPrompt } = await import('../src/lib/attention.js');
  const ar = attentionPrompt('ar', { duration: '٤٥', mode: 'inperson' });
  assert.match(ar, /اكتبه كله بلغة الدرس نفسها/);
  assert.match(ar, /ممنوع فيه أي جملة إنجليزية/, 'the section itself forbids English');
  assert.match(ar, /ومنها قسم «وصف الفيديو لأدوات الذكاء الاصطناعي» — ممنوع فيه جملة إنجليزية/, 'and the closing reminder repeats it');
  assert.doesNotMatch(ar, /مكتوب بالإنجليزية/);
  const en = attentionPrompt('en', { duration: '45', mode: 'inperson' });
  assert.match(en, /written entirely in the lesson language/);
  assert.match(en, /no sentences in another language/);
});

/* بأمره ١٤ ديسمبر ٢٠٢٦: برومبت Flow يفضل إنجليزي، والنص الظاهر والمنطوق بلغة الدرس */
test('the video guard keeps the Flow prompt English and the on-screen text in the lesson language', () => {
  const video = guardBlocks({ kind: 'video', lang: 'ar' }).join('\n');
  assert.match(video, /FINAL GOOGLE FLOW PROMPT نفسه يُكتب بالإنجليزية/);
  assert.match(video, /يُكتب بلغة الدرس/);
  assert.doesNotMatch(guardBlocks({ kind: 'video', lang: 'en' }).join('\n'), /[؀-ۿ]/);
});

/* بأمره: أرقام الخطة تتبع لغتها */
test('plan numerals follow the plan language, not the interface', async () => {
  const { localizePlanText } = await import('../src/lib/prompt-guard.js');
  assert.equal(localizePlanText('12 items and 8 seconds', 'en'), '12 items and 8 seconds');
  assert.equal(localizePlanText('12 عنصراً', 'ar'), '١٢ عنصراً');
  assert.equal(localizePlanText('١٢ item', 'en'), '١٢ item');
});

test('renderMarkdown keeps Western list numbers in an English plan', async () => {
  const { renderMarkdown } = await import('../src/lib/markdown.js');
  assert.match(renderMarkdown('1. one\n2. two', 'en'), /1\./);
  assert.doesNotMatch(renderMarkdown('1. one\n2. two', 'en'), /[\u0660-\u0669]/);
  assert.match(renderMarkdown('1. واحد', 'ar'), /١\./);
});
