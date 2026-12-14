/* مسارات خطوة تصميم العرض التقديمي (الخطوة السادسة).
   كلود الآن، وأي مسار آخر (Gemini أو NotebookLM) يُضاف كعنصر جديد في هذه القائمة فقط:
   الاسم والرابط والشرح، فتُبنى الشاشة من المصفوفة دون إعادة كتابتها. */
export const DECK_PATHS = [
  {
    id: 'claude',
    name: 'كلود',
    url: 'https://claude.ai/new',
    icon: 'sparkles',
    hint: 'المسار الحالي: محادثة واحدة تجمع ملف الدرس وملف الخطة والبرومبت.',
  },
];

export const deckPath = (id) => DECK_PATHS.find((p) => p.id === id) || DECK_PATHS[0];
