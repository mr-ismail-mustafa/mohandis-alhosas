import React, { useEffect, useRef, useState } from 'react';
import { api, health } from '../api.js';

const SESS = 'sab3a_sess';
const WEEK = 7 * 24 * 3600 * 1000;
const load = () => { try { const s = JSON.parse(localStorage.getItem(SESS) || 'null'); if (s && s.code && Date.now() - s.ts < WEEK) return s; } catch {} return null; };
const save = (s) => { try { localStorage.setItem(SESS, JSON.stringify({ ...s, ts: Date.now() })); } catch {} };

export default function Lock({ onEnter }) {
  const [mode, setMode] = useState('checking'); // checking | lock | setup
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
  const fails = useRef({ n: 0, until: 0 });
  const [shake, setShake] = useState(0);

  const fail = (m) => { setErr(m); setShake((x) => x + 1); };

  useEffect(() => {
    (async () => {
      const s = load();
      try {
        if (s) {
          const r = await api({ action: 'enter', code: s.code });
          if (r.ok) { save({ code: s.code, role: r.role, name: r.name }); return onEnter({ code: s.code, role: r.role, name: r.name }); }
          localStorage.removeItem(SESS);
          setMode('lock');
          return fail(r.reason === 'revoked' ? 'أوقف المسؤول رمزك — راجعه' : r.reason === 'all_revoked' ? 'الدخول موقوف حالياً من قبل المسؤول' : 'الرمز غير صالح');
        }
        const h = await health();
        setMode(h.initialized === false ? 'setup' : 'lock');
      } catch {
        if (s) return onEnter({ code: s.code, role: s.role, name: s.name }); // offline: keep the recent session
        setMode('lock'); fail('تحتاج اتصالاً بالإنترنت للتحقق من الرمز');
      }
    })();
    // eslint-disable-next-line
  }, []);

  const enter = async () => {
    if (Date.now() < fails.current.until) return fail('محاولات كثيرة — انتظر قليلاً');
    if (!code) return fail('أدخل الرمز');
    setBusy(true); setErr('جارٍ التحقق من الرمز…');
    try {
      const r = await api({ action: 'enter', code });
      if (r.ok) { const s = { code, role: r.role, name: r.name }; save(s); return onEnter(s); }
      if (r.reason === 'revoked') fail('أوقف المسؤول هذا الرمز');
      else if (r.reason === 'all_revoked') fail('الدخول موقوف حالياً من قبل المسؤول');
      else if (++fails.current.n >= 5) { fails.current = { n: 0, until: Date.now() + 30000 }; fail('محاولات كثيرة — انتظر ٣٠ ثانية'); }
      else fail('الرمز غير صحيح');
    } catch { fail('تحتاج اتصالاً بالإنترنت للتحقق من الرمز'); }
    setBusy(false);
  };

  const setup = async () => {
    if (code.length < 4) return fail('الرمز ٤ خانات فأكثر');
    if (code !== code2) return fail('الرمزان غير متطابقين');
    setBusy(true);
    try {
      const r = await api({ action: 'init', master: code });
      if (!r.ok) { setBusy(false); return fail(r.error === 'already_initialized' ? 'الخدمة مهيأة مسبقاً — أدخل الرمز الرئيسي' : 'تعذرت التهيئة'); }
      const s = { code, role: 'admin', name: 'المسؤول' }; save(s); onEnter(s);
    } catch { setBusy(false); fail('تعذر الاتصال بالخدمة'); }
  };

  if (mode === 'checking') return (
    <div id="lock"><div className="lbox"><div className="licon">🔒</div><h2>جارٍ التحقق…</h2><p>لحظات ونفتح البرنامج</p></div></div>
  );
  const isSetup = mode === 'setup';
  return (
    <div id="lock" className={shake % 2 ? 'shake' : ''} key={'k' + (shake % 2)}>
      <div className="lbox">
        <div className="licon">🔒</div>
        <h2>{isSetup ? 'مرحباً بك — أنشئ رمز المسؤول' : 'برنامج خاص 🔒'}</h2>
        <p>{isSetup ? 'هذا أول تشغيل. اختر رمزاً رئيسياً (٤ خانات فأكثر) واحفظه جيداً: منه تضيف المعلمين وتوقف رموزهم.' : 'أدخل الرمز السري لفتح مهندس الحصص'}</p>
        <input type="password" placeholder="الرمز السري" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !isSetup && enter()} autoFocus />
        {isSetup && <input type="password" placeholder="تأكيد الرمز السري" autoComplete="off" value={code2} onChange={(e) => setCode2(e.target.value)} />}
        <div id="lockErr">{err}</div>
        <button className="bigbtn" disabled={busy} onClick={isSetup ? setup : enter}>{isSetup ? '💾 حفظ الرمز والدخول' : '🔓 فتح'}</button>
        <div className="lnote" style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => { setErr(''); setMode(isSetup ? 'lock' : 'setup'); }}>{isSetup ? 'عندي رمز بالفعل' : 'أول تشغيل؟ أنشئ رمز المسؤول'}</div>
        <div className="lnote">مهندس الحصص — برنامج خاص لا يُفتح إلا بالرمز السري</div>
      </div>
    </div>
  );
}
