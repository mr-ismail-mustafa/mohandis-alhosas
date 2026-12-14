import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Button } from './index.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { generateRemote } from '../lib/api.js';
import { remoteError, stripEmoji, stripLeak } from '../lib/plan.js';
import { buildHookVideoParts, buildHookMessage, buildHookPlan, lessonSourceLine } from '../lib/hook-step.js';
import { HOOK_PROMPT_AR } from '../lib/hook-prompt.js';
import VideoSamples from './VideoSamples.jsx';
import { useSteps } from '../state/steps.jsx';
import { detectLessonLang, guardBlocks } from '../lib/prompt-guard.js';

const GEMINI = 'https://gemini.google.com/app';
const CHATGPT = 'https://chatgpt.com/';
const FLOW = 'https://labs.google/fx/tools/flow';
const VIDS = 'https://vids.google.com/';


/* الخطوة الرابعة في سلسلة الحصة: فيديو الانتباه.
   تتيح مسارين: الخطة والملف والبرومبت كلٌ على حدة، أو رسالة واحدة تجمعها،
   ثم يستلم أمر الفيديو الذي يرجع من Gemini أو ChatGPT لنسخه وفتحه في Google Vids أو Flow.
   لا يوجد أي اتصال بالذكاء الاصطناعي هنا: النسخ واللصق على المعلم. */
export default function HookPanel({ open, onClose, plan, files, lessonText, session, expired, model, toast, form }) {
  const steps = useSteps();
  const { lang: uiLang } = useLang();
  const promptRef = useRef();
  const planRef = useRef();
  const originalPromptRef = useRef();
  const outRef = useRef();
  const [result, setResult] = useState('');
  const [path, setPath] = useState('combined');
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState('');
  const detected = useMemo(() => detectLessonLang({ lesson: form?.lesson, lessonText, files, plan, lang: uiLang }), [form, lessonText, files, plan, uiLang]);
  const [lang, setLang] = useState(detected);
  const guard = useMemo(() => guardBlocks({ kind: 'video', lang }), [lang]);
  const guardedPrompt = useMemo(() => [...guard, HOOK_PROMPT_AR].join('\n\n'), [guard]);
  const text = useMemo(() => buildHookMessage({ plan, files, lessonText, guard }), [plan, files, lessonText, guard]);
  const planText = useMemo(() => buildHookPlan({ plan }), [plan]);
  const src = lessonSourceLine(files, lessonText);

  useEffect(() => {
    if (!open) return undefined;
    setLang(detected);
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open, onClose]);
  if (!open) return null;

  const createVideoPrompt = async () => {
    if (videoBusy) return;
    if (!session?.token) { setVideoError(tr('يلزم تسجيل الدخول لاستخدام هذا الخيار؛ يمكنك اختيار أحد المسارين الآخرين.')); return; }
    setVideoBusy(true); setVideoError(''); setVideoPrompt('');
    try {
      const parts = buildHookVideoParts({ plan, files, lessonText, guard });
      const r = await generateRemote({ token: session.token, model, parts });
      if (!r?.ok) {
        if (r?.error === 'unauthorized') expired?.();
        setVideoError(tr('تعذر إنشاء البرومبت الآن. {reason} المساران الأول والثاني ما زالا متاحين.', { reason: remoteError(r) }));
      } else if (!String(r.text || '').trim()) {
        setVideoError(tr('لم يصل نص صالح. حاول مرة أخرى أو استخدم أحد المسارين الآخرين.'));
      } else {
        const clean = stripEmoji(stripLeak(r.text)).trim();
        setVideoPrompt(clean);
        steps?.setVideoPrompt?.(clean);
      }
    } catch (e) {
      setVideoError(e.name === 'AbortError' ? tr('انتهت مهلة التوليد. المساران الأول والثاني ما زالا متاحين.') : tr('تعذر الاتصال بخدمة التوليد. المساران الأول والثاني ما زالا متاحين.'));
    } finally { setVideoBusy(false); }
  };

  const downloadPlan = () => {
    const blob = new Blob([planText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'خطة-مهندس-الحصص.txt'; a.click();
    URL.revokeObjectURL(url); toast(tr('تم تنزيل الخطة'));
  };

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
            <small>{tr('اختر طريقة الإرسال')}</small>
          </div>
        </div>

        <div className="hook-chain" aria-hidden="true">
          <span className="on"><Icon name="check" size={14} />{tr('١ معلومات الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٢ محتوى الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٣ المحفزات')}</span>
          <span className="now">{tr('٤ فيديو الانتباه')}</span>
        </div>

        <VideoSamples
          label={tr('شكل الفيديو (نموذج)')}
          note={tr('مقطعان من فيديو الانتباه: ٨ ثوانٍ تنتهي بسؤال بلا إجابة. النماذج من فيديوهات تجريبية وليست فيديو درسك.')}
        />

        <div className="hook-choice" role="group" aria-label={tr('اختر طريقة الإرسال')}>
          <button type="button" className={`hook-choice-card${path === 'separate' ? ' selected' : ''}`} aria-pressed={path === 'separate'} onClick={() => setPath('separate')}>
            <span className="hook-choice-num">١</span><span><b>{tr('ملفات وبرومبت منفصل')}</b><small>{tr('ارفع ملف الدرس والخطة في Gemini، ثم أرسل البرومبت الأصلي وحده.')}</small></span>
          </button>
          <button type="button" className={`hook-choice-card${path === 'combined' ? ' selected' : ''}`} aria-pressed={path === 'combined'} onClick={() => setPath('combined')}>
            <span className="hook-choice-num">٢</span><span><b>{tr('رسالة كاملة مرة واحدة')}</b><small>{tr('الخطة وملف الدرس والبرومبت في نص واحد لـ Gemini أو ChatGPT.')}</small></span>
          </button>
          <button type="button" className={`hook-choice-card${path === 'app' ? ' selected' : ''}`} aria-pressed={path === 'app'} onClick={() => setPath('app')}>
            <span className="hook-choice-num">٣</span><span><b>{tr('إنشاء البرومبت للفيديو')}</b><small>{tr('يجهّز التطبيق برومبت الفيديو لك عبر خدمة التوليد الموجودة.')}</small></span>
          </button>
        </div>

        {path === 'separate' ? (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الأول: كل شيء منفصل')}</div>
              <ol className="pp-steps">
                <li><span>{tr('١')}</span>{tr('ارفع ملف الدرس والخطة إلى Gemini بنفسك.')}</li>
                <li><span>{tr('٢')}</span>{tr('انسخ البرومبت الأصلي وحده وأرسله في Gemini.')}</li>
                <li><span>{tr('٣')}</span>{tr('خذ أمر الفيديو الناتج، ثم الصقه هنا وافتح Google Vids أو Flow.')}</li>
              </ol>
              <p className="muted tiny">{tr('البرومبت محفوظ كما أرسلته، دون أي تغيير.')}</p>
            </div>
            <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('الخطة وحدها')}</b><small className="muted">{tr('نزّل الخطة وارفعها إلى Gemini مع ملف الدرس')}</small></div>
              <textarea ref={planRef} className="textarea hook-text" dir="rtl" readOnly value={planText} aria-label={tr('نص الخطة')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="download" onClick={downloadPlan}>{tr('تنزيل الخطة')}</Button>
                <Button icon="copy" onClick={() => copy(planText, planRef, tr('تم نسخ الخطة'))}>{tr('نسخ الخطة')}</Button>
              </div>
            </div>
            <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('البرومبت (أصلي + تقوية)')}</b><small className="muted">{tr('نصك حرفياً، وقبله قفل اللغة والأرقام وقواعد الإخراج')}</small></div>
              <textarea ref={originalPromptRef} className="textarea hook-text" dir="rtl" readOnly value={guardedPrompt} aria-label={tr('البرومبت الأصلي')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(guardedPrompt, originalPromptRef, tr('تم نسخ البرومبت'))}>{tr('نسخ البرومبت')}</Button>
                <a className="btn" href={GEMINI} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
              </div>
            </div>
          </>
        ) : path === 'combined' ? (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الثاني: نص واحد كامل')}</div>
              <p>{tr('انسخ النص الكامل والصقه مرة واحدة في Gemini أو ChatGPT. أرفق ملف الدرس إذا لم يكن نصه ظاهراً في الخطة.')}</p>
              <p className="muted tiny">{tr('البرنامج لا ينشئ الفيديو ولا يتصل بأي نموذج: هو يجهّز النص وأنت تنسخه.')}</p>
            </div>
            <div className="hook-box">
              <div className="hook-prompt-h">
                <b>{tr('الرسالة الجاهزة')}</b>
                <small className="muted">{tr('برومبتك كامل + خطة الدرس كاملة + سطر ملف الدرس')}</small>
              </div>
              <textarea ref={promptRef} className="textarea hook-text" dir="rtl" readOnly value={text} aria-label={tr('نص الرسالة الجاهزة')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(text, promptRef, tr('تم نسخ البرومبت'))}>{tr('نسخ الرسالة كاملة')}</Button>
                <a className="btn" href={GEMINI} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
                <a className="btn" href={CHATGPT} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={19} />{tr('فتح ChatGPT')}</a>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الثالث: التطبيق ينشئ برومبت الفيديو')}</div>
              <p>{tr('يرسل التطبيق خطتك وملف الدرس وبرومبتك الأصلي عبر سلسلة التوليد الحالية، ثم يعرض برومبت فيديو جاهزاً. لا يفتح Gemini أو ChatGPT.')}</p>
              <p className="muted tiny">{tr('إذا تعذرت الخدمة أو وصلت حدها، استخدم المسار الأول أو الثاني.')}</p>
              <div className="pp-actions">
                <Button variant="primary" icon="sparkles" disabled={videoBusy} onClick={createVideoPrompt}>{videoBusy ? tr('جارٍ إنشاء برومبت الفيديو…') : tr('إنشاء برومبت للفيديو')}</Button>
              </div>
              {videoError && <p className="hook-error" role="alert">{videoError}</p>}
            </div>
            {videoPrompt && <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('برومبت الفيديو الجاهز')}</b><small className="muted">{tr('النتيجة من سلسلة التوليد الموجودة')}</small></div>
              <textarea ref={promptRef} className="textarea hook-text" dir="auto" readOnly value={videoPrompt} aria-label={tr('برومبت الفيديو الجاهز')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(videoPrompt, promptRef, tr('تم نسخ البرومبت'))}>{tr('نسخ برومبت الفيديو')}</Button>
                <a className="btn" href={FLOW} target="_blank" rel="noopener noreferrer"><Icon name="video" size={19} />{tr('فتح Flow')}</a>
                <a className="btn" href={VIDS} target="_blank" rel="noopener noreferrer"><Icon name="play" size={19} />{tr('فتح Google Vids')}</a>
              </div>
            </div>}
          </>
        )}

        <div className="hook-src">
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('خطة الدرس')}</b><span className="muted">{plan ? tr('جاهزة من البرنامج، وتُنسخ كاملة داخل الرسالة') : tr('لم تُولَّد بعد')}</span></div>
          <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والخطة مبنية على ما أدخلته')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('برومبتك')}</b><span className="muted">{path === 'separate' ? tr('البرومبت الأصلي وحده، كما أرسلته') : tr('البرومبت كما هو، بدون تغيير')}</span></div>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('بعد ما يرجع لك الأمر')}</b>
            <small className="muted">{tr('الصق أمر الفيديو هنا لتنسخه بضغطة وتفتح Google Vids أو Flow')}</small>
          </div>
          <textarea ref={outRef} className="textarea hook-out" dir="auto" value={result} onChange={(e) => setResult(e.target.value)} onBlur={() => { if (result.trim()) steps?.setVideoPrompt?.(result); }} placeholder={tr('الصق هنا أمر الفيديو الذي أعطاك إياه Gemini أو ChatGPT…')} aria-label={tr('أمر الفيديو')} />
          <div className="pp-actions">
            <Button icon="copy" disabled={!result.trim()} onClick={() => copy(result, outRef, tr('تم نسخ أمر الفيديو'))}>{tr('نسخ أمر الفيديو')}</Button>
            <a className="btn" href={FLOW} target="_blank" rel="noopener noreferrer"><Icon name="video" size={19} />{tr('فتح Flow')}</a>
            <a className="btn" href={VIDS} target="_blank" rel="noopener noreferrer"><Icon name="play" size={19} />{tr('فتح Google Vids')}</a>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
