import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { auth } from '../lib/api.js';
import { toAr } from '../lib/constants.js';
import { groupTeachers, stageName, UNSPECIFIED, filterTeachers, scopeOptions, SCOPE_ALL } from '../lib/teachers.js';
import { Card, Button, Badge, Empty, Input, Notice, Modal, Select, PasswordInput } from '../ui/index.jsx';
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
  const [delFor, setDelFor] = useState(null);
  const [q, setQ] = useState('');
  const [scope, setScope] = useState(SCOPE_ALL);
  const [fold, setFold] = useState(() => new Set());
  const toggleFold = (k) => setFold((f) => { const n = new Set(f); if (n.has(k)) n.delete(k); else n.add(k); return n; });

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
  const del = async () => {
    const r = await call({ action: 'delete', email: delFor.email });
    if (r?.ok) { toast('حُذف حساب ' + delFor.name + ' نهائياً'); setDelFor(null); loadPending(); loadTeachers(); }
    else if (r) toast('تعذر الحذف', true);
  };
  const reset = async () => {
    if (newPw.length < 8) return toast('كلمة المرور الجديدة ٨ خانات فأكثر', true);
    const r = await call({ action: 'resetPassword', email: pwFor, newPassword: newPw });
    if (r?.ok) { toast('تم تغيير كلمة المرور وأُنهيت جلساته'); setPwFor(null); setNewPw(''); loadTeachers(); }
    else if (r) toast(r.error === 'weak_password' ? 'كلمة المرور ضعيفة' : 'تعذر التغيير', true);
  };

  const scopeOpts = useMemo(() => scopeOptions(teachers || []), [teachers]);
  const activeScope = scopeOpts.some((o) => o.value === scope) ? scope : SCOPE_ALL;
  const searching = !!(q.trim() || activeScope);
  const shown = useMemo(() => filterTeachers(teachers || [], { query: q, scope: activeScope }), [teachers, q, activeScope]);
  const isFolded = (k) => !searching && fold.has(k);
  const forgot = (teachers || []).filter((u) => u.resetRequested);
  const tabs = [['pending', `طلبات التسجيل${pending?.length ? ' (' + toAr(pending.length) + ')' : ''}`], ['teachers', 'المعلمون'], ['forgot', `نسيان كلمة المرور${forgot.length ? ' (' + toAr(forgot.length) + ')' : ''}`], ['logs', 'السجل']];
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
            <div className="grow"><b>{u.name}</b><div className="muted tiny" dir="ltr" style={{ textAlign: 'right' }}>{u.email}</div>
              <div className="chips" style={{ marginTop: 6, gap: 6 }}>
                <Badge icon="school">{u.school || UNSPECIFIED}</Badge>
                <Badge>{u.section || UNSPECIFIED}</Badge>
                <Badge>{u.stage ? stageName(u.stage) : UNSPECIFIED}</Badge>
              </div>
            </div>
            <Button size="sm" variant="primary" icon="check" onClick={() => act('approve', u.email, 'تمت الموافقة')}>موافقة</Button>
            <Button size="sm" variant="danger" icon="close" onClick={() => act('reject', u.email, 'تم الرفض')}>رفض</Button>
          </div>
        )))}

      {tab === 'forgot' && (teachers && !forgot.length
        ? <Empty icon="ok">لا توجد طلبات نسيان كلمة المرور</Empty>
        : forgot.map((u) => (
          <div key={u.email}>
            <div className="list-row">
              <div className="ic-chip"><Icon name="key" size={19} /></div>
              <div className="grow"><b>{u.name}</b><div className="muted tiny" dir="ltr" style={{ textAlign: 'right' }}>{u.email}</div></div>
              {u.resetApproved ? <Badge icon="hourglass">تمت الموافقة، بانتظار المعلم</Badge> : <Button size="sm" variant="primary" icon="check" onClick={() => act('approveReset', u.email, 'تمت الموافقة، المعلم سيختار كلمة مروره')}>موافقة: المعلم يختار كلمته</Button>}
              <Button size="sm" icon="key" onClick={() => { setPwFor(pwFor === u.email ? null : u.email); setNewPw(''); }}>أحدد له كلمة مرور</Button>
              <Button size="sm" variant="danger" icon="close" onClick={() => act('denyReset', u.email, 'رُفض الطلب')}>رفض</Button>
            </div>
            {pwFor === u.email && (
              <div className="row" style={{ margin: '4px 0 10px' }}>
                <div className="grow"><PasswordInput dir="ltr" placeholder="كلمة مرور جديدة (٨+)" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="off" /></div>
                <Button variant="primary" onClick={reset}>حفظ</Button>
              </div>
            )}
          </div>
        )))}

      {tab === 'teachers' && (
        <>
          {allRevoked && <Notice icon="pause">الدخول موقوف للجميع حالياً</Notice>}
          {teachers && !!teachers.length && (
            <div className="teacher-search" role="search">
              <Input type="search" aria-label="بحث عن معلم" placeholder="ابحث بالاسم أو البريد…" value={q} onChange={(e) => setQ(e.target.value)} />
              <Select aria-label="نطاق البحث" value={scopeOpts.some((o) => o.value === scope) ? scope : SCOPE_ALL} onChange={(e) => setScope(e.target.value)}>
                {scopeOpts.map((o) => <option key={o.value || 'all'} value={o.value}>{o.label + ' (' + toAr(o.count) + ')'}</option>)}
              </Select>
              {searching && <div className="muted tiny">{shown.length ? 'النتائج: ' + toAr(shown.length) + ' من ' + toAr(teachers.length) : ''} <button type="button" className="link-btn" onClick={() => { setQ(''); setScope(SCOPE_ALL); }}>مسح البحث</button></div>}
            </div>
          )}
          {teachers && !teachers.length && <Empty icon="users">لا يوجد معلمون بعد</Empty>}
          {teachers && !!teachers.length && searching && !shown.length && <Empty icon="users">لا توجد نتائج مطابقة</Empty>}
          {teachers && groupTeachers(shown).map((sc) => (
            <div key={sc.school}>
              <button type="button" className="list-row folder-row" aria-expanded={!isFolded(sc.school)} onClick={() => toggleFold(sc.school)}>
                <div className="ic-chip"><Icon name="school" size={19} /></div>
                <div className="grow"><b>{sc.school}</b></div>
                <Badge>{toAr(sc.count)} {sc.count === 1 ? 'معلم' : sc.count === 2 ? 'معلمان' : sc.count <= 10 ? 'معلمين' : 'معلماً'}</Badge>
                <Icon name="chevron" size={17} className={isFolded(sc.school) ? '' : 'flip'} />
              </button>
              {!isFolded(sc.school) && sc.sections.map((sec) => {
                const secKey = sc.school + '/' + sec.section;
                return (
                  <div key={secKey} className="nest">
                    <button type="button" className="list-row folder-row" aria-expanded={!isFolded(secKey)} onClick={() => toggleFold(secKey)}>
                      <div className="ic-chip"><Icon name="users" size={19} /></div>
                      <div className="grow"><b>قسم {sec.section}</b></div>
                      <Badge>{toAr(sec.count)}</Badge>
                      <Icon name="chevron" size={17} className={isFolded(secKey) ? '' : 'flip'} />
                    </button>
                    {!isFolded(secKey) && sec.stages.map((st) => {
                      const stKey = secKey + '/' + st.stage;
                      return (
                        <div key={stKey} className="nest">
                          <button type="button" className="list-row folder-row" aria-expanded={!isFolded(stKey)} onClick={() => toggleFold(stKey)}>
                            <div className="ic-chip"><Icon name="grad" size={19} /></div>
                            <div className="grow"><b>{stageName(st.stage)}</b></div>
                            <Badge>{toAr(st.count)}</Badge>
                            <Icon name="chevron" size={17} className={isFolded(stKey) ? '' : 'flip'} />
                          </button>
                          {!isFolded(stKey) && st.users.map((u) => (
                            <div key={u.email} className="nest">
                              <div className="list-row teacher-row">
                                <div className="ic-chip"><Icon name="user" size={19} /></div>
                                <div className="grow"><b>{u.name}</b> {u.status === 'revoked' && <Badge tone="danger" icon="pause">موقوف</Badge>} {u.status === 'rejected' && <Badge tone="danger" icon="close">مرفوض</Badge>} {u.status === 'pending' && <Badge icon="hourglass">بانتظار الموافقة</Badge>} {u.resetRequested && <Badge tone="danger" icon="key">طلب نسيان كلمة المرور</Badge>}<div className="muted tiny" dir="ltr" style={{ textAlign: 'right' }}>{u.email}</div></div>
                                <Button size="sm" icon="key" aria-label="تغيير كلمة المرور" onClick={() => { setPwFor(pwFor === u.email ? null : u.email); setNewPw(''); }} />
                                {(u.status === 'revoked' || u.status === 'rejected')
                                  ? <Button size="sm" variant="primary" icon="play" onClick={() => act('activate', u.email, 'تم التفعيل')}>تفعيل</Button>
                                  : u.status === 'pending' ? null
                                  : <Button size="sm" icon="pause" onClick={() => act('revoke', u.email, 'أُوقف وأُنهيت جلساته')}>إيقاف</Button>}
                                <Button size="sm" variant="danger" icon="trash" aria-label={'حذف نهائي: ' + u.name} onClick={() => setDelFor(u)}>حذف</Button>
                              </div>
                              {pwFor === u.email && (
                                <div className="row" style={{ margin: '4px 0 10px' }}>
                                  <div className="grow"><PasswordInput dir="ltr" placeholder="كلمة مرور جديدة (٨+)" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="off" /></div>
                                  <Button variant="primary" onClick={reset}>حفظ</Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
          {teachers && <div style={{ marginTop: 16 }}><Button variant={allRevoked ? 'primary' : 'danger'} icon={allRevoked ? 'play' : 'pause'} onClick={() => bulk(allRevoked ? 'enableAll' : 'revokeAll', allRevoked ? 'أُعيد تفعيل الدخول' : 'أُوقف جميع المعلمين')}>{allRevoked ? 'إعادة تفعيل الجميع' : 'إيقاف جميع المعلمين'}</Button></div>}
        </>
      )}

      <Modal open={!!delFor} onClose={() => setDelFor(null)} title="حذف نهائي لحساب معلم">
        {delFor && (
          <div className="stack">
            <Notice icon="warn">سيُحذف حساب <b>{delFor.name}</b> ({delFor.email}) نهائياً مع جميع جلساته، ولا يمكن التراجع عن هذا الإجراء.</Notice>
            <div className="row">
              <Button variant="danger" icon="trash" onClick={del}>حذف نهائي</Button>
              <Button onClick={() => setDelFor(null)}>إلغاء</Button>
            </div>
          </div>
        )}
      </Modal>
      {tab === 'logs' && (logs === null ? <p className="muted">جارٍ التحميل…</p>
        : logs.length ? logs.map((l, i) => <div className="list-row" key={i}><div className="ic-chip"><Icon name="log" size={19} /></div><div className="grow"><b>{l.name}</b> <span className="muted">{l.note}</span><div className="muted tiny">{fmt(l.time)}</div></div></div>)
        : <Empty icon="log">السجل فارغ</Empty>)}
    </Card>
  );
}
