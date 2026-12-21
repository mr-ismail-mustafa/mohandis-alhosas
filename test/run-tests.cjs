/* Local mock tests — auth (email+password) + server-side generation (tokenAuth) + health. */
const auth = require('../api/_auth-core');
const gen = require('../api/_generate-core');

function memStore() {
  const conf = {}, codes = [], logs = [], users = [], sessions = [];
  return {
    async getConf(k) { return conf[k] || ''; },
    async setConf(k, v) { conf[k] = String(v); },
    async findCode(code) { const f = codes.find(c => c.code === String(code)); return f ? { name: f.name, status: f.status } : null; },
    async insertCode(name, code) { if (codes.some(c => c.code === String(code))) return false; codes.push({ name: String(name), code: String(code), status: 'active', created: new Date() }); return true; },
    async setStatus(code, st) { const f = codes.find(c => c.code === String(code)); if (!f) return false; f.status = st; return true; },
    async listCodes() { return codes.map(c => ({ name: c.name, code: c.code, status: c.status, created: String(c.created) })); },
    async addLog(name, code, note) { logs.push({ time: new Date(), name, code, note }); },
    async listLogs() { return logs.slice(-100).reverse().map(l => ({ time: String(l.time), name: l.name, note: l.note })); },
    async findUserByEmail(email) { const u = users.find(x => x.email === String(email)); return u ? { ...u } : null; },
    async hasAdmin() { return users.some(u => u.role === 'admin'); },
    async insertUser(u) { if (users.some(x => x.email === u.email)) return false; users.push({ ...u }); return true; },
    async updateUser(email, fields) { const u = users.find(x => x.email === String(email)); if (!u) return false; Object.assign(u, fields); return true; },
    async listUsers(filter) { return users.filter(u => (!filter || Object.keys(filter).every(k => u[k] === filter[k]))).map(u => ({ ...u })); },
    async deleteUser(email) { const i = users.findIndex(x => x.email === String(email)); if (i < 0) return false; users.splice(i, 1); return true; },
    async setAllTeachersStatus(st) { const from = st === 'revoked' ? 'active' : 'revoked'; let n = 0; users.forEach(u => { if (u.role === 'teacher' && u.status === from) { u.status = st; n++; } }); return n; },
    async createSession(tokenHash, email, role, expiresAt) { sessions.push({ tokenHash, email, role, createdAt: new Date(), expiresAt }); },
    async findSession(tokenHash) { return sessions.find(s => s.tokenHash === tokenHash) || null; },
    async deleteSession(tokenHash) { const i = sessions.findIndex(s => s.tokenHash === tokenHash); if (i >= 0) sessions.splice(i, 1); },
    async deleteUserSessions(email) { for (let i = sessions.length - 1; i >= 0; i--) if (sessions[i].email === email) sessions.splice(i, 1); },
    async deleteTeacherSessions() { for (let i = sessions.length - 1; i >= 0; i--) if (sessions[i].role === 'teacher') sessions.splice(i, 1); },
    _logs: logs, _users: users, _sessions: sessions
  };
}

let n = 0, fails = 0;
function check(label, actual, expected) {
  n++;
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  const ok = a === e;
  if (!ok) { fails++; console.log('FAIL ' + label + '\n  expected ' + e + '\n  actual   ' + a); }
  else console.log('ok   ' + label);
}

function mockRes() { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; }

function mockFetch(behavior) {
  const calls = [];
  const fn = async (url, opts) => {
    calls.push(url);
    const body = opts && opts.body ? String(opts.body) : '';
    const m = behavior.find(b => url.includes(b.model) || body.includes('"' + b.model + '"'));
    if (!m) { const e = new Error('unexpected url'); e.status = 500; throw e; }
    if (m.throwAbort) { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
    if (m.status !== 200) return { ok: false, status: m.status, json: async () => ({}) };
    if (url.includes('chat/completions')) return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: m.text || '' } }] }) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: m.text || '' }] } }] }) };
  };
  fn.calls = calls;
  return fn;
}

// ===== البريد وكلمة المرور (المسار الرئيسي) =====
var suiteA = (async () => {
  const s = memStore();
  const limiter = auth.makeLimiter();
  const ctx = { ip: '1.1.1.1', limiter };
  const A = (d) => auth.handle(s, d, ctx);

  // زرع المسؤول من البيئة
  process.env.ADMIN_EMAIL = 'Ismail.Moustafa.Teacher@Gmail.com';
  process.env.ADMIN_PASSWORD = 'admin-secret-123';
  auth._resetSeedForTests();
  await auth.ensureAdmin(s);
  check('admin seeded, email normalized', (await s.findUserByEmail('ismail.moustafa.teacher@gmail.com')).role, 'admin');
  await auth.ensureAdmin(s);
  check('seeding idempotent', s._users.length, 1);

  // تسجيل
  check('register ok', await A({ action: 'register', name: 'أ. سارة', email: 'Sara@School.sa', password: 'pass12345', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنات' }), { ok: true });
  check('register dup -> email_exists', await A({ action: 'register', name: 'أخرى', email: 'sara@school.sa', password: 'pass12345', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنات' }), { ok: false, error: 'email_exists' });
  check('register bad email', await A({ action: 'register', name: 'x', email: 'notanemail', password: 'pass12345', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'email' });
  check('register no name -> field name', await A({ action: 'register', email: 'a@b.co', password: 'pass12345', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'name' });
  /* أي كلمة مرور غير فارغة تُقبل: لا شروط طول ولا قوة */
  check('register 4-char password ok', await A({ action: 'register', name: 'x', email: 'short@b.co', password: '1234', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: true });
  check('register letters-only password ok', await A({ action: 'register', name: 'x', email: 'letters@b.co', password: 'onlyletters', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: true });
  check('register digits-only password ok', await A({ action: 'register', name: 'x', email: 'digits@b.co', password: '12345678', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: true });
  check('register symbols password ok', await A({ action: 'register', name: 'x', email: 'sym@b.co', password: '@#$%', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: true });
  check('register blank password -> field password', await A({ action: 'register', name: 'x', email: 'blank@b.co', password: '   ', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'password' });
  check('login rejects spaces around password -> bad_password', await A({ action: 'login', email: 'short@b.co', password: ' 1234 ' }), { ok: false, error: 'bad_password' });

  // بيانات المعلم الجديدة إلزامية وتُتحقق (تصفير حد التسجيل: تجاوزنا ١٠ محاولات على نفس الـ IP)
  limiter.reset('reg:1.1.1.1');
  check('register no school -> field school', await A({ action: 'register', name: 'x', email: 'a@b.co', password: 'pass12345', stage: 'ابتدائية', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'school' });
  check('register blank other-school -> field school', await A({ action: 'register', name: 'x', email: 'a@b.co', password: 'pass12345', school: '   ', stage: 'ابتدائية', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'school' });
  check('register bad stage -> field stage', await A({ action: 'register', name: 'x', email: 'a@b.co', password: 'pass12345', school: 'مدارس الرقي', stage: 'رياض أطفال', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'stage' });
  check('register bad section -> field section', await A({ action: 'register', name: 'x', email: 'a@b.co', password: 'pass12345', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'مختلط' }), { ok: false, error: 'invalid_input', field: 'section' });
  check('register no stage -> field stage', await A({ action: 'register', name: 'x', email: 'a@b.co', password: 'pass12345', school: 'مدارس الرقي', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'stage' });
  check('register no section -> field section', await A({ action: 'register', name: 'x', email: 'a@b.co', password: 'pass12345', school: 'مدارس الرقي', stage: 'ابتدائية' }), { ok: false, error: 'invalid_input', field: 'section' });
  check('register no password -> field password', await A({ action: 'register', name: 'x', email: 'a@b.co', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'password' });
  check('register no email -> field email', await A({ action: 'register', name: 'x', password: 'pass12345', school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنين' }), { ok: false, error: 'invalid_input', field: 'email' });
  check('register school trimmed + stored', await A({ action: 'register', name: 'أ. خالد', email: 'k@s.sa', password: 'pass12345', school: '  مدارس النور الأهلية  ', stage: 'ثانوية', section: 'بنين' }), { ok: true });
  check('stored school trimmed', (await s.findUserByEmail('k@s.sa')).school, 'مدارس النور الأهلية');

  // دخول قبل القبول
  check('login pending', await A({ action: 'login', email: 'sara@school.sa', password: 'pass12345' }), { ok: false, error: 'pending' });
  check('login wrong password -> bad_password', await A({ action: 'login', email: 'sara@school.sa', password: 'wrong-pass' }), { ok: false, error: 'bad_password' });
  check('login unknown email -> no_account', await A({ action: 'login', email: 'no@no.no', password: 'pass12345' }), { ok: false, error: 'no_account' });

  // حد محاولات الدخول: ٥ محاولات فاشلة ثم too_many_attempts (الدخول الناجح وحده يصفّر)
  await A({ action: 'login', email: 'sara@school.sa', password: 'w1' });
  await A({ action: 'login', email: 'sara@school.sa', password: 'w2' });
  await A({ action: 'login', email: 'sara@school.sa', password: 'w3' });
  await A({ action: 'login', email: 'sara@school.sa', password: 'w4' });
  check('login too_many_attempts after 5 fails', await A({ action: 'login', email: 'sara@school.sa', password: 'pass12345' }), { ok: false, error: 'too_many_attempts' });
  limiter.reset('login:sara@school.sa');

  // المسؤول يدخل
  const adminLogin = await A({ action: 'login', email: 'ismail.moustafa.teacher@gmail.com', password: 'admin-secret-123' });
  check('admin login', { ok: adminLogin.ok, role: adminLogin.role, name: adminLogin.name, hasToken: !!adminLogin.token }, { ok: true, role: 'admin', name: 'المسؤول', hasToken: true });
  const AT = adminLogin.token;

  // صلاحيات المسؤول
  check('pending without token -> unauthorized', await A({ action: 'pending' }), { ok: false, error: 'unauthorized' });
  const pend = await A({ action: 'pending', token: AT });
  check('pending lists sara', { ok: pend.ok, count: pend.users.length, email: pend.users[0].email, hasHash: 'passwordHash' in pend.users[0] }, { ok: true, count: 6, email: 'sara@school.sa', hasHash: false } /* ٤ حسابات إضافية لكلمات مرور قصيرة/رموز مسجّلة أعلاه */);
  check('pending carries school/stage/section', { school: pend.users[0].school, stage: pend.users[0].stage, section: pend.users[0].section }, { school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنات' });
  check('approve', await A({ action: 'approve', token: AT, email: 'sara@school.sa' }), { ok: true });
  check('approve again -> not_found', await A({ action: 'approve', token: AT, email: 'sara@school.sa' }), { ok: false, error: 'not_found' });

  // دخول بعد القبول
  const t1 = await A({ action: 'login', email: 'sara@school.sa', password: 'pass12345' });
  check('teacher login after approval', { ok: t1.ok, role: t1.role, name: t1.name }, { ok: true, role: 'teacher', name: 'أ. سارة' });
  check('me with token', await A({ action: 'me', token: t1.token }), { ok: true, role: 'teacher', name: 'أ. سارة', email: 'sara@school.sa', canDownload: false, school: 'مدارس الرقي', stage: 'ابتدائية', section: 'بنات' });
  check('me bad token', await A({ action: 'me', token: 'nope' }), { ok: false, error: 'unauthorized' });

  // معلم ليس مسؤولاً لا يصل لوحة المسؤول
  check('teacher token cannot pending', await A({ action: 'pending', token: t1.token }), { ok: false, error: 'unauthorized' });

  // رفض ثم إعادة تسجيل (تصفير حد التسجيل بعد اختبارات الحقول الناقصة)
  limiter.reset('reg:1.1.1.1');
  await A({ action: 'register', name: 'أ. محمد', email: 'm@s.sa', password: 'pass12345', school: 'مدارس التعليم الأهلية', stage: 'متوسطة', section: 'بنين' });
  check('reject', await A({ action: 'reject', token: AT, email: 'm@s.sa' }), { ok: true });
  check('login rejected', await A({ action: 'login', email: 'm@s.sa', password: 'pass12345' }), { ok: false, error: 'rejected' });
  check('re-register after rejection allowed', await A({ action: 'register', name: 'أ. محمد', email: 'm@s.sa', password: 'newpass123', school: 'مدارس التعليم الأهلية', stage: 'متوسطة', section: 'بنين' }), { ok: true });

  // إيقاف حساب يلغي جلسته فوراً
  check('revoke teacher', await A({ action: 'revoke', token: AT, email: 'sara@school.sa' }), { ok: true });
  check('revoked session dies', await A({ action: 'me', token: t1.token }), { ok: false, error: 'unauthorized' });
  check('login revoked', await A({ action: 'login', email: 'sara@school.sa', password: 'pass12345' }), { ok: false, error: 'revoked' });
  check('activate', await A({ action: 'activate', token: AT, email: 'sara@school.sa' }), { ok: true });
  const t2 = await A({ action: 'login', email: 'sara@school.sa', password: 'pass12345' });
  check('login after activate', t2.ok, true);

  // قائمة المعلمين + إيقاف/تفعيل الكل
  const tl = await A({ action: 'teachers', token: AT });
  check('teachers list shape', { ok: tl.ok, count: tl.users.length, hasHash: tl.users.some(u => 'passwordHash' in u), allRevoked: tl.allRevoked }, { ok: true, count: 7, hasHash: false, allRevoked: false });
  const kt = tl.users.find(u => u.email === 'k@s.sa');
  check('teachers carry school/stage/section', { school: kt.school, stage: kt.stage, section: kt.section }, { school: 'مدارس النور الأهلية', stage: 'ثانوية', section: 'بنين' });
  check('revokeAll', await A({ action: 'revokeAll', token: AT }), { ok: true, count: 1 });
  check('teachers allRevoked true after revokeAll', (await A({ action: 'teachers', token: AT })).allRevoked, true);
  check('login after revokeAll', await A({ action: 'login', email: 'sara@school.sa', password: 'pass12345' }), { ok: false, error: 'revoked' });
  check('revokeAll kills sessions', await A({ action: 'me', token: t2.token }), { ok: false, error: 'unauthorized' });
  check('admin still works after revokeAll', (await A({ action: 'teachers', token: AT })).ok, true);
  check('enableAll', await A({ action: 'enableAll', token: AT }), { ok: true, count: 1 });

  // تغيير كلمة المرور
  const t3 = await A({ action: 'login', email: 'sara@school.sa', password: 'pass12345' });
  check('changePassword wrong old', await A({ action: 'changePassword', token: t3.token, oldPassword: 'nope', newPassword: 'brandnew123' }), { ok: false, error: 'wrong_password' });
  check('changePassword blank new -> weak', await A({ action: 'changePassword', token: t3.token, oldPassword: 'pass12345', newPassword: '   ' }), { ok: false, error: 'weak_password' });
  check('changePassword ok', await A({ action: 'changePassword', token: t3.token, oldPassword: 'pass12345', newPassword: 'brandnew123' }), { ok: true });
  check('changePassword kills old session', await A({ action: 'me', token: t3.token }), { ok: false, error: 'unauthorized' });
  check('login with new password', (await A({ action: 'login', email: 'sara@school.sa', password: 'brandnew123' })).ok, true);
  /* كلمة مرور قصيرة جداً مقبولة، والدخول بها يعمل */
  const t5 = await A({ action: 'login', email: 'sara@school.sa', password: 'brandnew123' });
  check('changePassword accepts 2-char password', await A({ action: 'changePassword', token: t5.token, oldPassword: 'brandnew123', newPassword: 'ab' }), { ok: true });
  check('login with 2-char password', (await A({ action: 'login', email: 'sara@school.sa', password: 'ab' })).ok, true);
  /* المسافة في آخر كلمة المرور جزء منها: تُحفظ كما كُتبت، والدخول يلزمه كتابتها بالمسافة (طلب مولاي، ٢١ ديسمبر ٢٠٢٦) */
  const t6 = await A({ action: 'login', email: 'sara@school.sa', password: 'ab' });
  check('changePassword stores a trailing space as typed', await A({ action: 'changePassword', token: t6.token, oldPassword: 'ab', newPassword: 'ab ' }), { ok: true });
  check('login with the trailing space works', (await A({ action: 'login', email: 'sara@school.sa', password: 'ab ' })).ok, true);
  check('login without the trailing space -> bad_password', await A({ action: 'login', email: 'sara@school.sa', password: 'ab' }), { ok: false, error: 'bad_password' });

  // إعادة تعيين كلمة مرور معلم من المسؤول
  check('resetPassword', await A({ action: 'resetPassword', token: AT, email: 'sara@school.sa', newPassword: 'reset12345' }), { ok: true });
  check('login with reset password', (await A({ action: 'login', email: 'sara@school.sa', password: 'reset12345' })).ok, true);

  // التوليد برمز الجلسة (العقد الجديد)
  const gen2 = require('../api/_generate-core');
  const okG = await gen2.handle(s, mockFetch([{ model: 'gemini-3.5-flash-lite', status: 200, text: 'خطة' }]), 'KEY', { token: AT, parts: [{ text: 'x' }] }, auth.tokenAuth);
  check('generate with admin token', { ok: okG.ok, model: okG.model }, { ok: true, model: 'gemini-3.5-flash-lite' });
  check('generate with bad token', await gen2.handle(s, mockFetch([]), 'KEY', { token: 'bad', parts: [{ text: 'x' }] }, auth.tokenAuth), { ok: false, error: 'unauthorized' });

  // الحذف النهائي: مسؤول فقط، يحذف الحساب وجلساته، لا يطال حساب المسؤول
  check('approve khalid', await A({ action: 'approve', token: AT, email: 'k@s.sa' }), { ok: true });
  const t4 = await A({ action: 'login', email: 'k@s.sa', password: 'pass12345' });
  check('khalid login before delete', t4.ok, true);
  check('delete without token -> unauthorized', await A({ action: 'delete', email: 'k@s.sa' }), { ok: false, error: 'unauthorized' });
  check('teacher token cannot delete', await A({ action: 'delete', token: t4.token, email: 'k@s.sa' }), { ok: false, error: 'unauthorized' });
  check('delete unknown -> not_found', await A({ action: 'delete', token: AT, email: 'ghost@s.sa' }), { ok: false, error: 'not_found' });
  check('delete admin refused', await A({ action: 'delete', token: AT, email: 'ismail.moustafa.teacher@gmail.com' }), { ok: false, error: 'not_found' });
  check('delete teacher ok', await A({ action: 'delete', token: AT, email: 'k@s.sa' }), { ok: true });
  check('deleted user gone', await s.findUserByEmail('k@s.sa'), null);
  check('delete kills sessions', await A({ action: 'me', token: t4.token }), { ok: false, error: 'unauthorized' });
  check('login after delete -> no_account', await A({ action: 'login', email: 'k@s.sa', password: 'pass12345' }), { ok: false, error: 'no_account' });
  check('delete logged', (await A({ action: 'logs', token: AT })).logs.some(l => l.note === 'حذف نهائي لحساب: أ. خالد'), true);
  check('re-register after delete allowed', await A({ action: 'register', name: 'أ. خالد', email: 'k@s.sa', password: 'pass12345', school: 'مدارس النور الأهلية', stage: 'ثانوية', section: 'بنين' }), { ok: true });
  check('deleted-then-registered back in pending', (await A({ action: 'pending', token: AT })).users.some(u => u.email === 'k@s.sa'), true);

  // سجل الدخول عبر المسؤول
  const lg = await A({ action: 'logs', token: AT });
  check('logs via admin token', lg.ok && lg.logs.some(l => l.note === 'دخول') && lg.logs.some(l => l.note === 'تسجيل جديد بانتظار الموافقة'), true);

  // حد التسجيل بالـ IP
  const ctx2 = { ip: '9.9.9.9', limiter };
  for (let i = 0; i < 10; i++) await auth.handle(s, { action: 'register', name: 'س', email: 'u' + i + '@s.sa', password: 'pass12345', school: 'مدارس الرقي', stage: 'ثانوية', section: 'بنين' }, ctx2);
  check('register rate limited at 10/hour per IP', await auth.handle(s, { action: 'register', name: 'س', email: 'extra@s.sa', password: 'pass12345', school: 'مدارس الرقي', stage: 'ثانوية', section: 'بنين' }, ctx2), { ok: false, error: 'rate_limited' });

})().catch(e => { console.error('CRASH', e); process.exit(1); });


// ===== generate عبر tokenAuth + models + health =====
suiteA.then(async () => {
  const s = memStore();
  process.env.ADMIN_EMAIL = 'admin@s.sa';
  process.env.ADMIN_PASSWORD = 'admin-secret-123';
  auth._resetSeedForTests();
  await auth.ensureAdmin(s);
  const ctx = { ip: '2.2.2.2', limiter: auth.makeLimiter() };
  await auth.handle(s, { action: 'register', name: 'أ. نورة', email: 'n@s.sa', password: 'pass12345', school: 'مدارس الرقي', stage: 'متوسطة', section: 'بنات' }, ctx);
  const AT = (await auth.handle(s, { action: 'login', email: 'admin@s.sa', password: 'admin-secret-123' }, ctx)).token;
  await auth.handle(s, { action: 'approve', token: AT, email: 'n@s.sa' }, ctx);
  const TT = (await auth.handle(s, { action: 'login', email: 'n@s.sa', password: 'pass12345' }, ctx)).token;
  const parts = [{ text: 'برومبت' }];
  const G = (d, f, key) => gen.handle(s, f || mockFetch([{ model: 'gemini-3.5-flash-lite', status: 200, text: 'خطة' }]), key === undefined ? 'KEY' : key, d, auth.tokenAuth);

  check('generate no token -> unauthorized', await G({ parts }), { ok: false, error: 'unauthorized' });
  check('generate invalid parts', await G({ token: TT }), { ok: false, error: 'invalid_input' });
  check('generate no key -> not_configured', await G({ token: TT, parts }, null, ''), { ok: false, error: 'not_configured' });
  const ok1 = await G({ token: TT, parts });
  check('generate success', { ok: ok1.ok, text: ok1.text, model: ok1.model }, { ok: true, text: 'خطة', model: 'gemini-3.5-flash-lite' });

  const f2 = mockFetch([{ model: 'gemini-3.1-flash-lite', status: 200, text: 'من الثاني' }]);
  const ok2 = await G({ token: TT, model: 'gemini-3.1-flash-lite', parts }, f2);
  check('preferred model honored', { model: ok2.model, fellBack: !!ok2.fellBack }, { model: 'gemini-3.1-flash-lite', fellBack: false });

  const f4 = mockFetch([{ model: 'gemini-3.1-flash-lite', status: 429 }, { model: 'gemini-3.5-flash-lite', status: 200, text: 'نجح' }]);
  const ok4 = await G({ token: TT, model: 'gemini-3.1-flash-lite', parts }, f4);
  check('429 -> fallback fellBack', { ok: ok4.ok, model: ok4.model, fellBack: !!ok4.fellBack }, { ok: true, model: 'gemini-3.5-flash-lite', fellBack: true });

  const all429 = mockFetch(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'].map(m => ({ model: m, status: 429 })));
  check('chain exhausted 429 -> rate_limited', await G({ token: TT, parts }, all429), { ok: false, error: 'rate_limited' });
  const all404 = mockFetch(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'].map(m => ({ model: m, status: 404 })));
  check('chain exhausted 404 -> model_unavailable', await G({ token: TT, parts }, all404), { ok: false, error: 'model_unavailable' });
  const all403 = mockFetch(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'].map(m => ({ model: m, status: 403 })));
  check('chain exhausted 403 -> quota', await G({ token: TT, parts }, all403), { ok: false, error: 'quota' });
  const all503 = mockFetch(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'].map(m => ({ model: m, status: 503 })));
  check('chain exhausted 503 -> busy', await G({ token: TT, parts }, all503), { ok: false, error: 'busy' });
  const allAbort = mockFetch(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'].map(m => ({ model: m, throwAbort: true })));
  check('chain all timeouts -> busy', await G({ token: TT, parts }, allAbort), { ok: false, error: 'busy' });
  const mixed = mockFetch([{ model: 'gemini-3.5-flash-lite', status: 503 }, { model: 'gemini-3.1-flash-lite', status: 503 }, { model: 'gemini-3.8-flash', status: 429 }, { model: 'gemini-3.6-flash', status: 503 }, { model: 'gemini-3-flash-preview', status: 429 }, { model: 'gemini-4-hydrogen', status: 503 }]);
  check('majority 503 beats 429 -> busy', await G({ token: TT, parts }, mixed), { ok: false, error: 'busy' });
  const oneOk = mockFetch([{ model: 'gemini-3.5-flash-lite', status: 503 }, { model: 'gemini-3.1-flash-lite', throwAbort: true }, { model: 'gemini-3.8-flash', status: 200, text: 'نجح' }]);
  const okBusy = await G({ token: TT, parts }, oneOk);
  check('busy then success still returns plan', { ok: okBusy.ok, model: okBusy.model, text: okBusy.text }, { ok: true, model: 'gemini-3.8-flash', text: 'نجح' });

  // معلم موقوف لا يولّد (جلسته ميتة أصلاً)
  await auth.handle(s, { action: 'revoke', token: AT, email: 'n@s.sa' }, ctx);
  check('revoked teacher token dies for generate', await G({ token: TT, parts }), { ok: false, error: 'unauthorized' });

  // models endpoint
  const modelsHandler = require('../api/models');
  const r1 = mockRes();
  await modelsHandler({ method: 'GET', headers: {} }, r1);
  check('models shape', { ok: r1.body.ok, count: r1.body.models.length, def: r1.body.default }, { ok: true, count: 6, def: 'gemini-3.5-flash-lite' });

  // health: initialized عبر وجود المسؤول
  const health = require('../api/health');
  const s2 = memStore();
  const r2 = mockRes();
  await health.makeHandler(Promise.resolve(s2))({ method: 'GET', headers: {} }, r2);
  check('health before admin: initialized false', { ok: r2.body.ok, initialized: r2.body.initialized }, { ok: true, initialized: false });
  auth._resetSeedForTests();
  await auth.ensureAdmin(s2);
  const r3 = mockRes();
  await health.makeHandler(Promise.resolve(s2))({ method: 'GET', headers: {} }, r3);
  check('health after admin: initialized true', { ok: r3.body.ok, initialized: r3.body.initialized }, { ok: true, initialized: true });

  // ===== سلسلة المزودين المتعددين (Groq → Gemini → OpenRouter) =====
  const gparts = [{ text: 'برومبت' }];
  const imgparts = [{ text: 'برومبت' }, { inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } }];
  const G2 = (d, f) => gen.handle(s, f, 'GEMKEY', d, auth.tokenAuth);
  await auth.handle(s, { action: 'register', name: 'أ. سارة', email: 's2@s.sa', password: 'pass12345', school: 'مدارس الرقي', stage: 'متوسطة', section: 'بنات' }, ctx);
  await auth.handle(s, { action: 'approve', token: AT, email: 's2@s.sa' }, ctx);
  const TT2 = (await auth.handle(s, { action: 'login', email: 's2@s.sa', password: 'pass12345' }, ctx)).token;

  process.env.GROQ_API_KEY = 'GROQKEY';
  process.env.OPENROUTER_API_KEY = 'ORKEY';
  try {
    gen._resetBreakerForTests();
    const p1 = await G2({ token: TT2, parts: gparts }, mockFetch([{ model: 'openai/gpt-oss-120b', status: 200, text: 'من Groq' }]));
    check('groq primary success', { ok: p1.ok, text: p1.text, provider: p1.provider }, { ok: true, text: 'من Groq', provider: 'groq' });
    const p1log = s._logs.filter(l => l.note.includes('توليد خطة بالذكاء الاصطناعي')).pop() || { note: '' };
    check('success log has provider:model + latency', { has: p1log.note.includes('groq:openai/gpt-oss-120b'), ms: p1log.note.includes('ms') }, { has: true, ms: true });

    gen._resetBreakerForTests();
    const p2f = mockFetch([{ model: 'openai/gpt-oss-120b', status: 503 }, { model: 'openai/gpt-oss-20b', status: 503 }, { model: 'gemini-3.5-flash-lite', status: 200, text: 'من Gemini' }]);
    const p2 = await G2({ token: TT2, parts: gparts }, p2f);
    check('groq 503 -> gemini serves', { ok: p2.ok, provider: p2.provider, model: p2.model }, { ok: true, provider: 'gemini', model: 'gemini-3.5-flash-lite' });
    const p2fail = s._logs.filter(l => l.note.includes('فشلت محاولة توليد')).find(l => l.note.includes('gpt-oss-120b')) || { note: '' };
    check('attempt failure logged with reason+side', { has: p2fail.note.includes('groq:openai/gpt-oss-120b — ازدحام الخادم (503)'), side: p2fail.note.includes('جهة الفشل: المزود') }, { has: true, side: true });
    const p2ok = s._logs.filter(l => l.note.includes('توليد خطة بالذكاء الاصطناعي')).pop() || { note: '' };
    check('success after fallback noted', /بعد \d+ محاولة فاشلة/.test(p2ok.note), true);

    gen._resetBreakerForTests();
    const p3f = mockFetch([{ model: 'openai/gpt-oss-120b', status: 429 }, { model: 'openai/gpt-oss-20b', status: 503 }, { model: 'gemini-3.5-flash-lite', status: 503 }, { model: 'gemini-3.1-flash-lite', status: 503 }, { model: 'gemini-3.8-flash', status: 503 }, { model: 'gemini-3.6-flash', status: 503 }, { model: 'gemini-3-flash-preview', status: 503 }, { model: 'gemini-4-hydrogen', status: 503 }, { model: 'google/gemma-4-31b-it:free', status: 200, text: 'من OpenRouter' }]);
    const p3 = await G2({ token: TT2, parts: gparts }, p3f);
    check('groq+gemini fail -> openrouter serves', { ok: p3.ok, provider: p3.provider }, { ok: true, provider: 'openrouter' });

    gen._resetBreakerForTests();
    const p4f = mockFetch([{ model: 'qwen/qwen3.8-27b', status: 200, text: 'خطة بصورة' }]);
    const p4 = await G2({ token: TT2, parts: imgparts }, p4f);
    check('photo lesson routes to groq vision model', { ok: p4.ok, model: p4.model }, { ok: true, model: 'qwen/qwen3.8-27b' });

    gen._resetBreakerForTests();
    const p2b = await G2({ token: TT2, parts: gparts }, mockFetch([{ model: 'openai/gpt-oss-120b', status: 503 }, { model: 'openai/gpt-oss-20b', status: 200, text: 'من النموذج الأصغر' }]));
    check('intra-provider fallback: groq 120b -> 20b', { ok: p2b.ok, provider: p2b.provider, model: p2b.model }, { ok: true, provider: 'groq', model: 'openai/gpt-oss-20b' });

    gen._resetBreakerForTests();
    const p4b = await G2({ token: TT2, parts: imgparts }, mockFetch([{ model: 'qwen/qwen3.8-27b', status: 503 }, { model: 'google/gemma-4-31b-it:free', status: 200, text: 'خطة بصورة من OpenRouter' }]));
    check('photo fallback: groq vision 503 -> openrouter vision', { ok: p4b.ok, provider: p4b.provider, model: p4b.model }, { ok: true, provider: 'openrouter', model: 'google/gemma-4-31b-it:free' });

    gen._resetBreakerForTests();
    const allBusy = mockFetch([{ model: 'openai/gpt-oss-120b', status: 503 }, { model: 'openai/gpt-oss-20b', status: 503 }, { model: 'gemini-3.5-flash-lite', status: 503 }, { model: 'gemini-3.1-flash-lite', status: 503 }, { model: 'gemini-3.8-flash', status: 503 }, { model: 'gemini-3.6-flash', status: 503 }, { model: 'gemini-3-flash-preview', status: 503 }, { model: 'gemini-4-hydrogen', status: 503 }, { model: 'google/gemma-4-31b-it:free', status: 503 }, { model: 'google/gemma-4-26b-a4b-it:free', status: 503 }, { model: 'nvidia/nemotron-3-ultra-550b-a55b:free', status: 503 }]);
    check('all providers 503 -> busy', await G2({ token: TT2, parts: gparts }, allBusy), { ok: false, error: 'busy' });
    const pT = await G2({ token: TT2, parts: gparts }, mockFetch([{ model: 'openai/gpt-oss-120b', throwAbort: true }, { model: 'openai/gpt-oss-20b', throwAbort: true }, { model: 'gemini-3.5-flash-lite', throwAbort: true }, { model: 'gemini-3.1-flash-lite', throwAbort: true }, { model: 'gemini-3.8-flash', throwAbort: true }, { model: 'gemini-3.6-flash', throwAbort: true }, { model: 'gemini-3-flash-preview', throwAbort: true }, { model: 'gemini-4-hydrogen', throwAbort: true }, { model: 'google/gemma-4-31b-it:free', throwAbort: true }, { model: 'google/gemma-4-26b-a4b-it:free', throwAbort: true }, { model: 'nvidia/nemotron-3-ultra-550b-a55b:free', throwAbort: true }]));
    const pTfail = s._logs.filter(l => l.note.includes('فشلت محاولة توليد')).find(l => l.note.includes('مهلة الطلب')) || { note: '' };
    check('timeouts -> busy + our-side log', { err: pT.error, why: pTfail.note.includes('مهلة الطلب'), side: pTfail.note.includes('جهة الفشل: جهتنا') }, { err: 'busy', why: true, side: true });

    // قاطع الفشل: بعد فشلين متتاليين يُتخطى المزود دقيقة
    gen._resetBreakerForTests();
    delete process.env.OPENROUTER_API_KEY;
    const tripF = () => mockFetch([{ model: 'openai/gpt-oss-120b', status: 503 }, { model: 'openai/gpt-oss-20b', status: 503 }, { model: 'gemini-3.5-flash-lite', status: 200, text: 'gemini ok' }]);
    await G2({ token: TT2, parts: gparts }, tripF());
    await G2({ token: TT2, parts: gparts }, tripF());
    const fTrip = tripF();
    const pTrip = await G2({ token: TT2, parts: gparts }, fTrip);
    check('breaker skips groq after 2 failures', { ok: pTrip.ok, provider: pTrip.provider, groqCalled: fTrip.calls.some(u => u.includes('groq')) }, { ok: true, provider: 'gemini', groqCalled: false });

    // بدون مفاتيح Groq/OpenRouter يسلك كالسابق (سلسلة Gemini فقط)
    gen._resetBreakerForTests();
    delete process.env.GROQ_API_KEY;
    const p5 = await G2({ token: TT2, parts: gparts }, mockFetch([{ model: 'gemini-3.5-flash-lite', status: 200, text: 'gemini only' }]));
    check('gemini-only when other keys missing', { ok: p5.ok, provider: p5.provider }, { ok: true, provider: 'gemini' });
  } finally {
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.PROVIDER_ORDER;
  }

  console.log('\n' + (fails ? fails + ' FAILED of ' + n : 'ALL ' + n + ' PASSED'));
  process.exit(fails ? 1 : 0);
}).catch(e => { console.error('CRASH', e); process.exit(1); });
