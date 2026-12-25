import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { reports as fetchReports } from '../lib/api.js';
import { Card, Button, Badge, Empty, Field, Input, Select, Notice, Spinner } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import {
  PRESETS, TYPE_LABELS, TYPE_ICONS, ACTION_KEYS, STATUS_LABELS, presetRange, rangeQuery, shortDay, fmtTime, fmtNum,
  maxOf, pct, teacherRows, filterRows, sortRows, csvOf, csvName, saveTextFile,
} from '../lib/reports.js';

const STATUS_LABEL = STATUS_LABELS;
const STATUS_TONE = { revoked: 'danger', rejected: 'danger', pending: 'warn' };

function Kpi({ icon, label, value, hint }) {
  return (
    <div className="rep-kpi">
      <span className="rep-kpi-ic"><Icon name={icon} size={20} /></span>
      <div className="grow">
        <div className="rep-kpi-val">{value}</div>
        <div className="rep-kpi-label">{label}</div>
        {hint && <div className="muted tiny">{hint}</div>}
      </div>
    </div>
  );
}

/* مخطط الأيام: عمود لكل يوم، عمودان جوّاه (دخول + أفعال) بارتفاع نسبي.
   بلا مكتبات رسوم: divs بارتفاع نسبة مئوية، فيتحجّم على أي شاشة. */
function DayChart({ days, label }) {
  const list = days || [];
  const max = maxOf(list, (d) => Math.max(d.logins || 0, d.actions || 0, d.logouts || 0));
  const step = Math.max(1, Math.ceil(list.length / 10));
  return (
    <div className="rep-chart" role="img" aria-label={label}>
      {list.map((d, i) => (
        <div className="rep-col" key={d.day} title={`${shortDay(d.day)} · ${tr('دخول')} ${fmtNum(d.logins)} · ${tr('خروج')} ${fmtNum(d.logouts)} · ${tr('أفعال')} ${fmtNum(d.actions)}`}>
          <div className="rep-col-bars">
            <span className="rep-bar in" style={{ height: Math.max(2, pct(d.logins, max)) + '%' }} />
            <span className="rep-bar act" style={{ height: Math.max(2, pct(d.actions, max)) + '%' }} />
          </div>
          <span className="rep-day">{i % step === 0 ? shortDay(d.day) : ''}</span>
        </div>
      ))}
    </div>
  );
}

function Bars({ items }) {
  const max = maxOf(items, (i) => i.count);
  if (!items || !items.length) return <p className="muted tiny">{tr('لا أفعال في الفترة')}</p>;
  return (
    <div className="rep-bars">
      {items.map((i) => (
        <div className="rep-bar-row" key={i.key}>
          <span className="rep-bar-label">{i.icon && <Icon name={i.icon} size={15} />}{i.label}</span>
          <span className="rep-track"><span className="rep-fill" style={{ width: Math.max(1, pct(i.count, max)) + '%' }} /></span>
          <span className="rep-bar-val">{fmtNum(i.count)}</span>
        </div>
      ))}
    </div>
  );
}

export default function ReportsScreen() {
  const { lang } = useLang();
  const { session, expired } = useSession();
  const toast = useToast();
  const token = session?.token;
  const [preset, setPreset] = useState('30');
  const [range, setRange] = useState(() => presetRange('30'));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [sortKey, setSortKey] = useState('total');
  const [sortDir, setSortDir] = useState('desc');
  const [who, setWho] = useState('');
  const [whoData, setWhoData] = useState(null);

  const load = useCallback(async (r) => {
    setLoading(true);
    try {
      const res = await fetchReports({ token, ...rangeQuery(r) });
      if (!res || !res.ok) {
        if (res && res.error === 'unauthorized') { expired(); return; }
        setError(tr('تعذر جلب التقرير'));
        return;
      }
      setError('');
      setReport(res);
    } catch {
      setError(tr('التقارير تحتاج اتصالاً بالإنترنت'));
    } finally {
      setLoading(false);
    }
  }, [token, expired]);

  useEffect(() => { load(range); }, [load, range]);

  useEffect(() => {
    let live = true;
    if (!who) { setWhoData(null); return () => { live = false; }; }
    (async () => {
      try {
        const res = await fetchReports({ token, teacher: who, ...rangeQuery(range) });
        if (live && res && res.ok) setWhoData(res);
      } catch { /* المخطط الثانوي لا يوقف الشاشة */ }
    })();
    return () => { live = false; };
  }, [who, range, token]);

  const applyPreset = (id) => { setPreset(id); setRange(presetRange(id)); };
  const setFrom = (v) => { setPreset(''); setRange((r) => ({ from: v || r.from, to: r.to, all: false })); };
  const setTo = (v) => { setPreset(''); setRange((r) => ({ from: r.from, to: v || r.to, all: false })); };

  const rows = useMemo(() => teacherRows(report), [report]);
  const shown = useMemo(() => sortRows(filterRows(rows, q), sortKey, sortDir), [rows, q, sortKey, sortDir]);
  const withActivity = useMemo(() => rows.filter((r) => r.total > 0), [rows]);

  const sortBy = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir(key === 'name' || key === 'school' || key === 'status' ? 'asc' : 'desc'); }
  };

  const exportCsv = () => {
    if (!report) return;
    const labels = {};
    for (const k of Object.keys(TYPE_LABELS)) labels[k] = tr(TYPE_LABELS[k]);
    labels.name = tr('الاسم'); labels.email = tr('البريد'); labels.school = tr('المدرسة');
    labels.stage = tr('المرحلة'); labels.section = tr('القسم'); labels.status = tr('الحالة');
    labels.logins = tr('الدخولات'); labels.logouts = tr('الخروج'); labels.actions = tr('الأفعال');
    labels.lastLogin = tr('آخر دخول'); labels.lastAction = tr('آخر فعل');
    labels.summary = tr('الإجمالي'); labels.teachers = tr('المعلمون'); labels.loggedIn = tr('دخلوا في الفترة');
    for (const s of Object.keys(STATUS_LABEL)) labels['status_' + s] = tr(STATUS_LABEL[s]);
    saveTextFile(csvOf(report, labels), csvName(report), 'text/csv');
    toast(tr('تم تنزيل التقرير CSV'));
  };

  const tot = (report && report.totals) || {};
  const days = (report && report.byDay) || [];
  const types = useMemo(() => ((report && report.byType) || [])
    .filter((t) => t.count > 0 && ACTION_KEYS.includes(t.type))
    .sort((a, b) => b.count - a.count)
    .map((t) => ({ key: t.type, label: tr(TYPE_LABELS[t.type] || t.type), icon: TYPE_ICONS[t.type], count: t.count })), [report]);
  const top = useMemo(() => ((report && report.top) || []).map((t) => ({ key: t.email, label: t.name || t.email, count: (t.logins || 0) + (t.actions || 0) })), [report]);
  const started = report && report.firstEventAt ? fmtTime(report.firstEventAt) : '';
  const empty = report && !loading && (tot.events || 0) === 0;

  return (
    <Card>
      <div className="rep-toolbar no-print">
        <div className="chips">
          {PRESETS.map((p) => (
            <Button key={p.id} size="sm" variant={preset === p.id ? 'primary' : undefined} onClick={() => applyPreset(p.id)}>{tr(p.label)}</Button>
          ))}
        </div>
        <div className="rep-dates">
          <Field label={tr('من تاريخ')}><Input type="date" value={range.from || ''} onChange={(e) => setFrom(e.target.value)} aria-label={tr('من تاريخ')} /></Field>
          <Field label={tr('إلى تاريخ')}><Input type="date" value={range.to || ''} onChange={(e) => setTo(e.target.value)} aria-label={tr('إلى تاريخ')} /></Field>
          <Button icon="refresh" onClick={() => load(range)}>{tr('تحديث')}</Button>
          <Button icon="download" onClick={exportCsv} disabled={!report}>{tr('تصدير CSV')}</Button>
          <Button icon="print" onClick={() => window.print()} disabled={!report}>{tr('طباعة / PDF')}</Button>
        </div>
      </div>

      {error && <div className="form-err"><Icon name="warn" size={16} />{error}</div>}
      {loading && !report && <p className="muted"><Spinner /> {tr('جارٍ التحميل…')}</p>}

      {report && (
        <>
          <div className="rep-head">
            <div>
              <h3>{tr('تقرير المعلمين')}</h3>
              <p className="muted tiny">
                {report.range.all ? tr('كل الأيام') : tr('من {from} إلى {to}', { from: shortDay(report.range.from), to: shortDay(report.range.to) })}
                {' · '}{tr('آخر تحديث {time}', { time: fmtTime(report.generatedAt) })}
              </p>
            </div>
            <div className="muted tiny rep-started">
              {started ? tr('التسجيل بدأ في {time}، وما قبله لا يظهر هنا', { time: started }) : tr('لسه مفيش أحداث مسجّلة')}
            </div>
          </div>

          {report.truncated && <Notice icon="warn">{tr('الفترة فيها أحداث أكتر من الحد، فالأرقام لأحدث الأحداث فقط. ضيّق الفترة.')}</Notice>}

          <div className="rep-kpis">
            <Kpi icon="users" label={tr('إجمالي المعلمين')} value={fmtNum(tot.teachers)} hint={tr('نشط {n}', { n: fmtNum(tot.active) })} />
            <Kpi icon="login" label={tr('دخلوا في الفترة')} value={fmtNum(tot.loggedIn)} hint={tr('من {n} معلم', { n: fmtNum(tot.teachers) })} />
            <Kpi icon="activity" label={tr('إجمالي الدخولات')} value={fmtNum(tot.logins)} hint={tr('متوسط {n} لكل معلم', { n: fmtNum(tot.avgLogins) })} />
            <Kpi icon="logout" label={tr('مرات الخروج')} value={fmtNum(tot.logouts)} />
            <Kpi icon="sparkles" label={tr('الأفعال')} value={fmtNum(tot.actions)} hint={tr('دخول + خروج + أفعال: {n}', { n: fmtNum(tot.events) })} />
          </div>

          {empty ? (
            <Empty icon="chart">{tr('مفيش أحداث في الفترة دي. جرّب فترة أوسع أو «الكل».')}</Empty>
          ) : (
            <>
              <div className="rep-chart-card">
                <div className="rep-card-head">
                  <b>{tr('الدخولات والأفعال كل يوم')}</b>
                  <span className="rep-legend">
                    <span className="rep-key in" />{tr('دخول')}
                    <span className="rep-key act" />{tr('أفعال')}
                  </span>
                </div>
                <DayChart days={days} label={tr('الدخولات والأفعال كل يوم')} />
              </div>

              <div className="grid-2 rep-two">
                <div className="rep-chart-card">
                  <div className="rep-card-head"><b>{tr('توزيع الأفعال')}</b></div>
                  <Bars items={types} />
                </div>
                <div className="rep-chart-card">
                  <div className="rep-card-head"><b>{tr('أكتر ٥ معلمين نشاطًا')}</b></div>
                  <Bars items={top} />
                </div>
              </div>

              <div className="rep-chart-card">
                <div className="rep-card-head">
                  <b>{tr('مخطط معلم واحد')}</b>
                  <Select aria-label={tr('اختر معلمًا')} value={who} onChange={(e) => setWho(e.target.value)}>
                    <option value="">{tr('اختر معلمًا')}</option>
                    {withActivity.map((t) => <option key={t.email} value={t.email}>{t.name}</option>)}
                  </Select>
                </div>
                {who && whoData ? <DayChart days={whoData.byDay} label={tr('مخطط معلم واحد')} /> : <p className="muted tiny">{tr('اختر معلمًا من القائمة لعرض أيامه.')}</p>}
              </div>

              <div className="rep-table-head no-print">
                <Field label={tr('بحث')}><Input type="search" placeholder={tr('ابحث بالاسم أو البريد أو المدرسة…')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={tr('بحث')} /></Field>
                <span className="muted tiny">{tr('النتائج: {n} من {total}', { n: fmtNum(shown.length), total: fmtNum(rows.length) })}</span>
              </div>

              <div className="rep-scroll">
                <table className="rep-table">
                  <thead>
                    <tr>
                      <th><button type="button" className="rep-th" onClick={() => sortBy('name')}>{tr('المعلم')}</button></th>
                      <th><button type="button" className="rep-th" onClick={() => sortBy('school')}>{tr('المدرسة والمرحلة')}</button></th>
                      <th><button type="button" className="rep-th" onClick={() => sortBy('status')}>{tr('الحالة')}</button></th>
                      <th><button type="button" className="rep-th" onClick={() => sortBy('logins')}>{tr('دخولات')}</button></th>
                      <th><button type="button" className="rep-th" onClick={() => sortBy('logouts')}>{tr('خروج')}</button></th>
                      <th><button type="button" className="rep-th" onClick={() => sortBy('actions')}>{tr('أفعال')}</button></th>
                      <th><button type="button" className="rep-th" onClick={() => sortBy('lastLogin')}>{tr('آخر دخول')}</button></th>
                      <th>{tr('آخر فعل')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((t) => (
                      <tr key={t.email}>
                        <td><b>{t.name}</b><div className="muted tiny t-email" dir="ltr">{t.email}</div></td>
                        <td>{t.school || '—'}<div className="muted tiny">{[t.section, t.stage].filter(Boolean).join(' · ') || '—'}</div></td>
                        <td><Badge tone={STATUS_TONE[t.status]}>{tr(STATUS_LABEL[t.status] || t.status)}</Badge></td>
                        <td className="rep-num">{fmtNum(t.logins)}</td>
                        <td className="rep-num">{fmtNum(t.logouts)}</td>
                        <td className="rep-num">
                          {fmtNum(t.actions)}
                          {!!t.actionsBreakdown.length && (
                            <div className="rep-chips">
                              {t.actionsBreakdown.map((b) => <span key={b.type} className="rep-mini" title={tr(TYPE_LABELS[b.type])}><Icon name={TYPE_ICONS[b.type]} size={12} />{fmtNum(b.count)}</span>)}
                            </div>
                          )}
                        </td>
                        <td className="rep-num">{t.lastLogin ? fmtTime(t.lastLogin) : '—'}</td>
                        <td className="rep-num">{t.lastAction ? fmtTime(t.lastAction) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!shown.length && <Empty icon="users">{tr('لا توجد نتائج مطابقة')}</Empty>}
              </div>

              <div className="rep-log">
                <div className="rep-card-head"><b>{tr('آخر الأحداث')}</b><span className="muted tiny">{tr('أحدث {n} حدث', { n: fmtNum((report.log || []).length) })}</span></div>
                {(report.log || []).map((e, i) => (
                  <div className="list-row" key={i}>
                    <div className="ic-chip"><Icon name={TYPE_ICONS[e.type] || 'log'} size={18} /></div>
                    <div className="grow">
                      <b>{e.name || e.email}</b> <span className="muted">{tr(TYPE_LABELS[e.type] || e.type)}{e.meta && e.meta.lesson ? ' · ' + e.meta.lesson : ''}</span>
                      <div className="muted tiny">{fmtTime(e.at)}</div>
                    </div>
                  </div>
                ))}
                {!(report.log || []).length && <Empty icon="log">{tr('السجل فارغ')}</Empty>}
              </div>
            </>
          )}
        </>
      )}
    </Card>
  );
}
