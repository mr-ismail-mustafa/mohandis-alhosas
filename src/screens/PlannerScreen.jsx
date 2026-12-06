import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SUBJECTS, TRIGGERS, PLAN_STAGES, stageOfGrade, toAr, fromAr } from '../lib/constants.js';
import { renderMarkdown } from '../lib/markdown.js';
import { buildParts, buildTemplate, generate, friendlyError, prepareFile, remoteError, stripEmoji } from '../lib/plan.js';
import { MODES, DEFAULT_MODE, ONLINE_EXTRA, isMode, triggersFor, extraIds, allTriggers } from '../lib/modes.js';
import { getModels, generateRemote } from '../lib/api.js';
import { Card, SectionTitle, Field, Input, Textarea, Select, Button, Chip, Notice, Empty } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';
import { addHistory } from './HistoryScreen.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { trIn } from '../lib/i18n-core.js';
import { DEFAULT_EXTRAS, PREP, MOVE, PART, PHASES, normCount, normPhases } from '../lib/lesson-extras.js';
import { serializeProject, parseProject, projectFileName, MAX_FILE_BYTES } from '../lib/project.js';

const PROG_TXT = ['نقرأ الدرس', 'نختار أنسب المحفزات', 'نهندس مراحل الحصة', 'نصمم الألعاب', 'نضبط الأزمنة', 'نراجع الخطة', 'اللمسات الأخيرة'];
const PROJECT_ERR = {
  empty: 'الملف فارغ',
  too_big: 'الملف كبير جداً (الحد ٢ ميجابايت)',
  not_json: 'هذا ليس ملف مشروع صالح',
  not_project: 'هذا الملف ليس مشروعاً من مهندس الحصص',
  newer_version: 'هذا الملف من نسخة أحدث من البرنامج',
};
/* سطر الشرح تحت المحفز: نحذف بادئة «اسم المحفز:» المكررة للعرض فقط */
const shortDesc = (d) => { const i = d.indexOf(': '); if (!(i > 0 && i < 32)) return d; const r = d.slice(i + 2); return r.charAt(0).toUpperCase() + r.slice(1); };
const fileIcon = (k) => (k === 'image' ? 'image' : k === 'pdf' ? 'pdf' : 'file');

export default function PlannerScreen({ loadedPlan, onView }) {
  const { lang } = useLang();
  const { session, expired } = useSession();
  const toast = useToast();
  const [models, setModels] = useState([]);
  const [model, setModel] = useState(localStorage.getItem('sab3a_model') || '');
  const [f, setF] = useState({ subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: '', duration: '٤٥', notes: '', lessonText: '', ...DEFAULT_EXTRAS });
  const [phases, setPhases] = useState({});
  const [phaseModes, setPhaseModes] = useState({});
  const phaseMode = (id) => phaseModes[id] || mode;
  const phaseList = (id) => { const m = phaseMode(id); return m === 'both' ? [...TRIGGERS, ...ONLINE_EXTRA] : triggersFor(m); };
  const phaseIds = (id) => { const ok = new Set(phaseList(id).map((t) => t.id)); return (phases[id] || []).filter((x) => ok.has(x)); };
  const effPhases = () => Object.fromEntries(PHASES.map((p) => [p.id, phaseIds(p.id)]).filter((e) => e[1].length));
  const effPhaseModes = () => Object.fromEntries(PHASES.filter((p) => phaseIds(p.id).length).map((p) => [p.id, phaseMode(p.id)]));
  const [mode, setModeState] = useState(() => { const m = localStorage.getItem('sab3a_mode'); return isMode(m) ? m : DEFAULT_MODE; });
  const modeTriggers = triggersFor(mode);
  const [active, setActive] = useState(() => new Set(modeTriggers.map((t) => t.id)));
  const pickMode = (m) => { if (m === mode) return; setModeState(m); localStorage.setItem('sab3a_mode', m); setActive(new Set(triggersFor(m).map((t) => t.id))); };
  const [attn, setAttnState] = useState(() => localStorage.getItem('sab3a_attn') !== '0');
  const setAttn = (v) => { setAttnState(v); localStorage.setItem('sab3a_attn', v ? '1' : '0'); };
  const [files, setFiles] = useState([]);
  const [plan, setPlan] = useState('');
  const [view, setView] = useState('form'); // mobile: form | plan
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const fileRef = useRef();
  const stage = stageOfGrade(f.grade);
  const stageGrades = (PLAN_STAGES.find((x) => x.id === stage) || PLAN_STAGES[0]).grades;
  const pickStage = (id) => setF((s) => ({ ...s, grade: (PLAN_STAGES.find((x) => x.id === id) || PLAN_STAGES[0]).grades[0] }));
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    getModels().then((r) => {
      const list = (r.models || []).map((m) => (typeof m === 'string' ? { id: m, label: m } : { id: m.id, label: m.label || m.id }));
      setModels(list);
      setModel((cur) => (list.some((m) => m.id === cur) ? cur : r.default || list[0]?.id || ''));
    }).catch(() => {});
  }, []);
  useEffect(() => { if (loadedPlan) show(loadedPlan.plan); }, [loadedPlan]); // eslint-disable-line
  useEffect(() => { if (!busy) return; const id = setInterval(() => setTick((t) => t + 1), 900); return () => clearInterval(id); }, [busy]);
  useEffect(() => { onView?.(view); }, [view]); // eslint-disable-line

  const show = (text) => { setPlan(toAr(stripEmoji(text))); setView('plan'); window.scrollTo?.({ top: 0 }); };
  const html = useMemo(() => renderMarkdown(plan), [plan]);
  const used = allTriggers().filter((t) => plan.includes(t.name) || plan.includes(trIn('en', t.name)));

  const onFiles = async (e) => {
    const next = [...files];
    for (const file of [...e.target.files]) {
      if (next.length >= 6) { toast(tr('الحد الأقصى ٦ ملفات'), true); break; }
      try { next.push(await prepareFile(file)); } catch { toast(tr('تعذر قراءة {name}', { name: file.name }), true); }
    }
    setFiles(next); e.target.value = '';
  };

  const go = async () => {
    if (busy) return;
    if (!f.lesson.trim() && !files.length && !f.lessonText.trim()) return toast(tr('اكتب عنوان الدرس على الأقل'), true);
    setBusy(true);
    const parts = buildParts({ ...f, mode, lang, attn, phases: effPhases(), phaseModes: effPhaseModes() }, active, files);
    const ownKey = localStorage.getItem('sab3a_key');
    try {
      if (ownKey) { const r = await generate(ownKey, model || 'gemini-2.5-flash', parts); show(r.text); }
      else {
        const r = await generateRemote({ token: session.token, model, parts });
        if (!r.ok) { toast(remoteError(r), true); if (r.error === 'unauthorized') expired(); }
        else { if (r.fellBack && r.model) toast(tr('تم التوليد بالنموذج البديل: {model}', { model: r.model })); show(r.text); }
      }
    } catch (e) { toast(e.name === 'AbortError' ? tr('استغرق التوليد وقتاً طويلاً، حاول مرة أخرى') : e.status ? friendlyError(e) : tr('لا يوجد اتصال بالخدمة، يمكنك استخدام القالب السريع'), true); }
    setBusy(false);
  };

  const saveHist = () => { if (!plan) return; addHistory({ mode, t: Date.now(), lesson: f.lesson.trim() || tr('درس'), subj: f.subject, plan }); toast(tr('حُفظت الخطة في المحفوظات')); };
  const copy = async () => { try { await navigator.clipboard.writeText(plan); toast(tr('تم نسخ الخطة')); } catch { toast(tr('تعذر النسخ'), true); } };
  const projRef = useRef();
  const saveProject = async () => {
    const text = serializeProject({ form: f, mode, active, plan, lang, attn, phases: effPhases(), phaseModes: effPhaseModes() });
    const name = projectFileName(f.lesson);
    try {
      if (typeof window.showSaveFilePicker === 'function') {
        const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Mohandis project', accept: { 'application/json': ['.json'] } }] });
        const w = await h.createWritable(); await w.write(text); await w.close();
      } else {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      toast('تم حفظ المشروع في ملف');
    } catch (e) { if (e && e.name === 'AbortError') return; toast('تعذر حفظ الملف', true); }
  };
  const openProject = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return toast(PROJECT_ERR.too_big, true);
    let text; try { text = await file.text(); } catch { return toast('تعذر قراءة الملف', true); }
    const r = parseProject(text);
    if (!r.ok) return toast(PROJECT_ERR[r.error] || PROJECT_ERR.not_project, true);
    const p = r.project;
    const ids = new Set(triggersFor(p.mode).map((t) => t.id));
    setModeState(p.mode); localStorage.setItem('sab3a_mode', p.mode);
    setActive(new Set(p.triggers.some((x) => ids.has(x)) ? p.triggers.filter((x) => ids.has(x)) : [...ids]));
    setAttn(p.attn); setPhases(normPhases(p.phases)); setPhaseModes(p.phaseModes || {}); setF(p.form); setFiles([]);
    if (p.plan) show(p.plan); else setView('form');
    toast('تم فتح المشروع');
  };
  const toggle = (id) => setActive((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const onDur = (e) => setF((s) => ({ ...s, duration: toAr(fromAr(e.target.value)).replace(/[^0-9٠-٩]/g, '') }));
  const onDurBlur = () => setF((s) => { let n = parseInt(fromAr(s.duration), 10); if (!n || n < 20) n = 45; if (n > 120) n = 120; return { ...s, duration: toAr(n) }; });

  return (
    <div className="planner" data-view={view}>
      <div className="planner-form stack">
        <Card className="stack">
          <div className="project-bar no-print">
            <Button icon="folderOpen" onClick={() => projRef.current.click()}>{tr('فتح مشروع')}</Button>
            <Button icon="download" onClick={saveProject}>{tr('حفظ المشروع')}</Button>
            <input ref={projRef} type="file" hidden onChange={openProject} aria-label={tr('فتح مشروع')} />
          </div>
          <SectionTitle n={tr('١')}>{tr('معلومات الدرس')}</SectionTitle>
          <div className="mode-switch" role="radiogroup" aria-label={tr('نمط الحصة')}>
            {MODES.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={'mode-opt' + (mode === m.id ? ' on' : '')} onClick={() => pickMode(m.id)}>
                <Icon name={m.icon} size={22} /><span><b>{tr(m.label)}</b><small>{tr(m.hint)}</small></span>
              </button>
            ))}
          </div>
          <div className="stack-sm">
            <Field label={tr('المرحلة')}>
              <div className="chips" role="radiogroup" aria-label={tr('المرحلة')}>
                {PLAN_STAGES.map((st) => <button key={st.id} type="button" role="radio" aria-checked={stage === st.id} className={'chip' + (stage === st.id ? ' on' : '')} onClick={() => pickStage(st.id)}>{tr(st.name)}</button>)}
              </div>
            </Field>
          </div>
          <div className="grid-2 stack-sm">
            <Field label={tr('المادة')}><Select value={f.subject} onChange={set('subject')}>{SUBJECTS.map((s) => <option key={s} value={s}>{tr(s)}</option>)}</Select></Field>
            <Field label={tr('الصف')}><Select value={f.grade} onChange={set('grade')}>{stageGrades.map((s) => <option key={s} value={s}>{tr(s)}</option>)}</Select></Field>
          </div>
          <div className="grid-2 stack-sm">
            <Field label={tr('عنوان الدرس')}><Input maxLength={150} value={f.lesson} onChange={set('lesson')} placeholder={tr('مثال: الجمع مع إعادة التجميع')} /></Field>
            <Field label={tr('زمن الحصة (بالدقائق)')}><Input inputMode="numeric" value={toAr(fromAr(f.duration))} onChange={onDur} onBlur={onDurBlur} /></Field>
          </div>
          <Field label={tr('ملاحظات إضافية (اختياري)')}><Textarea maxLength={1000} value={f.notes} onChange={set('notes')} placeholder={tr('أدوات متوفرة، عدد الطلاب، نقاط تركيز…')} /></Field>
          <div className="grid-2 stack-sm">
            <Field label={tr('مستوى التحضير')}><Select value={f.prep} onChange={set('prep')}>{PREP.map((o) => <option key={o.id} value={o.id}>{tr(o.label)}</option>)}</Select></Field>
            <Field label={tr('مستوى الحركة')}><Select value={f.move} onChange={set('move')}>{MOVE.map((o) => <option key={o.id} value={o.id}>{tr(o.label)}</option>)}</Select></Field>
          </div>
          <div className="grid-2 stack-sm">
            <Field label={tr('نمط المشاركة')}><Select value={f.part} onChange={set('part')}>{PART.map((o) => <option key={o.id} value={o.id}>{tr(o.label)}</option>)}</Select></Field>
            <Field label={tr('عدد الطلاب (اختياري)')}><Input inputMode="numeric" maxLength={3} value={toAr(f.count)} onChange={(e) => setF((x) => ({ ...x, count: normCount(e.target.value) }))} placeholder={tr('مثال: ٢٥')} /></Field>
          </div>
        </Card>

        <Card className="stack">
          <SectionTitle n={tr('٢')}>{tr('محتوى الدرس (اختياري)')}</SectionTitle>
          <button type="button" className="dropzone" onClick={() => fileRef.current.click()}>
            <Icon name="upload" size={26} />
            <b>{tr('ارفع صور صفحات الكتاب أو PDF أو Word')}</b>
            <span className="muted tiny">{tr('حتى ٦ ملفات، والصور تُضغط على جهازك')}</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*,.pdf,.docx,.txt,.md" multiple hidden onChange={onFiles} />
          {files.length > 0 && <div className="files">{files.map((x, i) => (
            <span className="file-chip" key={i}><Icon name={fileIcon(x.kind)} size={16} /><span className="nm">{x.name}</span>
              <button type="button" aria-label={tr('إزالة')} onClick={() => setFiles(files.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button></span>
          ))}</div>}
          <Notice icon="lock"><b>{tr('تنبيه الخصوصية:')}</b> {tr('التوليد عبر Gemini يرسل ما تدخله إلى خوادم Google. لا ترفع بيانات طلاب أو معلومات شخصية.')}</Notice>
          <Field label={tr('أو الصق نص الدرس أو أهدافه')}><Textarea maxLength={20000} value={f.lessonText} onChange={set('lessonText')} placeholder={tr('الصق هنا نص الدرس من دليل المعلم…')} /></Field>
        </Card>

        <Card className="stack">
          <SectionTitle n={tr('٣')}>{tr('المحفزات المطلوبة')}</SectionTitle>
          <div className="trig-list">{modeTriggers.filter((t) => !extraIds.has(t.id)).map((t) => <button key={t.id} type="button" aria-pressed={active.has(t.id)} className={'trig' + (active.has(t.id) ? ' on' : '')} onClick={() => toggle(t.id)}><span className="trig-ic" data-t={t.id}><Icon name={t.icon} size={20} /></span><span className="trig-tx"><b>{tr(t.name)}</b><small>{shortDesc(tr(t.desc))}</small></span></button>)}</div>
          {mode === 'online' && (
            <>
              <div className="sub-title"><Icon name="video" size={16} />{tr('محفزات إضافية للأونلاين')}</div>
              <div className="trig-list">{modeTriggers.filter((t) => extraIds.has(t.id)).map((t) => <button key={t.id} type="button" aria-pressed={active.has(t.id)} className={'trig' + (active.has(t.id) ? ' on' : '')} onClick={() => toggle(t.id)}><span className="trig-ic" data-t={t.id}><Icon name={t.icon} size={20} /></span><span className="trig-tx"><b>{tr(t.name)}</b><small>{shortDesc(tr(t.desc))}</small></span></button>)}</div>
            </>
          )}
          <p className="muted tiny">{mode === 'online' ? tr('المحفزات السبعة معدّلة لتناسب الحصة عن بعد. ') : ''}{tr('اضغط أي محفز لإيقافه. إذا أبقيتها كلها مفعّلة يختار الذكاء الاصطناعي أنسبها للدرس.')}</p>
          <details className="phases">
            <summary><b>{tr('محفز لكل مرحلة (اختياري)')}</b><small>{PHASES.filter((p) => phaseIds(p.id).length).map((p) => tr(p.label) + ': ' + phaseIds(p.id).map((i) => tr(phaseList(p.id).find((t) => t.id === i).name)).join(' + ')).join(' | ') || tr('إن تركتها فارغة يختار الذكاء الاصطناعي')}</small></summary>
            {PHASES.map((p) => (
              <div key={p.id} className="phase">
                <div className="phase-h">{tr(p.label)}</div>
                <div className="chips phase-modes" role="radiogroup" aria-label={tr('نمط المرحلة')}>
                  {[['inperson', 'حضوري'], ['online', 'أونلاين'], ['both', 'الاثنان معاً']].map(([id, lb]) => <button key={id} type="button" role="radio" aria-checked={phaseMode(p.id) === id} className={'chip' + (phaseMode(p.id) === id ? ' on' : '')} onClick={() => setPhaseModes((x) => ({ ...x, [p.id]: id }))}>{tr(lb)}</button>)}
                </div>
                <div className="trig-list">{phaseList(p.id).map((t) => { const on = phaseIds(p.id).includes(t.id); return <button key={t.id} type="button" aria-pressed={on} className={'trig' + (on ? ' on' : '')} onClick={() => setPhases((x) => { const cur = (x[p.id] || []).filter((i) => phaseList(p.id).some((y) => y.id === i)); const n = { ...x, [p.id]: cur.includes(t.id) ? cur.filter((i) => i !== t.id) : [...cur, t.id] }; if (!n[p.id].length) delete n[p.id]; return n; })}><span className="trig-ic" data-t={t.id}><Icon name={t.icon} size={20} /></span><span className="trig-tx"><b>{tr(t.name)}</b><small>{shortDesc(tr(t.desc))}</small></span></button>; })}</div>
              </div>
            ))}
          </details>
          <button type="button" role="switch" aria-checked={attn} className={'attn-switch' + (attn ? ' on' : '')} onClick={() => setAttn(!attn)}>
            <span className="attn-knob" aria-hidden="true" />
            <span className="attn-tx"><b>{tr('هندسة الانتباه (منهجية المحاضرة)')}</b><small>{tr('تضيف للخطة: خريطة الانتباه، فلاتر المحفزات، توقيت الفيديو والسؤال المرساة، دورات الانتباه، اللعبة متعددة المراحل، والكشف النهائي. أوقفها لتحصل على الخطة المعتادة كما كانت.')}</small></span>
          </button>
          {models.length > 0 && <Field label={tr('النموذج (غيّره إذا وصلت الحد المؤقت)')}><Select value={model} onChange={(e) => { setModel(e.target.value); localStorage.setItem('sab3a_model', e.target.value); }}>{models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></Field>}
          <Button variant="primary lg" icon="sparkles" disabled={busy} onClick={go}>{busy ? tr(PROG_TXT[tick % PROG_TXT.length]) + '…' : tr('ولّد الخطة الكاملة')}</Button>
          <Button icon="clock" onClick={() => show(buildTemplate({ ...f, mode, lang, attn, phases: effPhases(), phaseModes: effPhaseModes() }, active))}>{tr('قالب سريع بدون إنترنت')}</Button>
        </Card>
      </div>

      <div className="planner-out">
        <Card className="plan-card">
          {!plan && !busy && <Empty icon="file">{tr('اكتب درسك واضغط توليد، وستظهر خطة الحصة هنا')}</Empty>}
          {busy && (
            <div className="progress" role="status">
              <div className="lights">{modeTriggers.slice(0, 8).map((t, i) => <span key={t.id} className={'plight' + (i <= tick % 8 ? ' lit' : '')}><Icon name={t.icon} size={20} /></span>)}</div>
              <div className="ptxt">{tr(PROG_TXT[tick % PROG_TXT.length])}…</div>
            </div>
          )}
          {plan && !busy && (
            <>
              <div className="plan-head no-print">
                <button type="button" className="btn sm back-btn" onClick={() => setView('form')}><Icon name="back" size={16} />{tr('رجوع')}</button>
                <SectionTitle icon="file">{tr('خطة الحصة')}</SectionTitle>
              </div>
              {used.length > 0 && <div className="chips used no-print">{used.map((t) => <span key={t.id} className="chip on static"><Icon name={t.icon} size={15} />{tr(t.name)}</span>)}</div>}
              <div id="planOut" className="plan-body" dangerouslySetInnerHTML={{ __html: html }} />
              <div className="toolbar no-print">
                <Button variant="primary" icon="print" onClick={() => window.print()}>{tr('طباعة / PDF')}</Button>
                <Button icon="copy" onClick={copy}>{tr('نسخ')}</Button>
                <Button icon="save" onClick={saveHist}>{tr('حفظ')}</Button>
                <Button icon="download" onClick={saveProject}>{tr('حفظ كملف')}</Button>
                <Button icon="refresh" onClick={go}>{tr('نسخة أخرى')}</Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
