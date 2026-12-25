/*
 * Shared MongoDB access for the mohandis-lock API.
 * Caches the client across warm serverless invocations.
 * Requires MONGODB_URI in the Vercel project env; MONGODB_DB optional (default "mohandis").
 */
let cached = global._mohandisMongo;

async function client() {
  if (!cached) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI not set');
    const { MongoClient } = require('mongodb');
    cached = global._mohandisMongo = new MongoClient(uri, { maxPoolSize: 5 });
    await cached.connect();
    await cached.db(process.env.MONGODB_DB || 'mohandis')
      .collection('codes').createIndex({ code: 1 }, { unique: true });
    const d0 = cached.db(process.env.MONGODB_DB || 'mohandis');
    await d0.collection('users').createIndex({ email: 1 }, { unique: true });
    await d0.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true });
    await d0.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    /* عدّاد الحصة اليومية لكل نموذج: وثيقة واحدة لكل نموذج في اليوم، وتُحذف وحدها بعد ٩٠ يوماً */
    await d0.collection('usage').createIndex({ at: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });
    /* سجل الأحداث والتقارير (٢٥ ديسمبر ٢٠٢٦): حدث لكل دخول ناجح وكل فعل مهم. انظر api/_events-core.js */
    await d0.collection('events').createIndex({ at: -1 });
    await d0.collection('events').createIndex({ email: 1, at: -1 });
  }
  return cached;
}

/* Store interface (codes/logs/config are the legacy code system; users/sessions power auth):
 * config docs: {_id: 'master'|'allRevoked', value}
 * codes: {name, code, status, created}
 * logs: {time, name, code, note}
 */
async function getStore() {
  const db = (await client()).db(process.env.MONGODB_DB || 'mohandis');
  const config = db.collection('config');
  const codes = db.collection('codes');
  const logs = db.collection('logs');
  return {
    async getConf(k) {
      const d = await config.findOne({ _id: k });
      return d ? String(d.value) : '';
    },
    async setConf(k, v) {
      await config.updateOne({ _id: k }, { $set: { value: String(v) } }, { upsert: true });
    },
    async findCode(code) {
      const d = await codes.findOne({ code: String(code) });
      return d ? { name: String(d.name), status: String(d.status) } : null;
    },
    async insertCode(name, code) {
      try {
        await codes.insertOne({ name: String(name), code: String(code), status: 'active', created: new Date() });
      } catch (e) {
        if (e && e.code === 11000) return false; // unique index: code exists
        throw e;
      }
      return true;
    },
    async setStatus(code, st) {
      const r = await codes.updateOne({ code: String(code) }, { $set: { status: st } });
      return r.matchedCount > 0;
    },
    async listCodes() {
      const docs = await codes.find({}).sort({ created: 1 }).toArray();
      return docs.map(d => ({ name: String(d.name), code: String(d.code), status: String(d.status), created: String(d.created) }));
    },
    async addLog(name, code, note) {
      await logs.insertOne({ time: new Date(), name, code, note });
    },
    async listLogs() {
      const docs = await logs.find({}).sort({ time: -1, _id: -1 }).limit(100).toArray();
      return docs.map(d => ({ time: String(d.time), name: String(d.name), note: String(d.note) }));
    },
    /* ==== auth (email+password) ==== */
    async findUserByEmail(email) {
      const d = await db.collection('users').findOne({ email: String(email) });
      return d ? { name: d.name, email: d.email, role: d.role, status: d.status, passwordHash: d.passwordHash, school: d.school, stage: d.stage, section: d.section, canDownload: d.canDownload === true, resetRequestedAt: d.resetRequestedAt, resetApprovedAt: d.resetApprovedAt, resetTokenHash: d.resetTokenHash, createdAt: d.createdAt } : null;
    },
    async hasAdmin() {
      return (await db.collection('users').countDocuments({ role: 'admin' }, { limit: 1 })) > 0;
    },
    async insertUser(u) {
      try { await db.collection('users').insertOne(u); } catch (e) {
        if (e && e.code === 11000) return false;
        throw e;
      }
      return true;
    },
    async updateUser(email, fields) {
      const r = await db.collection('users').updateOne({ email: String(email) }, { $set: fields });
      return r.matchedCount > 0;
    },
    async listUsers(filter) {
      const docs = await db.collection('users').find(filter || {}).sort({ createdAt: -1 }).toArray();
      return docs.map(d => ({ name: d.name, email: d.email, role: d.role, status: d.status, school: d.school, stage: d.stage, section: d.section, canDownload: d.canDownload === true, resetRequestedAt: d.resetRequestedAt, resetApprovedAt: d.resetApprovedAt, resetTokenHash: d.resetTokenHash, createdAt: d.createdAt }));
    },
    async deleteUser(email) {
      const r = await db.collection('users').deleteOne({ email: String(email) });
      return r.deletedCount > 0;
    },
    async setAllTeachersStatus(st) {
      const from = st === 'revoked' ? 'active' : 'revoked';
      const r = await db.collection('users').updateMany({ role: 'teacher', status: from }, { $set: { status: st } });
      return r.modifiedCount;
    },
    async createSession(tokenHash, email, role, expiresAt) {
      await db.collection('sessions').insertOne({ tokenHash, email, role, createdAt: new Date(), expiresAt });
    },
    async findSession(tokenHash) {
      return await db.collection('sessions').findOne({ tokenHash });
    },
    async deleteSession(tokenHash) {
      await db.collection('sessions').deleteOne({ tokenHash });
    },
    async deleteUserSessions(email) {
      await db.collection('sessions').deleteMany({ email: String(email) });
    },
    async deleteTeacherSessions() {
      await db.collection('sessions').deleteMany({ role: 'teacher' });
    },
    /* ==== الحصة اليومية لكل نموذج (انظر api/_quota.js) ==== */
    async bumpUsage(day, model, n) {
      const id = String(day) + '|' + String(model);
      await db.collection('usage').updateOne(
        { _id: id },
        { $inc: { ok: Number(n) || 1 }, $setOnInsert: { at: new Date(), day: String(day), model: String(model) } },
        { upsert: true }
      );
    },
    async markModelExhausted(day, model) {
      const id = String(day) + '|' + String(model);
      await db.collection('usage').updateOne(
        { _id: id },
        { $set: { exhaustedAt: new Date() }, $setOnInsert: { at: new Date(), day: String(day), model: String(model), ok: 0 } },
        { upsert: true }
      );
    },
    async readUsage(day) {
      const docs = await db.collection('usage').find({ day: String(day) }).toArray();
      return docs.map((d) => ({ model: String(d.model), ok: Number(d.ok) || 0, exhausted: !!d.exhaustedAt }));
    },
    /* ==== سجل الأحداث (انظر api/_events-core.js) ==== */
    async addEvent(ev) {
      const e = ev || {};
      const at = e.at ? new Date(e.at) : new Date();
      await db.collection('events').insertOne({
        at,
        day: String(e.day || ''),
        email: String(e.email || '').toLowerCase(),
        name: String(e.name || ''),
        role: String(e.role || 'teacher'),
        type: String(e.type || ''),
        meta: e.meta && typeof e.meta === 'object' ? e.meta : {},
      });
      return true;
    },
    /* أحداث نطاق واحد بترتيب الأحدث، مع الحقول التي يحتاجها التقرير فقط */
    async listEvents(fromMs, toMs, limit) {
      const from = Number(fromMs) || 0;
      const to = Number(toMs) || Date.now();
      const q = { at: { $gte: new Date(from), $lte: new Date(to) } };
      const docs = await db.collection('events')
        .find(q, { projection: { _id: 0, at: 1, day: 1, email: 1, name: 1, role: 1, type: 1, meta: 1 } })
        .sort({ at: -1 })
        .limit(Math.min(Number(limit) || 20000, 50000))
        .toArray();
      return docs.map((d) => ({ at: d.at, day: String(d.day || ''), email: String(d.email || ''), name: String(d.name || ''), role: String(d.role || 'teacher'), type: String(d.type || ''), meta: d.meta || {} }));
    },
    async countEvents() {
      return await db.collection('events').countDocuments({});
    },
    async firstEventAt() {
      const d = await db.collection('events').find({}, { projection: { at: 1 } }).sort({ at: 1 }).limit(1).next();
      return d && d.at ? new Date(d.at) : null;
    }
  };
}

module.exports = { getStore };
