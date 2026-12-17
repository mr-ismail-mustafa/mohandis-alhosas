/* تجميع المعلمين في لوحة المسؤول: مدرسة ← قسم ← مرحلة. من لا بيانات له (حسابات قديمة) تحت «غير محدد». */
import { SCHOOLS, STAGES, SECTIONS } from './constants.js';

export const UNSPECIFIED = 'غير محدد';

const stageRank = (id) => { const i = STAGES.findIndex((x) => x.id === id); return i < 0 ? STAGES.length : i; };
export const stageName = (id) => (STAGES.find((x) => x.id === id) || {}).name || id || UNSPECIFIED;

export function schoolRank(name, school) {
  if (school === name) return -1;
  if (school === UNSPECIFIED) return 1;
  return 0;
}

/** users: [{name,email,status,school,stage,section}] → [{school, count, sections:[{section, count, stages:[{stage, count, users}]}]}] */
export function groupTeachers(users) {
  const schools = new Map();
  for (const u of users || []) {
    const school = u.school || UNSPECIFIED;
    const section = SECTIONS.includes(u.section) ? u.section : UNSPECIFIED;
    const stage = u.stage || UNSPECIFIED;
    if (!schools.has(school)) schools.set(school, new Map());
    const secs = schools.get(school);
    if (!secs.has(section)) secs.set(section, new Map());
    const stgs = secs.get(section);
    if (!stgs.has(stage)) stgs.set(stage, []);
    stgs.get(stage).push(u);
  }
  const out = [];
  for (const [school, secs] of schools) {
    const sections = [];
    for (const [section, stgs] of secs) {
      const stages = [...stgs.entries()]
        .map(([stage, us]) => ({ stage, users: us, count: us.length }))
        .sort((a, b) => stageRank(a.stage) - stageRank(b.stage));
      sections.push({ section, stages, count: stages.reduce((n, s) => n + s.count, 0) });
    }
    sections.sort((a, b) => {
      const ra = a.section === UNSPECIFIED ? SECTIONS.length : SECTIONS.indexOf(a.section);
      const rb = b.section === UNSPECIFIED ? SECTIONS.length : SECTIONS.indexOf(b.section);
      return ra - rb;
    });
    out.push({ school, sections, count: sections.reduce((n, s) => n + s.count, 0) });
  }
  out.sort((a, b) => {
    const ra = SCHOOLS.includes(a.school) ? -1 : a.school === UNSPECIFIED ? 1 : 0;
    const rb = SCHOOLS.includes(b.school) ? -1 : b.school === UNSPECIFIED ? 1 : 0;
    return ra !== rb ? ra - rb : a.school.localeCompare(b.school, 'ar');
  });
  return out;
}

/** تطبيع عربي للبحث: يزيل التشكيل والتطويل، يوحّد الألف والياء والتاء المربوطة والأرقام. */
export function normalizeAr(t) {
  return String(t == null ? '' : t)
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** فلترة المعلمين: ثلاثة حقول مستقلة (المدرسة، المرحلة، القسم) تُطبَّق معاً مع كلمة البحث. */
export const FILTER_ALL = '';
export const FILTER_KEYS = ['school', 'stage', 'section'];

const fieldsOf = (u) => ({
  school: u.school || UNSPECIFIED,
  section: SECTIONS.includes(u.section) ? u.section : UNSPECIFIED,
  stage: u.stage || UNSPECIFIED,
});

export function matchesFilters(u, { school = FILTER_ALL, stage = FILTER_ALL, section = FILTER_ALL } = {}) {
  const f = fieldsOf(u);
  if (school && f.school !== school) return false;
  if (stage && f.stage !== stage) return false;
  if (section && f.section !== section) return false;
  return true;
}

/** كل كلمات البحث (أي ترتيب، جزء من الكلمة يكفي) في الاسم أو البريد. */
export function matchesQuery(u, query) {
  const tokens = normalizeAr(query).split(' ').filter(Boolean);
  if (!tokens.length) return true;
  const hay = normalizeAr((u.name || '') + ' ' + (u.email || ''));
  return tokens.every((tk) => hay.includes(tk));
}

export function filterTeachers(users, { query = '', school = FILTER_ALL, stage = FILTER_ALL, section = FILTER_ALL } = {}) {
  return (users || []).filter((u) => matchesFilters(u, { school, stage, section }) && matchesQuery(u, query));
}

const rankOf = (key, v) => {
  if (v === UNSPECIFIED) return 1e6;
  if (key === 'stage') return stageRank(v);
  if (key === 'section') { const i = SECTIONS.indexOf(v); return i < 0 ? 1e6 : i; }
  const i = SCHOOLS.indexOf(v);
  return i < 0 ? 100 : i;
};
const sortValues = (key, list) => list.sort((a, b) => rankOf(key, a.value) - rankOf(key, b.value) || String(a.value).localeCompare(String(b.value), 'ar'));

/**
 * خيارات القوائم الثلاث: كل قيمة موجودة فعلاً تبقى ظاهرة دائماً حتى لا تختفي مدرسة من القائمة،
 * والعدد بجانب كل قيمة هو عدد من سيطابقها لو اختارها (بقية الفلاتر وكلمة البحث محسوبة)،
 * و«الكل» يحمل عدد من يطابق بقية الفلاتر. القيمة المختارة تبقى ظاهرة بعدد ٠ إن لم يطابقها أحد.
 */
export function filterOptions(users, filters = {}) {
  const { query = FILTER_ALL, school = FILTER_ALL, stage = FILTER_ALL, section = FILTER_ALL } = filters;
  const chosen = { school, stage, section };
  const base = (users || []).filter((u) => matchesQuery(u, query));
  const out = { all: {} };
  for (const key of FILTER_KEYS) {
    const others = { ...chosen, [key]: FILTER_ALL };
    const counts = new Map();
    for (const u of base) {
      const v = fieldsOf(u)[key];
      if (!counts.has(v)) counts.set(v, 0);
      if (matchesFilters(u, others)) counts.set(v, counts.get(v) + 1);
    }
    if (chosen[key] && !counts.has(chosen[key])) counts.set(chosen[key], 0);
    out[key] = sortValues(key, [...counts.entries()].map(([value, count]) => ({ value, count, label: key === 'stage' ? stageName(value) : value })));
    out.all[key] = out[key].reduce((n, o) => n + o.count, 0);
  }
  return out;
}
