/*
 * mohandis email+password auth — replaces the access-code system.
 * bcrypt hashing (bcryptjs, pure JS), random 32-byte session tokens (stored sha256, 7d TTL),
 * in-memory rate limiting (best-effort per instance, same convention as api/tts.js).
 * Admin is seeded from env ADMIN_EMAIL + ADMIN_PASSWORD on first use (never logged, never hardcoded).
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const TOKEN_TTL_MS = 7 * 24 * 3600 * 1000;
const MIN_PW = 8;
/* بيانات المعلم عند التسجيل: المرحلة والقسم قيم ثابتة، المدرسة نص حر (الرقي أول القائمة في الواجهة) */
const STAGES = ['ابتدائية', 'متوسطة', 'ثانوية'];
const SECTIONS = ['بنين', 'بنات'];
const MAX_SCHOOL = 120;
function normSchool(v) { return String(v || '').trim().slice(0, MAX_SCHOOL); }
function validStage(v) { return STAGES.includes(v); }
function validSection(v) { return SECTIONS.includes(v); }
/* الحقول التعريفية تظهر للمسؤول فقط؛ المستخدمون القدامى بدونها يعرضون «غير محدد» في الواجهة */
function pubInfo(u) { return { school: u.school || '', stage: u.stage || '', section: u.section || '' }; }

function hashToken(t) { return crypto.createHash('sha256').update(String(t)).digest('hex'); }
function normEmail(e) { return String(e || '').toLowerCase().trim(); }
function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function hashPw(pw) { return bcrypt.hashSync(String(pw), 10); }
/* قاعدة كلمة المرور: ٨ خانات فأكثر، فيها حرف ورقم */
function weakPw(pw) { const p = String(pw); return p.length < MIN_PW || !/[A-Za-z]/.test(p) || !/[0-9]/.test(p); }
function checkPw(pw, h) { try { return bcrypt.compareSync(String(pw), String(h)); } catch (e) { return false; } }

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
    const pw = String(d.password || '');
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
    if (!limiter.hit('login:' + email, 5, 900000) || !limiter.hit('loginip:' + ip, 30, 900000)) return { ok: false, error: 'rate_limited' };
    const u = await store.findUserByEmail(email);
    if (!u || !checkPw(d.password || '', u.passwordHash)) return { ok: false, error: 'invalid_credentials' };
    if (u.status === 'pending') return { ok: false, error: 'pending' };
    if (u.status === 'rejected') return { ok: false, error: 'rejected' };
    if (u.status === 'revoked') return { ok: false, error: 'revoked' };
    limiter.reset('login:' + email);
    const s = await makeSession(store, u);
    await store.addLog(u.name, '', 'دخول');
    return { ok: true, token: s.token, role: u.role, name: u.name, expiresAt: s.expiresAt };
  }

  if (a === 'logout') {
    if (d.token) await store.deleteSession(hashToken(d.token));
    return { ok: true };
  }

  if (a === 'me') {
    const u = await userByToken(store, d.token);
    if (!u) return { ok: false, error: 'unauthorized' };
    return { ok: true, role: u.role, name: u.name, email: u.email };
  }

  if (a === 'forgot') {
    /* teacher forgot password: flag the account so the admin sees it; the reply never reveals whether the email exists */
    const email = normEmail(d.email);
    if (!limiter.hit('forgotip:' + ip, 60, 3600000)) return { ok: false, error: 'rate_limited' };
    if (email && validEmail(email) && limiter.hit('forgot:' + email, 3, 3600000)) {
      const u = await store.findUserByEmail(email);
      if (u && u.role === 'teacher') {
        await store.updateUser(email, { resetRequestedAt: new Date() });
        await store.addLog(u.name, '', 'طلب نسيان كلمة السر');
      }
    }
    return { ok: true };
  }

  if (a === 'changePassword') {
    const u = await userByToken(store, d.token);
    if (!u) return { ok: false, error: 'unauthorized' };
    if (!checkPw(d.oldPassword || '', u.passwordHash)) return { ok: false, error: 'wrong_password' };
    const pw = String(d.newPassword || '');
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
    return { ok: true, allRevoked: users.length > 0 && !users.some(u => u.status === 'active'), users: users.map(u => ({ name: u.name, email: u.email, status: u.status, ...pubInfo(u), resetRequested: !!u.resetRequestedAt, createdAt: String(u.createdAt) })) };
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
  if (a === 'resetPassword') {
    const email = normEmail(d.email);
    const u = await store.findUserByEmail(email);
    if (!u) return { ok: false, error: 'not_found' };
    const pw = String(d.newPassword || '');
    if (weakPw(pw)) return { ok: false, error: 'weak_password' };
    await store.updateUser(email, { passwordHash: hashPw(pw), resetRequestedAt: null });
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

module.exports = { handle, ensureAdmin, tokenAuth, userByToken, makeLimiter, _resetSeedForTests };
