function memStore() {
  const conf = {}, codes = [], logs = [], users = [], sessions = [], usage = {};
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
    async bumpUsage(day, model, n) { const k = day + '|' + model; const r = usage[k] || (usage[k] = { day, model, ok: 0, exhausted: false }); r.ok += Number(n) || 1; },
    async markModelExhausted(day, model) { const k = day + '|' + model; const r = usage[k] || (usage[k] = { day, model, ok: 0, exhausted: false }); r.exhausted = true; },
    async readUsage(day) { return Object.values(usage).filter((r) => r.day === day).map((r) => ({ model: r.model, ok: r.ok, exhausted: r.exhausted })); },
    _logs: logs, _users: users, _sessions: sessions, _usage: usage
  };
}
module.exports = memStore;
