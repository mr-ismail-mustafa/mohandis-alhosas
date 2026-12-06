/* مشروع الخطة كملف: حفظ نموذج الدرس والخطة في ملف JSON على الجهاز وفتحه لاحقاً. */
import { allTriggers } from './modes.js';
import { SUBJECTS, GRADES } from './constants.js';
import { normExtras, normPhases, normPhaseModes } from './lesson-extras.js';

export const PROJECT_APP = 'mohandis-alhosas';
export const PROJECT_VERSION = 1;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const LIMITS = { lesson: 150, notes: 1000, lessonText: 20000, plan: 60000 };

export function serializeProject({ form, mode, active, plan, lang, attn, phases, phaseModes }) {
  return JSON.stringify({
    app: PROJECT_APP, version: PROJECT_VERSION, savedAt: new Date().toISOString(), lang: lang === 'en' ? 'en' : 'ar',
    mode: mode === 'online' ? 'online' : 'inperson', attn: attn !== false,
    form: { subject: form.subject, grade: form.grade, lesson: form.lesson, duration: form.duration, notes: form.notes, lessonText: form.lessonText, ...normExtras(form) },
    phases: normPhases(phases), phaseModes: normPhaseModes(phaseModes),
    triggers: [...active],
    plan: String(plan || ''),
  }, null, 2);
}

const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

/** يعيد { ok:true, project } أو { ok:false, error } حيث error أحد: empty, too_big, not_json, not_project, newer_version */
export function parseProject(text) {
  const raw = String(text == null ? '' : text);
  if (!raw.trim()) return { ok: false, error: 'empty' };
  if (raw.length > MAX_FILE_BYTES) return { ok: false, error: 'too_big' };
  let j;
  try { j = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch { return { ok: false, error: 'not_json' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j) || j.app !== PROJECT_APP) return { ok: false, error: 'not_project' };
  if (typeof j.version !== 'number' || j.version > PROJECT_VERSION) return { ok: false, error: 'newer_version' };
  const f = j.form && typeof j.form === 'object' ? j.form : {};
  const grade = GRADES.includes(f.grade) ? f.grade : 'الثاني الابتدائي';
  const subject = typeof f.subject === 'string' && f.subject.trim() ? clip(f.subject, 40) : 'رياضيات';
  const known = new Set(allTriggers().map((t) => t.id));
  const ids = Array.isArray(j.triggers) ? j.triggers.filter((x) => typeof x === 'string' && known.has(x)) : [];
  return {
    ok: true,
    project: {
      lang: j.lang === 'en' ? 'en' : 'ar',
      attn: j.attn !== false,
      mode: j.mode === 'online' ? 'online' : 'inperson',
      form: { subject: SUBJECTS.includes(subject) ? subject : subject, grade, lesson: clip(f.lesson, LIMITS.lesson), duration: clip(f.duration, 4) || '٤٥', notes: clip(f.notes, LIMITS.notes), lessonText: clip(f.lessonText, LIMITS.lessonText), ...normExtras(f) },
      phases: normPhases(j.phases, [...known]), phaseModes: normPhaseModes(j.phaseModes),
      triggers: ids,
      plan: clip(j.plan, LIMITS.plan),
    },
  };
}

export function projectFileName(lesson, now = new Date()) {
  const slug = String(lesson || '').trim().replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  const d = now.toISOString().slice(0, 10);
  return `mohandis-${slug || 'plan'}-${d}.json`;
}
