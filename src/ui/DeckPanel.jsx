import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Button } from './index.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { writeClipboard } from '../lib/clipboard.js';
import { toAr } from '../lib/constants.js';
import { lessonSourceLine } from '../lib/hook-step.js';
import { DECK_PATHS, deckPath } from '../lib/deck-step.js';
import DECK_PROMPT from '../data/deck-prompt.txt?raw';

/* الخطوة السادسة في سلسلة الحصة: تصميم العرض التقديمي (الباوربوينت) من الخطة وملف الدرس.
   البرومبت ملف بيانات مستقل (src/data/deck-prompt.txt) يُعرض ويُنسخ كما أرسله المعلم، حرفياً، بلا أي تغيير.
   المسارات في deck-step.js وكلود أولها؛ إضافة مسار ثانٍ لاحقاً لا تحتاج إعادة كتابة الشاشة. */
const NUM = ['١', '٢', '٣', '٤'];

export default function DeckPanel({ open, onClose, plan, files, lessonText, toast, form }) {
  useLang();
  const promptRef = useRef(null);
  const [pathId, setPathId] = useState(DECK_PATHS[0].id);
  const path = deckPath(pathId);
  const prompt = String(DECK_PROMPT || '');
  const meta = useMemo(() => ({ chars: prompt.length, lines: prompt.split('\n').length }), [prompt]);
  const src = lessonSourceLine(files, lessonText);
  const planText = String(plan || '');

  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const copyPrompt = async () => {
    const ok = await writeClipboard(prompt);
    toast(tr(ok ? 'تم نسخ البرومبت' : 'تعذر النسخ'), !ok);
  };
  const copyPlan = async () => {
    const ok = await writeClipboard(planText);
    toast(tr(ok ? 'تم نسخ الخطة' : 'تعذر النسخ'), !ok);
  };
  const downloadPlan = () => {
    const blob = new Blob([planText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'خطة-مهندس-الحصص.txt'; a.click();
    URL.revokeObjectURL(url); toast(tr('تم تنزيل الخطة'));
  };

  const steps = [
    tr('نزّل ملف الخطة من هذه الخطوة، وجهّز ملف الدرس الأصلي.'),
    tr('افتح {app} وارفع ملف الدرس وملف الخطة في محادثة واحدة.', { app: tr(path.name) }),
    tr('انسخ البرومبت كما هو، والصقه في نفس المحادثة، ثم أرسل.'),
    tr('نزّل العرض الناتج من {app}، أو ملف PPTX إن أنشأه.', { app: tr(path.name) }),
  ];

  return createPortal(
    <div className="hook-step" role="dialog" aria-modal="true" aria-label={tr('تصميم العرض التقديمي')}>
      <div className="hook-wrap">
        <div className="hook-top">
          <button type="button" className="btn sm" onClick={onClose}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
          <button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button>
        </div>

        <div className="hook-title">
          <span className="hook-num">{tr('٦')}</span>
          <div>
            <b>{tr('تصميم العرض التقديمي')}</b>
            <small>{tr('من الخطة وملف الدرس، بالبرومبت كما هو')}</small>
          </div>
        </div>

        <div className="hook-chain" aria-hidden="true">
          <span className="on"><Icon name="check" size={14} />{tr('١ معلومات الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٢ محتوى الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٣ المحفزات')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٤ فيديو الانتباه')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٥ النشاط التابع')}</span>
          <span className="now">{tr('٦ تصميم العرض')}</span>
        </div>

        <div className="hook-guide">
          <div className="hook-guide-h"><Icon name="info" size={17} />{tr('الطريقة: ثلاثة أشياء في محادثة واحدة')}</div>
          <ol className="pp-steps">
            {steps.map((s, i) => <li key={NUM[i]}><span>{tr(NUM[i])}</span>{s}</li>)}
          </ol>
          <p className="muted tiny">{tr('البرومبت الأصلي محفوظ كما أرسلته، دون أي تغيير.')}</p>
        </div>

        <div className="hook-choice" role="group" aria-label={tr('مسار التصميم')}>
          {DECK_PATHS.map((p, i) => (
            <button
              key={p.id} type="button" className={'hook-choice-card' + (p.id === path.id ? ' selected' : '')}
              aria-pressed={p.id === path.id} onClick={() => setPathId(p.id)}
            >
              <span className="hook-choice-num">{tr(NUM[i] || '١')}</span>
              <span><b>{tr(p.name)}</b><small>{tr(p.hint)}</small></span>
            </button>
          ))}
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('البرومبت (كما أرسلته، بدون أي تغيير)')}</b>
            <small className="muted">{tr('انسخه كما هو، والصقه في المحادثة مع الملفين')}</small>
          </div>
          <pre ref={promptRef} className="deck-prompt" dir="auto" tabIndex={0} aria-label={tr('البرومبت الأصلي')}>{prompt}</pre>
          <div className="pp-actions">
            <a className="btn primary" href={path.url} target="_blank" rel="noopener noreferrer"><Icon name={path.icon || 'sparkles'} size={19} />{tr('فتح {app}', { app: tr(path.name) })}</a>
            <Button icon="copy" onClick={copyPrompt}>{tr('نسخ البرومبت')}</Button>
            <small className="muted tiny">{tr('{n} حرفاً · {lines} سطراً', { n: toAr(meta.chars), lines: toAr(meta.lines) })}</small>
          </div>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('ملف الخطة')}</b>
            <small className="muted">{tr('ارفعه مع ملف الدرس، أو الصق نصه إن تعذّر الرفع')}</small>
          </div>
          <div className="pp-actions">
            <Button variant="primary" icon="download" disabled={!planText.trim()} onClick={downloadPlan}>{tr('تنزيل الخطة')}</Button>
            <Button icon="copy" disabled={!planText.trim()} onClick={copyPlan}>{tr('نسخ الخطة')}</Button>
          </div>
          {!planText.trim() && <p className="muted tiny">{tr('لا توجد خطة بعد: ولّد الخطة أولاً ثم عد إلى هذه الخطوة.')}</p>}
        </div>

        <div className="hook-src">
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('الدرس')}</b><span className="muted">{[(form && form.lesson) || tr('بدون عنوان'), form && form.subject, form && form.grade].filter(Boolean).join(' — ') + ' · ' + tr('مأخوذ تلقائياً من الخطة وملف الدرس')}</span></div>
          <div className="hook-src-row"><Icon name={planText.trim() ? 'check' : 'info'} size={16} /><b>{tr('خطة الدرس')}</b><span className="muted">{planText.trim() ? tr('جاهزة من البرنامج، وتُرفع مع ملف الدرس') : tr('لم تُولَّد بعد')}</span></div>
          <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والخطة مبنية على ما أدخلته')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('برومبتك')}</b><span className="muted">{tr('البرومبت الأصلي وحده، كما أرسلته')}</span></div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
