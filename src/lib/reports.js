/* أدوات شاشة التقارير: النطاقات الجاهزة، أسماء الأنواع، وتصدير CSV.
   كل التجميع يحدث على السيرفر (api/_events-core.js)؛ هنا تنسيق وعرض فقط، فيُختبر بلا متصفح. */
import { toAr } from './constants.js';

/* الأنواع كما تعرضها الشاشة. المفتاح الإنجليزي يترجم من قاموس i18n كالعادة. */
export const TYPE_LABELS = {
  login: 'دخول',
  logout: 'خروج',
  plan: 'توليد خطة',
  video: 'فيديو الانتباه',
  activity: 'النشاط التابع',
  deck: 'تصميم العرض',
  explainer: 'برنامج الشرح',
  games: 'تصميم الألعاب',
  html: 'ملف HTML',
  download: 'تنزيل',
};
export const TYPE_ICONS = {
  login: 'login', logout: 'logout', plan: 'create', video: 'video', activity: 'image',
  deck: 'presentation', explainer: 'screen', games: 'games', html: 'fileCode', download: 'download',
};
/* حالات الحساب كما هي في قاعدة البيانات، بنفس ألفاظ لوحة المعلمين */
export const STATUS_LABELS = { active: 'نشط', pending: 'بانتظار الموافقة', revoked: 'موقوف', rejected: 'مرفوض' };

/* الأفعال التي تُعرض في توزيع الأفعال (الدخول والخروج لهما أرقامهما) */
export const ACTION_KEYS = ['plan', 'video', 'activity', 'deck', 'explainer', 'games', 'html', 'download'];

export const PRESETS = [
  { id: 'today', label: 'النهاردة' },
  { id: '7', label: 'آخر ٧ أيام' },
  { id: '30', label: 'آخر ٣٠ يوم' },
  { id: 'all', label: 'الكل' },
];

const pad = (n) => (n < 10 ? '0' + n : String(n));

/* يوم بتوقيت الرياض (UTC+3) كـ YYYY-MM-DD — نفس حساب الخادم في api/_events-core.js */
export function dayKey(date) {
  const t = date instanceof Date ? date.getTime() : new Date(date).getTime();
  if (!isFinite(t)) return '';
  return new Date(t + 180 * 60000).toISOString().slice(0, 10);
}

export function shiftDay(day, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ''));
  if (!m) return '';
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + Number(n) * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

/* نطاق جاهز -> {from, to, all}. «الكل» يرسل all=true والخادم يبدأ من أول حدث. */
export function presetRange(id, now) {
  const today = dayKey(now || new Date());
  if (id === 'all') return { from: '', to: today, all: true };
  if (id === 'today') return { from: today, to: today, all: false };
  if (id === '7') return { from: shiftDay(today, -6), to: today, all: false };
  return { from: shiftDay(today, -29), to: today, all: false };
}

/* النطاق الحالي كما سيُرسل للخادم: تاريخان، أو «الكل» */
export function rangeQuery({ from, to, all }) {
  if (all) return { from: 'all', to: '' };
  return { from: String(from || ''), to: String(to || '') };
}

/* تنسيق يوم للعرض: ٢٥/١٢ في العربي، 25/12 في الإنجليزي */
export function shortDay(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ''));
  if (!m) return String(day || '');
  return toAr(m[3] + '/' + m[2]);
}

export function fmtTime(iso) {
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return '—';
  const d = new Date(t + 180 * 60000);
  return toAr(pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()));
}

export function fmtNum(n) { return toAr(String(Number(n) || 0)); }

/* وقت مناسب لملف CSV: أرقام لاتينية وتاريخ يفرز صح في إكسل */
export function csvTime(iso) {
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return '';
  const d = new Date(t + 180 * 60000);
  return d.toISOString().slice(0, 10) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
}

/* أقصى قيمة في سلسلة، بحد أدنى ١ حتى لا نقسم على صفر */
export function maxOf(list, pick) {
  return Math.max(1, ...(list || []).map((x) => Number(pick ? pick(x) : x) || 0));
}

export function pct(value, max) { return Math.round((Number(value) || 0) / (Number(max) || 1) * 100); }

/* صفوف جدول المعلمين كما تعرضها الشاشة: الاسم والحالة والأرقام، والأفعال مفصّلة */
export function teacherRows(report) {
  const list = (report && report.teachers) || [];
  return list.map((t) => ({
    ...t,
    actionsBreakdown: ACTION_KEYS.map((k) => ({ type: k, count: (t.byType && t.byType[k]) || 0 })).filter((x) => x.count > 0),
    total: (t.logins || 0) + (t.actions || 0),
  }));
}

export function filterRows(rows, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return rows || [];
  return (rows || []).filter((r) => [r.name, r.email, r.school, r.stage, r.section].some((v) => String(v || '').toLowerCase().includes(q)));
}

export function sortRows(rows, key, dir) {
  const list = (rows || []).slice();
  const sign = dir === 'asc' ? 1 : -1;
  const val = (r) => {
    if (key === 'name' || key === 'school' || key === 'status') return String(r[key] || '');
    if (key === 'lastLogin') return new Date(r.lastLogin || 0).getTime() || 0;
    return Number(r[key]) || 0;
  };
  list.sort((a, b) => {
    const x = val(a), y = val(b);
    if (typeof x === 'string' || typeof y === 'string') return sign * String(x).localeCompare(String(y), 'ar');
    return sign * (x - y);
  });
  return list;
}

const csvCell = (v) => {
  const s = String(v == null ? '' : v).replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
  return /[",;]/.test(s) ? '"' + s + '"' : s;
};

/* CSV بترميز UTF-8 مع BOM حتى تفتحه إكسل بعربي سليم. الأعمدة نفس جدول الشاشة. */
export function csvOf(report, labels) {
  const L = labels || {};
  const T = (k) => (L[k] != null ? L[k] : (TYPE_LABELS[k] || k));
  const r = report || {};
  const head = [
    L.name || 'الاسم', L.email || 'البريد', L.school || 'المدرسة', L.stage || 'المرحلة',
    L.section || 'القسم', L.status || 'الحالة', L.logins || 'الدخولات', L.logouts || 'الخروج',
    L.actions || 'الأفعال', L.lastLogin || 'آخر دخول', L.lastAction || 'آخر فعل',
    ...ACTION_KEYS.map(T),
  ];
  const lines = [head.map(csvCell).join(',')];
  for (const t of teacherRows(r)) {
    lines.push([
      t.name, t.email, t.school, t.stage, t.section, L['status_' + t.status] || STATUS_LABELS[t.status] || t.status,
      t.logins, t.logouts, t.actions, csvTime(t.lastLogin), csvTime(t.lastAction),
      ...ACTION_KEYS.map((k) => (t.byType && t.byType[k]) || 0),
    ].map(csvCell).join(','));
  }
  const tot = r.totals || {};
  lines.push('');
  lines.push([csvCell(L.summary || 'الإجمالي'), csvCell(L.teachers || 'المعلمون') + ':' + (tot.teachers || 0), csvCell(L.loggedIn || 'دخلوا') + ':' + (tot.loggedIn || 0), csvCell(L.logins || 'الدخولات') + ':' + (tot.logins || 0), csvCell(L.actions || 'الأفعال') + ':' + (tot.actions || 0)].join(','));
  return '\uFEFF' + lines.join('\r\n');
}

export function csvName(report) {
  const r = (report && report.range) || {};
  const from = r.from || dayKey(new Date());
  const to = r.to || from;
  return 'mohandis-report-' + from + (to !== from ? '_' + to : '') + '.csv';
}

/* تنزيل نص كملف في المتصفح (بلا مكتبات) */
export function saveTextFile(text, name, mime) {
  const blob = new Blob([text], { type: (mime || 'text/csv') + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
