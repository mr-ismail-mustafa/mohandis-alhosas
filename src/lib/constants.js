export const TRIGGERS = [
  { id: 'curiosity', icon: 'help', name: 'الفضول', desc: 'فجوة الاكتشاف: سؤال أو مشهد قصير غامض يجعل الطلاب يتوقون لمعرفة الجواب (مثال: فيديو ٨ ثوانٍ ثم «ماذا لاحظتم؟»)' },
  { id: 'mystery', icon: 'mystery', name: 'الغموض', desc: 'ملف الغموض: مغلّف أو صندوق مغلق على السبورة لا يُكشف محتواه إلا في اللحظة المناسبة' },
  { id: 'anticipation', icon: 'anticipation', name: 'التوقع', desc: 'قبل أن نكشف: يتوقع الطلاب الإجابة أو النتيجة قبل عرضها (تصويت أو همس للزميل) ثم نتحقق معاً' },
  { id: 'contradict', icon: 'contradict', name: 'خالف تَعرف', desc: 'نعرض شيئاً يخالف ما يعرفونه (خطأ متعمد أو معلومة غير منطقية) فيعترضون وينتبهون' },
  { id: 'kinesthetic', icon: 'kinesthetic', name: 'الحركي', desc: 'الجسم يجيب: إجابة أو تصويت بحركة الجسد (وقوف وجلوس، بطاقات، إيماءات، تمثيل)' },
  { id: 'surprise', icon: 'surprise', name: 'المفاجأة', desc: 'باب المفاجأة: عنصر مفاجئ في لحظة محسوبة (صندوق يُفتح، صوت، ضيف، جائزة)' },
  { id: 'debate', icon: 'debate', name: 'رأيك ضد رأيي', desc: 'فريقان يدافع كل منهما عن رأي مخالف، ثم نجرّب ونكتشف الحقيقة معاً' },
];
export const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'];
export const SUBJECTS = ['رياضيات', 'لغتي', 'علوم', 'لغة إنجليزية', 'دراسات إسلامية', 'دراسات اجتماعية', 'مهارات رقمية', 'أخرى'];
export const GRADES = ['الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي', 'الأول المتوسط', 'الثاني المتوسط', 'الثالث المتوسط', 'الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];
/* المرحلة أولاً ثم صفوفها فقط؛ GRADES تبقى قائمة مسطحة للتوافق مع الخطط المحفوظة */
export const PLAN_STAGES = [
  { id: 'ابتدائي', name: 'ابتدائي', grades: GRADES.slice(0, 6) },
  { id: 'متوسط', name: 'متوسط', grades: GRADES.slice(6, 9) },
  { id: 'ثانوي', name: 'ثانوي', grades: GRADES.slice(9, 12) },
];
export const stageOfGrade = (g) => (PLAN_STAGES.find((s) => s.grades.includes(g)) || PLAN_STAGES[0]).id;
import { getLang } from './i18n-core.js';
const ARD = '٠١٢٣٤٥٦٧٨٩';
export const toAr = (t) => (getLang() === 'en' ? String(t) : String(t).replace(/[0-9]/g, (d) => ARD[+d]));
export const fromAr = (t) => String(t).replace(/[٠-٩]/g, (d) => String(ARD.indexOf(d)));
export const OWNER_NAME = 'اسماعيل مصطفى عامر';
/* تسجيل المعلم: المدارس الثابتة (الرقي أولاً) وخيار «أخرى» يكتب المعلم اسمه؛ القيم تُخزن كما هي */
export const SCHOOLS = ['مدارس الرقي'];
export const OTHER_SCHOOL = 'أخرى';
export const STAGES = [
  { id: 'ابتدائية', name: 'الابتدائية' },
  { id: 'متوسطة', name: 'المتوسطة' },
  { id: 'ثانوية', name: 'الثانوية' },
];
export const SECTIONS = ['بنين', 'بنات'];
