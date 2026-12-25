import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import FullscreenButton from './FullscreenButton.jsx';
import { Button, Field, Input, Select, Textarea } from './index.jsx';
import HtmlSaver from './HtmlSaver.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { writeClipboard } from '../lib/clipboard.js';
import { logEvent } from '../lib/api.js';
import { useSession } from '../state/session.jsx';
import { toAr } from '../lib/constants.js';
import { prepareFile } from '../lib/plan.js';
import { readBookPages, pagesTooBig } from '../lib/book-text.js';
import { lessonSourceLine } from '../lib/hook-step.js';
import {
  EXPLAINER_SUBJECTS, EXPLAINER_STAGES, EXPLAINER_APPS, EXPLAINER_FEATURES,
  buildExplainerPrompt, explainerSeed, gradesOf,
} from '../lib/explainer-step.js';
import { EXPLAINER_EXAMPLES } from '../lib/explainer-examples.js';
import { triggerExamplesBlock, chosenTriggerIds, EXAMPLES_END_AR } from '../lib/trigger-examples.js';
import EXPLAINER_PROMPT from '../data/explainer-prompt.txt?raw';

/* الخطوة السابعة في سلسلة الحصة: برنامج الشرح.
   لوحة تخصيص بخمسة اختيارات (المادة، المرحلة، الصف، الفئة، اسم الدرس) تبني البرومبت لحظياً،
   والبرومبت ملف بيانات مستقل (src/data/explainer-prompt.txt) يُعرض ويُنسخ كما هو.
   الاختيارات تبدأ من معلومات الدرس في شاشة الإنشاء، ويغيّرها المعلم كما يشاء. */
const NUM = ['١', '٢', '٣', '٤'];
const STEP_NO = '٧';

export default function ExplainerPanel({ open, onClose, files, lessonText, toast, form, account, phases }) {
  useLang();
  const { session } = useSession();
  const [sel, setSel] = useState(() => explainerSeed(form, account));
  const promptRef = useRef(null);
  const copyRef = useRef(null);
  const bookFileRef = useRef(null);
  const lessonKeyRef = useRef('');
  /* محتوى الدرس: صفحات الكتاب المرفوعة هنا + النص الذي يقرأه النظام ويعدّله المعلم.
     الخانة نص عادي يعمل بلا قراءة أيضاً، فلا تتعطّل الخطوة إن فشلت. */
  const [pages, setPages] = useState([]);
  const [bookText, setBookText] = useState('');
  const [reading, setReading] = useState(false);
  const [bookErr, setBookErr] = useState('');
  const [bookNote, setBookNote] = useState('');

  /* الحساب قبل الشرط: لا خطافات بعد return، وإلا تغيّر عددها بين عرضين */
  /* برومبت المعلم كما هو بعد تعبئة اختياراته، ثم كتلة أمثلة المحفزات في مادة الدرس (تخيّل فقط، لا تُنسخ) */
  const examples = useMemo(() => triggerExamplesBlock({ subject: sel.subject || form?.subject, triggerIds: chosenTriggerIds(phases), lang: 'ar', breadth: 'focus' }), [sel.subject, form?.subject, phases]);
  const prompt = useMemo(() => [examples, EXAMPLES_END_AR, buildExplainerPrompt(EXPLAINER_PROMPT, sel)].filter(Boolean).join('\n\n'), [sel, examples]);
  const meta = useMemo(() => ({ chars: prompt.length, lines: prompt.split('\n').length }), [prompt]);

  useEffect(() => {
    if (!open) return undefined;
    setSel(explainerSeed(form, account));
    /* درس جديد باسم مختلف: نبدأ بمحتوى فاضي حتى لا يختلط نص درس قديم بدرس جديد */
    const key = String((form && form.lesson) || '').trim();
    if (key && key !== lessonKeyRef.current) { lessonKeyRef.current = key; setPages([]); setBookText(''); setBookErr(''); setBookNote(''); }
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const src = lessonSourceLine(files, lessonText);
  const grades = gradesOf(sel.stage);
  const set = (k) => (e) => setSel((s) => ({ ...s, [k]: e.target.value }));
  const pickStage = (e) => {
    const stage = e.target.value;
    setSel((s) => ({ ...s, stage, grade: gradesOf(stage)[0] }));
  };
  const generate = () => {
    promptRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    copyRef.current?.focus({ preventScroll: true });
  };
  const copyPrompt = async () => {
    const ok = await writeClipboard(prompt);
    toast(tr(ok ? 'تم نسخ البرومبت' : 'تعذر النسخ'), !ok);
    if (ok) logEvent(session?.token, 'explainer', { lesson: sel?.lesson, subject: sel?.subject });
  };
  const copyBookText = async () => {
    const ok = await writeClipboard(bookText);
    toast(tr(ok ? 'تم نسخ نص الدرس' : 'تعذر النسخ'), !ok);
  };

  /* القراءة تعمل على الصفحات المضافة هنا، وإن لم تُضف شيئاً فعلى صفحات الكتاب المرفقة في شاشة الإنشاء */
  const attachedPages = (files || []).filter((x) => x && x.data && x.mime && (/^image\//.test(x.mime) || x.kind === 'pdf'));
  /* القراءة الأولى بعد رفع صفحات جديدة تُضاف للنص، و«أعد القراءة» يستبدل النص بقراءة جديدة
     حتى لا يتكرر النص على المعلم */
  const readPages = async (list, opts = {}) => {
    const use = (list && list.length ? list : attachedPages);
    if (!use.length) return;
    if (pagesTooBig(use)) { setBookErr(tr('الصفحات كبيرة على الخدمة، ارفع صفحة أو صفحتين في المرة')); return; }
    setReading(true); setBookErr(''); setBookNote(tr('جاري قراءة الصفحة…'));
    const r = await readBookPages({ token: account && account.token, pages: use });
    setReading(false);
    if (r.ok) {
      setBookText((prev) => (opts.replace === true || !String(prev).trim() ? r.text : prev.trimEnd() + '\n\n' + r.text));
      setBookNote(tr('تمت قراءة {n} صفحة — راجع النص وعدّله قبل النسخ', { n: toAr(use.length) }));
    } else {
      setBookNote('');
      setBookErr(r.message || tr('تعذر قراءة الصفحة الآن. اكتب النص أو الصقه بنفسك، والخطوة شغالة عادي.'));
    }
  };
  const MAX_PAGES = 6;
  const onBookFiles = async (e) => {
    const picked = [...((e.target && e.target.files) || [])];
    if (e.target) e.target.value = '';
    if (!picked.length) return;
    setBookErr('');
    const room = Math.max(0, MAX_PAGES - pages.length);
    if (!room) { setBookErr(tr('الحد الأقصى {n} صفحات في المرة، أزل صفحة قبل إضافة أخرى', { n: toAr(MAX_PAGES) })); return; }
    if (picked.length > room) setBookErr(tr('الحد الأقصى {n} صفحات في المرة، وأُخذت أول {room} صفحات', { n: toAr(MAX_PAGES), room: toAr(room) }));
    const added = [];
    for (const file of picked.slice(0, room)) {
      try {
        const r = await prepareFile(file);
        if (r && r.data) added.push(r);
      } catch { setBookErr(tr('تعذر قراءة الملف {name}', { name: file.name })); }
    }
    if (!added.length) return;
    setPages((prev) => [...prev, ...added]);
    await readPages(added);
  };

  const steps = [
    tr('جهّز الدرس: نصه أو صور صفحات الكتاب، واسم المدرسة والصف واسمك.'),
    tr('افتح {app} والصق البرومبت كامل في رسالة جديدة، دون تعديل.', { app: tr('Gemini') }),
    tr('الصق محتوى الدرس بعده في نفس الرسالة، أو ارفع صور صفحاته، ثم أرسل.'),
    tr('انسخ الكود في ملف باسم الدرس .html، وافتحه بكروم على الجوال أو اللابتوب.'),
  ];

  return createPortal(
    <div className="hook-step" role="dialog" aria-modal="true" aria-label={tr('برنامج الشرح')}>
      <div className="hook-wrap">
        <div className="hook-top">
          <button type="button" className="btn sm" onClick={onClose}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
          <span className="hook-top-actions"><FullscreenButton /><button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button></span>
        </div>

        <div className="hook-title">
          <span className="hook-num">{tr(STEP_NO)}</span>
          <div>
            <b>{tr('برنامج الشرح')}</b>
            <small>{tr('من الخطة وملف الدرس إلى برنامج تفاعلي، بالبرومبت كما هو')}</small>
          </div>
        </div>

        <div className="hook-chain" aria-hidden="true">
          <span className="on"><Icon name="check" size={14} />{tr('١ معلومات الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٢ محتوى الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٣ المحفزات')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٤ فيديو الانتباه')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٥ النشاط التابع')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٦ تصميم العرض')}</span>
          <span className="now">{tr('٧ برنامج الشرح')}</span>
        </div>

        <div className="explain-badges">
          {EXPLAINER_FEATURES.map((b) => (
            <span key={b.label} className="chip"><Icon name={b.icon} size={17} />{tr(b.label)}</span>
          ))}
        </div>

        <div className="hook-guide">
          <div className="hook-guide-h"><Icon name="info" size={17} />{tr('الطريقة: أربع خطوات')}</div>
          <ol className="pp-steps">
            {steps.map((s, i) => <li key={NUM[i]}><span>{tr(NUM[i])}</span>{s}</li>)}
          </ol>
          <p className="muted tiny">{tr('البرنامج ملف واحد يعمل بلا إنترنت، إلا الخطوط والأيقونات.')}</p>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('لوحة التخصيص')}</b>
            <small className="muted">{tr('تبدأ من حسابك ومعلومات الدرس، وغيّر ما تشاء ثم ولّد البرومبت')}</small>
          </div>
          <div className="explain-fields">
            <Field label={tr('المادة')}>
              <Select value={sel.subject} onChange={set('subject')}>
                {EXPLAINER_SUBJECTS.map((s) => <option key={s.id} value={s.id}>{tr(s.id)}</option>)}
              </Select>
            </Field>
            <Field label={tr('المرحلة')}>
              <Select value={sel.stage} onChange={pickStage}>
                {EXPLAINER_STAGES.map((s) => <option key={s.id} value={s.id}>{tr(s.id)}</option>)}
              </Select>
            </Field>
            <Field label={tr('الصف')}>
              <Select value={sel.grade} onChange={set('grade')}>
                {grades.map((g) => <option key={g} value={g}>{tr(g)}</option>)}
              </Select>
            </Field>
            <Field label={tr('الفئة')}>
              <Select value={sel.audience} onChange={set('audience')}>
                <option value="بنين">{tr('بنين')}</option>
                <option value="بنات">{tr('بنات')}</option>
              </Select>
            </Field>
            <Field className="explain-school" label={tr('المدرسة')}>
              <Input value={sel.school} onChange={set('school')} placeholder={tr('اسم المدرسة من حسابك')} autoComplete="off" maxLength={80} />
            </Field>
            <Field className="explain-teacher" label={tr('المعلم')}>
              <Input value={sel.teacher} onChange={set('teacher')} placeholder={tr('اسم المعلم من حسابك')} autoComplete="off" maxLength={60} />
            </Field>
            <Field className="explain-lesson" label={tr('اسم الدرس')}>
              <Input value={sel.lesson} onChange={set('lesson')} placeholder={tr('مثال: جمع ثلاثة أعداد')} autoComplete="off" />
            </Field>
          </div>
          <Button variant="primary" icon="sparkles" onClick={generate}>{tr('ولّد البرومبت')}</Button>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('محتوى الدرس من صور الكتاب')}</b>
            <small className="muted">{tr('ارفع صورة صفحة الكتاب، يقرأها النظام ويحوّلها نصاً، وتعدّله هنا أو تكتب نصك بنفسك')}</small>
          </div>
          <input ref={bookFileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={onBookFiles} aria-label={tr('إرفاق صورة صفحة من الكتاب')} />
          <div className="pp-actions">
            <Button icon="upload" onClick={() => bookFileRef.current?.click()} disabled={reading}>{tr('إرفاق صورة صفحة')}</Button>
            {pages.length > 0 && <Button icon="refresh" onClick={() => readPages(pages, { replace: true })} disabled={reading}>{tr('أعد القراءة')}</Button>}
            {!pages.length && attachedPages.length > 0 && <Button icon="book" onClick={() => readPages(attachedPages)} disabled={reading}>{tr('اقرأ صفحات الكتاب المرفقة ({n})', { n: toAr(attachedPages.length) })}</Button>}
            {bookText.trim() && <Button icon="copy" onClick={copyBookText}>{tr('انسخ نص الدرس')}</Button>}
          </div>
          {pages.length > 0 && (
            <div className="files">
              {pages.map((p, i) => (
                <span key={(p.name || 'page') + i} className="file-chip"><Icon name="image" size={16} /><span className="nm">{p.name}{p.pg ? ' · ' + tr('صفحة') + ' ' + toAr(p.pg) : ''}</span><button type="button" aria-label={tr('إزالة')} onClick={() => setPages(pages.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button></span>
              ))}
            </div>
          )}
          {bookNote && <div className="src-note"><Icon name={reading ? 'refresh' : 'check'} size={16} />{bookNote}</div>}
          {bookErr && <div className="src-note err"><Icon name="info" size={16} />{bookErr}</div>}
          <Field label={tr('نص الدرس (قابل للتعديل)')}>
            <Textarea className="textarea hook-text" dir="auto" maxLength={20000} value={bookText} onChange={(e) => setBookText(e.target.value)} placeholder={tr('اقرأ الصفحة أو الصق هنا نص الدرس من دليل المعلم…')} aria-label={tr('نص الدرس (قابل للتعديل)')} />
          </Field>
          <small className="muted tiny">{tr('النص هنا للصقه في المحادثة بعد البرومبت؛ والبرومبت نفسه يُنسخ كما هو بلا تعديل.')}</small>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('البرومبت الجاهز')}</b>
            <small className="muted">{tr('انسخه كما هو، والصقه في المحادثة قبل محتوى الدرس')}</small>
          </div>
          <pre ref={promptRef} className="deck-prompt" dir="auto" tabIndex={0} aria-label={tr('البرومبت الجاهز')}>{prompt}</pre>
          <div className="pp-actions">
            {EXPLAINER_APPS.map((a) => (
              <a key={a.id} className="btn primary" href={a.url} target="_blank" rel="noopener noreferrer"><Icon name={a.icon || 'sparkles'} size={19} />{tr('فتح {app}', { app: tr(a.name) })}</a>
            ))}
            <button ref={copyRef} type="button" className="btn" onClick={copyPrompt}><Icon name="copy" size={19} />{tr('نسخ البرومبت')}</button>
            <small className="muted tiny">{tr('{n} حرفاً · {lines} سطراً', { n: toAr(meta.chars), lines: toAr(meta.lines) })}</small>
          </div>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('أمثلة جاهزة')}</b>
            <small className="muted">{tr('خمسة برامج شرح تفاعلية. اضغط على الصورة تفتح البرنامج، أو نزّل الملف وافتحه على جهازك بعيد عن المنصة.')}</small>
          </div>
          <div className="ex-grid">
            {EXPLAINER_EXAMPLES.map((ex) => (
              <article key={ex.slug} className="ex-card">
                <a className="ex-shot" href={ex.file} target="_blank" rel="noopener noreferrer" aria-label={tr('افتح برنامج {name}', { name: tr(ex.title) })}>
                  <img src={ex.img} alt={tr('شاشة من داخل برنامج {name}', { name: tr(ex.title) })} width="1000" height="625" loading="lazy" />
                </a>
                <b className="ex-title">{tr(ex.title)}</b>
                <span className="ex-desc muted">{tr(ex.desc)}</span>
                <span className="ex-meta muted">{tr(ex.meta)}</span>
                <a className="btn ex-dl" href={ex.file} download><Icon name="download" size={18} />{tr('نزّل الملف')}</a>
              </article>
            ))}
          </div>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('كود جيميناي → ملف HTML')}</b>
            <small className="muted">{tr('رجّع جيميناي الكود؟ حوّله لملف HTML ينزل ويفتح على طول')}</small>
          </div>
          <HtmlSaver />
        </div>

        <div className="hook-src">
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('الدرس')}</b><span className="muted">{[(form && form.lesson) || tr('بدون عنوان'), form && form.subject, form && form.grade].filter(Boolean).join(' · ') + ' · ' + tr('مأخوذ تلقائياً من معلومات الدرس')}</span></div>
          <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والبرومبت مبني على ما أدخلته')}</span></div>
          <div className="hook-src-row"><Icon name={bookText.trim() ? 'check' : 'info'} size={16} /><b>{tr('نص الدرس')}</b><span className="muted">{bookText.trim() ? tr('{n} حرفاً جاهزة للصق', { n: toAr(bookText.trim().length) }) : tr('لا نص بعد؛ ارفع صورة صفحة أو الصق النص')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('البرومبت')}</b><span className="muted">{tr('الأصل وحده، كما أرسلته')}</span></div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
