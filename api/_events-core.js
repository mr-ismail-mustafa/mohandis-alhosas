/*
 * سجل الأحداث والتقارير (٢٥ ديسمبر ٢٠٢٦) — منطق خالص بلا قاعدة بيانات، فيُختبر كاملاً محلياً.
 *
 * الفكرة: كل دخول ناجح وكل فعل مهم يتسجّل حدثاً في مجموعة `events`:
 *   {at: Date, day: 'YYYY-MM-DD' (بتوقيت الرياض), email, name, role, type, meta}
 * والتقرير يُجمَّع على السيرفر (هنا) من الأحداث الخام، فلا يصل للمتصفح إلا الأرقام الجاهزة.
 *
 * لا شيء حساس يُسجَّل: لا كلمات مرور ولا محتوى دروس — نوع الفعل ووقته فقط،
 * وأي تفاصيل إضافية من قائمة بيضاء قصيرة (meta.lesson = اسم الدرس، meta.subject = المادة).
 */

/* الرياض = UTC+3 بلا توقيت صيفي، فنحسب اليوم بإزاحة ثابتة بدل مكتبة مناطق زمنية */
const TZ_OFFSET_MIN = 180;

/* الأنواع المسموح تسجيلها من الواجهة (login/logout يُسجَّلان من الخادم وحده) */
const ACTION_TYPES = ['plan', 'video', 'activity', 'deck', 'explainer', 'games', 'html', 'download'];
const TYPES = ['login', 'logout'].concat(ACTION_TYPES);

/* أقصى عدد أحداث يُقرأ في تقرير واحد؛ يُعلَّم التقرير بـ truncated إن وصلنا له */
const MAX_ROWS = 50000;
const MAX_DAYS = 400;

const pad = (n) => (n < 10 ? '0' + n : String(n));

function dayKey(d) {
  const t = new Date(d).getTime();
  if (!isFinite(t)) return '';
  return new Date(t + TZ_OFFSET_MIN * 60000).toISOString().slice(0, 10);
}

/* تاريخ يوم كامل بتوقيت الرياض -> [بدايته، نهايته] بالمللي ثانية */
function dayStartMs(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ''));
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - TZ_OFFSET_MIN * 60000;
  return isFinite(t) ? t : null;
}

function todayKey(nowMs) {
  return dayKey(new Date(Number(nowMs) || Date.now()));
}

function addDays(day, n) {
  const s = dayStartMs(day);
  if (s == null) return day;
  return dayKey(new Date(s + Number(n) * 86400000));
}

/* نطاق التقرير: from/to كأيام (YYYY-MM-DD) أو all=true.
   الافتراضي: آخر ٣٠ يوماً. from وحدها تعني «من يوم كذا لليوم»،
   وto وحدها تعني «هذا اليوم بعينه». النطاق لا يتجاوز MAX_DAYS يوماً. */
function normRange(from, to, nowMs) {
  const today = todayKey(nowMs);
  const okFrom = dayStartMs(from) != null;
  const okTo = dayStartMs(to) != null;
  if (String(from || '') === 'all') return { all: true, from: '', to: today, fromMs: 0, toMs: dayStartMs(today) + 86400000 - 1, days: [] };
  let f = okFrom ? from : null;
  let t = okTo ? to : null;
  if (!f && !t) { t = today; f = addDays(today, -29); }
  else if (f && !t) t = today;
  else if (!f && t) f = t;
  if (dayStartMs(f) > dayStartMs(t)) { const x = f; f = t; t = x; }
  /* لا نسمح بنطاق أطول من MAX_DAYS: نُزحف البداية للأمام حتى آخر MAX_DAYS يوماً */
  const span = Math.round((dayStartMs(t) - dayStartMs(f)) / 86400000);
  if (span > MAX_DAYS - 1) f = addDays(t, -(MAX_DAYS - 1));
  return { all: false, from: f, to: t, fromMs: dayStartMs(f), toMs: dayStartMs(t) + 86400000 - 1, days: daysBetween(f, t) };
}

function daysBetween(from, to) {
  const out = [];
  const end = dayStartMs(to);
  let cur = from;
  let guard = 0;
  while (dayStartMs(cur) != null && dayStartMs(cur) <= end && guard++ <= MAX_DAYS) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

/* تفاصيل الفعل: قائمة بيضاء قصيرة، وكل قيمة نصية مقصوصة، فلا يتسرّب محتوى درس */
const META_KEYS = ['lesson', 'subject', 'grade', 'kind'];
function normMeta(meta) {
  const out = {};
  if (!meta || typeof meta !== 'object') return out;
  for (const k of META_KEYS) {
    if (meta[k] == null) continue;
    const v = String(meta[k]).trim().slice(0, 80);
    if (v) out[k] = v;
  }
  return out;
}

function validActionType(t) { return ACTION_TYPES.includes(String(t || '')); }
function validType(t) { return TYPES.includes(String(t || '')); }

/* تجميع الأحداث الخام -> الأرقام التي يعرضها التقرير.
   events: [{at, day, email, name, role, type, meta}]
   users:  [{name, email, status, school, stage, section, role}]  (المعلمون) */
function aggregate(events, users, range) {
  const rows = Array.isArray(events) ? events : [];
  const teachers = (Array.isArray(users) ? users : []).filter((u) => u && u.role !== 'admin');
  const byEmail = new Map();
  const dayMap = new Map();
  const typeMap = new Map();
  let logins = 0;
  let logouts = 0;
  let actions = 0;

  for (const e of rows) {
    const email = String(e.email || '').toLowerCase();
    if (!email) continue;
    if (e.role === 'admin') continue; /* التقرير عن المعلمين، وأفعال المسؤول لها سجلها القديم */
    const type = String(e.type || '');
    if (!validType(type)) continue;
    const at = new Date(e.at).getTime();
    const day = e.day || dayKey(at);
    const isLogin = type === 'login';
    const isLogout = type === 'logout';
    if (isLogin) logins++;
    else if (isLogout) logouts++;
    else actions++;
    typeMap.set(type, (typeMap.get(type) || 0) + 1);
    const d = dayMap.get(day) || { day, logins: 0, logouts: 0, actions: 0 };
    if (isLogin) d.logins++;
    else if (isLogout) d.logouts++;
    else d.actions++;
    dayMap.set(day, d);
    const t = byEmail.get(email) || { email, name: String(e.name || ''), logins: 0, logouts: 0, actions: 0, lastLogin: 0, lastLogout: 0, lastAction: 0, byType: {} };
    if (e.name) t.name = String(e.name);
    if (isLogin) { t.logins++; if (at > t.lastLogin) t.lastLogin = at; }
    else if (isLogout) { t.logouts++; if (at > t.lastLogout) t.lastLogout = at; }
    else { t.actions++; if (at > t.lastAction) t.lastAction = at; t.byType[type] = (t.byType[type] || 0) + 1; }
    byEmail.set(email, t);
  }

  const days = range && range.days && range.days.length ? range.days.slice() : [...dayMap.keys()].sort();
  const byDay = days.map((day) => { const d = dayMap.get(day); return { day, logins: d ? d.logins : 0, logouts: d ? d.logouts : 0, actions: d ? d.actions : 0 }; });

  const statusOf = new Map(teachers.map((u) => [String(u.email || '').toLowerCase(), String(u.status || '')]));
  const teacherRows = teachers.map((u) => {
    const email = String(u.email || '').toLowerCase();
    const t = byEmail.get(email) || { logins: 0, logouts: 0, actions: 0, lastLogin: 0, lastLogout: 0, lastAction: 0, byType: {} };
    return {
      name: String(u.name || t.name || ''),
      email: String(u.email || ''),
      school: String(u.school || ''),
      stage: String(u.stage || ''),
      section: String(u.section || ''),
      status: String(u.status || ''),
      logins: t.logins,
      logouts: t.logouts,
      actions: t.actions,
      lastLogin: t.lastLogin ? new Date(t.lastLogin).toISOString() : '',
      lastLogout: t.lastLogout ? new Date(t.lastLogout).toISOString() : '',
      lastAction: t.lastAction ? new Date(t.lastAction).toISOString() : '',
      byType: t.byType || {},
    };
  });
  /* معلمون حُذفت حساباتهم لكن أحداثهم باقية: يظهرون في السجل فقط، لا في جدول المعلمين */
  teacherRows.sort((a, b) => (b.logins + b.actions) - (a.logins + a.actions) || a.name.localeCompare(b.name, 'ar'));

  const active = teachers.filter((u) => String(u.status) === 'active').length;
  const pending = teachers.filter((u) => String(u.status) === 'pending').length;
  const revoked = teachers.filter((u) => String(u.status) === 'revoked').length;
  const loggedIn = teacherRows.filter((t) => t.logins > 0).length;
  const top = teacherRows.slice(0, 5).map((t) => ({ name: t.name, email: t.email, logins: t.logins, logouts: t.logouts, actions: t.actions }));

  return {
    totals: {
      teachers: teachers.length, active, pending, revoked, loggedIn, logins, logouts, actions,
      events: logins + logouts + actions,
      avgLogins: teachers.length ? Math.round((logins / teachers.length) * 10) / 10 : 0,
    },
    byDay,
    byType: TYPES.map((type) => ({ type, count: typeMap.get(type) || 0 })).filter((x) => x.count > 0 || x.type === 'login'),
    top,
    teachers: teacherRows,
    /* حالة كل معلم تبقى كما هي في قاعدة البيانات، حتى لو مفيش أحداث في الفترة */
    _statusOf: statusOf,
  };
}

/* التقرير الكامل كما يصل للواجهة */
function buildReport({ events, users, range, firstEventAt, truncated, nowMs }) {
  const agg = aggregate(events, users, range);
  const log = (Array.isArray(events) ? events : [])
    .filter((e) => e && e.role !== 'admin' && validType(e.type))
    .map((e) => ({ at: new Date(e.at).toISOString(), name: String(e.name || ''), email: String(e.email || ''), type: String(e.type), meta: e.meta || {} }))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, 200);
  const first = firstEventAt ? new Date(firstEventAt) : null;
  return {
    ok: true,
    generatedAt: new Date(Number(nowMs) || Date.now()).toISOString(),
    range: { from: range.from, to: range.to, all: !!range.all, days: (range.days || []).length },
    firstEventAt: first && isFinite(first.getTime()) ? first.toISOString() : '',
    truncated: !!truncated,
    totals: agg.totals,
    byDay: agg.byDay,
    byType: agg.byType,
    top: agg.top,
    teachers: agg.teachers,
    log,
  };
}

module.exports = {
  TZ_OFFSET_MIN, TYPES, ACTION_TYPES, MAX_ROWS, MAX_DAYS, META_KEYS,
  dayKey, dayStartMs, todayKey, addDays, daysBetween, normRange, normMeta,
  validType, validActionType, aggregate, buildReport,
};
