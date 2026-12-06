import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SUBJECTS, PLAN_STAGES, stageOfGrade, toAr, fromAr } from '../lib/constants.js';
import { renderMarkdown } from '../lib/markdown.js';
import { buildParts, buildTemplate, generate, friendlyError, prepareFile, remoteError, stripEmoji } from '../lib/plan.js';
import { MODES, DEFAULT_MODE, isMode, triggersFor, extraIds, allTriggers } from '../lib/modes.js';
import { getModels, generateRemote } from '../lib/api.js';
import { Card, SectionTitle, Field, Input, Textarea, Select, Button, Chip, Notice, Empty } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';
import { addHistory } from './HistoryScreen.jsx';

const PROG_TXT = ['نقرأ الدرس', 'نختار أنسب المحفزات', 'نهندس مراحل الحصة', 'نصمم الألعاب', 'نضبط الأزمنة', 'نراجع الخطة', 'اللمسات الأخيرة'];
const fileIcon = (k) => (k === 'image' ? 'image' : k === 'pdf' ? 'pdf' : 'file');

export default function PlannerScreen({ loadedPlan, onView }) {
  const { session, expired } = useSession();
  const toast = useToast();
  const [models, setModels] = useState([]);
  const [model, setModel] = useState(localStorage.getItem('sab3a_model') || '');
  const [f, setF] = useState({ subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: '', duration: '٤٥', notes: '', lessonText: '' });
  const [mode, setModeState] = useState(() => { const m = localStorage.getItem('sab3a_mode'); return isMode(m) ? m : DEFAULT_MODE; });
  const modeTriggers = triggersFor(mode);
  const [active, setActive] = useState(() => new Set(modeTriggers.map((t) => t.id)));
  const pickMode = (m) => { if (m === mode) return; setModeState(m); localStorage.setItem('sab3a_mode', m); setActive(new Set(triggersFor(m).map((t) => t.id))); };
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
  const used = allTriggers().filter((t) => plan.includes(t.name));

  const onFiles = async (e) => {
    const next = [...files];
    for (const file of [...e.target.files]) {
      if (next.length >= 6) { toast('الحد الأقصى ٦ ملفات', true); break; }
      try { next.push(await prepareFile(file)); } catch { toast('تعذر قراءة ' + file.name, true); }
    }
    setFiles(next); e.target.value = '';
  };

  const go = async () => {
    if (busy) return;
    if (!f.lesson.trim() && !files.length && !f.lessonText.trim()) return toast('اكتب عنوان الدرس على الأقل', true);
    setBusy(true);
    const parts = buildParts({ ...f, mode }, active, files);
    const ownKey = localStorage.getItem('sab3a_key');
    try {
      if (ownKey) { const r = await generate(ownKey, model || 'gemini-2.5-flash', parts); show(r.text); }
      else {
        const r = await generateRemote({ token: session.token, model, parts });
        if (!r.ok) { toast(remoteError(r), true); if (r.error === 'unauthorized') expired(); }
        else { if (r.fellBack && r.model) toast('تم التوليد بالنموذج البديل: ' + r.model); show(r.text); }
      }
    } catch (e) { toast(e.name === 'AbortError' ? 'استغرق التوليد وقتاً طويلاً، حاول مرة أخرى' : e.status ? friendlyError(e) : 'لا يوجد اتصال بالخدمة، يمكنك استخدام القالب السريع', true); }
    setBusy(false);
  };

  const saveHist = () => { if (!plan) return; addHistory({ mode, t: Date.now(), lesson: f.lesson.trim() || 'درس', subj: f.subject, plan }); toast('حُفظت الخطة في المحفوظات'); };
  const copy = async () => { try { await navigator.clipboard.writeText(plan); toast('تم نسخ الخطة'); } catch { toast('تعذر النسخ', true); } };
  const toggle = (id) => setActive((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const onDur = (e) => setF((s) => ({ ...s, duration: toAr(fromAr(e.target.value)).replace(/[^0-9٠-٩]/g, '') }));
  const onDurBlur = () => setF((s) => { let n = parseInt(fromAr(s.duration), 10); if (!n || n < 20) n = 45; if (n > 120) n = 120; return { ...s, duration: toAr(n) }; });

  return (
    <div className="planner" data-view={view}>
      <div className="planner-form stack">
        <Card className="stack">
          <SectionTitle n="١">معلومات الدرس</SectionTitle>
          <div className="mode-switch" role="radiogroup" aria-label="نمط الحصة">
            {MODES.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={'mode-opt' + (mode === m.id ? ' on' : '')} onClick={() => pickMode(m.id)}>
                <Icon name={m.icon} size={22} /><span><b>{m.label}</b><small>{m.hint}</small></span>
              </button>
            ))}
          </div>
          <div className="grid-2 stack-sm">
            <Field label="المادة"><Select value={f.subject} onChange={set('subject')}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="المرحلة">
              <div className="chips" role="radiogroup" aria-label="المرحلة">
                {PLAN_STAGES.map((st) => <button key={st.id} type="button" role="radio" aria-checked={stage === st.id} className={'chip' + (stage === st.id ? ' on' : '')} onClick={() => pickStage(st.id)}>{st.name}</button>)}
              </div>
            </Field>
          </div>
          <div className="grid-2 stack-sm">
            <Field label="الصف"><Select value={f.grade} onChange={set('grade')}>{stageGrades.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          </div>
          <div className="grid-2 stack-sm">
            <Field label="عنوان الدرس"><Input maxLength={150} value={f.lesson} onChange={set('lesson')} placeholder="مثال: الجمع مع إعادة التجميع" /></Field>
            <Field label="زمن الحصة (بالدقائق)"><Input inputMode="numeric" value={f.duration} onChange={onDur} onBlur={onDurBlur} /></Field>
          </div>
          <Field label="ملاحظات إضافية (اختياري)"><Textarea maxLength={1000} value={f.notes} onChange={set('notes')} placeholder="أدوات متوفرة، عدد الطلاب، نقاط تركيز…" /></Field>
        </Card>

        <Card className="stack">
          <SectionTitle n="٢">محتوى الدرس (اختياري)</SectionTitle>
          <button type="button" className="dropzone" onClick={() => fileRef.current.click()}>
            <Icon name="upload" size={26} />
            <b>ارفع صور صفحات الكتاب أو PDF أو Word</b>
            <span className="muted tiny">حتى ٦ ملفات، والصور تُضغط على جهازك</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*,.pdf,.docx,.txt,.md" multiple hidden onChange={onFiles} />
          {files.length > 0 && <div className="files">{files.map((x, i) => (
            <span className="file-chip" key={i}><Icon name={fileIcon(x.kind)} size={16} /><span className="nm">{x.name}</span>
              <button type="button" aria-label="إزالة" onClick={() => setFiles(files.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button></span>
          ))}</div>}
          <Notice icon="lock"><b>تنبيه الخصوصية:</b> التوليد عبر Gemini يرسل ما تدخله إلى خوادم Google. لا ترفع بيانات طلاب أو معلومات شخصية.</Notice>
          <Field label="أو الصق نص الدرس أو أهدافه"><Textarea maxLength={20000} value={f.lessonText} onChange={set('lessonText')} placeholder="الصق هنا نص الدرس من دليل المعلم…" /></Field>
        </Card>

        <Card className="stack">
          <SectionTitle n="٣">المحفزات المطلوبة</SectionTitle>
          <div className="chips">{modeTriggers.filter((t) => !extraIds.has(t.id)).map((t) => <Chip key={t.id} icon={t.icon} on={active.has(t.id)} title={t.desc} onClick={() => toggle(t.id)}>{t.name}</Chip>)}</div>
          {mode === 'online' && (
            <>
              <div className="sub-title"><Icon name="video" size={16} />محفزات إضافية للأونلاين</div>
              <div className="chips">{modeTriggers.filter((t) => extraIds.has(t.id)).map((t) => <Chip key={t.id} icon={t.icon} on={active.has(t.id)} title={t.desc} onClick={() => toggle(t.id)}>{t.name}</Chip>)}</div>
            </>
          )}
          <p className="muted tiny">{mode === 'online' ? 'المحفزات السبعة معدّلة لتناسب الحصة عن بعد. ' : ''}اضغط أي محفز لإيقافه. إذا أبقيتها كلها مفعّلة يختار الذكاء الاصطناعي أنسبها للدرس.</p>
          {models.length > 0 && <Field label="النموذج (غيّره إذا وصلت الحد المؤقت)"><Select value={model} onChange={(e) => { setModel(e.target.value); localStorage.setItem('sab3a_model', e.target.value); }}>{models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></Field>}
          <Button variant="primary lg" icon="sparkles" disabled={busy} onClick={go}>{busy ? PROG_TXT[tick % PROG_TXT.length] + '…' : 'ولّد الخطة الكاملة'}</Button>
          <Button icon="clock" onClick={() => show(buildTemplate({ ...f, mode }, active))}>قالب سريع بدون إنترنت</Button>
        </Card>
      </div>

      <div className="planner-out">
        <Card className="plan-card">
          {!plan && !busy && <Empty icon="file">اكتب درسك واضغط توليد، وستظهر خطة الحصة هنا</Empty>}
          {busy && (
            <div className="progress" role="status">
              <div className="lights">{modeTriggers.slice(0, 8).map((t, i) => <span key={t.id} className={'plight' + (i <= tick % 8 ? ' lit' : '')}><Icon name={t.icon} size={20} /></span>)}</div>
              <div className="ptxt">{PROG_TXT[tick % PROG_TXT.length]}…</div>
            </div>
          )}
          {plan && !busy && (
            <>
              <div className="plan-head no-print">
                <button type="button" className="btn sm back-btn" onClick={() => setView('form')}><Icon name="back" size={16} />رجوع</button>
                <SectionTitle icon="file">خطة الحصة</SectionTitle>
              </div>
              {used.length > 0 && <div className="chips used no-print">{used.map((t) => <span key={t.id} className="chip on static"><Icon name={t.icon} size={15} />{t.name}</span>)}</div>}
              <div id="planOut" className="plan-body" dangerouslySetInnerHTML={{ __html: html }} />
              <div className="toolbar no-print">
                <Button variant="primary" icon="print" onClick={() => window.print()}>طباعة / PDF</Button>
                <Button icon="copy" onClick={copy}>نسخ</Button>
                <Button icon="save" onClick={saveHist}>حفظ</Button>
                <Button icon="refresh" onClick={go}>نسخة أخرى</Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
