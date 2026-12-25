/*
 * mohandis email+password auth — replaces the access-code system.
 * bcrypt hashing (bcryptjs, pure JS), random 32-byte session tokens (stored sha256, 7d TTL),
 * in-memory rate limiting (best-effort per instance, same convention as api/tts.js).
 * Admin is seeded from env ADMIN_EMAIL + ADMIN_PASSWORD on first use (never logged, never hardcoded).
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const events = require('./_events-core');

const TOKEN_TTL_MS = 7 * 24 * 3600 * 1000;
const sha = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');
const RESET_TTL_MS = 24 * 3600 * 1000;
/* بيانات المعلم عند التسجيل: المرحلة والقسم قيم ثابتة، المدرسة نص حر (الرقي أول القائمة في الواجهة) */
const STAGES = ['ابتدائية', 'متوسطة', 'ثانوية'];
const SECTIONS = ['بنين', 'بنات'];
const MAX_SCHOOL = 120;
function normSchool(v) { return String(v || '').trim().slice(0, MAX_SCHOOL); }
function validStage(v) { return STAGES.includes(v); }
function validSection(v) { return SECTIONS.includes(v); }
/* الحقول التعريفية تظهر للمسؤول فقط؛ المستخدمون القدامى بدونها يعرضون «غير محدد» في الواجهة */
/* تنزيل ملفات الشرح: المسؤول دائماً، والمعلم فقط بمنحة صريحة من المسؤول */
function canDl(u) { return !!u && (u.role === 'admin' || u.canDownload === true); }
function pubInfo(u) { return { school: u.school || '', stage: u.stage || '', section: u.section || '' }; }

function hashToken(t) { return crypto.createHash('sha256').update(String(t)).digest('hex'); }function normEmail(e) { return String(e || '').toLowerCase().trim(); }
function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
/* كلمة المرور: أي كلمة غير فارغة تُقبل — لا شروط طول ولا قوة (طلب مولاي، ١٩ ديسمبر ٢٠٢٦).
   تُحفظ بعد قصّ المسافات من الطرفين، والدخول يقبل المكتوبة كما هي أو مقصوصة،
   حتى لا يظهر «البريد أو كلمة المرور غير صحيحة» بسبب مسافة زائدة من لوحة الجوال. */
function normPw(pw) { return String(pw == null ? '' : pw).trim(); }
function hashPw(pw) { return bcrypt.hashSync(normPw(pw), 10); }
function weakPw(pw) { return normPw(pw) === ''; }
function checkPw(pw, h) {
  try {
    const raw = String(pw == null ? '' : pw);
    if (bcrypt.compareSync(raw, String(h))) return true;
    const t = raw.trim();
    return t !== raw && bcrypt.compareSync(t, String(h));
  } catch (e) { return false; }
}

/* تسجيل حدث في سجل التقارير: لا يجوز أن يُفشل الدخول أو الخروج أو أي فعل، فأي خطأ هنا يُبتلع */
async function logEvent(store, ev) {
  try {
    if (!store || typeof store.addEvent !== 'function') return;
    const at = new Date();
    await store.addEvent(Object.assign({ at, day: events.dayKey(at) }, ev));
  } catch (e) { /* السجل لا يوقف العمل */ }
}

/* حدود المحاولات: ذاكرة محلية لكل نسخة (تُعاد عند cold start، تحد الإساءة ولا تدّعي الدقة) */
function makeLimiter() {
  const m = new Map();
  return {
    hit(key, max, windowMs) {
      const now = Date.now();
      let r = m.get(key);
      if (!r || now - r.t > windowMs) { r = { t: now, n: 0 }; m.set(key, r); }
      if (r.n >= max) return false;
      r.n++;
      if (m.size > 10000) m.clear();
      return true;
    },
    /* هل وصل المفتاح حده في هذه النافذة؟ بلا عدّ — يُستخدم قبل التحقق */
    at(key, max, windowMs) {
      const r = m.get(key);
      if (!r) return false;
      if (Date.now() - r.t > windowMs) { m.delete(key); return false; }
      return r.n >= max;
    },
    /* تسجيل محاولة فاشلة فقط */
    bump(key) {
      const now = Date.now();
      let r = m.get(key);
      if (!r) { r = { t: now, n: 0 }; m.set(key, r); }
      r.n++;
      if (m.size > 10000) m.clear();
    },
    reset(key) { m.delete(key); }
  };
}
const defaultLimiter = makeLimiter();

/* زرع المسؤول من متغيرات البيئة عند أول استخدام */
let seedTried = false;
async function ensureAdmin(store) {
  if (seedTried) return;
  seedTried = true;
  const email = normEmail(process.env.ADMIN_EMAIL);
  const pw = process.env.ADMIN_PASSWORD || '';
  if (!email || !pw) return;
  try {
    if (await store.hasAdmin()) {
      /* one-time recovery: with ADMIN_RESET=1 the env password replaces the admin's password; remove the flag afterwards */
      if (process.env.ADMIN_RESET === '1') {
        const u = await store.findUserByEmail(email);
        if (u && u.role === 'admin') {
          await store.updateUser(email, { passwordHash: hashPw(pw), status: 'active' });
          await store.deleteUserSessions(email);
          await store.addLog('النظام', '', 'إعادة تعيين كلمة مرور المسؤول');
        }
      }
      return;
    }
    await store.insertUser({ email, name: 'المسؤول', passwordHash: hashPw(pw), role: 'admin', status: 'active', createdAt: new Date() });
    await store.addLog('النظام', '', 'تهيئة حساب المسؤول');
  } catch (e) { /* duplicate key races are safe to ignore */ }
}
function _resetSeedForTests() { seedTried = false; }

async function makeSession(store, user) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  await store.createSession(hashToken(token), user.email, user.role, expiresAt);
  return { token, expiresAt: expiresAt.toISOString() };
}

async function userByToken(store, token) {
  if (!token) return null;
  const s = await store.findSession(hashToken(token));
  if (!s) return null;
  if (new Date(s.expiresAt).getTime() < Date.now()) { await store.deleteSession(hashToken(token)); return null; }
  const u = await store.findUserByEmail(s.email);
  if (!u || u.status !== 'active') return null;
  return u;
}

/* التحقق الموحد لنقطة التوليد: رمز جلسة صالح لمستخدم active */
async function tokenAuth(store, d) {
  const u = await userByToken(store, d.token);
  if (!u) return { ok: false, error: 'unauthorized' };
  return { name: u.name };
}

async function handle(store, d, ctx) {
  const limiter = (ctx && ctx.limiter) || defaultLimiter;
  const ip = (ctx && ctx.ip) || 'unknown';
  const a = d.action;

  /* ==== علني ==== */
  if (a === 'register') {
    if (!limiter.hit('reg:' + ip, 10, 3600000)) return { ok: false, error: 'rate_limited' };
    const name = String(d.name || '').trim();
    const email = normEmail(d.email);
    const pw = normPw(d.password);
    const school = normSchool(d.school);
    /* كل الحقول إلزامية، ونحدد أول حقل ناقص حتى تعلّمه الواجهة برسالة «هذا الحقل مطلوب» */
    if (!name) return { ok: false, error: 'invalid_input', field: 'name' };
    if (!email || !validEmail(email)) return { ok: false, error: 'invalid_input', field: 'email' };
    if (!school) return { ok: false, error: 'invalid_input', field: 'school' };
    if (!validStage(d.stage)) return { ok: false, error: 'invalid_input', field: 'stage' };
    if (!validSection(d.section)) return { ok: false, error: 'invalid_input', field: 'section' };
    if (!pw) return { ok: false, error: 'invalid_input', field: 'password' };
    if (weakPw(pw)) return { ok: false, error: 'weak_password' };
    const existing = await store.findUserByEmail(email);
    if (existing && existing.status !== 'rejected') return { ok: false, error: 'email_exists' };
    const doc = { email, name, school, stage: d.stage, section: d.section, passwordHash: hashPw(pw), role: 'teacher', status: 'pending', createdAt: new Date() };
    if (existing) { await store.updateUser(email, { name: doc.name, school: doc.school, stage: doc.stage, section: doc.section, passwordHash: doc.passwordHash, status: 'pending', createdAt: doc.createdAt }); }
    else if (!(await store.insertUser(doc))) return { ok: false, error: 'email_exists' };
    await store.addLog(name, '', 'تسجيل جديد بانتظار الموافقة');
    return { ok: true };
  }

  if (a === 'login') {
    const email = normEmail(d.email);
    /* حدّان في ربع ساعة: خمس محاولات فاشلة لكل بريد، ومئتا محاولة فاشلة لكل عنوان إنترنت.
       العدّ للمحاولات الفاشلة فقط، فدخول مدرسة كاملة من شبكة واحدة لا يُحجب؛ والدخول الناجح
       يصفّر عدّاد البريد. المسؤول نفسه يخضع للحدّين. */
    if (limiter.at('login:' + email, 5, 900000) || limiter.at('loginip:' + ip, 200, 900000)) return { ok: false, error: 'too_many_attempts' };
    /* رسالتان منفصلتان بدل «البريد أو كلمة المرور» المبهمة (طلب مولاي، ١٩ ديسمبر ٢٠٢٦):
       لا حساب بهذا البريد، أو البريد صحيح وكلمة المرور لا تطابق. الحالة (موقوف/معلّق/مرفوض)
       تُفحص بعد مطابقة كلمة المرور، فلكل حالة رسالتها. */
    const u = await store.findUserByEmail(email);
    if (!u) {
      limiter.bump('login:' + email);
      limiter.bump('loginip:' + ip);
      return { ok: false, error: 'no_account' };
    }
    if (!checkPw(d.password || '', u.passwordHash)) {
      limiter.bump('login:' + email);
      limiter.bump('loginip:' + ip);
      return { ok: false, error: 'bad_password' };
    }
    if (u.status === 'pending') return { ok: false, error: 'pending' };
    if (u.status === 'rejected') return { ok: false, error: 'rejected' };
    if (u.status === 'revoked') return { ok: false, error: 'revoked' };
    limiter.reset('login:' + email);
    const s = await makeSession(store, u);
    await store.addLog(u.name, '', 'دخول');
    await logEvent(store, { email: u.email, name: u.name, role: u.role, type: 'login' });
    return { ok: true, token: s.token, role: u.role, name: u.name, canDownload: canDl(u), expiresAt: s.expiresAt, ...pubInfo(u) };
  }

  if (a === 'logout') {
    if (d.token) {
      const u = await userByToken(store, d.token);
      await store.deleteSession(hashToken(d.token));
      if (u) await logEvent(store, { email: u.email, name: u.name, role: u.role, type: 'logout' });
    }
    return { ok: true };
  }

  /* تسجيل فعل مهم من الواجهة (توليد خطة، فيديو، نشاط، عرض، برنامج شرح، ألعاب، تنزيل) */
  if (a === 'event') {
    const u = await userByToken(store, d.token);
    if (!u) return { ok: false, error: 'unauthorized' };
    const type = String(d.type || '');
    if (!events.validActionType(type)) return { ok: false, error: 'bad_type' };
    /* سقف بسيط لكل حساب في الساعة: السجل لا يصبح قناة إغراق */
    if (!limiter.hit('ev:' + u.email, 300, 3600000)) return { ok: true, skipped: true };
    await logEvent(store, { email: u.email, name: u.name, role: u.role, type, meta: events.normMeta(d.meta) });
    return { ok: true };
  }

  if (a === 'me') {
    const u = await userByToken(store, d.token);
    if (!u) return { ok: false, error: 'unauthorized' };
    return { ok: true, role: u.role, name: u.name, email: u.email, canDownload: canDl(u), ...pubInfo(u) };
  }

  if (a === 'forgot') {
    /* teacher forgot password: flag the account so the admin sees it. The reply never reveals whether the email exists:
       a random secret is always returned; only its hash is kept, so only the requesting browser can finish the reset. */
    const email = normEmail(d.email);
    const secret = crypto.randomBytes(16).toString('hex');
    if (!limiter.hit('forgotip:' + ip, 60, 3600000)) return { ok: false, error: 'rate_limited' };
    if (email && validEmail(email) && limiter.hit('forgot:' + email, 3, 3600000)) {
      const u = await store.findUserByEmail(email);
      if (u && u.role === 'teacher') {
        await store.updateUser(email, { resetRequestedAt: new Date(), resetApprovedAt: null, resetTokenHash: sha(secret) });
        await store.addLog(u.name, '', 'طلب نسيان كلمة السر');
      }
    }
    return { ok: true, token: secret };
  }
  if (a === 'resetStatus' || a === 'completeReset') {
    /* the teacher's own browser asks if the admin approved, then chooses a new password (one time, valid 24h after approval) */
    const email = normEmail(d.email);
    if (!limiter.hit('resetip:' + ip, 120, 3600000) || !limiter.hit('reset:' + email, 20, 3600000)) return { ok: false, error: 'rate_limited' };
    const u = email ? await store.findUserByEmail(email) : null;
    const t = String(d.token || '');
    const mine = !!(u && u.role === 'teacher' && u.resetTokenHash && t && sha(t) === u.resetTokenHash);
    const requested = mine && !!u.resetRequestedAt;
    const approved = requested && !!u.resetApprovedAt && (Date.now() - new Date(u.resetApprovedAt).getTime()) < RESET_TTL_MS;
    if (a === 'resetStatus') return { ok: true, state: !requested ? 'none' : approved ? 'approved' : (u.resetApprovedAt ? 'expired' : 'pending') };
    if (!approved) return { ok: false, error: 'not_approved' };
    const pw = normPw(d.newPassword);
    if (weakPw(pw)) return { ok: false, error: 'weak_password' };
    await store.updateUser(email, { passwordHash: hashPw(pw), resetRequestedAt: null, resetApprovedAt: null, resetTokenHash: null });
    await store.deleteUserSessions(email);
    await store.addLog(u.name, '', 'اختار كلمة مرور جديدة بعد موافقة المسؤول');
    return { ok: true };
  }

  if (a === 'changePassword') {
    const u = await userByToken(store, d.token);
    if (!u) return { ok: false, error: 'unauthorized' };
    if (!checkPw(d.oldPassword || '', u.passwordHash)) return { ok: false, error: 'wrong_password' };
    const pw = normPw(d.newPassword);
    if (weakPw(pw)) return { ok: false, error: 'weak_password' };
    await store.updateUser(u.email, { passwordHash: hashPw(pw) });
    await store.deleteUserSessions(u.email);
    await store.addLog(u.name, '', 'تغيير كلمة المرور');
    return { ok: true };
  }

  /* ==== المسؤول ==== */
  const admin = await userByToken(store, d.token);
  if (!admin || admin.role !== 'admin') return { ok: false, error: 'unauthorized' };

  if (a === 'pending') {
    const users = await store.listUsers({ status: 'pending' });
    return { ok: true, users: users.map(u => ({ name: u.name, email: u.email, ...pubInfo(u), createdAt: String(u.createdAt) })) };
  }
  if (a === 'approve' || a === 'reject') {
    const email = normEmail(d.email);
    const u = await store.findUserByEmail(email);
    if (!u || u.status !== 'pending') return { ok: false, error: 'not_found' };
    await store.updateUser(email, { status: a === 'approve' ? 'active' : 'rejected' });
    await store.addLog('المسؤول', '', (a === 'approve' ? 'قبول معلم: ' : 'رفض معلم: ') + u.name);
    return { ok: true };
  }
  if (a === 'teachers') {
    const users = await store.listUsers({ role: 'teacher' });
    return { ok: true, allRevoked: users.length > 0 && !users.some(u => u.status === 'active'), users: users.map(u => ({ name: u.name, email: u.email, status: u.status, ...pubInfo(u), canDownload: u.canDownload === true, resetRequested: !!u.resetRequestedAt, resetApproved: !!u.resetApprovedAt, createdAt: String(u.createdAt) })) };
  }
  if (a === 'revoke' || a === 'activate') {
    const email = normEmail(d.email);
    const u = await store.findUserByEmail(email);
    if (!u || u.role !== 'teacher') return { ok: false, error: 'not_found' };
    const st = a === 'revoke' ? 'revoked' : 'active';
    await store.updateUser(email, { status: st });
    if (st === 'revoked') await store.deleteUserSessions(email);
    await store.addLog('المسؤول', '', (st === 'revoked' ? 'إيقاف حساب: ' : 'تفعيل حساب: ') + u.name);
    return { ok: true };
  }
  if (a === 'setDownload') {
    const email = normEmail(d.email);
    const u = await store.findUserByEmail(email);
    if (!u || u.role !== 'teacher' || typeof d.allow !== 'boolean') return { ok: false, error: 'not_found' };
    await store.updateUser(email, { canDownload: d.allow });
    await store.addLog('المسؤول', '', (d.allow ? 'السماح بتنزيل ملفات الشرح: ' : 'منع تنزيل ملفات الشرح: ') + u.name);
    return { ok: true };
  }
  if (a === 'revokeAll') {
    const n = await store.setAllTeachersStatus('revoked');
    await store.deleteTeacherSessions();
    await store.addLog('المسؤول', '', 'إيقاف جميع المعلمين');
    return { ok: true, count: n };
  }
  if (a === 'enableAll') {
    const n = await store.setAllTeachersStatus('active');
    await store.addLog('المسؤول', '', 'إعادة تفعيل الجميع');
    return { ok: true, count: n };
  }
  if (a === 'approveReset' || a === 'denyReset') {
    const email = normEmail(d.email);
    const u = await store.findUserByEmail(email);
    if (!u || u.role !== 'teacher' || !u.resetRequestedAt) return { ok: false, error: 'not_found' };
    if (a === 'approveReset') await store.updateUser(email, { resetApprovedAt: new Date() });
    else await store.updateUser(email, { resetRequestedAt: null, resetApprovedAt: null, resetTokenHash: null });
    await store.addLog('المسؤول', '', (a === 'approveReset' ? 'موافقة على طلب نسيان كلمة السر: ' : 'رفض طلب نسيان كلمة السر: ') + u.name);
    return { ok: true };
  }
  if (a === 'resetPassword') {
    const email = normEmail(d.email);
    const u = await store.findUserByEmail(email);
    if (!u) return { ok: false, error: 'not_found' };
    const pw = normPw(d.newPassword);
    if (weakPw(pw)) return { ok: false, error: 'weak_password' };
    await store.updateUser(email, { passwordHash: hashPw(pw), resetRequestedAt: null, resetApprovedAt: null, resetTokenHash: null });
    await store.deleteUserSessions(email);
    await store.addLog('المسؤول', '', 'إعادة تعيين كلمة مرور: ' + u.name);
    return { ok: true };
  }
  if (a === 'delete') {
    const email = normEmail(d.email);
    const u = await store.findUserByEmail(email);
    if (!u || u.role !== 'teacher') return { ok: false, error: 'not_found' };
    await store.deleteUser(email);
    await store.deleteUserSessions(email);
    await store.addLog('المسؤول', '', 'حذف نهائي لحساب: ' + u.name);
    return { ok: true };
  }
  if (a === 'logs') {
    return { ok: true, logs: await store.listLogs() };
  }
  return { ok: false, error: 'unknown_action' };
}

module.exports = { canDl, handle, ensureAdmin, tokenAuth, userByToken, makeLimiter, _resetSeedForTests };
