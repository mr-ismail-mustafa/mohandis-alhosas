import React, { useEffect, useRef, useState } from 'react';
import { auth, health } from '../lib/api.js';
import { Glows, Logo, Field, Input, PasswordInput, Select, Button, ThemeToggle, Notice } from '../ui/index.jsx';
import { SCHOOLS, OTHER_SCHOOL, STAGES, SECTIONS } from '../lib/constants.js';
import { validateRegister, serverField, REQUIRED } from '../lib/register.js';
import Icon from '../ui/Icon.jsx';
import { useSession } from '../state/session.jsx';

export const LOGIN_ERR = {
  invalid_credentials: 'البريد أو كلمة المرور غير صحيحة',
  pending: 'حسابك بانتظار موافقة المسؤول',
  rejected: 'تم رفض طلب التسجيل. يمكنك التسجيل من جديد.',
  revoked: 'أوقف المسؤول حسابك، راجعه',
  rate_limited: 'محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً',
};
export const REG_ERR = {
  invalid_input: 'تحقق من الاسم والبريد وكلمة المرور',
  weak_password: 'كلمة المرور ضعيفة: استخدم ٨ خانات فأكثر تجمع أحرفاً لاتينية وأرقاماً',
  email_exists: 'هذا البريد مسجل مسبقاً، سجّل دخولك',
  rate_limited: 'محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً',
};
const OFFLINE = 'تحتاج اتصالاً بالإنترنت';

export default function AuthScreen() {
  const { login, notice } = useSession();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [school, setSchool] = useState(SCHOOLS[0]);
  const [otherSchool, setOtherSchool] = useState('');
  const [stage, setStage] = useState('');
  const [section, setSection] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState(notice || '');
  const [fErr, setFErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [noAdmin, setNoAdmin] = useState(false);
  const [info, setInfo] = useState('');
  const fails = useRef({ n: 0, until: 0 });
  const fail = (m) => setErr(m);
  useEffect(() => { health().then((h) => setNoAdmin(h.ok && h.initialized === false)).catch(() => {}); }, []);

  const doLogin = async () => {
    if (Date.now() < fails.current.until) return fail('محاولات كثيرة، انتظر قليلاً');
    if (!email.trim() || !pw) return fail('أدخل البريد وكلمة المرور');
    setBusy(true); setErr('');
    try {
      const r = await auth({ action: 'login', email: email.trim(), password: pw });
      if (r.ok) return login({ token: r.token, role: r.role, name: r.name, email: email.trim(), expiresAt: r.expiresAt });
      const key = r.error || r.reason;
      if (key === 'pending') setMode('pending');
      else if (key === 'invalid_credentials' && ++fails.current.n >= 5) { fails.current = { n: 0, until: Date.now() + 30000 }; fail('محاولات كثيرة، انتظر ٣٠ ثانية'); }
      else fail(LOGIN_ERR[key] || 'تعذر الدخول، حاول مرة أخرى');
    } catch { fail(OFFLINE); }
    setBusy(false);
  };
  const doRegister = async () => {
    const e = validateRegister({ name, email, school, otherSchool, stage, section, pw, pw2 });
    if (Object.keys(e).length) { setFErr(e); return; }
    const schoolName = school === OTHER_SCHOOL ? otherSchool.trim() : school;
    setBusy(true); setErr(''); setFErr({});
    try {
      const r = await auth({ action: 'register', name: name.trim(), school: schoolName, stage, section, email: email.trim(), password: pw });
      if (r.ok) { setMode('pending'); setPw(''); setPw2(''); return; }
      if (r.error === 'invalid_input' && r.field) { setFErr({ [serverField(r.field)]: REQUIRED }); return; }
      if (r.error === 'email_exists' || r.error === 'weak_password') { setFErr({ [r.error === 'email_exists' ? 'email' : 'pw']: REG_ERR[r.error] }); return; }
      fail(REG_ERR[r.error] || 'تعذر التسجيل، حاول مرة أخرى');
    } catch { fail(OFFLINE); }
    setBusy(false);
  };
  const doForgot = async () => {
    if (!email.trim()) return fail('أدخل بريدك الإلكتروني');
    setBusy(true); setErr('');
    try {
      const r = await auth({ action: 'forgot', email: email.trim() });
      if (r.ok) { try { localStorage.setItem('rst:' + email.trim().toLowerCase(), r.token || ''); } catch { /* ignore */ } setInfo('وصل طلبك للمسؤول. بعد موافقته ارجع هنا واضغط «تحقق من موافقة المسؤول» لتختار كلمة مرورك.'); setBusy(false); return; }
      fail(r.error === 'rate_limited' ? LOGIN_ERR.rate_limited : 'تعذر إرسال الطلب، حاول مرة أخرى');
    } catch { fail(OFFLINE); }
    setBusy(false);
  };
  const tokenOf = (em) => { try { return localStorage.getItem('rst:' + em) || ''; } catch { return ''; } };
  const doCheck = async () => {
    const em = email.trim().toLowerCase(); const tk = tokenOf(em);
    if (!em || !tk) return fail('لا يوجد طلب من هذا الجهاز لهذا البريد. أرسل طلباً أولاً.');
    setBusy(true); setErr('');
    try {
      const r = await auth({ action: 'resetStatus', email: em, token: tk });
      if (!r.ok) fail(r.error === 'rate_limited' ? LOGIN_ERR.rate_limited : 'تعذر التحقق، حاول مرة أخرى');
      else if (r.state === 'approved') { setInfo(''); setPw(''); setPw2(''); setMode('reset'); }
      else if (r.state === 'pending') setInfo('طلبك ما زال بانتظار موافقة المسؤول. جرّب بعد قليل.');
      else fail('لا يوجد طلب فعّال أو انتهت صلاحيته. أرسل طلباً جديداً.');
    } catch { fail(OFFLINE); }
    setBusy(false);
  };
  const doReset = async () => {
    if (pw !== pw2) return fail('كلمتا المرور غير متطابقتين');
    const em = email.trim().toLowerCase();
    setBusy(true); setErr('');
    try {
      const r = await auth({ action: 'completeReset', email: em, token: tokenOf(em), newPassword: pw });
      if (r.ok) { try { localStorage.removeItem('rst:' + em); } catch { /* ignore */ } setPw(''); setPw2(''); setMode('login'); setInfo('تم حفظ كلمة المرور الجديدة. سجّل الدخول بها.'); setBusy(false); return; }
      fail(r.error === 'weak_password' ? REG_ERR.weak_password : r.error === 'not_approved' ? 'انتهت صلاحية الموافقة. أرسل طلباً جديداً.' : r.error === 'rate_limited' ? LOGIN_ERR.rate_limited : 'تعذر الحفظ، حاول مرة أخرى');
    } catch { fail(OFFLINE); }
    setBusy(false);
  };
  const go = (m) => { setErr(''); setFErr({}); setInfo(''); setMode(m); };
  const submit = (e) => { e.preventDefault(); if (!busy) (mode === 'register' ? doRegister : mode === 'forgot' ? doForgot : mode === 'reset' ? doReset : doLogin)(); };

  return (
    <div className="auth-page">
      <Glows />
      <ThemeToggle className="auth-theme" />
      <div className="glass auth-card">
        <Logo size={96} />
        {mode === 'pending' ? (
          <div className="stack center">
            <div className="ic-wrap"><Icon name="hourglass" size={30} /></div>
            <h2>طلبك بانتظار الموافقة</h2>
            <p className="muted">وصل طلب تسجيلك للمسؤول. بعد الموافقة سجّل الدخول بنفس البريد وكلمة المرور. لا يلزم تكرار التسجيل.</p>
            <Button variant="primary lg" icon="login" onClick={() => go('login')}>العودة لتسجيل الدخول</Button>
          </div>
        ) : (
          <form className="stack" onSubmit={submit} noValidate>
            <div className="center">
              <h2>{mode === 'register' ? 'حساب معلم جديد' : mode === 'forgot' ? 'نسيت كلمة المرور' : mode === 'reset' ? 'كلمة مرور جديدة' : 'مهندس الحصص'}</h2>
              <p className="muted">{mode === 'register' ? 'سجّل بياناتك وسيراجع المسؤول طلبك قبل تفعيل الدخول' : mode === 'reset' ? 'وافق المسؤول على طلبك. اختر كلمة مرور جديدة، وتعمل مرة واحدة.' : mode === 'forgot' ? 'أدخل بريدك ليصل طلبك للمسؤول، وبعد موافقته تختار كلمة مرورك بنفسك' : 'سجّل دخولك لفتح مهندس الحصص'}</p>
            </div>
            {mode === 'register' && <Field label="الاسم الرباعي"><Input value={name} maxLength={60} autoComplete="name" placeholder="مثال: محمد أحمد علي الغامدي" onChange={(e) => setName(e.target.value)} />{fErr.name && <div className="field-err" role="alert">{fErr.name}</div>}</Field>}
            {mode === 'register' && (
              <Field label="المدرسة">
                <Select value={school} onChange={(e) => setSchool(e.target.value)}>
                  {SCHOOLS.map((sc) => <option key={sc} value={sc}>{sc}</option>)}
                  <option value={OTHER_SCHOOL}>{OTHER_SCHOOL}</option>
                </Select>
                {fErr.school && <div className="field-err" role="alert">{fErr.school}</div>}
              </Field>
            )}
            {mode === 'register' && school === OTHER_SCHOOL && (
              <Field label="اسم مدرستك"><Input value={otherSchool} maxLength={120} placeholder="اكتب اسم المدرسة" onChange={(e) => setOtherSchool(e.target.value)} />{fErr.school && <div className="field-err" role="alert">{fErr.school}</div>}</Field>
            )}
            {mode === 'register' && (
              <Field label="المرحلة">
                <div className="chips">
                  {STAGES.map((st) => <button key={st.id} type="button" aria-pressed={stage === st.id} className={'chip' + (stage === st.id ? ' on' : '')} onClick={() => setStage(st.id)}>{st.name}</button>)}
                </div>
                {fErr.stage && <div className="field-err" role="alert">{fErr.stage}</div>}
              </Field>
            )}
            {mode === 'register' && (
              <Field label="القسم">
                <div className="chips">
                  {SECTIONS.map((sc) => <button key={sc} type="button" aria-pressed={section === sc} className={'chip' + (section === sc ? ' on' : '')} onClick={() => setSection(sc)}>{sc}</button>)}
                </div>
                {fErr.section && <div className="field-err" role="alert">{fErr.section}</div>}
              </Field>
            )}
            <Field label="البريد الإلكتروني"><Input type="email" dir="ltr" maxLength={120} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />{mode === 'register' && fErr.email && <div className="field-err" role="alert">{fErr.email}</div>}</Field>
            {mode !== 'forgot' && <Field label={mode === 'reset' ? 'كلمة المرور الجديدة' : 'كلمة المرور'}><PasswordInput maxLength={128} autoComplete={mode === 'register' || mode === 'reset' ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} />{mode === 'register' && fErr.pw && <div className="field-err" role="alert">{fErr.pw}</div>}</Field>}
            {(mode === 'register' || mode === 'reset') && <Field label="تأكيد كلمة المرور"><PasswordInput maxLength={128} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />{fErr.pw2 && <div className="field-err" role="alert">{fErr.pw2}</div>}</Field>}
            {info && <Notice icon="ok">{info}</Notice>}
            {err && <div className="form-err" role="alert"><Icon name="warn" size={16} />{err}</div>}
            <Button variant="primary lg" icon={mode === 'login' ? 'login' : 'mail'} disabled={busy} type="submit">{mode === 'register' ? 'إرسال طلب التسجيل' : mode === 'forgot' ? 'إرسال الطلب للمسؤول' : mode === 'reset' ? 'حفظ كلمة المرور' : 'دخول'}</Button>
            {mode === 'forgot' && <button type="button" className="link-btn" onClick={doCheck}>تحقق من موافقة المسؤول</button>}
            {mode === 'login' && <button type="button" className="link-btn" onClick={() => go('forgot')}>نسيت كلمة المرور؟</button>}
            <button type="button" className="link-btn" onClick={() => go(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'معلم جديد؟ سجّل حساباً' : 'عندي حساب، تسجيل الدخول'}</button>
            {noAdmin && mode === 'login' && <Notice>لم يُنشأ حساب المسؤول بعد</Notice>}
          </form>
        )}
        <p className="muted tiny center">برنامج خاص للمعلمين المعتمدين</p>
      </div>
    </div>
  );
}
