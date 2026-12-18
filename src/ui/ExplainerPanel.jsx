import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import FullscreenButton from './FullscreenButton.jsx';
import { Button, Field, Input, Select } from './index.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { writeClipboard } from '../lib/clipboard.js';
import { toAr } from '../lib/constants.js';
import { lessonSourceLine } from '../lib/hook-step.js';
import {
  EXPLAINER_SUBJECTS, EXPLAINER_STAGES, EXPLAINER_APPS, EXPLAINER_FEATURES,
  buildExplainerPrompt, explainerSeed, gradesOf,
} from '../lib/explainer-step.js';
import { EXPLAINER_EXAMPLES } from '../lib/explainer-examples.js';
import EXPLAINER_PROMPT from '../data/explainer-prompt.txt?raw';

/* الخطوة السابعة في سلسلة الحصة: برنامج الشرح.
   لوحة تخصيص بخمسة اختيارات (المادة، المرحلة، الصف، الفئة، اسم الدرس) تبني البرومبت لحظياً،
   والبرومبت ملف بيانات مستقل (src/data/explainer-prompt.txt) يُعرض ويُنسخ كما هو.
   الاختيارات تبدأ من معلومات الدرس في شاشة الإنشاء، ويغيّرها المعلم كما يشاء. */
const NUM = ['١', '٢', '٣', '٤'];
const STEP_NO = '٧';

export default function ExplainerPanel({ open, onClose, files, lessonText, toast, form, account }) {
  useLang();
  const [sel, setSel] = useState(() => explainerSeed(form, account));
  const promptRef = useRef(null);
  const copyRef = useRef(null);

  /* الحساب قبل الشرط: لا خطافات بعد return، وإلا تغيّر عددها بين عرضين */
  const prompt = useMemo(() => buildExplainerPrompt(EXPLAINER_PROMPT, sel), [sel]);
  const meta = useMemo(() => ({ chars: prompt.length, lines: prompt.split('\n').length }), [prompt]);

  useEffect(() => {
    if (!open) return undefined;
    setSel(explainerSeed(form, account));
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

        <div className="hook-src">
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('الدرس')}</b><span className="muted">{[(form && form.lesson) || tr('بدون عنوان'), form && form.subject, form && form.grade].filter(Boolean).join(' · ') + ' · ' + tr('مأخوذ تلقائياً من معلومات الدرس')}</span></div>
          <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والبرومبت مبني على ما أدخلته')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('البرومبت')}</b><span className="muted">{tr('الأصل وحده، كما أرسلته')}</span></div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
