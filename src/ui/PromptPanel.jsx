import { createPortal } from 'react-dom';
import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Button } from './index.jsx';
import { tr } from '../lib/i18n.jsx';

/* نافذة «البرومبت الجاهز»: نسخ، فتح Gemini أو ChatGPT، ثم لصق الخطة الناتجة اختيارياً لعرضها وحفظها */
export default function PromptPanel({ open, onClose, prompt, hasFiles, onUsePlan, toast }) {
  const [result, setResult] = useState('');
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
    try { await navigator.clipboard.writeText(prompt); toast(tr('تم نسخ البرومبت')); }
    catch { ref.current && ref.current.select(); try { document.execCommand('copy'); toast(tr('تم نسخ البرومبت')); } catch { toast(tr('تعذر النسخ'), true); } }
  };
  return createPortal(
    <div className="pp-back" onClick={onClose}>
      <div className="pp-sheet glass" role="dialog" aria-modal="true" aria-label={tr('البرومبت الجاهز')} onClick={(e) => e.stopPropagation()}>
        <div className="pp-head">
          <div className="pp-title"><span className="pp-ic"><Icon name="prompt" size={22} /></span><b>{tr('البرومبت الجاهز')}</b></div>
          <button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button>
        </div>
        <ol className="pp-steps">
          <li><span>{tr('١')}</span>{tr('انسخ البرومبت، مبني على اختياراتك بالضبط')}</li>
          <li><span>{tr('٢')}</span>{tr('الصقه في Gemini أو ChatGPT')}{hasFiles ? ' ' + tr('وأرفق معه ملف الدرس') : ' ' + tr('وأرفق معه ملف الدرس إن وجد')}</li>
          <li><span>{tr('٣')}</span>{tr('ستحصل على الخطة بنفس أسلوب المهندس، ويمكنك لصقها هنا لحفظها')}</li>
        </ol>
        <textarea ref={ref} className="textarea pp-text" readOnly value={prompt} aria-label={tr('نص البرومبت')} onFocus={(e) => e.target.select()} />
        <div className="pp-actions">
          <Button variant="primary" icon="copy" onClick={copy}>{tr('نسخ البرومبت')}</Button>
          <a className="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
          <a className="btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer"><Icon name="chat" size={19} />{tr('فتح ChatGPT')}</a>
        </div>
        <div className="pp-paste">
          <label>{tr('عندك الخطة الناتجة؟ الصقها هنا لعرضها وحفظها (اختياري)')}</label>
          <textarea className="textarea" value={result} maxLength={60000} onChange={(e) => setResult(e.target.value)} placeholder={tr('الصق الخطة هنا…')} />
          <Button icon="file" disabled={result.trim().length < 20} onClick={() => { onUsePlan(result); setResult(''); }}>{tr('اعرض الخطة')}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
