import React, { useEffect, useRef, useState } from 'react';
import { auth, health } from '../api.js';

export const SESS = 'sab3a_auth';
export const saveSession = (s) => { try { localStorage.setItem(SESS, JSON.stringify(s)); } catch {} };
export const loadSession = () => { try { const s = JSON.parse(localStorage.getItem(SESS) || 'null'); if (s && s.token && (!s.expiresAt || new Date(s.expiresAt) > new Date())) return s; } catch {} return null; };
export const clearSession = () => localStorage.removeItem(SESS);

const LOGIN_ERR = {
  invalid_credentials: 'البريد أو كلمة المرور غير صحيحة',
  pending: 'حسابك بانتظار موافقة المسؤول — سنفتح لك الدخول بعد الموافقة',
  rejected: 'تم رفض طلب التسجيل. يمكنك التسجيل من جديد.',
  revoked: 'أوقف المسؤول حسابك — راجعه',
  rate_limited: 'محاولات كثيرة — انتظر قليلاً ثم حاول مجدداً',
};
const REG_ERR = {
  invalid_input: 'تحقق من الاسم والبريد وكلمة المرور',
  weak_password: 'كلمة المرور ضعيفة — استخدم ٨ خانات فأكثر تجمع أحرفاً وأرقاماً',
  email_exists: 'هذا البريد مسجل مسبقاً — سجّل دخولك',
  rate_limited: 'محاولات كثيرة — انتظر قليلاً ثم حاول مجدداً',
};
const OFFLINE = 'تحتاج اتصالاً بالإنترنت';

export default function Lock({ onEnter, notice }) {
  const [mode, setMode] = useState('login'); // login | register | pending
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState(notice || '');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [noAdmin, setNoAdmin] = useState(false);
  const fails = useRef({ n: 0, until: 0 });
  const fail = (m) => { setErr(m); setShake((x) => x + 1); };

  useEffect(() => { health().then((h) => setNoAdmin(h.ok && h.initialized === false)).catch(() => {}); }, []);

  const login = async () => {
    if (Date.now() < fails.current.until) return fail('محاولات كثيرة — انتظر قليلاً');
    if (!email.trim() || !pw) return fail('أدخل البريد وكلمة المرور');
    setBusy(true); setErr('جارٍ التحقق…');
    try {
      const r = await auth({ action: 'login', email: email.trim(), password: pw });
      if (r.ok) { const s = { token: r.token, role: r.role, name: r.name, email: email.trim(), expiresAt: r.expiresAt }; saveSession(s); return onEnter(s); }
      if (r.error === 'pending' || r.reason === 'pending') setMode('pending');
      else {
        const key = r.error || r.reason;
        if (key === 'invalid_credentials' && ++fails.current.n >= 5) { fails.current = { n: 0, until: Date.now() + 30000 }; fail('محاولات كثيرة — انتظر ٣٠ ثانية'); }
        else fail(LOGIN_ERR[key] || 'تعذر الدخول — حاول مرة أخرى');
      }
    } catch { fail(OFFLINE); }
    setBusy(false);
  };

  const register = async () => {
    if (name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email.trim())) return fail('اكتب اسمك وبريداً صحيحاً');
    if (pw.length < 8) return fail('كلمة المرور ٨ خانات فأكثر');
    if (pw !== pw2) return fail('كلمتا المرور غير متطابقتين');
    setBusy(true); setErr('');
    try {
      const r = await auth({ action: 'register', name: name.trim(), email: email.trim(), password: pw });
      if (r.ok) { setMode('pending'); setPw(''); setPw2(''); }
      else fail(REG_ERR[r.error] || 'تعذر التسجيل — حاول مرة أخرى');
    } catch { fail(OFFLINE); }
    setBusy(false);
  };

  const go = (m) => { setErr(''); setMode(m); };
  const enterKey = (fn) => (e) => e.key === 'Enter' && fn();

  if (mode === 'pending') return (
    <div id="lock"><div className="lbox">
      <div className="licon">⏳</div>
      <h2>طلبك بانتظار الموافقة</h2>
      <p>وصل طلب تسجيلك للمسؤول. بعد الموافقة تستطيع تسجيل الدخول بنفس البريد وكلمة المرور.</p>
      <button className="bigbtn" onClick={() => go('login')}>العودة لتسجيل الدخول</button>
      <div className="lnote">لا يلزم تكرار التسجيل</div>
    </div></div>
  );

  const isReg = mode === 'register';
  return (
    <div id="lock" className={shake % 2 ? 'shake' : ''} key={'k' + (shake % 2)}>
      <div className="lbox">
        <div className="licon">{isReg ? '📝' : '🔒'}</div>
        <h2>{isReg ? 'حساب معلم جديد' : 'برنامج خاص 🔒'}</h2>
        <p>{isReg ? 'سجّل بياناتك وسيراجع المسؤول طلبك قبل تفعيل الدخول.' : 'سجّل دخولك لفتح مهندس الحصص'}</p>
        {isReg && <input type="text" placeholder="الاسم" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
        <input type="email" dir="ltr" placeholder="البريد الإلكتروني" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        <input type="password" placeholder="كلمة المرور" autoComplete={isReg ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={enterKey(isReg ? () => {} : login)} />
        {isReg && <input type="password" placeholder="تأكيد كلمة المرور" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} onKeyDown={enterKey(register)} />}
        <div id="lockErr">{err}</div>
        <button className="bigbtn" disabled={busy} onClick={isReg ? register : login}>{isReg ? '📨 إرسال طلب التسجيل' : '🔓 دخول'}</button>
        <div className="lnote" style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => go(isReg ? 'login' : 'register')}>{isReg ? 'عندي حساب — تسجيل الدخول' : 'معلم جديد؟ سجّل حساباً'}</div>
        {noAdmin && !isReg && <div className="lnote">لم يُنشأ حساب المسؤول بعد</div>}
        <div className="lnote">مهندس الحصص — برنامج خاص للمعلمين المعتمدين</div>
      </div>
    </div>
  );
}
