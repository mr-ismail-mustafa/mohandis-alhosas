import React, { useCallback, useEffect, useState } from 'react';
import { auth } from '../lib/api.js';
import { toAr } from '../lib/constants.js';
import { Card, Button, Badge, Empty, Input, Notice } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';

const fmt = (t) => { try { return toAr(new Date(t).toLocaleString('ar-SA')); } catch { return t; } };

export default function TeachersScreen() {
  const { session, expired } = useSession();
  const token = session.token;
  const toast = useToast();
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
      if (!r.ok && r.error === 'unauthorized') { expired(); return null; }
      return r;
    } catch { setError('لوحة التحكم تحتاج اتصالاً بالإنترنت'); return null; }
  }, [token, expired]);

  const loadPending = useCallback(async () => { const r = await call({ action: 'pending' }); if (r?.ok) { setPending(r.users); setError(''); } else if (r) setError('تعذر الجلب'); }, [call]);
  const loadTeachers = useCallback(async () => { const r = await call({ action: 'teachers' }); if (r?.ok) { setTeachers(r.users); if (typeof r.allRevoked === 'boolean') setAllRevoked(r.allRevoked); setError(''); } else if (r) setError('تعذر الجلب'); }, [call]);
  const loadLogs = useCallback(async () => { const r = await call({ action: 'logs' }); if (r?.ok) setLogs(r.logs); else if (r) setError('تعذر الجلب'); }, [call]);

  useEffect(() => { loadPending(); loadTeachers(); }, [loadPending, loadTeachers]);
  useEffect(() => { if (tab === 'logs') loadLogs(); }, [tab, loadLogs]);

  const act = async (action, email, okMsg) => {
    const r = await call({ action, email });
    if (r?.ok) { toast(okMsg); loadPending(); loadTeachers(); } else if (r) toast('تعذر تنفيذ الإجراء', true);
  };
  const bulk = async (action, okMsg) => {
    const r = await call({ action });
    if (r?.ok) { toast(okMsg); setAllRevoked(action === 'revokeAll'); loadTeachers(); } else if (r) toast('تعذر تنفيذ الإجراء', true);
  };
  const reset = async () => {
    if (newPw.length < 8) return toast('كلمة المرور الجديدة ٨ خانات فأكثر', true);
    const r = await call({ action: 'resetPassword', email: pwFor, newPassword: newPw });
    if (r?.ok) { toast('تم تغيير كلمة المرور وأُنهيت جلساته'); setPwFor(null); setNewPw(''); }
    else if (r) toast(r.error === 'weak_password' ? 'كلمة المرور ضعيفة' : 'تعذر التغيير', true);
  };

  const tabs = [['pending', `طلبات التسجيل${pending?.length ? ' (' + toAr(pending.length) + ')' : ''}`], ['teachers', 'المعلمون'], ['logs', 'السجل']];
  return (
    <Card>
      <div className="tabs" role="tablist">
        {tabs.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      {error && <div className="form-err"><Icon name="warn" size={16} />{error}</div>}

      {tab === 'pending' && (pending && !pending.length
        ? <Empty icon="ok">لا توجد طلبات بانتظار الموافقة</Empty>
        : pending?.map((u) => (
          <div className="list-row" key={u.email}>
            <div className="ic-chip"><Icon name="user" size={19} /></div>
            <div className="grow"><b>{u.name}</b><div className="muted tiny" dir="ltr" style={{ textAlign: 'right' }}>{u.email}</div></div>
            <Button size="sm" variant="primary" icon="check" onClick={() => act('approve', u.email, 'تمت الموافقة')}>موافقة</Button>
            <Button size="sm" variant="danger" icon="close" onClick={() => act('reject', u.email, 'تم الرفض')}>رفض</Button>
          </div>
        )))}

      {tab === 'teachers' && (
        <>
          {allRevoked && <Notice icon="pause">الدخول موقوف للجميع حالياً</Notice>}
          {teachers && !teachers.length && <Empty icon="users">لا يوجد معلمون بعد</Empty>}
          {teachers?.map((u) => (
            <div key={u.email}>
              <div className="list-row">
                <div className="ic-chip"><Icon name="user" size={19} /></div>
                <div className="grow"><b>{u.name}</b> {u.status === 'revoked' && <Badge tone="danger" icon="pause">موقوف</Badge>} {u.status === 'rejected' && <Badge tone="danger" icon="close">مرفوض</Badge>} {u.status === 'pending' && <Badge icon="hourglass">بانتظار الموافقة</Badge>}<div className="muted tiny" dir="ltr" style={{ textAlign: 'right' }}>{u.email}</div></div>
                <Button size="sm" icon="key" aria-label="تغيير كلمة المرور" onClick={() => { setPwFor(pwFor === u.email ? null : u.email); setNewPw(''); }} />
                {(u.status === 'revoked' || u.status === 'rejected')
                  ? <Button size="sm" variant="primary" icon="play" onClick={() => act('activate', u.email, 'تم التفعيل')}>تفعيل</Button>
                  : u.status === 'pending' ? null
                  : <Button size="sm" icon="pause" onClick={() => act('revoke', u.email, 'أُوقف وأُنهيت جلساته')}>إيقاف</Button>}
              </div>
              {pwFor === u.email && (
                <div className="row" style={{ margin: '4px 0 10px' }}>
                  <Input dir="ltr" placeholder="كلمة مرور جديدة (٨+)" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="off" />
                  <Button variant="primary" onClick={reset}>حفظ</Button>
                </div>
              )}
            </div>
          ))}
          {teachers && <div style={{ marginTop: 16 }}><Button variant={allRevoked ? 'primary' : 'danger'} icon={allRevoked ? 'play' : 'pause'} onClick={() => bulk(allRevoked ? 'enableAll' : 'revokeAll', allRevoked ? 'أُعيد تفعيل الدخول' : 'أُوقف جميع المعلمين')}>{allRevoked ? 'إعادة تفعيل الجميع' : 'إيقاف جميع المعلمين'}</Button></div>}
        </>
      )}

      {tab === 'logs' && (logs === null ? <p className="muted">جارٍ التحميل…</p>
        : logs.length ? logs.map((l, i) => <div className="list-row" key={i}><div className="ic-chip"><Icon name="log" size={19} /></div><div className="grow"><b>{l.name}</b> <span className="muted">{l.note}</span><div className="muted tiny">{fmt(l.time)}</div></div></div>)
        : <Empty icon="log">السجل فارغ</Empty>)}
    </Card>
  );
}
