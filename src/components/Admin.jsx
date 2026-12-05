import React, { useCallback, useEffect, useState } from 'react';
import { auth } from '../api.js';
import { toAr } from '../constants.js';

const fmt = (t) => { try { return toAr(new Date(t).toLocaleString('ar-SA')); } catch { return t; } };

export default function Admin({ open, onClose, token, toast, onUnauthorized }) {
  const [tab, setTab] = useState('pending');
  const [pending, setPending] = useState(null);
  const [teachers, setTeachers] = useState(null);
  const [logs, setLogs] = useState(null);
  const [allRevoked, setAllRevoked] = useState(false);
  const [pwFor, setPwFor] = useState(null);
  const [newPw, setNewPw] = useState('');
  const [error, setError] = useState('');

  const call = useCallback(async (body) => {
    try {
      const r = await auth({ ...body, token });
      if (!r.ok && r.error === 'unauthorized') { onUnauthorized(); return null; }
      return r;
    } catch { setError('لوحة التحكم تحتاج اتصالاً بالإنترنت'); return null; }
  }, [token, onUnauthorized]);

  const loadPending = useCallback(async () => { const r = await call({ action: 'pending' }); if (r?.ok) { setPending(r.users); setError(''); } else if (r) setError('تعذر الجلب'); }, [call]);
  const loadTeachers = useCallback(async () => { const r = await call({ action: 'teachers' }); if (r?.ok) { setTeachers(r.users); if (typeof r.allRevoked === 'boolean') setAllRevoked(r.allRevoked); setError(''); } else if (r) setError('تعذر الجلب'); }, [call]);
  const loadLogs = useCallback(async () => { const r = await call({ action: 'logs' }); if (r?.ok) setLogs(r.logs); else if (r) setError('تعذر الجلب'); }, [call]);

  useEffect(() => { if (!open) return; loadPending(); loadTeachers(); setLogs(null); setPwFor(null); }, [open, loadPending, loadTeachers]);
  useEffect(() => { if (open && tab === 'logs') loadLogs(); }, [open, tab, loadLogs]);

  const act = async (action, email, okMsg) => {
    const r = await call({ action, email });
    if (r?.ok) { toast(okMsg); loadPending(); loadTeachers(); } else if (r) toast('تعذر: ' + (r.error || 'خطأ'), true);
  };
  const bulk = async (action, okMsg) => {
    const r = await call({ action });
    if (r?.ok) { toast(okMsg); if (action === 'revokeAll') setAllRevoked(true); if (action === 'enableAll') setAllRevoked(false); loadTeachers(); } else if (r) toast('تعذر', true);
  };
  const reset = async () => {
    if (newPw.length < 8) return toast('كلمة المرور الجديدة ٨ خانات فأكثر', true);
    const r = await call({ action: 'resetPassword', email: pwFor, newPassword: newPw });
    if (r?.ok) { toast('تم تغيير كلمة المرور وأُنهيت جلساته ✓'); setPwFor(null); setNewPw(''); }
    else if (r) toast(r.error === 'weak_password' ? 'كلمة المرور ضعيفة' : 'تعذر التغيير', true);
  };

  const Tab = ({ id, children }) => <button className={'tbtn' + (tab === id ? ' tabon' : '')} onClick={() => setTab(id)}>{children}</button>;

  return (
    <div className={'modal' + (open ? ' show' : '')}>
      <div className="mbox">
        <h3>👑 لوحة تحكم المعلمين</h3>
        <div className="mrow" style={{ marginTop: 6 }}>
          <Tab id="pending">طلبات التسجيل{pending && pending.length ? ` (${toAr(pending.length)})` : ''}</Tab>
          <Tab id="teachers">المعلمون</Tab>
          <Tab id="logs">السجل</Tab>
        </div>
        {error && <div className="hint" style={{ color: 'var(--red)' }}>{error}</div>}

        {tab === 'pending' && (
          <div>
            {pending && !pending.length && <div className="hint">لا توجد طلبات بانتظار الموافقة.</div>}
            {pending && pending.map((u) => (
              <div className="trow" key={u.email}>
                <span><b>{u.name}</b><br /><span dir="ltr" style={{ color: 'var(--muted)', fontSize: 12.5 }}>{u.email}</span></span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <button className="smallbtn" onClick={() => act('approve', u.email, 'تمت الموافقة ✓')}>✅ موافقة</button>
                  <button className="smallbtn on" onClick={() => act('reject', u.email, 'تم الرفض')}>✖ رفض</button>
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'teachers' && (
          <div>
            <div className="hint">{allRevoked ? '⛔ الدخول موقوف للجميع حالياً. ' : ''}{teachers ? 'عدد المعلمين: ' + toAr(teachers.length) : ''}</div>
            {teachers && !teachers.length && <div className="hint">لا يوجد معلمون بعد.</div>}
            {teachers && teachers.map((u) => (
              <div key={u.email}>
                <div className="trow">
                  <span><b>{u.name}</b>{u.status === 'revoked' && <span style={{ color: 'var(--red)' }}> (موقوف)</span>}<br /><span dir="ltr" style={{ color: 'var(--muted)', fontSize: 12.5 }}>{u.email}</span></span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <button className="smallbtn" onClick={() => { setPwFor(pwFor === u.email ? null : u.email); setNewPw(''); }}>🔑</button>
                    <button className={'smallbtn' + (u.status === 'revoked' ? ' on' : '')} onClick={() => act(u.status === 'revoked' ? 'activate' : 'revoke', u.email, u.status === 'revoked' ? 'تم التفعيل ✓' : 'أُوقف وأُنهيت جلساته ⏸')}>{u.status === 'revoked' ? '▶️ تفعيل' : '⏸ إيقاف'}</button>
                  </span>
                </div>
                {pwFor === u.email && (
                  <div className="keyrow" style={{ margin: '4px 0 8px' }}>
                    <input type="text" dir="ltr" placeholder="كلمة مرور جديدة (٨+)" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="off" />
                    <button className="smallbtn" onClick={reset}>حفظ</button>
                  </div>
                )}
              </div>
            ))}
            <div className="mrow" style={{ justifyContent: 'flex-start' }}>
              <button className="tbtn" onClick={() => bulk(allRevoked ? 'enableAll' : 'revokeAll', allRevoked ? 'أُعيد تفعيل الدخول ✅' : 'أُوقف جميع المعلمين ⛔')}>{allRevoked ? '✅ إعادة تفعيل الجميع' : '⛔ إيقاف جميع المعلمين'}</button>
            </div>
          </div>
        )}

        {tab === 'logs' && (
          <div>
            {logs === null && <div className="hint">جارٍ التحميل…</div>}
            {Array.isArray(logs) && (logs.length ? logs.map((l, i) => <div className="lrow" key={i}>{fmt(l.time)} — <b>{l.name}</b> — {l.note}</div>) : <div className="hint">السجل فارغ</div>)}
          </div>
        )}
        <div className="mrow"><button className="tbtn" onClick={onClose}>إغلاق</button></div>
      </div>
    </div>
  );
}
