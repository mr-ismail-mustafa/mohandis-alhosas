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
