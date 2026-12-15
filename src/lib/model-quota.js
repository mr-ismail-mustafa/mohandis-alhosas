/* عرض الحصة اليومية في قائمة النماذج.
   الأرقام للمسؤول وحده (طلبه ١٥ ديسمبر ٢٠٢٦: «خليها تظهر لي أنا بس، ما تظهرش للمعلمين»)،
   والمعلم يرى النموذج المنتهي باهتاً بسبب محايد بلا أي رقم. */
import { trIn } from './i18n-core.js';
import { toAr } from './constants.js';

const num = (n, lang) => (lang === 'en' ? String(n) : toAr(n));

/* المتبقي والحد لهذا النموذج اليوم */
export function quotaParts(m) {
  const limit = Number(m && m.limit) || 0;
  if (!limit) return null;
  const used = Math.max(0, Number(m && m.used) || 0);
  const remaining = (m && m.remaining != null) ? Math.max(0, Number(m.remaining)) : Math.max(0, limit - used);
  return { remaining, limit };
}

/* «٣٤٠ من ٥٠٠» — الجملة الكاملة تحت الحقل */
export function quotaText(m, lang = 'ar') {
  const q = quotaParts(m);
  if (!q) return '';
  return trIn(lang, 'متبقٍ {n} من {total}', { n: num(q.remaining, lang), total: num(q.limit, lang) });
}

/* «٣٤٠/٥٠٠» — مختصر داخل قائمة النماذج حتى لا يُقطع على الجوال */
export function quotaCompact(m, lang = 'ar') {
  const q = quotaParts(m);
  if (!q) return '';
  return num(q.remaining, lang) + '/' + num(q.limit, lang);
}

/* نص الخيار في القائمة: الاسم وحده، والمنتهي يظهر بسببه المحايد.
   الأرقام لا تُوضع داخل الخيار لأن قائمة الجوال تقطع النص الطويل فيظهر رقم ناقص ومضلّل؛
   مكانها سطر الحصص تحت الحقل (quotaList). */
export function optionLabel(m, opts = {}) {
  const isAdmin = opts.isAdmin === true;
  const lang = opts.lang === 'en' ? 'en' : 'ar';
  const base = String((m && (m.label || m.id)) || '');
  if (m && m.exhausted) return base + ' — ' + trIn(lang, 'غير متاح اليوم');
  return base;
}

/* النموذج المنتهي لا يُختار */
/* اسم مختصر لسطر الحصص: كل النماذج Gemini، فلا داعي لتكرار الاسم في كل سطر */
export const shortLabel = (m) => String((m && (m.label || m.id)) || '').replace(/^Gemini\s+/i, '');

export const optionDisabled = (m) => !!(m && m.exhausted);

export const anyExhausted = (list) => (Array.isArray(list) ? list : []).some((m) => m && m.exhausted);

/* إن كان المختار منتهياً ننتقل لأول نموذج متاح، وإن كان الكل منتهياً نبقى على المختار */
export function firstAvailable(list, current) {
  const l = Array.isArray(list) ? list : [];
  const cur = l.find((m) => m && m.id === current);
  if (cur && !cur.exhausted) return cur.id;
  const free = l.find((m) => m && !m.exhausted);
  if (free) return free.id;
  return cur ? cur.id : (l[0] ? l[0].id : '');
}
