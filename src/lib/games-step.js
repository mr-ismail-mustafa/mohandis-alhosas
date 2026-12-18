/* مسارات خطوة تصميم الألعاب (الخطوة الثامنة، بعد برنامج الشرح).
   الأمر يُنسخ أولاً إلى ChatGPT في محادثة فيها ملف الخطة وملف الدرس، ثم يُنقل الأمر الناتج
   إلى Claude أو Gemini لإنتاج اللعبة. إضافة أداة أخرى لاحقاً تعني عنصراً جديداً في إحدى
   القائمتين فقط، دون إعادة كتابة الشاشة. */

export const GAMES_SOURCES = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chatgpt.com/',
    icon: 'chat',
    hint: 'نفس المحادثة التي تحتوي ملف الخطة وملف الدرس.',
  },
];

export const GAMES_TARGETS = [
  { id: 'claude', name: 'كلود', url: 'https://claude.ai/new', icon: 'sparkles', hint: 'يُنشئ اللعبة من الأمر الناتج.' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', icon: 'sparkles', hint: 'يُنشئ اللعبة من الأمر الناتج.' },
];

export const gamesSource = (id) => GAMES_SOURCES.find((s) => s.id === id) || GAMES_SOURCES[0];
export const gamesTarget = (id) => GAMES_TARGETS.find((t) => t.id === id) || GAMES_TARGETS[0];

/* اتجاه كل سطر على حدة: السطر الذي أكثره عربي يُقرأ من اليمين، والذي أكثره إنجليزي يُقرأ من اليسار،
   فتبقى علامات الترقيم في نهاية السطر عند نهايته الصحيحة. العرض وحده؛ نص المعلم لا يتغيّر حرفاً. */
const AR_CH = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LAT_CH = /[A-Za-z\u00C0-\u024F]/;

export function lineDirection(line) {
  let ar = 0;
  let la = 0;
  for (const ch of String(line || '')) {
    if (AR_CH.test(ch)) ar += 1;
    else if (LAT_CH.test(ch)) la += 1;
  }
  if (ar > la) return 'rtl';
  if (la > ar) return 'ltr';
  return ar ? 'rtl' : 'auto';
}
