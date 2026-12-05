/* Local mock tests for api/_access-core.js — in-memory store, no MongoDB needed. */
const core = require('../api/_access-core');

function memStore() {
  const conf = {}, codes = [], logs = [];
  return {
    async getConf(k) { return conf[k] || ''; },
    async setConf(k, v) { conf[k] = String(v); },
    async findCode(code) { const f = codes.find(c => c.code === String(code)); return f ? { name: f.name, status: f.status } : null; },
    async insertCode(name, code) { if (codes.some(c => c.code === String(code))) return false; codes.push({ name: String(name), code: String(code), status: 'active', created: new Date() }); return true; },
    async setStatus(code, st) { const f = codes.find(c => c.code === String(code)); if (!f) return false; f.status = st; return true; },
    async listCodes() { return codes.map(c => ({ name: c.name, code: c.code, status: c.status, created: String(c.created) })); },
    async addLog(name, code, note) { logs.push({ time: new Date(), name, code, note }); },
    async listLogs() { return logs.slice(-100).reverse().map(l => ({ time: String(l.time), name: l.name, note: l.note })); },
    _logs: logs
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

(async () => {
  const s = memStore();
  const H = (d) => core.handle(s, d);

  // 1. قبل التهيئة
  check('enter empty code', await H({ action: 'enter' }), { ok: false, reason: 'empty' });
  check('enter unknown before init', await H({ action: 'enter', code: '1001' }), { ok: false, reason: 'unknown' });
  check('add before init → forbidden', await H({ action: 'add', master: '7777', name: 'أحمد', code: '1001' }), { ok: false, error: 'forbidden' });

  // 2. التهيئة
  check('init no master', await H({ action: 'init' }), { ok: false, error: 'master_too_short' });
  check('init short master', await H({ action: 'init', master: '123' }), { ok: false, error: 'master_too_short' });
  check('init ok', await H({ action: 'init', master: '7777' }), { ok: true });
  check('init again no oldMaster', await H({ action: 'init', master: '9999' }), { ok: false, error: 'already_initialized' });
  check('init wrong oldMaster', await H({ action: 'init', master: '9999', oldMaster: '0000' }), { ok: false, error: 'already_initialized' });
  check('change master with oldMaster', await H({ action: 'init', master: '8888', oldMaster: '7777' }), { ok: true });
  check('enter old master → unknown', await H({ action: 'enter', code: '7777' }), { ok: false, reason: 'unknown' });
  check('enter new master → admin', await H({ action: 'enter', code: '8888' }), { ok: true, role: 'admin', name: 'المسؤول' });

  // 3. إضافة رموز
  check('add no master → forbidden', await H({ action: 'add', name: 'أحمد', code: '1001' }), { ok: false, error: 'forbidden' });
  check('add wrong master → forbidden', await H({ action: 'add', master: '7777', name: 'أحمد', code: '1001' }), { ok: false, error: 'forbidden' });
  check('add no name → invalid', await H({ action: 'add', master: '8888', code: '1001' }), { ok: false, error: 'invalid_input' });
  check('add short code → invalid', await H({ action: 'add', master: '8888', name: 'أحمد', code: '12' }), { ok: false, error: 'invalid_input' });
  check('add ok', await H({ action: 'add', master: '8888', name: 'أحمد', code: '1001' }), { ok: true });
  check('add dup → code_exists', await H({ action: 'add', master: '8888', name: 'خالد', code: '1001' }), { ok: false, error: 'code_exists' });
  check('add code == master → code_exists', await H({ action: 'add', master: '8888', name: 'سارق', code: '8888' }), { ok: false, error: 'code_exists' });
  check('add second teacher', await H({ action: 'add', master: '8888', name: 'خالد', code: '1002' }), { ok: true });

  // 4. دخول
  check('enter teacher', await H({ action: 'enter', code: '1001' }), { ok: true, role: 'teacher', name: 'أحمد' });
  check('enter numeric code type', await H({ action: 'enter', code: 1002 }), { ok: true, role: 'teacher', name: 'خالد' });

  // 5. إيقاف/تفعيل فردي
  check('revoke ok', await H({ action: 'revoke', master: '8888', code: '1001' }), { ok: true });
  check('enter revoked → revoked+name', await H({ action: 'enter', code: '1001' }), { ok: false, reason: 'revoked', name: 'أحمد' });
  check('revoke unknown → not_found', await H({ action: 'revoke', master: '8888', code: '9999' }), { ok: false, error: 'not_found' });
  check('activate ok', await H({ action: 'activate', master: '8888', code: '1001' }), { ok: true });
  check('enter after activate', await H({ action: 'enter', code: '1001' }), { ok: true, role: 'teacher', name: 'أحمد' });

  // 6. إيقاف جماعي: علم عام فقط، والمسؤول يدخل دائماً
  check('revoke individually then revokeAll', await H({ action: 'revoke', master: '8888', code: '1001' }), { ok: true });
  check('revokeAll', await H({ action: 'revokeAll', master: '8888' }), { ok: true });
  check('enter during allRevoked', await H({ action: 'enter', code: '1002' }), { ok: false, reason: 'all_revoked' });
  check('admin enters during allRevoked', await H({ action: 'enter', code: '8888' }), { ok: true, role: 'admin', name: 'المسؤول' });
  check('enableAll', await H({ action: 'enableAll', master: '8888' }), { ok: true });
  check('after enableAll, active teacher ok', await H({ action: 'enter', code: '1002' }), { ok: true, role: 'teacher', name: 'خالد' });
  check('after enableAll, individually revoked stays revoked', await H({ action: 'enter', code: '1001' }), { ok: false, reason: 'revoked', name: 'أحمد' });

  // 7. قوائم وسجلات
  const lst = await H({ action: 'list', master: '8888' });
  check('list ok+allRevoked false', { ok: lst.ok, allRevoked: lst.allRevoked, count: lst.teachers.length }, { ok: true, allRevoked: false, count: 2 });
  check('list teacher shape', { name: lst.teachers[0].name, code: lst.teachers[0].code, status: lst.teachers[0].status, hasCreated: !!lst.teachers[0].created }, { name: 'أحمد', code: '1001', status: 'revoked', hasCreated: true });
  const lg = await H({ action: 'logs', master: '8888' });
  check('logs newest first (teacher entry logged last)', lg.ok && lg.logs[0].note === 'دخول' && lg.logs[0].name === 'خالد', true);
  check('enableAll logged', lg.logs.some(l => l.note === 'إعادة تفعيل الدخول للجميع'), true);
  check('logs shape keys', Object.keys(lg.logs[0]).sort().join(','), 'name,note,time');
  check('unknown attempt not logged', s._logs.filter(l => l.note === 'دخول' && l.code === '9999').length, 0);

  // 8. متفرقات
  check('unknown action with master', await H({ action: 'explode', master: '8888' }), { ok: false, error: 'unknown_action' });
  check('unknown action without master → forbidden', await H({ action: 'explode' }), { ok: false, error: 'forbidden' });
  check('logs wrong master → forbidden', await H({ action: 'logs', master: 'x' }), { ok: false, error: 'forbidden' });

  // 9. handler-level: bad_json + method + health
  const handler = require('../api/access');
  const health = require('../api/health');
  function mockRes() { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; }
  let res = mockRes();
  await handler({ method: 'POST', body: '{not json', headers: {} }, res);
  check('bad_json via handler', res.body, { ok: false, error: 'bad_json' });
  res = mockRes();
  await handler({ method: 'GET', headers: {} }, res);
  check('GET on access → unknown_action', res.body, { ok: false, error: 'unknown_action' });
  res = mockRes();
  const s2 = memStore();
  await health.makeHandler(Promise.resolve(s2))({ method: 'GET', headers: {} }, res);
  check('health before init: initialized false', { ok: res.body.ok, service: res.body.service, initialized: res.body.initialized, hasTime: !!res.body.time }, { ok: true, service: 'mohandis-lock', initialized: false, hasTime: true });
  await core.handle(s2, { action: 'init', master: '7777' });
  res = mockRes();
  await health.makeHandler(Promise.resolve(s2))({ method: 'GET', headers: {} }, res);
  check('health after init: initialized true', { ok: res.body.ok, initialized: res.body.initialized }, { ok: true, initialized: true });

  console.log('\n' + (fails ? fails + ' FAILED of ' + n : 'ALL ' + n + ' PASSED'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
