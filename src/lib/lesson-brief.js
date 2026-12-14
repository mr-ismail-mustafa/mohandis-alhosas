/* ملخص الدرس في آخر برومبت النشاط: يُبنى تلقائياً من بيانات الدرس (المادة والصف والعنوان والمحفزات)،
   ومن الخطة (الأهداف)، ومن برومبت الفيديو (HERO PRODUCT وANCHOR QUESTION).
   بأمر المعلم ١٤ ديسمبر ٢٠٢٦ ٤:٠٩ ص: «خالي آخر فقرة عامة وتتغير تلقائيا بناء على الدرس المرفوع والخطة والفيديو». */
import { TRIGGERS } from './constants.js';
import { ONLINE_EXTRA } from './modes.js';
import { PHASES } from './lesson-extras.js';
import { ACTIVITY_GOAL_HEAD_AR, ACTIVITY_PROMPT_AR, ACTIVITY_WORKFLOW_AR } from './activity-prompt.js';

const TRIGGER_NAME = new Map([...TRIGGERS, ...ONLINE_EXTRA].map((t) => [t.id, t.name]));
const PHASE_NAME = new Map(PHASES.map((p) => [p.id, p.label]));
const clip = (s, n) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);

/** أهداف الدرس من قسم «## الأهداف» في الخطة (أول أربعة أسطر) */
export function planObjectives(plan) {
  const lines = String(plan || '').split('\n');
  const start = lines.findIndex((l) => /^##\s*الأهداف\s*$/.test(l.trim()));
  if (start < 0) return [];
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^##\s/.test(line)) break;
    if (!line) continue;
    out.push(clip(line.replace(/^[-*•]\s*/, '').replace(/^[0-9٠-٩]+[.)]\s*/, ''), 220));
    if (out.length === 4) break;
  }
  return out;
}

/** HERO PRODUCT وANCHOR QUESTION من برومبت الفيديو إن وُجدا (القيمة في نفس السطر أو السطر التالي) */
export function videoFacts(videoPrompt) {
  const s = String(videoPrompt || '');
  const pick = (label) => {
    const m = s.match(new RegExp('(?:^|\\n)[ \\t]*' + label + '[ \\t]*:?[ \\t]*([^\\n]*)', 'i'));
    if (!m) return '';
    let value = (m[1] || '').trim();
    if (!value) {
      const after = s.slice(m.index + m[0].length).split('\n').map((x) => x.trim()).find(Boolean);
      value = after || '';
    }
    return clip(value.replace(/^["'«]+|["'»]+$/g, '').trim(), 160);
  };
  return { hero: pick('HERO PRODUCT'), anchor: pick('ANCHOR QUESTION') };
}

export function lessonBrief({ form, plan, videoPrompt, lang } = {}) {
  const f = form || {};
  const objectives = planObjectives(plan);
  const { hero, anchor } = videoFacts(videoPrompt);
  const triggers = Object.entries(f.phases || {})
    .map(([phaseId, ids]) => {
      const names = (ids || []).map((id) => TRIGGER_NAME.get(id)).filter(Boolean).join(' + ');
      return names ? PHASE_NAME.get(phaseId) + ': ' + names : '';
    })
    .filter(Boolean);
  const lines = [
    'ملخص الدرس (يُبنى تلقائياً من الدرس المرفوع والخطة وبرومبت الفيديو):',
    '- الدرس: ' + (String(f.lesson || '').trim() || 'كما ورد في الخطة المرفقة'),
    '- المادة: ' + (f.subject || 'كما ورد في الخطة'),
    '- الصف: ' + (f.grade || 'كما ورد في الخطة'),
    '- الزمن: ' + (f.duration || '٤٥') + ' دقيقة',
    '- لغة النشاط: ' + (lang === 'en' ? 'الإنجليزية' : 'العربية'),
  ];
  if (objectives.length) lines.push('- أهداف الدرس:', ...objectives.map((o) => '  • ' + o));
  else lines.push('- أهداف الدرس: كما وردت في الخطة المرفقة.');
  if (triggers.length) lines.push('- المحفزات المختارة: ' + triggers.join('، '));
  lines.push('- HERO PRODUCT: ' + (hero || 'نفس المنتج البطل في برومبت الفيديو، وإن لم يكن مذكوراً فمن الخطة.'));
  lines.push('- ANCHOR QUESTION: ' + (anchor || 'نفس السؤال الذي نُطق في الفيديو، وإن لم يكن مذكوراً فمن الخطة.'));
  return lines.join('\n');
}

/** برومبت النشاط الكامل: تعليمات المعلم الثابتة + هدف عام + ملخص الدرس التلقائي + خط سير النشاط. */
export function buildActivityPrompt({ form, plan, videoPrompt, lang, guard = [] } = {}) {
  return [...guard, ACTIVITY_PROMPT_AR, ACTIVITY_GOAL_HEAD_AR, lessonBrief({ form, plan, videoPrompt, lang }), ACTIVITY_WORKFLOW_AR].join('\n\n');
}
