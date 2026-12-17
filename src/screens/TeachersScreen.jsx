import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { auth } from '../lib/api.js';
import { toAr } from '../lib/constants.js';
import { groupTeachers, stageName, UNSPECIFIED, filterTeachers, filterOptions, FILTER_ALL } from '../lib/teachers.js';
import { Card, Button, Badge, Empty, Field, Input, Notice, Modal, Select, PasswordInput } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

export default function TeachersScreen() {
  const { lang } = useLang();
  const fmt = (t) => { try { return lang === 'en' ? new Date(t).toLocaleString('en-GB') : toAr(new Date(t).toLocaleString('ar-SA')); } catch { return t; } };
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
  const [school, setSchool] = useState(FILTER_ALL);
  const [stage, setStage] = useState(FILTER_ALL);
  const [section, setSection] = useState(FILTER_ALL);
  const [fold, setFold] = useState(() => new Set());
  const toggleFold = (k) => setFold((f) => { const n = new Set(f); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  const call = useCallback(async (body) => {
    try {
      const r = await auth({ ...body, token });
      if (!r.ok && r.error === 'unauthorized') { expired(); return null; }
      return r;
    } catch { setError(tr('لوحة التحكم تحتاج اتصالاً بالإنترنت')); return null; }
  }, [token, expired]);

  const loadPending = useCallback(async () => { const r = await call({ action: 'pending' }); if (r?.ok) { setPending(r.users); setError(''); } else if (r) setError(tr('تعذر الجلب')); }, [call]);
  const loadTeachers = useCallback(async () => { const r = await call({ action: 'teachers' }); if (r?.ok) { setTeachers(r.users); if (typeof r.allRevoked === 'boolean') setAllRevoked(r.allRevoked); setError(''); } else if (r) setError(tr('تعذر الجلب')); }, [call]);
  const loadLogs = useCallback(async () => { const r = await call({ action: 'logs' }); if (r?.ok) setLogs(r.logs); else if (r) setError(tr('تعذر الجلب')); }, [call]);

  useEffect(() => { loadPending(); loadTeachers(); }, [loadPending, loadTeachers]);
  useEffect(() => { if (tab === 'logs') loadLogs(); }, [tab, loadLogs]);

  const act = async (action, email, okMsg, extra) => {
    const r = await call({ action, email, ...(extra || {}) });
    if (r?.ok) { toast(okMsg); loadPending(); loadTeachers(); } else if (r) toast(tr('تعذر تنفيذ الإجراء'), true);
  };
  const bulk = async (action, okMsg) => {
    const r = await call({ action });
    if (r?.ok) { toast(okMsg); setAllRevoked(action === 'revokeAll'); loadTeachers(); } else if (r) toast(tr('تعذر تنفيذ الإجراء'), true);
  };
  const del = async () => {
    const r = await call({ action: 'delete', email: delFor.email });
    if (r?.ok) { toast(tr('حُذف حساب {name} نهائياً', { name: delFor.name })); setDelFor(null); loadPending(); loadTeachers(); }
    else if (r) toast(tr('تعذر الحذف'), true);
  };
  const reset = async () => {
    if (newPw.length < 8) return toast(tr('كلمة المرور الجديدة ٨ خانات فأكثر'), true);
    const r = await call({ action: 'resetPassword', email: pwFor, newPassword: newPw });
    if (r?.ok) { toast(tr('تم تغيير كلمة المرور وأُنهيت جلساته')); setPwFor(null); setNewPw(''); loadTeachers(); }
    else if (r) toast(r.error === 'weak_password' ? tr('كلمة المرور ضعيفة') : tr('تعذر التغيير'), true);
  };

  const filtering = !!(q.trim() || school || stage || section);
  const shown = useMemo(() => filterTeachers(teachers || [], { query: q, school, stage, section }), [teachers, q, school, stage, section]);
  const opts = useMemo(() => filterOptions(teachers || [], { query: q, school, stage, section }), [teachers, q, school, stage, section]);
  const clearFilters = () => { setQ(''); setSchool(FILTER_ALL); setStage(FILTER_ALL); setSection(FILTER_ALL); };
  const isFolded = (k) => !filtering && fold.has(k);
  const forgot = (teachers || []).filter((u) => u.resetRequested);
  const tabs = [['pending', tr('طلبات التسجيل') + (pending?.length ? ' (' + toAr(pending.length) + ')' : '')], ['teachers', tr('المعلمون')], ['forgot', tr('نسيان كلمة المرور') + (forgot.length ? ' (' + toAr(forgot.length) + ')' : '')], ['logs', tr('السجل')]];
  return (
    <Card>
      <div className="tabs" role="tablist">
        {tabs.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      {error && <div className="form-err"><Icon name="warn" size={16} />{error}</div>}

      {tab === 'pending' && (pending && !pending.length
        ? <Empty icon="ok">{tr('لا توجد طلبات بانتظار الموافقة')}</Empty>
        : pending?.map((u) => (
          <div className="list-row teacher-row" key={u.email}>
            <div className="ic-chip"><Icon name="user" size={19} /></div>
            <div className="grow t-main"><b>{u.name}</b><div className="muted tiny t-email" dir="ltr">{u.email}</div>
              <div className="chips" style={{ marginTop: 6, gap: 6 }}>
                <Badge icon="school">{tr(u.school || UNSPECIFIED)}</Badge>
                <Badge>{tr(u.section || UNSPECIFIED)}</Badge>
                <Badge>{tr(u.stage ? stageName(u.stage) : UNSPECIFIED)}</Badge>
              </div>
            </div>
            <Button size="sm" variant="primary" icon="check" onClick={() => act('approve', u.email, tr('تمت الموافقة'))}>{tr('موافقة')}</Button>
            <Button size="sm" variant="danger" icon="close" onClick={() => act('reject', u.email, tr('تم الرفض'))}>{tr('رفض')}</Button>
          </div>
        )))}

      {tab === 'forgot' && (teachers && !forgot.length
        ? <Empty icon="ok">{tr('لا توجد طلبات نسيان كلمة المرور')}</Empty>
        : forgot.map((u) => (
          <div key={u.email}>
            <div className="list-row teacher-row">
              <div className="ic-chip"><Icon name="key" size={19} /></div>
              <div className="grow t-main"><b>{u.name}</b><div className="muted tiny t-email" dir="ltr">{u.email}</div></div>
              {u.resetApproved ? <Badge icon="hourglass">{tr('تمت الموافقة، بانتظار المعلم')}</Badge> : <Button size="sm" variant="primary" icon="check" onClick={() => act('approveReset', u.email, tr('تمت الموافقة، المعلم سيختار كلمة مروره'))}>{tr('موافقة: المعلم يختار كلمته')}</Button>}
              <Button size="sm" icon="key" onClick={() => { setPwFor(pwFor === u.email ? null : u.email); setNewPw(''); }}>{tr('أحدد له كلمة مرور')}</Button>
              <Button size="sm" variant="danger" icon="close" onClick={() => act('denyReset', u.email, tr('رُفض الطلب'))}>{tr('رفض')}</Button>
            </div>
            {pwFor === u.email && (
              <div className="row" style={{ margin: '4px 0 10px' }}>
                <div className="grow"><PasswordInput dir="ltr" placeholder={tr('كلمة مرور جديدة (٨+)')} value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="off" /></div>
                <Button variant="primary" onClick={reset}>{tr('حفظ')}</Button>
              </div>
            )}
          </div>
        )))}

      {tab === 'teachers' && (
        <>
          {allRevoked && <Notice icon="pause">{tr('الدخول موقوف للجميع حالياً')}</Notice>}
          {teachers && !!teachers.length && (
            <div className="teacher-search" role="search" aria-label={tr('فلترة المعلمين')}>
              <Field className="tf-search" label={tr('بحث')}>
                <Input type="search" aria-label={tr('بحث عن معلم')} placeholder={tr('ابحث بالاسم أو البريد…')} value={q} onChange={(e) => setQ(e.target.value)} />
              </Field>
              <Field className="tf-school" label={tr('المدرسة')}>
                <Select aria-label={tr('المدرسة')} value={school} onChange={(e) => setSchool(e.target.value)}>
                  <option value={FILTER_ALL}>{tr('كل المدارس') + ' (' + toAr(opts.all.school) + ')'}</option>
                  {opts.school.map((o) => <option key={o.value} value={o.value}>{tr(o.label) + ' (' + toAr(o.count) + ')'}</option>)}
                </Select>
              </Field>
              <Field label={tr('المرحلة')}>
                <Select aria-label={tr('المرحلة')} value={stage} onChange={(e) => setStage(e.target.value)}>
                  <option value={FILTER_ALL}>{tr('كل المراحل') + ' (' + toAr(opts.all.stage) + ')'}</option>
                  {opts.stage.map((o) => <option key={o.value} value={o.value}>{tr(o.label) + ' (' + toAr(o.count) + ')'}</option>)}
                </Select>
              </Field>
              <Field label={tr('القسم')}>
                <Select aria-label={tr('القسم')} value={section} onChange={(e) => setSection(e.target.value)}>
                  <option value={FILTER_ALL}>{tr('بنين وبنات') + ' (' + toAr(opts.all.section) + ')'}</option>
                  {opts.section.map((o) => <option key={o.value} value={o.value}>{tr(o.label) + ' (' + toAr(o.count) + ')'}</option>)}
                </Select>
              </Field>
              {filtering && (
                <div className="tf-note muted tiny">
                  <span>{tr('النتائج: {n} من {total}', { n: toAr(shown.length), total: toAr(teachers.length) })}</span>
                  <button type="button" className="link-btn" onClick={clearFilters}>{tr('مسح الفلاتر')}</button>
                </div>
              )}
            </div>
          )}
          {teachers && !teachers.length && <Empty icon="users">{tr('لا يوجد معلمون بعد')}</Empty>}
          {teachers && !!teachers.length && filtering && !shown.length && <Empty icon="users">{tr('لا توجد نتائج مطابقة')}</Empty>}
          {teachers && groupTeachers(shown).map((sc) => (
            <div key={sc.school}>
              <button type="button" className="list-row folder-row" aria-expanded={!isFolded(sc.school)} onClick={() => toggleFold(sc.school)}>
                <div className="ic-chip"><Icon name="school" size={19} /></div>
                <div className="grow"><b>{tr(sc.school)}</b></div>
                <Badge>{toAr(sc.count)} {sc.count === 1 ? tr('معلم') : sc.count === 2 ? tr('معلمان') : sc.count <= 10 ? tr('معلمين') : tr('معلماً')}</Badge>
                <Icon name="chevron" size={17} className={isFolded(sc.school) ? '' : 'flip'} />
              </button>
              {!isFolded(sc.school) && sc.sections.map((sec) => {
                const secKey = sc.school + '/' + sec.section;
                return (
                  <div key={secKey} className="nest">
                    <button type="button" className="list-row folder-row" aria-expanded={!isFolded(secKey)} onClick={() => toggleFold(secKey)}>
                      <div className="ic-chip"><Icon name="users" size={19} /></div>
                      <div className="grow"><b>{tr('قسم {name}', { name: tr(sec.section) })}</b></div>
                      <Badge>{toAr(sec.count)}</Badge>
                      <Icon name="chevron" size={17} className={isFolded(secKey) ? '' : 'flip'} />
                    </button>
                    {!isFolded(secKey) && sec.stages.map((st) => {
                      const stKey = secKey + '/' + st.stage;
                      return (
                        <div key={stKey} className="nest">
                          <button type="button" className="list-row folder-row" aria-expanded={!isFolded(stKey)} onClick={() => toggleFold(stKey)}>
                            <div className="ic-chip"><Icon name="grad" size={19} /></div>
                            <div className="grow"><b>{tr(stageName(st.stage))}</b></div>
                            <Badge>{toAr(st.count)}</Badge>
                            <Icon name="chevron" size={17} className={isFolded(stKey) ? '' : 'flip'} />
                          </button>
                          {!isFolded(stKey) && st.users.map((u) => (
                            <div key={u.email} className="nest">
                              <div className="list-row teacher-row">
                                <div className="ic-chip"><Icon name="user" size={19} /></div>
                                <div className="grow t-main"><b>{u.name}</b> {u.status === 'revoked' && <Badge tone="danger" icon="pause">{tr('موقوف')}</Badge>} {u.status === 'rejected' && <Badge tone="danger" icon="close">{tr('مرفوض')}</Badge>} {u.status === 'pending' && <Badge icon="hourglass">{tr('بانتظار الموافقة')}</Badge>} {u.resetRequested && <Badge tone="danger" icon="key">{tr('طلب نسيان كلمة المرور')}</Badge>}<div className="muted tiny t-email" dir="ltr">{u.email}</div></div>
                                <Button size="sm" icon="key" className="btn-icon" aria-label={tr('تغيير كلمة المرور')} onClick={() => { setPwFor(pwFor === u.email ? null : u.email); setNewPw(''); }} />
                                {u.status === 'active' && (u.canDownload
                                  ? <Button size="sm" variant="primary" icon="download" onClick={() => act('setDownload', u.email, tr('مُنع تنزيل الشرح'), { allow: false })}>{tr('منع التنزيل')}</Button>
                                  : <Button size="sm" icon="download" onClick={() => act('setDownload', u.email, tr('سُمح بتنزيل الشرح'), { allow: true })}>{tr('السماح بالتنزيل')}</Button>)}
                                {(u.status === 'revoked' || u.status === 'rejected')
                                  ? <Button size="sm" variant="primary" icon="play" onClick={() => act('activate', u.email, tr('تم التفعيل'))}>{tr('تفعيل')}</Button>
                                  : u.status === 'pending' ? null
                                  : <Button size="sm" icon="pause" onClick={() => act('revoke', u.email, tr('أُوقف وأُنهيت جلساته'))}>{tr('إيقاف')}</Button>}
                                <Button size="sm" variant="danger" icon="trash" aria-label={tr('حذف نهائي: {name}', { name: u.name })} onClick={() => setDelFor(u)}>{tr('حذف')}</Button>
                              </div>
                              {pwFor === u.email && (
                                <div className="row" style={{ margin: '4px 0 10px' }}>
                                  <div className="grow"><PasswordInput dir="ltr" placeholder={tr('كلمة مرور جديدة (٨+)')} value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="off" /></div>
                                  <Button variant="primary" onClick={reset}>{tr('حفظ')}</Button>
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
          {teachers && <div style={{ marginTop: 16 }}><Button variant={allRevoked ? 'primary' : 'danger'} icon={allRevoked ? 'play' : 'pause'} onClick={() => bulk(allRevoked ? 'enableAll' : 'revokeAll', allRevoked ? tr('أُعيد تفعيل الدخول') : tr('أُوقف جميع المعلمين'))}>{allRevoked ? tr('إعادة تفعيل الجميع') : tr('إيقاف جميع المعلمين')}</Button></div>}
        </>
      )}

      <Modal open={!!delFor} onClose={() => setDelFor(null)} title={tr('حذف نهائي لحساب معلم')}>
        {delFor && (
          <div className="stack">
            <Notice icon="warn">{tr('سيُحذف حساب')} <b>{delFor.name}</b> ({delFor.email}) {tr('نهائياً مع جميع جلساته، ولا يمكن التراجع عن هذا الإجراء.')}</Notice>
            <div className="row">
              <Button variant="danger" icon="trash" onClick={del}>{tr('حذف نهائي')}</Button>
              <Button onClick={() => setDelFor(null)}>{tr('إلغاء')}</Button>
            </div>
          </div>
        )}
      </Modal>
      {tab === 'logs' && (logs === null ? <p className="muted">{tr('جارٍ التحميل…')}</p>
        : logs.length ? logs.map((l, i) => <div className="list-row" key={i}><div className="ic-chip"><Icon name="log" size={19} /></div><div className="grow"><b>{l.name}</b> <span className="muted">{l.note}</span><div className="muted tiny">{fmt(l.time)}</div></div></div>)
        : <Empty icon="log">{tr('السجل فارغ')}</Empty>)}
    </Card>
  );
}
