import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { toAr } from '../constants.js';

export default function Admin({ open, onClose, master, toast }) {
  const [teachers, setTeachers] = useState(null);
  const [allRevoked, setAllRevoked] = useState(false);
  const [logs, setLogs] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const r = await api({ action: 'list', master });
      if (!r.ok) return setError('تعذر الجلب — تحقق من رمز المسؤول');
      setTeachers(r.teachers); setAllRevoked(!!r.allRevoked);
    } catch { setError('لوحة التحكم تحتاج اتصالاً بالإنترنت'); }
  }, [master]);
  useEffect(() => { if (open) { refresh(); setLogs(null); } }, [open, refresh]);

  const toggle = async (t) => { await api({ action: t.status === 'revoked' ? 'activate' : 'revoke', master, code: t.code }); refresh(); };
  const add = async () => {
    if (!name.trim() || code.trim().length < 4) return toast('اكتب الاسم ورمزاً من ٤ خانات فأكثر', true);
    try {
      const r = await api({ action: 'add', master, name: name.trim(), code: code.trim() });
      toast(r.ok ? 'أُضيف ✓ أرسل له رمزه: ' + code.trim() : 'تعذر: ' + (r.error === 'code_exists' ? 'الرمز مستخدم لشخص آخر' : r.error), !r.ok);
      if (r.ok) { setName(''); setCode(''); refresh(); }
    } catch { toast('لا يوجد اتصال', true); }
  };
  const toggleAll = async () => {
    try {
      const r = await api({ action: allRevoked ? 'enableAll' : 'revokeAll', master });
      toast(r.ok ? (allRevoked ? 'أُعيد تفعيل الدخول ✅' : 'أُوقفت جميع الرموز ⛔') : 'تعذر', !r.ok);
      if (r.ok) refresh();
    } catch { toast('لا يوجد اتصال', true); }
  };
  const loadLogs = async () => {
    setLogs('loading');
    try { const r = await api({ action: 'logs', master }); setLogs(r.ok ? r.logs : 'err'); } catch { setLogs('err'); }
  };
  const fmt = (t) => { try { return new Date(t).toLocaleString('ar-SA'); } catch { return t; } };

  return (
    <div className={'modal' + (open ? ' show' : '')}>
      <div className="mbox">
        <h3>👑 لوحة تحكم المعلمين</h3>
        <div className="hint">كل معلم برمز خاص، تعرف من دخل ومتى، وتوقف أي رمز أو الجميع متى شئت.</div>
        {error && <div className="hint" style={{ color: 'var(--red)' }}>{error}</div>}
        {teachers && <div className="hint">{allRevoked ? '⛔ الدخول موقوف للجميع حالياً. ' : ''}عدد المعلمين: {toAr(teachers.length)}</div>}
        <label>إضافة معلم — الاسم</label>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: أ. سارة" />
        <label>الرمز الشخصي للمعلم</label>
        <div className="keyrow">
          <input type="text" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="٤ خانات فأكثر" autoComplete="off" />
          <button className="smallbtn" onClick={() => setCode(String(Math.floor(1000 + 9000 * Math.random())))}>🎲 توليد</button>
        </div>
        <div className="mrow" style={{ justifyContent: 'flex-start' }}><button className="tbtn" onClick={add}>➕ إضافة المعلم</button></div>
        <div>
          {teachers && !teachers.length && <div className="hint">لا يوجد معلمون بعد — أضف أول معلم بالأعلى.</div>}
          {teachers && teachers.map((t) => (
            <div className="trow" key={t.code}>
              <span><b>{t.name}</b> <span dir="ltr">{t.code}</span>{t.status === 'revoked' && <span style={{ color: 'var(--red)' }}> (موقوف)</span>}</span>
              <button className={'smallbtn' + (t.status === 'revoked' ? ' on' : '')} onClick={() => toggle(t)}>{t.status === 'revoked' ? '▶️ تفعيل' : '⏸ إيقاف'}</button>
            </div>
          ))}
        </div>
        <div className="mrow" style={{ justifyContent: 'flex-start' }}>
          <button className="tbtn" onClick={loadLogs}>📋 سجل الدخول</button>
          <button className="tbtn" onClick={toggleAll}>{allRevoked ? '✅ إعادة تفعيل الدخول للجميع' : '⛔ إيقاف جميع الرموز'}</button>
        </div>
        {logs === 'loading' && <div className="hint">جارٍ التحميل…</div>}
        {logs === 'err' && <div className="hint">تعذر الجلب</div>}
        {Array.isArray(logs) && (logs.length ? logs.map((l, i) => <div className="lrow" key={i}>{fmt(l.time)} — <b>{l.name}</b> — {l.note}</div>) : <div className="hint">السجل فارغ</div>)}
        <div className="mrow"><button className="tbtn" onClick={onClose}>إغلاق</button></div>
      </div>
    </div>
  );
}
