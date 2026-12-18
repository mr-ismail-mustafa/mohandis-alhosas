/* خطوة برنامج الشرح (الخطوة السابعة): لوحة تخصيص + برومبت جاهز لجيميناي.
   نفس لوحة قسم «برامج الشرح بجيميناي» على منصته: المادة، المرحلة، الصف، بنين/بنات، اسم الدرس،
   ونفس البرومبت (src/data/explainer-prompt.txt) بعلامات {{...}} تُملأ من هذه الاختيارات.
   البرومبت نص المعلم: يُنسخ كما هو، فلا تُضاف إليه سطور ولا تُحذف. */

export const EXPLAINER_SUBJECTS = [
  'الرياضيات',
  'العلوم',
  'لغتي',
  'الدراسات الإسلامية',
  'اللغة الإنجليزية',
  'الحاسب وتقنية المعلومات',
  'المهارات الرقمية',
  'القرآن الكريم',
  'التجويد',
  'التربية الفنية',
  'التربية البدنية',
  'أخرى',
];

/* المرحلة ثم صفوفها فقط، كما في لوحة المنصة */
export const EXPLAINER_STAGES = [
  { id: 'الابتدائي', grades: ['الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي'] },
  { id: 'المتوسط', grades: ['الأول المتوسط', 'الثاني المتوسط', 'الثالث المتوسط'] },
  { id: 'الثانوي', grades: ['الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'] },
];

const STAGE_ADJ = { الابتدائي: 'الابتدائية', المتوسط: 'المتوسطة', الثانوي: 'الثانوية' };


/* المرحلة تحدد صفوفها؛ ولغتي اسم المادة كما هو في كل المراحل */
export const gradesOf = (stage) => (EXPLAINER_STAGES.find((s) => s.id === stage) || EXPLAINER_STAGES[0]).grades;
export const isSubject = (v) => EXPLAINER_SUBJECTS.includes(v);

/* مواضع الأدوات: جيميناي وحده، وهو ما بُني عليه القسم */
export const EXPLAINER_APPS = [
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', icon: 'sparkles', hint: 'الصق البرومبت في رسالة جديدة، ثم الصق محتوى الدرس بعده.' },
];

/* ما يخرج من البرنامج، بنفس شارات لوحة المنصة */
export const EXPLAINER_FEATURES = [
  { icon: 'user', label: 'اسم الطالب أو قائمة أسماء' },
  { icon: 'image', label: 'شرح بالصور' },
  { icon: 'trophy', label: 'مسابقة بعد كل جزء وختامية' },
  { icon: 'award', label: 'نتيجة وشهادة' },
];

/* معلومات الدرس في شاشة الإنشاء تملأ اللوحة تلقائياً، فلا يعيد المعلم كتابتها.
   مسمّى المادة هنا أقصر من مسمّاها في اللوحة، فنترجمه؛ والمرحلة تُستخرج من الصف. */
const FROM_APP_SUBJECT = {
  رياضيات: 'الرياضيات',
  لغتي: 'لغتي',
  علوم: 'العلوم',
  'لغة إنجليزية': 'اللغة الإنجليزية',
  'دراسات إسلامية': 'الدراسات الإسلامية',
  'دراسات اجتماعية': 'أخرى',
  'مهارات رقمية': 'المهارات الرقمية',
  أخرى: 'أخرى',
};
const FROM_APP_STAGE = { ابتدائي: 'الابتدائي', متوسط: 'المتوسط', ثانوي: 'الثانوي' };

export function stageOfGradeAr(grade) {
  const g = String(grade || '');
  const hit = EXPLAINER_STAGES.find((s) => s.grades.includes(g));
  if (hit) return hit.id;
  if (/ابتدائي/.test(g)) return 'الابتدائي';
  if (/متوسط/.test(g)) return 'المتوسط';
  if (/ثانوي/.test(g)) return 'الثانوي';
  return EXPLAINER_STAGES[0].id;
}

/* حساب المعلم هو المصدر الأول: مدرسته ومرحلته وقسمه جاهزة من التسجيل،
   ومعلومات الدرس في شاشة الإنشاء تكمّل الباقي. وكلها قابلة للتعديل قبل التوليد. */
export function explainerSeed(form, account) {
  const f = form || {};
  const a = account || {};
  const stage = FROM_APP_STAGE[a.stage] || FROM_APP_STAGE[f.stage] || stageOfGradeAr(f.grade);
  const subject = FROM_APP_SUBJECT[f.subject] || (isSubject(f.subject) ? f.subject : EXPLAINER_SUBJECTS[0]);
  const grades = gradesOf(stage);
  return {
    subject,
    stage,
    grade: grades.includes(f.grade) ? f.grade : grades[grades.length - 1],
    audience: a.section === 'بنات' || f.audience === 'بنات' ? 'بنات' : 'بنين',
    lesson: String(f.lesson || '').trim(),
    school: String(a.school || f.school || '').trim(),
    teacher: String(a.name || '').trim(),
  };
}

/* بناء البرومبت: كل علامة تُستبدل باختيارها، ولا يبقى في النص أي {{...}} */
export function buildExplainerPrompt(template, sel) {
  const tpl = String(template || '');
  const s = sel || {};
  const stage = s.stage || EXPLAINER_STAGES[0].id;
  const audience = s.audience === 'بنات' ? 'بنات' : 'بنين';
  const values = {
    LESSON: String(s.lesson || '').trim() || 'الدرس',
    SUBJECT: s.subject || EXPLAINER_SUBJECTS[0],
    STAGE: stage,
    STAGE_ADJ: STAGE_ADJ[stage] || stage,
    GRADE: s.grade || gradesOf(stage)[0],
    AUDIENCE: audience,
    STUDENTS: audience === 'بنات' ? 'الطالبات' : 'الطلاب',
    SCHOOL: String(s.school || '').trim() || 'غير محددة',
    TEACHER: String(s.teacher || '').trim() || 'غير محدد',
  };
  return tpl.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in values ? values[k] : m));
}
