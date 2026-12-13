import { createPortal } from 'react-dom';
import React, { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { Button } from './index.jsx';
import { tr } from '../lib/i18n.jsx';
import { HOOK_PROMPT_AR } from '../lib/hook-prompt.js';

/* نافذة «فيديو الانتباه»: تعرض برومبت المعلم كما هو بلا تغيير، ومعه شرح منفصل تماماً
   يقول للمعلم ماذا يفعل به: الخطة + ملف الدرس + البرومبت إلى Gemini أو ChatGPT.
   لا يوجد أي اتصال بالذكاء الاصطناعي هنا: النسخ واللصق على المعلم. */
export default function HookPanel({ open, onClose, toast }) {
  const ref = useRef();
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open, onClose]);
  if (!open) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(HOOK_PROMPT_AR); toast(tr('تم نسخ البرومبت')); }
    catch {
      const el = ref.current;
      if (el) { el.select(); try { document.execCommand('copy'); toast(tr('تم نسخ البرومبت')); } catch { toast(tr('تعذر النسخ'), true); } }
      else toast(tr('تعذر النسخ'), true);
    }
  };
  return createPortal(
    <div className="pp-back" onClick={onClose}>
      <div className="pp-sheet glass hook-sheet" role="dialog" aria-modal="true" aria-label={tr('فيديو الانتباه (٨ ثوانٍ)')} onClick={(e) => e.stopPropagation()}>
        <div className="pp-head">
          <div className="pp-title"><span className="pp-ic"><Icon name="video" size={22} /></span><b>{tr('فيديو الانتباه (٨ ثوانٍ)')}</b></div>
          <button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button>
        </div>

        <div className="hook-guide">
          <div className="hook-guide-h"><Icon name="info" size={17} />{tr('كيف تستخدمه')}</div>
          <p>{tr('البرومبت لا يعمل وحده: خُذه إلى Gemini أو ChatGPT ومعه حاجتان.')}</p>
          <ol className="pp-steps">
            <li><span>{tr('١')}</span>{tr('خطة الدرس من مهندس الحصص (Attention Spark Plan) التي بناها البرنامج.')}</li>
            <li><span>{tr('٢')}</span>{tr('ملف الدرس الذي بُنيت عليه الخطة: صور صفحات الكتاب أو PDF.')}</li>
            <li><span>{tr('٣')}</span>{tr('البرومبت أدناه، كما هو، في الرسالة نفسها.')}</li>
          </ol>
          <p className="muted tiny">{tr('ستحصل على أمر Google Flow جاهز للنسخ: Hero Product واحد، وسؤال واحد، وتوقيت كامل من ٠ إلى ٨ ثوانٍ. البرنامج لا ينشئ الفيديو بنفسه.')}</p>
        </div>

        <div className="hook-prompt">
          <div className="hook-prompt-h">
            <b>{tr('البرومبت كما أرسلته، بدون تغيير')}</b>
            <small className="muted">{tr('هذا هو النص الذي يُنسخ ويُلصق مع الخطة وملف الدرس')}</small>
          </div>
          <textarea ref={ref} className="textarea pp-text hook-text" dir="rtl" readOnly value={HOOK_PROMPT_AR} aria-label={tr('نص البرومبت')} onFocus={(e) => e.target.select()} />
        </div>

        <div className="pp-actions">
          <Button variant="primary" icon="copy" onClick={copy}>{tr('نسخ البرومبت')}</Button>
          <a className="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
          <a className="btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer"><Icon name="chat" size={19} />{tr('فتح ChatGPT')}</a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
