/* مسارات خطوة تصميم الألعاب (الخطوة السابعة).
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
