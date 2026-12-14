/* حارس اللغة والتقوية: لغة المخرَج وأرقامه تتبع ملف الدرس، وقواعد إخراج ملزمة تُضاف قبل برومبت المعلم
   من غير أي تغيير في نصه. بأمر المعلم ١٤ ديسمبر ٢٠٢٦ ٤:٤٢ م: اللغة والأرقام تتبع الملف، والبرومبت يتقوّى. */

import { toAr } from './constants.js';

const AR = /[\u0600-\u06FF]/g;
const EN = /[A-Za-z]/g;
const count = (text, re) => (String(text || '').match(re) || []).length;

/** لغة الدرس: من نص الدرس أولاً، ثم نص الملفات، ثم عنوان الدرس، ثم الخطة، وأخيراً لغة الواجهة. */
export function detectLessonLang({ lesson, lessonText, files, plan, lang } = {}) {
  const fromFiles = (files || []).map((f) => (f && f.kind === 'text' ? f.text : '')).filter(Boolean).join(' ');
  const sources = [lessonText, fromFiles, lesson, plan];
  for (const s of sources) {
    const ar = count(s, AR);
    const en = count(s, EN);
    if (ar === 0 && en === 0) continue;
    return ar >= en ? 'ar' : 'en';
  }
  return lang === 'en' ? 'en' : 'ar';
}

const LOCK_AR = [
  'قاعدة اللغة والأرقام (ملزمة): لغة المخرَج، ولغة كل نص يظهر داخل التصميم أو يُنطق في الفيديو، تتبع ملف الدرس المرفق.',
  'الملف عربي: كل النصوص عربية فصحى بسيطة تناسب الصف، وكل رقم — في السؤال والاختيارات والخطوات والتوقيت وأي رقم داخل الصورة — بالأرقام العربية الهندية (٠١٢٣٤٥٦٧٨٩).',
  'ممنوع أي رقم لاتيني (0-9) وممنوع أي كلمة إنجليزية داخل التصميم، إلا اسم أداة تقنية لا بد منه.',
].join('\n');

const LOCK_EN = [
  'Language and numerals rule (binding): the output language, and the language of every string shown in the design or spoken in the video, follow the attached lesson file.',
  'The file is English: all text is English, and every numeral — in the question, the choices, the steps, the timing and any number inside the picture — is written in Western numerals (0-9).',
  'No Arabic text and no Arabic-Indic numerals anywhere in the output.',
].join('\n');

const STRENGTH_VIDEO_AR = [
  'قواعد إخراج ملزمة (احترمها كلها):',
  '١) استخرج من الخطة ومن ملف الدرس فقط: اسم الدرس، الصف، الـTrigger والسيناريو، HERO PRODUCT، ANCHOR QUESTION. لا تخترع عنصراً أو رقماً أو مثالاً من خارج الخطة والملف.',
  '٢) ANCHOR QUESTION يسمّي شيئاً ظاهراً في هذا المشهد بعينه، ولا يمكن الجواب عنه من دون مشاهدة الفيديو.',
  '٣) اكتب FINAL GOOGLE FLOW PROMPT كمواصفة تنفيذ كاملة: وصف HERO PRODUCT وشكله، البيئة، لوحة الألوان، الإضاءة، حركة العنصر، حركة الكاميرا، تايم لاين من ٠ إلى ٨، نص السؤال حرفياً، لغة السؤال، طريقة الأداء الصوتي، المؤثرات ومزامنتها مع الحركة، والنهاية.',
  '٤) ممنوع داخل الأمر النهائي: أي أقواس أو متغيرات أو كلمة «اختر» أو أي عنصر ناقص.',
  '٥) أسماء الأقسام المطلوبة (HERO PRODUCT، ANCHOR QUESTION، WHY THIS QUESTION WORKS، FINAL GOOGLE FLOW PROMPT) تُكتب بالإنجليزية كما هي حرفياً، ومحتواها بلغة الدرس.',
  '٦) أخرج الأقسام المطلوبة ثم الأمر النهائي فقط، بلا مقدمات ولا شرح ولا أسئلة للمستخدم.',
  '٧) FINAL GOOGLE FLOW PROMPT نفسه يُكتب بالإنجليزية كما يطلب البرومبت الأصلي، وكل نص يظهر على الشاشة أو يُنطق داخل الفيديو (ومنه ANCHOR QUESTION) يُكتب بلغة الدرس.',
].join('\n');

const STRENGTH_IMAGE_AR = [
  'قواعد إخراج ملزمة (احترمها كلها):',
  '١) استخرج من الخطة ومن ملف الدرس فقط: اسم الدرس، الصف، الأهداف، الـTrigger والسيناريو، HERO PRODUCT، ANCHOR QUESTION. لا تخترع موقفاً أو رقماً أو مثالاً من خارج الخطة والملف.',
  '٢) اكتب FINAL IMAGE PROMPT كأنه مواصفة تنفيذ: لكل عنصر في التصميم اكتب النص الحرفي الذي سيظهر داخله، وما بداخله من صورة أو رمز، وموضعه، وحجم خطه بالنسبة لباقي العناصر.',
  '٣) لا تترك أي عنصر بلا نص حرفي، وممنوع وصف عام مثل «بطاقات ملونة» أو «نصوص واضحة» من غير كتابة النص نفسه.',
  '٤) ممنوع داخل FINAL IMAGE PROMPT: أي أقواس أو متغيرات أو كلمة «اختر»، وأكثر من نشاط واحد في الشاشة.',
  '٥) حدّد الستايل الفني بدقة: نوع الرسم، لوحة الألوان، الإضاءة، واتجاه القراءة، بما يناسب الصف والـTrigger.',
  '٦) التزم بالأرقام والأمثلة كما وردت في الخطة والملف حرفياً. لو الملف لا يكفي لبعض العناصر، اكتب في سطر واحد ما هو الناقص ثم أكمل بالحد الأدنى المتسق مع الخطة.',
  '٧) أسماء الأقسام المطلوبة (POST-VIDEO MICRO TASK، STUDENT ACTION، WHY THIS FITS THE TRIGGER، TEACHER OPENING LINE، STUDENT PROMPT، CHOICES / EVIDENCE، QUICK JUSTIFICATION، TRANSITION TO LESSON، FINAL IMAGE PROMPT) تُكتب بالإنجليزية كما هي حرفياً، ومحتواها بلغة الدرس فقط.',
  '٨) أخرج الأقسام المطلوبة ثم FINAL IMAGE PROMPT فقط، بلا مقدمات ولا شرح ولا أسئلة للمستخدم.',
].join('\n');

const STRENGTH_VIDEO_EN = [
  'Output rules (all binding):',
  '1) Take the lesson name, grade, trigger, scenario, HERO PRODUCT and ANCHOR QUESTION from the plan and the lesson file only. Invent no element, number or example from outside them.',
  '2) The ANCHOR QUESTION names something visible in this exact scene and cannot be answered without watching the video.',
  '3) Write FINAL GOOGLE FLOW PROMPT as a full execution spec: the hero product and its shape, environment, palette, lighting, product motion, camera motion, a 0-to-8-second timeline, the exact question text, its language, voice performance, sound effects and their sync, and the ending.',
  '4) No brackets, placeholders, the word "choose", or missing elements inside the final prompt.',
  '5) Write the required section names (HERO PRODUCT, ANCHOR QUESTION, WHY THIS QUESTION WORKS, FINAL GOOGLE FLOW PROMPT) in English exactly as given, and their content in the lesson language.',
  '6) Output the required sections then the final prompt only, with no preamble, explanation or questions.',
].join('\n');

const STRENGTH_IMAGE_EN = [
  'Output rules (all binding):',
  '1) Take the lesson name, grade, objectives, trigger, scenario, HERO PRODUCT and ANCHOR QUESTION from the plan and the lesson file only. Invent no situation, number or example from outside them.',
  '2) Write FINAL IMAGE PROMPT as an execution spec: for every element, the exact text that will appear inside it, the image or icon it holds, its position, and its type size relative to the others.',
  '3) Leave no element without its exact text, and no generic wording such as "colourful cards" or "clear text" without writing the text itself.',
  '4) No brackets, placeholders or the word "choose" inside FINAL IMAGE PROMPT, and one activity only on the screen.',
  '5) Name the art direction precisely: illustration style, palette, lighting and reading direction, fitting the grade and the trigger.',
  '6) Keep the numbers and examples exactly as they appear in the plan and the file. If the file cannot cover some elements, state what is missing in one line, then continue with the minimum consistent with the plan.',
  '7) Output the required sections then FINAL IMAGE PROMPT only, with no preamble, explanation or questions.',
].join('\n');

export const languageLock = (lang) => (lang === 'en' ? LOCK_EN : LOCK_AR);
export const strengthenBlock = (kind, lang) => {
  if (kind === 'video') return lang === 'en' ? STRENGTH_VIDEO_EN : STRENGTH_VIDEO_AR;
  return lang === 'en' ? STRENGTH_IMAGE_EN : STRENGTH_IMAGE_AR;
};

/** الكتل التي تُوضع قبل برومبت المعلم: قفل اللغة ثم قواعد الإخراج. */
export const guardBlocks = ({ kind, lang }) => [languageLock(lang), strengthenBlock(kind, lang)];

/** أرقام الخطة تتبع لغتها: عربي بالأرقام الهندية، وإنجليزي بالأرقام اللاتينية كما هي. */
export const localizePlanText = (text, lang) => {
  const t = String(text || '');
  return lang === 'ar' ? toAr(t) : t;
};
