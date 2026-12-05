import { TRIGGERS } from './constants.js';

/** Lesson delivery modes. Add a mode here and the planner, prompt and template pick it up. */
export const MODES = [
  { id: 'inperson', label: 'حضوري', icon: 'school', hint: 'الطلاب في الفصل ينفذون الأنشطة بأنفسهم' },
  { id: 'online', label: 'أونلاين', icon: 'video', hint: 'حصة عن بعد عبر منصة اجتماعات' },
];
export const DEFAULT_MODE = 'inperson';
export const isMode = (m) => MODES.some((x) => x.id === m);

/**
 * How each of the seven triggers is carried out online.
 * Set a trigger's value to null to hide it in online mode (it would not work there).
 */
const ONLINE_ADAPT = {
  curiosity: 'فجوة الاكتشاف: فيديو قصير (٨ ثوانٍ) أو شريحة غامضة على الشاشة المشتركة ثم «ماذا لاحظتم؟» ويجيب الطلاب في الدردشة',
  mystery: 'ملف الغموض: شريحة أو ظرف رقمي مغلق على الشاشة المشتركة لا يُكشف إلا في اللحظة المناسبة',
  anticipation: 'قبل أن نكشف: يتوقع الطلاب الإجابة بالتصويت (استطلاع المنصة أو رفع اليد) أو بكتابتها في الدردشة، ثم نتحقق معاً',
  contradict: 'خالف تَعرف: شريحة فيها خطأ متعمد أو معلومة غير منطقية، فيعترض الطلاب بالتعليق في الدردشة أو بالميكروفون',
  kinesthetic: 'الجسم يجيب: حركة في مكانهم أمام الكاميرا (وقوف وجلوس، رفع الإبهام، رفع بطاقة ملونة، إيماءات) بدل التنقل في الفصل',
  surprise: 'باب المفاجأة: شريحة أو مؤثر صوتي أو ضيف يدخل الاجتماع في لحظة محسوبة',
  debate: 'رأيك ضد رأيي: فريقان في غرفتين مصغرتين أو في الدردشة يدافع كل منهما عن رأي، ثم نجرّب ونكتشف الحقيقة معاً',
};

/** Extra triggers that only make sense online. */
export const ONLINE_EXTRA = [
  { id: 'chatrace', icon: 'chat', name: 'سباق الدردشة', desc: 'بعد العد التنازلي ٣، ٢، ١ يكتب الجميع إجاباتهم في الدردشة في اللحظة نفسها، وتُقرأ أسرع إجابة صحيحة' },
  { id: 'livepoll', icon: 'chart', name: 'الاستطلاع اللحظي', desc: 'سؤال سريع باختيارات يصوّت عليه الطلاب فتظهر النتيجة فوراً أمام الجميع ويناقشها المعلم' },
  { id: 'breakout', icon: 'users', name: 'الغرف المصغرة', desc: 'مهمة قصيرة (٣ إلى ٥ دقائق) تنفذها مجموعات صغيرة في غرف منفصلة ثم يعودون ويعرضون ما وصلوا إليه' },
  { id: 'whiteboard', icon: 'pen', name: 'السبورة المشتركة', desc: 'سبورة تفاعلية يكتب ويرسم عليها الطلاب بالتناوب، فتتحول الحصة إلى عمل جماعي مرئي' },
  { id: 'showme', icon: 'camera', name: 'أرني', desc: 'يعرض الطلاب أمام الكاميرا ورقة أو رسمة أو شيئاً من بيتهم له علاقة بالدرس' },
  { id: 'timerchallenge', icon: 'timer', name: 'التحدي بالمؤقت', desc: 'تحدٍّ سريع (٣٠ إلى ٦٠ ثانية) بمؤقت ظاهر على الشاشة يرفع الحماس والتركيز' },
  { id: 'scoreboard', icon: 'trophy', name: 'لوحة النجوم', desc: 'نقاط ونجوم مباشرة على الشاشة المشتركة للفرق أو الأفراد تتغير أمام الطلاب أثناء الحصة' },
];

/** Triggers offered for a mode, with descriptions adapted to that mode. */
export function triggersFor(mode) {
  if (mode !== 'online') return TRIGGERS;
  const base = TRIGGERS.filter((t) => ONLINE_ADAPT[t.id]).map((t) => ({ ...t, desc: ONLINE_ADAPT[t.id] }));
  return [...base, ...ONLINE_EXTRA];
}
export const extraIds = new Set(ONLINE_EXTRA.map((t) => t.id));
export const allTriggers = () => [...TRIGGERS, ...ONLINE_EXTRA];

/** Prompt block that adapts the whole lesson to the delivery mode. */
export function modePrompt(mode) {
  if (mode === 'online') {
    return 'نمط الحصة: أونلاين (عن بعد) عبر منصة اجتماعات مثل Teams أو Zoom، والطلاب في بيوتهم أمام شاشاتهم.\n'
      + 'قواعد النمط الأونلاين: صمم كل نشاط ليُنفذ عبر الشاشة المشتركة والدردشة ورفع اليد والاستطلاعات والسبورة التفاعلية والغرف المصغرة والكاميرا والميكروفون. '
      + 'لا تذكر صندوقاً أو أدوات ملموسة أو تنقلاً في الفصل أو لوحات ورقية على الجدار. إن احتجت أدوات فاجعلها مما يتوفر في كل بيت (ورقة وقلم) أو رقمية. '
      + 'اجعل المراحل أقصر وأسرع وغيّر نمط التفاعل كل ٥ إلى ٧ دقائق للحفاظ على الانتباه، واذكر كيف يتأكد المعلم من متابعة الجميع.';
  }
  return 'نمط الحصة: حضوري داخل الفصل، والطلاب ينفذون الأنشطة بأنفسهم جسدياً (حركة وأدوات ملموسة وعمل في مجموعات داخل الفصل).';
}
