/* تحقق واجهة التسجيل: كل الحقول إلزامية، ولكل حقل ناقص رسالته «هذا الحقل مطلوب». يعيد {} عند سلامة البيانات. */
import { OTHER_SCHOOL } from './constants.js';

export const REQUIRED = 'هذا الحقل مطلوب';

export function validateRegister({ name, email, school, otherSchool, stage, section, pw, pw2 }) {
  const e = {};
  if (!String(name || '').trim()) e.name = REQUIRED;
  const em = String(email || '').trim();
  if (!em) e.email = REQUIRED;
  else if (!/^\S+@\S+\.\S+$/.test(em)) e.email = 'اكتب بريداً صحيحاً';
  const schoolName = school === OTHER_SCHOOL ? String(otherSchool || '').trim() : school;
  if (!schoolName) e.school = REQUIRED;
  if (!stage) e.stage = REQUIRED;
  if (!section) e.section = REQUIRED;
  if (!pw) e.pw = REQUIRED;
  else if (pw.length < 8) e.pw = 'كلمة المرور ٨ خانات فأكثر';
  if (!pw2) e.pw2 = REQUIRED;
  else if (pw && pw2 !== pw) e.pw2 = 'كلمتا المرور غير متطابقتين';
  return e;
}

/** يحوّل حقل الخطأ القادم من الخادم إلى مفتاح الواجهة */
export function serverField(f) {
  return { name: 'name', email: 'email', school: 'school', stage: 'stage', section: 'section', password: 'pw' }[f] || '';
}
