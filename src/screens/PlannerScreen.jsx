import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SUBJECTS, TRIGGERS, PLAN_STAGES, stageOfGrade, toAr, fromAr } from '../lib/constants.js';
import { renderMarkdown } from '../lib/markdown.js';
import { buildParts, buildTemplate, generate, friendlyError, prepareFile, renderPdfPages, remoteError, stripEmoji, stripLeak } from '../lib/plan.js';
import { DEFAULT_MODE, ONLINE_EXTRA, triggersFor, allTriggers } from '../lib/modes.js';
import { getModels, generateRemote, logEvent } from '../lib/api.js';
import { optionLabel, optionDisabled, firstAvailable, quotaCompact, shortLabel } from '../lib/model-quota.js';
import TriggerPicker from '../ui/TriggerPicker.jsx';
import { Card, SectionTitle, Field, Input, Textarea, Select, Button, Chip, Empty } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';
import { addHistory } from '../lib/history-store.js';
import { tr, useLang } from '../lib/i18n.jsx';
import { DEFAULT_EXTRAS, deriveMode, PREP, MOVE, PART, PHASES, normCount, normPhases } from '../lib/lesson-extras.js';
import PromptPanel from '../ui/PromptPanel.jsx';
import HookPanel from '../ui/HookPanel.jsx';
import ActivityPanel from '../ui/ActivityPanel.jsx';
import DeckPanel from '../ui/DeckPanel.jsx';
import ExplainerPanel from '../ui/ExplainerPanel.jsx';
import GamesPanel from '../ui/GamesPanel.jsx';
import GamePlayer from '../ui/GamePlayer.jsx';
import { readGames, addGame, removeGame } from '../lib/game-step.js';
import { BUILTIN_GAMES } from '../data/games.js';
import GameList from '../ui/GameList.jsx';
import FullscreenButton from '../ui/FullscreenButton.jsx';
import { useSteps } from '../state/steps.jsx';
import { SCENARIOS, buildReadyPrompt, generateWithRetry, isAiDown } from '../lib/fallback.js';
import { serializeProject, parseProject, projectFileName, MAX_FILE_BYTES } from '../lib/project.js';
import { trIn } from '../lib/i18n-core.js';
import { detectLessonLang, localizePlanText } from '../lib/prompt-guard.js';
import { writeClipboard } from '../lib/clipboard.js';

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

const looksComplete = (t) => ((String(t || '').match(/^## /gm) || []).length >= 5);

export default function PlannerScreen({ loadedPlan, onView }) {
  const { lang } = useLang();
  const { session, expired, isAdmin } = useSession();
  const toast = useToast();
  const [models, setModels] = useState([]);
  /* النموذج للمسؤول وحده: المعلم لا يرى القائمة ولا يُرسل نموذجاً (٢١ ديسمبر ٢٠٢٦) */
  const [model, setModel] = useState(() => (isAdmin ? localStorage.getItem('sab3a_model') || '' : ''));
  const [f, setF] = useState({ subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: '', duration: '٤٥', notes: '', lessonText: '', ...DEFAULT_EXTRAS });
  const [phases, setPhases] = useState({});
  const [phaseModes, setPhaseModes] = useState({});
  const [baseMode, setBaseMode] = useState(DEFAULT_MODE);
  const phaseMode = (id) => phaseModes[id] || baseMode;
  const phaseList = (id) => { const m = phaseMode(id); return m === 'both' ? [...TRIGGERS, ...ONLINE_EXTRA] : triggersFor(m); };
  const phaseIds = (id) => { const ok = new Set(phaseList(id).map((t) => t.id)); return (phases[id] || []).filter((x) => ok.has(x)); };
  const effPhases = () => Object.fromEntries(PHASES.map((p) => [p.id, phaseIds(p.id)]).filter((e) => e[1].length));
  const effPhaseModes = () => Object.fromEntries(PHASES.filter((p) => phaseIds(p.id).length).map((p) => [p.id, phaseMode(p.id)]));
  const modeOf = () => deriveMode(Object.fromEntries(PHASES.map((p) => [p.id, phaseMode(p.id)])));
  const mode = modeOf();
  const active = new Set(triggersFor(mode).map((t) => t.id));
  const [attn, setAttnState] = useState(() => localStorage.getItem('sab3a_attn') !== '0');
  const setAttn = (v) => { setAttnState(v); localStorage.setItem('sab3a_attn', v ? '1' : '0'); };
  const [files, setFiles] = useState([]);
  const [plan, setPlan] = useState('');
  const [view, setView] = useState('form'); // mobile: form | plan
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState('ok'); // ok | retry | down
  const [retryN, setRetryN] = useState(0);
  const [panel, setPanel] = useState(false);
  const [hookOpen, setHookOpen] = useState(false);
  const [actOpen, setActOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [explainerOpen, setExplainerOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [games, setGames] = useState(() => readGames(BUILTIN_GAMES));
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playing, setPlaying] = useState(null);
  const [gamesListOpen, setGamesListOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(false);
  const [historyId, setHistoryId] = useState(null);
  const [scn, setScn] = useState('');
  const [tick, setTick] = useState(0);
  const fileRef = useRef();
  const steps = useSteps();
  const stage = stageOfGrade(f.grade);
  /* لغة الخطة تتبع الدرس نفسه (عنوانه أو نصه أو ملفه)، والواجهة لغة احتياطية فقط */
  const planLang = useMemo(() => detectLessonLang({ lesson: f.lesson, lessonText: f.lessonText, files, lang }), [f.lesson, f.lessonText, files, lang]);
  const stageGrades = (PLAN_STAGES.find((x) => x.id === stage) || PLAN_STAGES[0]).grades;
  const pickStage = (id) => setF((s) => ({ ...s, grade: (PLAN_STAGES.find((x) => x.id === id) || PLAN_STAGES[0]).grades[0] }));
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    /* قائمة النماذج وأرقام الحصة للمسؤول وحده: لا نداء لغير المسؤول حتى لا يكون في الكونسول طلب 401 */
    if (!isAdmin) { setModels([]); return; }
    getModels(session?.token).then((r) => {
      if (!r || r.ok === false) { setAi('down'); return; }
      const list = (r.models || []).map((m) => (typeof m === 'string'
        ? { id: m, label: m, exhausted: false }
        : { id: m.id, label: m.label || m.id, exhausted: m.exhausted === true, used: m.used, limit: m.limit, remaining: m.remaining }));
      setModels(list);
      /* المختار المحفوظ يبقى ما دام متاحاً؛ وإن انتهى ننتقل لأول نموذج متاح */
      setModel((cur) => {
        const next = firstAvailable(list, cur) || r.default || '';
        try { if (next) localStorage.setItem('sab3a_model', next); } catch { /* ignore */ }
        return next;
      });
    }).catch(() => setAi('down'));
  }, [session?.token, isAdmin]);
  useEffect(() => {
    if (!loadedPlan) return;
    if (loadedPlan.form) {
      setF({ ...DEFAULT_EXTRAS, subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: '', duration: '٤٥', notes: '', lessonText: '', ...loadedPlan.form });
      const restored = Array.isArray(loadedPlan.files) ? loadedPlan.files : [];
      setFiles(restored);
      setAttn(loadedPlan.attn !== false);
      setBaseMode(loadedPlan.mode === 'online' ? 'online' : 'inperson');
      setPhases(normPhases(loadedPlan.phases));
      setPhaseModes(loadedPlan.phaseModes || {});
    } else {
      setF((current) => ({ ...current, lesson: loadedPlan.lesson || '', subject: loadedPlan.subj || current.subject }));
      setFiles([]);
    }
    setHistoryId(loadedPlan.id || null);
    setEditingPlan(Boolean(loadedPlan.editing));
    if (loadedPlan.plan) show(loadedPlan.plan); else setView('form');
  }, [loadedPlan]); // eslint-disable-line
  useEffect(() => { if (!busy) return; const id = setInterval(() => setTick((t) => t + 1), 900); return () => clearInterval(id); }, [busy]);
  /* الشريط يطلب فتح خطوة الفيديو أو النشاط، والشاشة تفتحها لأن الخطة وملف الدرس هنا */
  useEffect(() => {
    if (!steps?.request) return;
    if (steps.request === 'video') { setActOpen(false); setDeckOpen(false); setExplainerOpen(false); setGamesOpen(false); setHookOpen(true); }
    else if (steps.request === 'activity') { setHookOpen(false); setDeckOpen(false); setExplainerOpen(false); setGamesOpen(false); setActOpen(true); }
    else if (steps.request === 'deck') { setHookOpen(false); setActOpen(false); setExplainerOpen(false); setGamesOpen(false); setDeckOpen(true); }
    else if (steps.request === 'explainer') { setHookOpen(false); setActOpen(false); setDeckOpen(false); setGamesOpen(false); setExplainerOpen(true); }
    else if (steps.request === 'games') { setHookOpen(false); setActOpen(false); setDeckOpen(false); setExplainerOpen(false); setGamesOpen(true); }
    steps.clearRequest();
  }, [steps?.request, steps?.clearRequest]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { steps?.setOpen?.(hookOpen ? 'video' : actOpen ? 'activity' : deckOpen ? 'deck' : explainerOpen ? 'explainer' : gamesOpen ? 'games' : null); }, [hookOpen, actOpen, deckOpen, explainerOpen, gamesOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  /* خطوة تصميم الألعاب تظهر في التنقل بعد وجود خطة فقط */
  useEffect(() => { steps?.setHasPlan?.(Boolean(plan.trim())); }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onView?.(view); }, [view]); // eslint-disable-line

  /* ألعاب الدرس: تُحفظ على الجهاز فتظهر وجهتها في الخطة، وتُلعب من هناك */
  const onAddGame = (payload) => {
    const res = addGame(payload);
    if (res.ok) setGames(readGames(BUILTIN_GAMES));
    return res;
  };
  const onRemoveGame = (g) => {
    if (g.builtin) return;
    setGames(removeGame(g.id));
    setGames(readGames(BUILTIN_GAMES));
    setPlaying((cur) => (cur && cur.id === g.id ? null : cur));
    toast(tr('أُزيلت اللعبة'));
  };
  const playGame = (g) => { setPlaying(g); setGamesListOpen(false); setGamesOpen(false); setPlayerOpen(true); };

  const show = (text) => {
    const raw = stripEmoji(stripLeak(text));
    /* الأرقام تتبع لغة الخطة نفسها: خطة إنجليزية ما تتحولش لأرقام هندية */
    setPlan(localizePlanText(raw, detectLessonLang({ lessonText: raw, lang: planLang })));
    setView('plan');
    window.scrollTo?.({ top: 0 });
  };
  const html = useMemo(() => renderMarkdown(plan, detectLessonLang({ lessonText: plan, lang: planLang })), [plan, planLang]);
  const used = allTriggers().filter((t) => plan.includes(t.name) || plan.includes(trIn('en', t.name)));

  const onFiles = async (e) => {
    const next = [...files];
    for (const file of [...e.target.files]) {
      if (next.length >= 10) { toast(tr('الحد الأقصى ١٠ ملفات'), true); break; }
      try {
        const r = await prepareFile(file);
        next.push(...(Array.isArray(r) ? r : [r]));
      } catch { toast(tr('تعذر قراءة {name}', { name: file.name }), true); }
    }
    setFiles(next); e.target.value = '';
  };

  const applyScenario = (sc) => {
    const x = sc.s;
    setF((p) => ({ ...p, prep: x.prep, move: x.move, part: x.part }));
    setBaseMode(x.base); setPhaseModes({}); setPhases(x.phases); setScn(sc.id);
  };
  const needLesson = () => !f.lesson.trim() && !files.length && !f.lessonText.trim();
  const readyPrompt = () => buildReadyPrompt({ ...f, mode, lang: planLang, attn, phases: effPhases(), phaseModes: effPhaseModes() }, active, files, lang);
  const [promptText, setPromptText] = useState('');
  const openPrompt = () => {
    if (needLesson()) return toast(tr('اكتب عنوان الدرس على الأقل'), true);
    setPromptText(readyPrompt()); setPanel(true);
  };
  const usePlan = (text) => { setPanel(false); show(text); toast(tr('تم عرض الخطة، احفظها من الزر أسفلها')); };

  const go = async () => {
    if (busy) return;
    setHistoryId(null);
    if (!f.lesson.trim() && !files.length && !f.lessonText.trim()) return toast(tr('اكتب عنوان الدرس على الأقل'), true);
    /* مفتاح Gemini الخاص على الجهاز للمسؤول وحده؛ المعلم يولّد عبر خدمة المهندس دائماً */
    const ownKey = isAdmin ? localStorage.getItem('sab3a_key') : '';
    /* حد جسم الطلب في الخادم نحو ٤٫٥ ميجابايت: نكتشف الملفات الكبيرة قبل الإرسال بدل خطأ غامض */
    if (!ownKey && files.reduce((n, x) => n + (x.data ? x.data.length : (x.text || '').length), 0) > 4200000) return toast(tr('الملفات كبيرة جداً على الخدمة، قلّل الصفحات أو استخدم البرومبت الجاهز'), true);
    setBusy(true);
    const parts = buildParts({ ...f, mode, lang: planLang, attn, phases: effPhases(), phaseModes: effPhaseModes() }, active, files);
    try {
      if (ownKey) { const r = await generate(ownKey, model || 'gemini-2.5-flash', parts); show(r.text); }
      else {
        const { result: r, err, attempts } = await generateWithRetry(
          () => generateRemote({ token: session.token, model, parts }),
          { onRetry: (n) => { setAi('retry'); setRetryN(n); } },
        );
        if (err) { setAi(isAiDown(null, err) ? 'down' : 'ok'); throw err; }
        if (!r.ok) {
          setAi(isAiDown(r) ? 'down' : 'ok');
          toast(remoteError(r), true);
          if (isAiDown(r)) { setPromptText(readyPrompt()); }
          if (r.error === 'unauthorized') expired();
        } else {
          setAi('ok');
          let txt = r.text;
          /* رد ناقص (مثلاً كلمة واحدة بسبب نص مضلل في الملاحظات): محاولة ثانية ثم رسالة واضحة بدل عرضه كخطة */
          if (!looksComplete(txt)) {
            const again = await generateWithRetry(() => generateRemote({ token: session.token, model, parts }), { onRetry: () => {} });
            txt = again.result && again.result.ok ? again.result.text : '';
          }
          if (looksComplete(txt)) { show(txt); logEvent(session.token, 'plan', { lesson: f.lesson, subject: f.subject, grade: f.grade }); }
          else { toast(tr('جاء الرد ناقصاً من الذكاء الاصطناعي، عدّل الملاحظات وأعد المحاولة أو استخدم البرومبت الجاهز'), true); setPromptText(readyPrompt()); }
        }
      }
    } catch (e) { toast(e.name === 'AbortError' ? tr('استغرق التوليد وقتاً طويلاً، حاول مرة أخرى') : e.status ? friendlyError(e) : tr('لا يوجد اتصال بالخدمة، يمكنك استخدام القالب السريع'), true); }
    setBusy(false);
  };

  /* planValue قد يأتي نصاً من «حفظ التعديل»؛ أي شيء آخر (حدث ضغط زر) يُتجاهل ويُحفظ نص الخطة الحالي */
  const saveHist = async (planValue) => {
    const text = typeof planValue === 'string' ? planValue : plan;
    if (!String(text || '').trim()) return;
    const saved = await addHistory({ id: historyId || undefined, mode, t: Date.now(), lesson: f.lesson.trim() || tr('درس'), subj: f.subject, plan: text, form: { ...f }, files, phases: effPhases(), phaseModes: Object.fromEntries(PHASES.map((p) => [p.id, phaseMode(p.id)])), attn, lang: planLang });
    setHistoryId(saved.id);
    if (!saved.saved) toast(tr('تعذر حفظ الخطة في هذا الجهاز، حرر مساحة ثم أعد المحاولة'), true);
    else if (saved.filesOmitted) toast(tr('حُفظت الخطة، لكن ملفات الدرس الكبيرة لم تحفظ. احتفظ بالملفات الأصلية لإرفاقها عند فتح الخطة.'), true);
    else toast(tr('حُفظت الخطة في المحفوظات'));
  };
  const copy = async () => { const ok = await writeClipboard(plan); toast(tr(ok ? 'تم نسخ الخطة' : 'تعذر النسخ'), !ok); };
  const projRef = useRef();
  const saveProject = async () => {
    const text = serializeProject({ form: f, mode, active, plan, lang: planLang, attn, phases: effPhases(), phaseModes: Object.fromEntries(PHASES.map((p) => [p.id, phaseMode(p.id)])) });
    const name = projectFileName(f.lesson);
    const viaDownload = () => {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    try {
      let done = false;
      if (typeof window.showSaveFilePicker === 'function') {
        try {
          const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Mohandis project', accept: { 'application/json': ['.json'] } }] });
          const w = await h.createWritable(); await w.write(text); await w.close(); done = true;
        } catch (e) { if (e && e.name === 'AbortError') return; /* منع أمني أو متصفح لا يدعم: ننزل الملف عادياً */ }
      }
      if (!done) viaDownload();
      toast(tr('تم حفظ المشروع في ملف'));
    } catch (e) { if (e && e.name === 'AbortError') return; toast(tr('تعذر حفظ الملف'), true); }
  };
  const openProject = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return toast(tr(PROJECT_ERR.too_big), true);
    let text; try { text = await file.text(); } catch { return toast(tr('تعذر قراءة الملف'), true); }
    const r = parseProject(text);
    if (!r.ok) return toast(tr(PROJECT_ERR[r.error] || PROJECT_ERR.not_project), true);
    const p = r.project;
    setAttn(p.attn); setBaseMode(p.mode); setPhases(normPhases(p.phases)); setPhaseModes(p.phaseModes || {}); setF(p.form); setFiles([]);
    if (p.plan) show(p.plan); else setView('form');
    toast(tr('تم فتح المشروع'));
  };
  const onDur = (e) => setF((s) => ({ ...s, duration: toAr(fromAr(e.target.value)).replace(/[^0-9٠-٩]/g, '') }));
  const onDurBlur = () => setF((s) => { let n = parseInt(fromAr(s.duration), 10); if (!n || n < 20) n = 45; if (n > 120) n = 120; return { ...s, duration: toAr(n) }; });

  return (
    <div className="planner" data-view={view}>
      <div className="planner-form stack">
        <div className={'ai-status ' + ai} role="status" aria-live="polite">
          <span className="ai-dot" aria-hidden="true" />
          <span>{ai === 'retry' ? tr('الخدمة مشغولة، نعيد المحاولة تلقائياً ({n}/{t})', { n: retryN, t: 3 }) : ai === 'down' ? tr('المهندس مشغول الآن، استخدم البرومبت الجاهز وستحصل على نفس الخطة') : tr('المهندس يعمل')}</span>
        </div>
        <Card className="stack scn-card">
          <SectionTitle icon="sparkles">{tr('اختر نوع حصتك')}</SectionTitle>
          <div className="scn-grid" role="radiogroup" aria-label={tr('اختر نوع حصتك')}>
            {SCENARIOS.map((sc) => (
              <button key={sc.id} type="button" role="radio" aria-checked={scn === sc.id} className={'scn' + (scn === sc.id ? ' on' : '')} onClick={() => applyScenario(sc)}>
                <span className="scn-ic"><Icon name={sc.icon} size={21} /></span>
                <span className="scn-tx"><b>{tr(sc.name)}</b><small>{tr(sc.hint)}</small></span>
              </button>
            ))}
          </div>
        </Card>
        <Card className="stack">
          <div className="project-bar no-print">
            <Button icon="folderOpen" onClick={() => projRef.current.click()}>{tr('فتح مشروع')}</Button>
            <Button icon="download" onClick={saveProject}>{tr('حفظ المشروع')}</Button>
            <input ref={projRef} type="file" hidden onChange={openProject} aria-label={tr('فتح مشروع')} />
          </div>
          <SectionTitle n={tr('١')}>{tr('معلومات الدرس')}</SectionTitle>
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
            <span className="muted tiny">{tr('حتى ١٠ ملفات أو صفحات، والصور تُضغط على جهازك')}</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*,.pdf,.docx,.txt,.md" multiple hidden onChange={onFiles} />
          {files.length > 0 && <div className="files">{files.map((x, i) => (
            <span className="file-chip" key={i}><Icon name={fileIcon(x.kind)} size={16} /><span className="nm">{x.pg ? `${tr("صفحة")} ${toAr(x.pg)} · ${x.name}` : x.name}</span>
              <button type="button" aria-label={tr('إزالة')} onClick={() => setFiles(files.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button></span>
          ))}</div>}
          {(files.length > 0 || f.lessonText.trim()) && <div className="src-note"><Icon name="book" size={16} />{tr('ستُبنى الخطة على هذا الملف وحده: أمثلته وتمارينه وأرقام صفحاته، دون إضافة من خارجه')}</div>}
          <Field label={tr('أو الصق نص الدرس أو أهدافه')}><Textarea maxLength={20000} value={f.lessonText} onChange={set('lessonText')} placeholder={tr('الصق هنا نص الدرس من دليل المعلم…')} /></Field>
        </Card>

        <Card className="stack">
          <SectionTitle n={tr('٣')}>{tr('المحفزات المطلوبة')}</SectionTitle>
          <div className="phases">
            {PHASES.map((p) => (
              <div key={p.id} className="phase">
                <div className="phase-h">{tr(p.label)}</div>
                <div className="chips phase-modes" role="radiogroup" aria-label={tr('نمط المرحلة')}>
                  {[['inperson', 'حضوري'], ['online', 'أونلاين'], ['both', 'الاثنان معاً']].map(([id, lb]) => <button key={id} type="button" role="radio" aria-checked={phaseMode(p.id) === id} className={'chip' + (phaseMode(p.id) === id ? ' on' : '')} onClick={() => setPhaseModes((x) => ({ ...x, [p.id]: id }))}>{tr(lb)}</button>)}
                </div>
                <TriggerPicker label={tr(p.label)} options={phaseList(p.id)} value={phaseIds(p.id)} onToggle={(id) => setPhases((x) => { const cur = (x[p.id] || []).filter((i) => phaseList(p.id).some((y) => y.id === i)); const nx = cur.includes(id) ? cur.filter((i) => i !== id) : [...cur, id]; const n = { ...x, [p.id]: nx }; if (!nx.length) delete n[p.id]; return n; })} />
              </div>
            ))}
          </div>
          <button type="button" role="switch" aria-checked={attn} className={'attn-switch' + (attn ? ' on' : '')} onClick={() => setAttn(!attn)}>
            <span className="attn-knob" aria-hidden="true" />
            <span className="attn-tx"><b>{tr('هندسة الانتباه (منهجية المحاضرة)')}</b><small>{tr('تضيف للخطة: خريطة الانتباه، فلاتر المحفزات، توقيت الفيديو والسؤال المرساة، دورات الانتباه، اللعبة متعددة المراحل، والكشف النهائي. أوقفها لتحصل على الخطة المعتادة كما كانت.')}</small></span>
          </button>
          {isAdmin && models.length > 0 && (
            <Field label={tr('النموذج (غيّره إذا وصلت الحد المؤقت)')}>
              <Select value={model} onChange={(e) => { setModel(e.target.value); localStorage.setItem('sab3a_model', e.target.value); }}>
                {models.map((m) => <option key={m.id} value={m.id} disabled={optionDisabled(m)}>{optionLabel(m, { isAdmin, lang })}</option>)}
              </Select>
              {isAdmin && (
                <>
                  <div className="quota-list" aria-label={tr('الحصة اليومية لكل نموذج')}>
                    {models.map((m) => (
                      <span key={m.id} className={'quota-item' + (m.exhausted ? ' spent' : '')}>
                        <span className="quota-name">{shortLabel(m)}</span>
                        <b>{m.exhausted ? tr('منتهٍ') : quotaCompact(m, lang)}</b>
                      </span>
                    ))}
                  </div>
                  <small className="muted tiny">{tr('المتبقي من الحصة اليومية المجانية لكل نموذج، وتُصفَّر ١١:٠٠ صباحاً بتوقيتك.')}</small>
                </>
              )}
            </Field>
          )}
          <div className="gen-actions">
          <Button variant={ai === 'down' ? 'lg' : 'primary lg'} icon="sparkles" disabled={busy} onClick={go}>{busy ? (ai === 'retry' ? tr('نعيد المحاولة…') : tr(PROG_TXT[tick % PROG_TXT.length]) + '…') : tr('ولّد الخطة الكاملة')}</Button>
          <Button variant={'lg prompt-btn' + (ai === 'down' ? ' ai-glow primary' : '')} icon="prompt" onClick={openPrompt}>{tr('برومبت جاهز')}</Button>
          <Button icon="clock" onClick={() => { setHistoryId(null); show(buildTemplate({ ...f, mode, lang: planLang, attn, phases: effPhases(), phaseModes: effPhaseModes() }, active)); }}>{tr('قالب سريع بدون إنترنت')}</Button>
          <PromptPanel open={panel} onClose={() => setPanel(false)} prompt={promptText} hasFiles={files.length > 0} onUsePlan={usePlan} toast={toast} />
          </div>
        </Card>
      </div>

      <div className="planner-out">
        <Card className="plan-card">
          {!plan && !busy && <Empty icon="file">{tr('اكتب درسك واضغط توليد، وستظهر خطة الحصة هنا')}</Empty>}
          {busy && (
            <div className="progress" role="status">
              <div className="lights">{triggersFor(mode).slice(0, 8).map((t, i) => <span key={t.id} className={'plight' + (i <= tick % 8 ? ' lit' : '')}><Icon name={t.icon} size={20} /></span>)}</div>
              <div className="ptxt">{tr(PROG_TXT[tick % PROG_TXT.length])}…</div>
            </div>
          )}
          {plan && !busy && (
            <>
              <div className="plan-head no-print">
                <button type="button" className="btn sm back-btn" onClick={() => setView('form')}><Icon name="back" size={16} />{tr('رجوع')}</button>
                <SectionTitle icon="file">{tr('خطة الحصة')}</SectionTitle>
                <Button size="sm" icon={editingPlan ? 'check' : 'pen'} onClick={() => { if (editingPlan) { setEditingPlan(false); saveHist(plan); } else setEditingPlan(true); }}>{tr(editingPlan ? 'حفظ التعديل' : 'تعديل الخطة')}</Button>
              </div>
              {used.length > 0 && <div className="chips used no-print">{used.map((t) => <span key={t.id} className="chip on static"><Icon name={t.icon} size={15} />{tr(t.name)}</span>)}</div>}
              {editingPlan ? <Textarea className="textarea plan-edit" dir="auto" value={plan} onChange={(e) => setPlan(e.target.value)} aria-label={tr('نص الخطة للتعديل')} /> : <div id="planOut" className="plan-body" dir="auto" dangerouslySetInnerHTML={{ __html: html }} />}
              <div className="toolbar no-print">
                <Button variant="primary" icon="video" onClick={() => setHookOpen(true)}>{tr('٤ · فيديو الانتباه')}</Button>
                <Button variant="primary" icon="image" onClick={() => setActOpen(true)}>{tr('٥ · النشاط التابع للفيديو')}</Button>
                <Button variant="primary" icon="presentation" onClick={() => { setHookOpen(false); setActOpen(false); setExplainerOpen(false); setGamesOpen(false); setDeckOpen(true); }}>{tr('٦ · تصميم العرض التقديمي')}</Button>
                <Button variant="primary" icon="screen" onClick={() => { setHookOpen(false); setActOpen(false); setDeckOpen(false); setGamesOpen(false); setExplainerOpen(true); }}>{tr('٧ · برنامج الشرح')}</Button>
                <Button variant="primary" icon="games" onClick={() => { setHookOpen(false); setActOpen(false); setDeckOpen(false); setExplainerOpen(false); setGamesOpen(true); }}>{tr('٨ · تصميم الألعاب')}</Button>
                {games.length === 1 && <Button variant="primary" icon="play" onClick={() => { setHookOpen(false); setActOpen(false); setDeckOpen(false); setExplainerOpen(false); setGamesOpen(false); playGame(games[0]); }}>{tr('العب اللعبة')}</Button>}
                {games.length > 1 && <Button variant="primary" icon="play" onClick={() => { setHookOpen(false); setActOpen(false); setDeckOpen(false); setExplainerOpen(false); setGamesOpen(false); setGamesListOpen(true); }}>{tr('الألعاب ({n})', { n: toAr(games.length) })}</Button>}
                <Button variant="primary" icon="print" onClick={() => window.print()}>{tr('طباعة / PDF')}</Button>
                <FullscreenButton />
                <Button icon="copy" onClick={copy}>{tr('نسخ')}</Button>
                <Button icon="save" onClick={() => saveHist()}>{tr('حفظ')}</Button>
                <Button icon="download" onClick={saveProject}>{tr('حفظ كملف')}</Button>
                <Button icon="refresh" onClick={go}>{tr('نسخة أخرى')}</Button>
              </div>
            </>
          )}
        </Card>
      </div>

      <HookPanel open={hookOpen} onClose={() => setHookOpen(false)} plan={plan} files={files} lessonText={f.lessonText} session={session} expired={expired} model={model} toast={toast} form={f} phases={effPhases()} />
      <ActivityPanel open={actOpen} onClose={() => setActOpen(false)} plan={plan} files={files} lessonText={f.lessonText} session={session} expired={expired} model={model} toast={toast} videoPrompt={steps?.videoPrompt || ''} setVideoPrompt={steps?.setVideoPrompt} form={f} phases={effPhases()} />
      <DeckPanel open={deckOpen} onClose={() => setDeckOpen(false)} plan={plan} files={files} lessonText={f.lessonText} toast={toast} form={f} phases={effPhases()} />
      <ExplainerPanel open={explainerOpen} onClose={() => setExplainerOpen(false)} files={files} lessonText={f.lessonText} toast={toast} form={f} account={session} phases={effPhases()} />
      <GamesPanel open={gamesOpen} onClose={() => setGamesOpen(false)} plan={plan} files={files} lessonText={f.lessonText} toast={toast} form={f} games={games} onAddGame={onAddGame} onRemoveGame={onRemoveGame} onPlay={playGame} phases={effPhases()} />
      {gamesListOpen && (
        <div className="hook-step" role="dialog" aria-modal="true" aria-label={tr('ألعاب الدرس')}>
          <div className="hook-wrap">
            <div className="hook-top">
              <button type="button" className="btn sm" onClick={() => setGamesListOpen(false)}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
              <span className="hook-top-actions"><button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={() => setGamesListOpen(false)}><Icon name="close" size={20} /></button></span>
            </div>
            <div className="hook-title"><span className="hook-num">{tr('٨')}</span><div><b>{tr('ألعاب الدرس')}</b><small>{tr('اختر لعبة لتلعبها الآن')}</small></div></div>
            <GameList games={games} onPlay={playGame} />
          </div>
        </div>
      )}
      <GamePlayer open={playerOpen} onClose={() => setPlayerOpen(false)} game={playing} toast={toast} />
    </div>
  );
}
