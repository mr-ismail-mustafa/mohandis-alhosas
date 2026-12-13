import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Button } from './index.jsx';
import { tr } from '../lib/i18n.jsx';
import { buildHookMessage, lessonSourceLine } from '../lib/hook-step.js';

const GEMINI = 'https://gemini.google.com/app';
const CHATGPT = 'https://chatgpt.com/';
const FLOW = 'https://labs.google/fx/tools/flow';

/* الخطوة الرابعة في سلسلة الحصة: فيديو الانتباه.
   تجمع الخطة الكاملة + ملف الدرس + برومبت المعلم كما أرسله في رسالة واحدة جاهزة للنسخ،
   ثم يستلم أمر Veo أو Flow الذي يرجع من Gemini أو ChatGPT لنسخه وفتح الأداة.
   لا يوجد أي اتصال بالذكاء الاصطناعي هنا: النسخ واللصق على المعلم. */
export default function HookPanel({ open, onClose, plan, files, lessonText, toast }) {
  const promptRef = useRef();
  const outRef = useRef();
  const [result, setResult] = useState('');
  const text = useMemo(() => buildHookMessage({ plan, files, lessonText }), [plan, files, lessonText]);
  const src = lessonSourceLine(files, lessonText);

  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open, onClose]);
  if (!open) return null;

  const copy = async (value, area, doneMsg) => {
    try { await navigator.clipboard.writeText(value); toast(doneMsg); }
    catch {
      const el = area?.current;
      if (el) { el.select(); try { document.execCommand('copy'); toast(doneMsg); } catch { toast(tr('تعذر النسخ'), true); } }
      else toast(tr('تعذر النسخ'), true);
    }
  };

  return createPortal(
    <div className="hook-step" role="dialog" aria-modal="true" aria-label={tr('فيديو الانتباه (٨ ثوانٍ)')}>
      <div className="hook-wrap">
        <div className="hook-top">
          <button type="button" className="btn sm" onClick={onClose}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
          <button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button>
        </div>

        <div className="hook-title">
          <span className="hook-num">{tr('٤')}</span>
          <div>
            <b>{tr('فيديو الانتباه (٨ ثوانٍ)')}</b>
            <small>{tr('الخطوة الرابعة في سلسلة الحصة: الخطة وملف الدرس وبرومبتك تصبح رسالة واحدة جاهزة للنسخ.')}</small>
          </div>
        </div>

        <div className="hook-chain" aria-hidden="true">
          <span className="on"><Icon name="check" size={14} />{tr('١ معلومات الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٢ محتوى الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٣ المحفزات')}</span>
          <span className="now">{tr('٤ فيديو الانتباه')}</span>
        </div>

        <div className="hook-guide">
          <div className="hook-guide-h"><Icon name="info" size={17} />{tr('كيف تستخدمه')}</div>
          <p>{tr('الرسالة أدناه تجمع الثلاثة معاً، فلا تحتاج تجهيز شيء بنفسك.')}</p>
          <ol className="pp-steps">
            <li><span>{tr('١')}</span>{tr('انسخ الرسالة، والصقها في Gemini أو ChatGPT، وأرفق معها صور صفحات الكتاب أو PDF.')}</li>
            <li><span>{tr('٢')}</span>{tr('سيخرج لك أمر فيديو واحد جاهز (FINAL GOOGLE FLOW PROMPT).')}</li>
            <li><span>{tr('٣')}</span>{tr('الصقه في الخانة الثانية هنا، ثم افتح Veo أو Flow والصقه هناك.')}</li>
          </ol>
          <p className="muted tiny">{tr('البرنامج لا ينشئ الفيديو ولا يتصل بأي نموذج: هو يجهّز النص وأنت تنسخه.')}</p>
        </div>

        <div className="hook-src">
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('خطة الدرس')}</b><span className="muted">{plan ? tr('جاهزة من البرنامج، وتُنسخ كاملة داخل الرسالة') : tr('لم تُولَّد بعد')}</span></div>
          <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والخطة مبنية على ما أدخلته')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('برومبتك')}</b><span className="muted">{tr('كما أرسلته، بدون تغيير، في آخر الرسالة')}</span></div>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('الرسالة الجاهزة')}</b>
            <small className="muted">{tr('برومبتك كامل + خطة الدرس كاملة + سطر ملف الدرس')}</small>
          </div>
          <textarea ref={promptRef} className="textarea hook-text" dir="rtl" readOnly value={text} aria-label={tr('نص الرسالة الجاهزة')} onFocus={(e) => e.target.select()} />
          <div className="pp-actions">
            <Button variant="primary" icon="copy" onClick={() => copy(text, promptRef, tr('تم نسخ البرومبت'))}>{tr('نسخ البرومبت')}</Button>
            <a className="btn" href={GEMINI} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
            <a className="btn" href={CHATGPT} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={19} />{tr('فتح ChatGPT')}</a>
          </div>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('بعد ما يرجع لك الأمر')}</b>
            <small className="muted">{tr('الصق أمر الفيديو هنا لتنسخه بضغطة وتفتح Veo أو Flow')}</small>
          </div>
          <textarea ref={outRef} className="textarea hook-out" dir="auto" value={result} onChange={(e) => setResult(e.target.value)} placeholder={tr('الصق هنا أمر الفيديو الذي أعطاك إياه Gemini أو ChatGPT…')} aria-label={tr('أمر الفيديو')} />
          <div className="pp-actions">
            <Button icon="copy" disabled={!result.trim()} onClick={() => copy(result, outRef, tr('تم نسخ أمر الفيديو'))}>{tr('نسخ أمر الفيديو')}</Button>
            <a className="btn" href={FLOW} target="_blank" rel="noopener noreferrer"><Icon name="video" size={19} />{tr('فتح Flow')}</a>
            <a className="btn" href={GEMINI} target="_blank" rel="noopener noreferrer"><Icon name="play" size={19} />{tr('فتح Veo داخل Gemini')}</a>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
