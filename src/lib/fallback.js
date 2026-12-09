/* الخطة البديلة: مكتبة البرومبتات + إعادة المحاولة التلقائية.
   البرومبت الجاهز هو نفسه الذي يرسله الموقع للذكاء الاصطناعي (buildParts)، فتخرج الخطة بنفس الأسلوب. */
import { buildParts } from './plan.js';

/* السيناريوهات الخمسة: اختصارات تملأ الإعدادات الموجودة فقط، والمعلم يعدّل بعدها ما شاء */
export const SCENARIOS = [
  { id: 'quick', icon: 'clock', name: 'حصة سريعة بلا أدوات', hint: 'تحضير خفيف، حركة هادئة، عمل فردي',
    s: { prep: 'low', move: 'calm', part: 'solo', base: 'inperson', phases: { open: ['curiosity'], rehook: ['anticipation'], refocus: ['contradict'] } } },
  { id: 'active', icon: 'kinesthetic', name: 'حصة حركية نشطة', hint: 'الجسم يجيب، مفاجأة، عمل جماعي',
    s: { prep: 'balanced', move: 'active', part: 'group', base: 'inperson', phases: { open: ['kinesthetic'], rehook: ['surprise'], refocus: ['kinesthetic'] } } },
  { id: 'mystery', icon: 'mystery', name: 'حصة غموض وتشويق', hint: 'فضول وغموض وتوقع، تحضير بصري مبهر',
    s: { prep: 'wow', move: 'moderate', part: 'flex', base: 'inperson', phases: { open: ['mystery', 'curiosity'], rehook: ['anticipation'], refocus: ['surprise'] } } },
  { id: 'debate', icon: 'debate', name: 'حصة نقاش وتحدٍّ', hint: 'خالف تعرف ورأيك ضد رأيي، عمل ثنائي',
    s: { prep: 'balanced', move: 'moderate', part: 'pairs', base: 'inperson', phases: { open: ['contradict'], rehook: ['debate'], refocus: ['anticipation'] } } },
  { id: 'online', icon: 'video', name: 'حصة أونلاين', hint: 'استطلاع لحظي، غرف مصغرة، لوحة نجوم',
    s: { prep: 'balanced', move: 'calm', part: 'flex', base: 'online', phases: { open: ['livepoll'], rehook: ['breakout'], refocus: ['scoreboard'] } } },
];

/* نص البرومبت الجاهز للنسخ: نص الرسالة التي يرسلها الموقع كما هي + محتوى الملفات النصية + تنبيه للملفات التي يرفقها المعلم */
export function buildReadyPrompt(f, active, files = [], lang = 'ar') {
  const parts = buildParts(f, active, files);
  let text = parts.map((p) => p.text || '').join('');
  const att = [...new Set(files.filter((x) => x.kind !== 'text').map((x) => x.name))];
  if (att.length) {
    text += lang === 'en'
      ? `\n\nAttached lesson files (attach them to this message): ${att.join(', ')}`
      : `\n\nملفات الدرس المرفقة (أرفقها مع هذه الرسالة): ${att.join('، ')}`;
  }
  return text;
}

export const BUSY_ERRORS = ['busy', 'rate_limited', 'model_unavailable', 'quota', 'not_configured'];
/* هل نعدّ الذكاء الاصطناعي متوقفاً الآن؟ أخطاء الخدمة والمهلة وانقطاع الاتصال، لا أخطاء الدخول */
export function isAiDown(result, err) {
  if (err) return true;
  return !!(result && result.ok === false && BUSY_ERRORS.includes(result.error));
}
/* أخطاء تستحق إعادة المحاولة (ازدحام أو حد معدل مؤقت)، لا أخطاء الدخول ولا المفتاح */
export const isRetryable = (result, err) => (err ? true : !!(result && result.ok === false && ['busy', 'rate_limited'].includes(result.error)));

const sleepDefault = (ms) => new Promise((r) => setTimeout(r, ms));
/* يعيد المحاولة حتى tries مرات بتأخير تصاعدي، ويبلغ عن كل إعادة، ويرجع آخر نتيجة */
export async function generateWithRetry(run, { tries = 3, delays = [4000, 8000], onRetry = () => {}, sleep = sleepDefault, shouldStop = () => false } = {}) {
  let last = null; let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try { last = await run(); lastErr = null; } catch (e) { last = null; lastErr = e; }
    if (!lastErr && last && last.ok) return { result: last, err: null, attempts: i + 1 };
    if (!isRetryable(last, lastErr) || i === tries - 1 || shouldStop()) break;
    onRetry(i + 2, tries);
    await sleep(delays[Math.min(i, delays.length - 1)]);
  }
  return { result: last, err: lastErr, attempts: tries };
}
