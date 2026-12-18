/* أمثلة «برنامج الشرح» الجاهزة، بنفس الخمسة اللي على منصته ونفس أوصافها:
   الطرح (من برامجه) ثم أربعة من ملفاته، ومكانها الأول لأن الرياضيات أكثر مواده.
   الصورة سكرين شوت حقيقي من داخل البرنامج، والملف يُنزّل ويُفتح لوحده في أي متصفح.
   الصور في public/imgs والملفات في public/programs، فمسارها عام من غير تسجيل دخول. */

export const EXPLAINER_EXAMPLES = [
  {
    slug: 'sub-2digit',
    title: 'طرح الأعداد من رقمين',
    desc: 'طرح العشرات والعدّ التنازلي والاستلاف، خطوة بخطوة مع تدريبات',
    meta: 'رياضيات · الصف الثاني',
    img: '/imgs/gemini-sub-2digit.webp',
    file: '/programs/gemini-sub-2digit.html',
  },
  {
    slug: 'nasikha',
    title: 'الحروف الناسخة',
    desc: 'إنّ وأخواتها: عملها في الجملة، وأمثلة محلولة، وتدريبات إعراب',
    meta: 'لغة عربية · الصف السادس',
    img: '/imgs/gemini-nasikha.webp',
    file: '/programs/gemini-nasikha.html',
  },
  {
    slug: 'ad-text',
    title: 'بنية النص الإعلاني',
    desc: 'مكونات الإعلان وأسلوبه، مع نماذج يقرأها الطالب ويحلّلها',
    meta: 'لغة عربية · الصف السادس',
    img: '/imgs/gemini-ad-text.webp',
    file: '/programs/gemini-ad-text.html',
  },
  {
    slug: 'riyadh-king',
    title: 'الرياض والملك الشجاع',
    desc: 'نص قرائي تفاعلي بأسئلة فهم ومعاني كلمات',
    meta: 'لغتي · الصف الثالث',
    img: '/imgs/gemini-riyadh-king.webp',
    file: '/programs/gemini-riyadh-king.html',
  },
  {
    slug: 'ramadan',
    title: 'صوم رمضان',
    desc: 'الدرس السابع: أحكام الصوم وشروطه ومبطلاته، بشرائح هادئة وأسئلة',
    meta: 'دراسات إسلامية',
    img: '/imgs/gemini-ramadan.webp',
    file: '/programs/gemini-ramadan.html',
  },
];

export const explainerExample = (slug) => EXPLAINER_EXAMPLES.find((e) => e.slug === slug);
