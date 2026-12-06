/* إعدادات إضافية للحصة (مثل أداة Attention Spark Lab المرجعية): مستوى التحضير، مستوى الحركة، نمط المشاركة،
   عدد الطلاب، ومحفز لكل مرحلة (افتتاح / إعادة شد / إعادة توجيه). إضافة فقط: القيم الافتراضية لا تغيّر الخطة. */
import { fromAr } from './constants.js';
import { allTriggers } from './modes.js';
import { trIn } from './i18n-core.js';

export const PREP = [
  { id: 'low', label: 'تحضير خفيف', hint: 'بلا أدوات أو بأدوات بسيطة جداً', ar: 'تحضير خفيف: أدوات قليلة جداً أو معدومة وتجهيز في دقائق', en: 'Low prep: very few or no materials, ready in minutes' },
  { id: 'balanced', label: 'متوازن', ar: '', en: '' },
  { id: 'wow', label: 'بصري مبهر', ar: 'تحضير بصري مبهر (WOW): مرئيات ومؤثرات وأدوات مجهزة مسبقاً تُدهش الطلاب', en: 'WOW visual: prepared visuals, effects and props that amaze students' },
];
export const MOVE = [
  { id: 'calm', label: 'حركة هادئة', ar: 'مستوى الحركة هادئ: حركة بسيطة وهادئة في المكان بلا تنقل', en: 'Movement level calm: small, quiet movement in place, no walking around' },
  { id: 'moderate', label: 'حركة متوسطة', ar: '', en: '' },
  { id: 'active', label: 'حركة نشطة', ar: 'مستوى الحركة نشط: تنقل وحركة واسعة مضبوطة بقواعد واضحة', en: 'Movement level active: wide movement and walking, controlled by clear rules' },
];
export const PART = [
  { id: 'flex', label: 'مرنة', ar: '', en: '' },
  { id: 'solo', label: 'فردي', ar: 'نمط المشاركة: فردي، كل طالب يعمل ويجيب بنفسه', en: 'Participation: individual, each student works and answers alone' },
  { id: 'pairs', label: 'ثنائي', ar: 'نمط المشاركة: ثنائي، يعمل الطلاب في أزواج', en: 'Participation: pairs, students work in pairs' },
  { id: 'group', label: 'جماعي', ar: 'نمط المشاركة: جماعي، يعمل الطلاب في مجموعات صغيرة', en: 'Participation: group, students work in small groups' },
];
export const PHASES = [
  { id: 'open', label: 'افتتاح بالمحفز', ar: 'افتتاح بالمحفز', en: 'Opening Hook' },
  { id: 'rehook', label: 'إعادة شد', ar: 'إعادة شد', en: 'Re-Hook' },
  { id: 'refocus', label: 'إعادة توجيه', ar: 'إعادة توجيه', en: 'Refocus' },
];
export const DEFAULT_EXTRAS = { prep: 'balanced', move: 'moderate', part: 'flex', count: '' };

const pick = (list, id, def) => (list.some((x) => x.id === id) ? id : def);
export const normCount = (v) => { const n = fromAr(String(v == null ? '' : v)).replace(/\D/g, '').slice(0, 3); return n && +n > 0 ? n : ''; };
export function normExtras(x = {}) {
  return { prep: pick(PREP, x.prep, 'balanced'), move: pick(MOVE, x.move, 'moderate'), part: pick(PART, x.part, 'flex'), count: normCount(x.count) };
}
export function normPhases(p, allowed) {
  const ok = new Set(allowed || allTriggers().map((t) => t.id));
  const out = {};
  for (const ph of PHASES) { const v = p && typeof p === 'object' ? p[ph.id] : null; if (typeof v === 'string' && ok.has(v)) out[ph.id] = v; }
  return out;
}

function lines(lang, f, phases) {
  const L = [];
  const pick1 = (list, id) => { const o = list.find((x) => x.id === id); return o && o[lang === 'en' ? 'en' : 'ar']; };
  const add = (t) => { if (t) L.push(t); };
  add(pick1(PREP, f.prep)); add(pick1(MOVE, f.move)); add(pick1(PART, f.part));
  const c = normCount(f.count);
  if (c) add(lang === 'en' ? `Number of students: ${c}` : `عدد الطلاب: ${c}`);
  const byId = Object.fromEntries(allTriggers().map((t) => [t.id, t]));
  const ph = PHASES.filter((p) => phases && byId[phases[p.id]]).map((p) => `${p[lang === 'en' ? 'en' : 'ar']}: ${trIn(lang === 'en' ? 'en' : 'ar', byId[phases[p.id]].name)}`);
  if (ph.length) add((lang === 'en' ? 'Trigger chosen by the teacher for each phase (use exactly these in the plan): ' : 'المحفز الذي اختاره المعلم لكل مرحلة (التزم به في الخطة): ') + ph.join(lang === 'en' ? '; ' : '؛ '));
  return L;
}
export const hasExtras = (f, phases) => lines('ar', f, phases).length > 0;

export function extrasPrompt(lang, f, phases) {
  const L = lines(lang, f, phases);
  if (!L.length) return '';
  return lang === 'en'
    ? `\n\nAdditional lesson settings chosen by the teacher (follow them in the whole plan):\n${L.map((x) => '- ' + x).join('\n')}`
    : `\n\nإعدادات إضافية اختارها المعلم (التزم بها في الخطة كلها):\n${L.map((x) => '- ' + x).join('\n')}`;
}
export function extrasTemplate(lang, f, phases) {
  const L = lines(lang, f, phases);
  if (!L.length) return '';
  return `\n\n## ${lang === 'en' ? 'Lesson settings' : 'إعدادات الحصة'}\n${L.map((x) => '- ' + x).join('\n')}`;
}
