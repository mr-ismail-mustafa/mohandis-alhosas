/*
 * mohandis-lock access logic — 1:1 port of the Apps Script version (mohandis-backend.gs).
 * Pure logic against a store interface (see _db.js); no external deps, so tests run with an in-memory store.
 */
async function handle(store, d) {
  var a = d.action;
  if (a === 'enter') return enter(store, d);
  if (a === 'init') return init(store, d);
  /* كل ما بعد هذا السطر يحتاج رمز المسؤول */
  var master = await store.getConf('master');
  if (!d.master || String(d.master) !== String(master) || !master) {
    return { ok: false, error: 'forbidden' };
  }
  if (a === 'add') return add(store, d);
  if (a === 'revoke') return setStatus(store, d, 'revoked');
  if (a === 'activate') return setStatus(store, d, 'active');
  if (a === 'revokeAll') { await store.setConf('allRevoked', 'yes'); await store.addLog('المسؤول', '', 'إيقاف جميع الرموز'); return { ok: true }; }
  if (a === 'enableAll') { await store.setConf('allRevoked', ''); await store.addLog('المسؤول', '', 'إعادة تفعيل الدخول للجميع'); return { ok: true }; }
  if (a === 'list') return list(store);
  if (a === 'logs') return { ok: true, logs: await store.listLogs() };
  return { ok: false, error: 'unknown_action' };
}

async function init(store, d) {
  var cur = await store.getConf('master');
  if (cur && String(cur) !== String(d.oldMaster || '')) return { ok: false, error: 'already_initialized' };
  if (!d.master || String(d.master).length < 4) return { ok: false, error: 'master_too_short' };
  await store.setConf('master', String(d.master));
  await store.addLog('المسؤول', '', 'تهيئة الخدمة');
  return { ok: true };
}

async function enter(store, d) {
  if (!d.code) return { ok: false, reason: 'empty' };
  var master = await store.getConf('master');
  if (master && String(d.code) === String(master)) {
    await store.addLog('المسؤول', '', 'دخول المسؤول');
    return { ok: true, role: 'admin', name: 'المسؤول' };
  }
  if ((await store.getConf('allRevoked')) === 'yes') return { ok: false, reason: 'all_revoked' };
  var f = await store.findCode(d.code);
  if (!f) return { ok: false, reason: 'unknown' };
  if (f.status === 'revoked') return { ok: false, reason: 'revoked', name: f.name };
  await store.addLog(f.name, String(d.code), 'دخول');
  return { ok: true, role: 'teacher', name: f.name };
}

async function add(store, d) {
  if (!d.name || !d.code || String(d.code).length < 4) return { ok: false, error: 'invalid_input' };
  if (await store.findCode(d.code)) return { ok: false, error: 'code_exists' };
  if (String(d.code) === String(await store.getConf('master'))) return { ok: false, error: 'code_exists' };
  if (!(await store.insertCode(d.name, d.code))) return { ok: false, error: 'code_exists' };
  await store.addLog('المسؤول', '', 'إضافة رمز: ' + String(d.name));
  return { ok: true };
}

async function setStatus(store, d, st) {
  var f = await store.findCode(d.code);
  if (!f) return { ok: false, error: 'not_found' };
  await store.setStatus(d.code, st);
  await store.addLog('المسؤول', '', (st === 'revoked' ? 'إيقاف رمز: ' : 'تفعيل رمز: ') + f.name);
  return { ok: true };
}

async function list(store) {
  return { ok: true, allRevoked: (await store.getConf('allRevoked')) === 'yes', teachers: await store.listCodes() };
}

module.exports = { handle };
