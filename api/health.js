/*
 * Vercel serverless function: GET /api/health
 * فحص حي للخدمة + initialized ليعرف الفرونت إن كانت الخدمة مهيأة (شاشة إنشاء المسؤول أول مرة).
 */
const { getStore } = require('./_db');

function makeHandler(storePromise) {
  return async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    try {
      const store = await storePromise;
      const master = await store.getConf('master');
      const admin = store.hasAdmin ? await store.hasAdmin() : false;
      res.status(200).json({ ok: true, service: 'mohandis-lock', time: new Date().toISOString(), initialized: !!(master || admin) });
    } catch (e) {
      res.status(200).json({ ok: false, service: 'mohandis-lock', time: new Date().toISOString(), error: 'server_error' });
    }
  };
}

module.exports = async function handler(req, res) { return makeHandler(getStore())(req, res); };
module.exports.makeHandler = makeHandler;
