import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TRIGGERS, SUBJECTS, GRADES, toAr, fromAr } from '../constants.js';
import { renderMarkdown } from '../markdown.js';
import { buildParts, buildTemplate, generate, friendlyError, prepareFile, remoteError } from '../plan.js';
import { getModels, generateRemote } from '../api.js';

const PROG_TXT = ['نقرأ الدرس…', 'نختار أنسب المحفزات…', 'نهندس مراحل الحصة…', 'نصمم الألعاب…', 'نضبط الأزمنة…', 'نراجع الخطة…', 'اللمسات الأخيرة…'];

export default function Planner({ toast, loadedPlan, openSettings, token, onUnauthorized }) {
  const [models, setModels] = useState([]);
  const [model, setModel] = useState(localStorage.getItem('sab3a_model') || '');
  const [f, setF] = useState({ subject: 'رياضيات', grade: 'الثاني الابتدائي', lesson: '', duration: '٤٥', notes: '', lessonText: '' });
  const [active, setActive] = useState(new Set(TRIGGERS.map((t) => t.id)));
  const [files, setFiles] = useState([]);
  const [plan, setPlan] = useState('');
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const fileRef = useRef();
  const outRef = useRef();
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    getModels().then((r) => {
      const list = (r.models || []).map((m) => (typeof m === 'string' ? { id: m, label: m } : { id: m.id, label: m.label || m.id }));
      setModels(list);
      setModel((cur) => (list.some((m) => m.id === cur) ? cur : r.default || list[0]?.id || ''));
    }).catch(() => {});
  }, []);
  useEffect(() => { if (loadedPlan) show(loadedPlan.plan); }, [loadedPlan]);
  useEffect(() => { if (!busy) return; const id = setInterval(() => setTick((t) => t + 1), 900); return () => clearInterval(id); }, [busy]);

  const show = (text) => { setPlan(toAr(text)); setTimeout(() => outRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
  const html = useMemo(() => renderMarkdown(plan), [plan]);
  const used = TRIGGERS.filter((t) => plan.includes(t.name));

  const onFiles = async (e) => {
    const list = [...e.target.files]; const next = [...files];
    for (const file of list) {
      if (next.length >= 6) { toast('الحد الأقصى ٦ ملفات', true); break; }
      try { next.push(await prepareFile(file)); } catch { toast('تعذر قراءة ' + file.name, true); }
    }
    setFiles(next); e.target.value = '';
  };

  const go = async () => {
    if (busy) return;
    if (!f.lesson.trim() && !files.length && !f.lessonText.trim()) return toast('اكتب عنوان الدرس على الأقل', true);
    setBusy(true);
    const parts = buildParts(f, active, files);
    const ownKey = localStorage.getItem('sab3a_key'); // optional advanced override
    try {
      if (ownKey) {
        const r = await generate(ownKey, model || 'gemini-2.5-flash', parts);
        show(r.text);
      } else {
        const r = await generateRemote({ token, model, parts });
        if (!r.ok) { toast(remoteError(r), true); if (r.error === 'unauthorized') onUnauthorized(); }
        else { if (r.fellBack && r.model) toast('تم التوليد بالنموذج البديل: ' + r.model); show(r.text); }
      }
    } catch (e) { toast(e.name === 'AbortError' ? 'استغرق التوليد وقتاً طويلاً — حاول مرة أخرى' : e.status ? friendlyError(e) : 'لا يوجد اتصال بالخدمة — يمكنك استخدام القالب السريع', true); }
    setBusy(false);
  };

  const saveHist = () => {
    if (!plan) return;
    let h = []; try { h = JSON.parse(localStorage.getItem('sab3a_history') || '[]'); } catch {}
    h.unshift({ t: Date.now(), lesson: f.lesson.trim() || 'درس', subj: f.subject, plan });
    localStorage.setItem('sab3a_history', JSON.stringify(h.slice(0, 10)));
    toast('حُفظت الخطة في السجل 🗂️');
  };
  const copy = async () => { try { await navigator.clipboard.writeText(plan); toast('تم نسخ الخطة ✓'); } catch { toast('تعذر النسخ', true); } };
  const toggle = (id) => setActive((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const onDur = (e) => setF((s) => ({ ...s, duration: toAr(fromAr(e.target.value)).replace(/[^0-9٠-٩]/g, '') }));
  const onDurBlur = () => setF((s) => { let n = parseInt(fromAr(s.duration), 10); if (!n || n < 20) n = 45; if (n > 120) n = 120; return { ...s, duration: toAr(n) }; });

  return (
    <>
      <div className="card">
        <h2><span className="n">١</span> معلومات الدرس</h2>
        <div className="row2">
          <div><label>المادة</label><select value={f.subject} onChange={set('subject')}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div><label>الصف</label><select value={f.grade} onChange={set('grade')}>{GRADES.map((s) => <option key={s}>{s}</option>)}</select></div>
        </div>
        <div className="row2">
          <div><label>عنوان الدرس</label><input type="text" value={f.lesson} onChange={set('lesson')} placeholder="مثال: الجمع مع إعادة التجميع" /></div>
          <div><label>زمن الحصة (بالدقائق)</label><input type="text" inputMode="numeric" value={f.duration} onChange={onDur} onBlur={onDurBlur} /></div>
        </div>
        <label>ملاحظات إضافية (اختياري): أدوات متوفرة، عدد الطلاب، نقاط تركيز…</label>
        <textarea value={f.notes} onChange={set('notes')} placeholder="مثال: عندي مكعبات وأجهزة لوحية، الفصل ٢٤ طالباً، أريد تركيزاً على استراتيجية تكوين العشرة" />

        <h2 style={{ marginTop: 18 }}><span className="n">٢</span> محتوى الدرس (اختياري لكنه يجعل الخطة أدق)</h2>
        <div className="dropzone" onClick={() => fileRef.current.click()}>
          📎 اضغط لرفع صور صفحات الكتاب أو ملف PDF أو Word<br />
          <span style={{ fontSize: 12 }}>يمكنك رفع حتى ٦ ملفات — الصور تُضغط تلقائياً على جهازك</span>
          <input ref={fileRef} type="file" accept="image/*,.pdf,.docx,.txt,.md" multiple style={{ display: 'none' }} onChange={onFiles} />
        </div>
        <div className="files">
          {files.map((x, i) => (
            <div className="fchip" key={i}>
              <span>{x.kind === 'image' ? '🖼️' : x.kind === 'pdf' ? '📕' : '📄'}</span><span className="nm">{x.name}</span>
              <span className="x" onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</span>
            </div>
          ))}
        </div>
        <div style={{ background: '#fff7e6', border: '2px solid #f2b32b', borderRadius: 12, padding: '10px 12px', marginTop: 10, fontSize: 13, lineHeight: 1.7, color: '#7a5a00' }}>
          🔒 <b>تنبيه الخصوصية:</b> التوليد المجاني عبر Gemini يرسل ما تدخله (نصاً أو صوراً أو ملفات PDF/Word) إلى خوادم Google. لا ترفع بيانات طلاب أو معلومات شخصية.
        </div>
        <label>أو الصق نص الدرس / أهدافه هنا</label>
        <textarea value={f.lessonText} onChange={set('lessonText')} placeholder="الصق هنا نص الدرس من دليل المعلم أو أهدافه…" />

        <h2 style={{ marginTop: 18 }}><span className="n">٣</span> المحفزات المطلوبة</h2>
        <div className="triggers">
          {TRIGGERS.map((t) => (
            <button key={t.id} type="button" title={t.desc} className={'tchip' + (active.has(t.id) ? ' on' : '')} onClick={() => toggle(t.id)}>
              <span className="em">{t.em}</span> {t.name}
            </button>
          ))}
        </div>
        <div className="hint">اضغط أي محفز لإيقافه. إذا أبقيتها كلها مفعّلة، سيختار الذكاء الاصطناعي أنسبها للدرس ويوزعها على الحصة.</div>
        {models.length > 0 && (
          <>
            <label>النموذج (غيّره إذا وصلت الحد المؤقت)</label>
            <select value={model} onChange={(e) => { setModel(e.target.value); localStorage.setItem('sab3a_model', e.target.value); }}>
              {models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </>
        )}
        <button className="bigbtn" disabled={busy} onClick={go}>✨ ولّد الخطة الكاملة</button>
        <button className="ghostbtn" onClick={() => show(buildTemplate(f, active))}>⚡ بدون مفتاح: أنشئ قالب خطة سريع (بدون إنترنت)</button>
      </div>

      {busy && (
        <div className="card prog show">
          <div className="lights">{TRIGGERS.map((t, i) => <div key={t.id} className={'plight' + (i <= tick % 8 ? ' lit' : '')}>{t.em}</div>)}</div>
          <div className="ptxt">{PROG_TXT[tick % PROG_TXT.length]}</div>
        </div>
      )}

      {plan && (
        <div className="card" id="outCard" style={{ display: 'block' }} ref={outRef}>
          <h2>📋 خطة الحصة</h2>
          <div className="usedchips">{used.map((t) => <span key={t.id} className="tchip on" style={{ cursor: 'default' }}><span className="em">{t.em}</span> {t.name}</span>)}</div>
          <div id="planOut" dangerouslySetInnerHTML={{ __html: html }} />
          <div className="toolbar">
            <button className="tbtn" onClick={() => window.print()}>🖨️ طباعة / PDF</button>
            <button className="tbtn" onClick={copy}>📋 نسخ النص</button>
            <button className="tbtn" onClick={saveHist}>💾 حفظ في السجل</button>
            <button className="tbtn" onClick={go}>🔄 نسخة أخرى</button>
          </div>
        </div>
      )}
    </>
  );
}
