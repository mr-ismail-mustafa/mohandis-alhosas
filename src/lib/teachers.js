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

export const SCOPE_ALL = '';
/** مفتاح مجلد: مدرسة، أو مدرسة/قسم، أو مدرسة/قسم/مرحلة (القيم كما في التجميع، «غير محدد» للقديم). */
export const scopeKey = (...parts) => parts.join('\u241F');

const fieldsOf = (u) => ({
  school: u.school || UNSPECIFIED,
  section: SECTIONS.includes(u.section) ? u.section : UNSPECIFIED,
  stage: u.stage || UNSPECIFIED,
});

export function inScope(u, scope) {
  if (!scope) return true;
  const f = fieldsOf(u);
  const p = scope.split('\u241F');
  if (p[0] !== f.school) return false;
  if (p.length > 1 && p[1] !== f.section) return false;
  if (p.length > 2 && p[2] !== f.stage) return false;
  return true;
}

/** كل كلمات البحث (أي ترتيب، جزء من الكلمة يكفي) في الاسم أو البريد. */
export function matchesQuery(u, query) {
  const tokens = normalizeAr(query).split(' ').filter(Boolean);
  if (!tokens.length) return true;
  const hay = normalizeAr((u.name || '') + ' ' + (u.email || ''));
  return tokens.every((tk) => hay.includes(tk));
}

export function filterTeachers(users, { query = '', scope = SCOPE_ALL } = {}) {
  return (users || []).filter((u) => inScope(u, scope) && matchesQuery(u, query));
}

/** خيارات قائمة النطاق: «كل الأقسام» ثم كل مجلد موجود فعلاً مع عدده. */
export function scopeOptions(users) {
  const opts = [{ value: SCOPE_ALL, label: 'كل الأقسام', count: (users || []).length }];
  for (const sc of groupTeachers(users)) {
    opts.push({ value: scopeKey(sc.school), label: sc.school, count: sc.count, depth: 0 });
    for (const sec of sc.sections) {
      opts.push({ value: scopeKey(sc.school, sec.section), label: `${sc.school} ← ${sec.section}`, count: sec.count, depth: 1 });
      for (const st of sec.stages) {
        opts.push({ value: scopeKey(sc.school, sec.section, st.stage), label: `${sc.school} ← ${sec.section} ← ${stageName(st.stage)}`, count: st.count, depth: 2 });
      }
    }
  }
  return opts;
}
