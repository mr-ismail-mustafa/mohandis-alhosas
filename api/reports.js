/*
 * Vercel serverless function: POST /api/reports  {token, from, to}
 * تقارير المعلمين للمسؤول وحده: الدخولات والخروج والأفعال في فترة.
 * التجميع يحدث هنا على السيرفر، فلا يصل للمتصفح إلا الأرقام الجاهزة. المنطق في api/_events-core.js.
 */
const { getStore } = require('./_db');
const auth = require('./_auth-core');
const ev = require('./_events-core');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(200).json({ ok: false, error: 'unknown_action' }); return; }
  var d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { res.status(200).json({ ok: false, error: 'bad_json' }); return; } }
  if (!d || typeof d !== 'object') { res.status(200).json({ ok: false, error: 'bad_json' }); return; }
  try {
    const store = await getStore();
    const u = await auth.userByToken(store, d.token);
    /* التقارير للمسؤول فقط: لا أرقام ولا أسماء معلمين لأي حساب آخر */
    if (!u || u.role !== 'admin') { res.status(200).json({ ok: false, error: 'unauthorized' }); return; }
    const range = ev.normRange(d.from, d.to);
    const first = await store.firstEventAt();
    /* «الكل» يبدأ من أول حدث مسجَّل، فيكون المخطط متصلاً من البداية لليوم */
    if (range.all && first) range.days = ev.daysBetween(ev.dayKey(first), range.to);
    const rows = await store.listEvents(range.fromMs, range.toMs, ev.MAX_ROWS + 1);
    const truncated = rows.length > ev.MAX_ROWS;
    const events = truncated ? rows.slice(0, ev.MAX_ROWS) : rows;
    const users = await store.listUsers({ role: 'teacher' });
    /* مخطط معلم واحد: نفس النطاق، والأحداث مفلترة على بريده */
    if (String(d.teacher || '').trim()) {
      const email = String(d.teacher).trim().toLowerCase();
      const mine = events.filter((e) => String(e.email || '').toLowerCase() === email);
      const one = users.filter((u) => String(u.email || '').toLowerCase() === email);
      const r = ev.buildReport({ events: mine, users: one, range, firstEventAt: first, truncated: false });
      res.status(200).json({ ok: true, teacher: email, name: (one[0] && one[0].name) || '', totals: r.totals, byDay: r.byDay, byType: r.byType });
      return;
    }
    res.status(200).json(ev.buildReport({ events, users, range, firstEventAt: first, truncated }));
  } catch (e) {
    res.status(200).json({ ok: false, error: 'server_error' });
  }
};
