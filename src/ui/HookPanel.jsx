import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import FullscreenButton from './FullscreenButton.jsx';
import { Button } from './index.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { writeClipboard } from '../lib/clipboard.js';
import { generateRemote, logEvent } from '../lib/api.js';
import { remoteError, stripEmoji, stripLeak } from '../lib/plan.js';
import { lessonSourceLine } from '../lib/hook-step.js';
import { HOOK_PROMPT_AR } from '../lib/hook-prompt.js';
import { buildVideoParts, parseVideoOutput, videoChecks, buildRepairParts, flowMeta, videoLanguageLock } from '../lib/video-prompt.js';
import VideoSamples from './VideoSamples.jsx';
import { useSteps } from '../state/steps.jsx';
import { detectLessonLang, guardBlocks } from '../lib/prompt-guard.js';
import { triggerExamplesBlock, chosenTriggerIds, EXAMPLES_END_AR } from '../lib/trigger-examples.js';

const CHATGPT = 'https://chatgpt.com/';
const FLOW = 'https://labs.google/fx/tools/flow';
const VIDS = 'https://vids.google.com/';


/* الخطوة الرابعة في سلسلة الحصة: فيديو الانتباه.
   مساران: «ملفات وبرومبت منفصل» — نص المعلم كما هو ينسخه ويأخذه إلى ChatGPT — أو «إنشاء البرومبت للفيديو»،
   وفيه يقرأ التطبيق الخطة وملف الدرس ويبني أمر فيديو كاملاً جاهزاً لـ Flow أو Vids:
   مشاهد بمدد، وصف بصري، كاميرا، صوت، نص منطوق، نص على الشاشة، نبرة، وقيود.
   المولّد في video-prompt.js، ومساره الأول لا يتغيّر. */
export default function HookPanel({ open, onClose, plan, files, lessonText, session, expired, model, toast, form, phases }) {
  const steps = useSteps();
  const { lang: uiLang } = useLang();
  const promptRef = useRef();
  const originalPromptRef = useRef();
  const outRef = useRef();
  const [result, setResult] = useState('');
  const [path, setPath] = useState('separate');
  const [videoPrompt, setVideoPrompt] = useState('');
  const [flowText, setFlowText] = useState('');
  const [videoMeta, setVideoMeta] = useState(null);
  const [checks, setChecks] = useState(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [repaired, setRepaired] = useState(false);
  const detected = useMemo(() => detectLessonLang({ lesson: form?.lesson, lessonText, files, plan, lang: uiLang }), [form, lessonText, files, plan, uiLang]);
  const [lang, setLang] = useState(detected);
  /* أمثلة المحفزات في مادة الدرس لمحفز الافتتاح: تخيّل لشكل المحفز في المادة، وليست محتوى الدرس */
  const examples = useMemo(() => triggerExamplesBlock({ subject: form?.subject, triggerIds: chosenTriggerIds(phases, { only: 'open' }), lang: 'ar', breadth: 'focus' }), [form?.subject, phases]);
  const guard = useMemo(() => [...guardBlocks({ kind: 'video', lang }), examples && [examples, EXAMPLES_END_AR].join('\n\n')].filter(Boolean), [lang, examples]);
  const guardedPrompt = useMemo(() => [...guard, HOOK_PROMPT_AR].join('\n\n'), [guard]);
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

  /* نتيجة النموذج: نفصل الأمر الجاهز عن بقية الرد، ونفحص البنود، ونصلح مرة واحدة إن نقص بند */
  const accept = (raw) => {
    const parsed = parseVideoOutput(stripEmoji(stripLeak(raw)));
    const c = videoChecks(parsed.flow, lang, parsed.anchor);
    return { parsed, c };
  };

  const createVideoPrompt = async () => {
    if (videoBusy) return;
    if (!session?.token) { setVideoError(tr('يلزم تسجيل الدخول لاستخدام هذا الخيار؛ يمكنك اختيار المسار الأول.')); return; }
    setVideoBusy(true); setVideoError(''); setVideoPrompt(''); setFlowText(''); setChecks(null); setVideoMeta(null); setRepaired(false);
    try {
      const parts = buildVideoParts({ plan, files, lessonText, form, lang, lock: videoLanguageLock(lang) });
      const r = await generateRemote({ token: session.token, model, parts });
      if (!r?.ok) {
        if (r?.error === 'unauthorized') expired?.();
        setVideoError(tr('تعذر إنشاء البرومبت الآن. {reason} المسار الأول ما زال متاحاً.', { reason: remoteError(r) }));
      } else if (!String(r.text || '').trim()) {
        setVideoError(tr('لم يصل نص صالح. حاول مرة أخرى أو استخدم المسار الأول.'));
      } else {
        let { parsed, c } = accept(r.text);
        /* محاولة إصلاح واحدة: نطلب البنود الناقصة نفسها، ونحتفظ بالأفضل من الردّين */
        if (!c.ready) {
          const missing = c.list.filter((x) => !x.ok).map((x) => x.label);
          const fix = await generateRemote({ token: session.token, model, parts: buildRepairParts({ previous: parsed.full, missing, lang, lock: videoLanguageLock(lang) }) });
          if (fix?.ok && String(fix.text || '').trim()) {
            const second = accept(fix.text);
            if (second.c.passed >= c.passed) { parsed = second.parsed; c = second.c; setRepaired(true); }
          }
        }
        setVideoPrompt(parsed.full);
        logEvent(session?.token, 'video', { lesson: form?.lesson, subject: form?.subject });
        setFlowText(parsed.flow);
        setChecks(c);
        setVideoMeta(flowMeta(parsed.flow));
        steps?.setVideoPrompt?.(parsed.full);
      }
    } catch (e) {
      setVideoError(e.name === 'AbortError' ? tr('انتهت مهلة التوليد. المسار الأول ما زال متاحاً.') : tr('تعذر الاتصال بخدمة التوليد. المسار الأول ما زال متاحاً.'));
    } finally { setVideoBusy(false); }
  };

  const copy = async (value, area, doneMsg) => {
    const ok = await writeClipboard(value);
    toast(tr(ok ? doneMsg : 'تعذر النسخ'), !ok);
  };

  return createPortal(
    <div className="hook-step" role="dialog" aria-modal="true" aria-label={tr('فيديو الانتباه (٨ ثوانٍ)')}>
      <div className="hook-wrap">
        <div className="hook-top">
          <button type="button" className="btn sm" onClick={onClose}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
          <span className="hook-top-actions"><FullscreenButton /><button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button></span>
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
          note={tr('ثلاثة مقاطع: واحد للغتي واثنان للرياضيات، من ٨ إلى ١٠ ثوانٍ، تنتهي بسؤال بلا إجابة. النماذج من فيديوهات تجريبية وليست فيديو درسك.')}
        />

        <div className="lang-row">
          <b>{tr('لغة المخرَج')}</b>
          <div className="chips" role="radiogroup" aria-label={tr('لغة المخرَج')}>
            {[['ar', 'العربية'], ['en', 'الإنجليزية']].map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={lang === id} className={'chip' + (lang === id ? ' on' : '')} onClick={() => setLang(id)}>{tr(label)}</button>
            ))}
          </div>
          <small className="muted tiny">{lang === detected ? tr('من ملف الدرس') : tr('تغيير يدوي')}</small>
        </div>

        <div className="hook-choice" role="group" aria-label={tr('اختر طريقة الإرسال')}>
          <button type="button" className={`hook-choice-card${path === 'separate' ? ' selected' : ''}`} aria-pressed={path === 'separate'} onClick={() => setPath('separate')}>
            <span className="hook-choice-num">١</span><span><b>{tr('ملفات وبرومبت منفصل')}</b><small>{tr('ارفع ملف الدرس والخطة في ChatGPT، ثم أرسل البرومبت الأصلي وحده.')}</small></span>
          </button>
          <button type="button" className={`hook-choice-card${path === 'app' ? ' selected' : ''}`} aria-pressed={path === 'app'} onClick={() => setPath('app')}>
            <span className="hook-choice-num">٢</span><span><b>{tr('إنشاء البرومبت للفيديو')}</b><small>{tr('يبني التطبيق أمر الفيديو كاملاً من الخطة وملف الدرس، جاهزاً لـ Flow أو Vids.')}</small></span>
          </button>
        </div>

        {path === 'separate' ? (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الأول: كل شيء منفصل')}</div>
              <ol className="pp-steps">
                <li><span>{tr('١')}</span>{tr('ارفع ملف الدرس والخطة إلى ChatGPT بنفسك.')}</li>
                <li><span>{tr('٢')}</span>{tr('انسخ البرومبت الأصلي وحده وأرسله في ChatGPT.')}</li>
                <li><span>{tr('٣')}</span>{tr('خذ أمر الفيديو الناتج، ثم الصقه هنا وافتح Google Vids أو Flow.')}</li>
              </ol>
              <p className="muted tiny">{tr('البرومبت محفوظ كما أرسلته، دون أي تغيير.')}</p>
            </div>
            <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('البرومبت (أصلي + تقوية)')}</b><small className="muted">{tr('نصك حرفياً، وقبله قفل اللغة والأرقام وقواعد الإخراج وأمثلة المحفزات في مادتك')}</small></div>
              <textarea ref={originalPromptRef} className="textarea hook-text" dir="rtl" readOnly value={guardedPrompt} aria-label={tr('البرومبت الأصلي')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(guardedPrompt, originalPromptRef, tr('تم نسخ البرومبت'))}>{tr('نسخ البرومبت')}</Button>
                <a className="btn" href={CHATGPT} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح ChatGPT')}</a>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الثاني: التطبيق ينشئ أمر الفيديو')}</div>
              <p>{tr('يقرأ التطبيق خطتك وملف الدرس، ويبني أمر فيديو واحداً كاملاً: المشاهد ومددها، الوصف البصري، حركة الكاميرا، الصوت، النص المنطوق، النصوص على الشاشة، النبرة، والقيود — جاهزاً للصق في Flow أو Vids. لا يفتح ChatGPT.')}</p>
              <p className="muted tiny">{tr('إذا تعذرت الخدمة أو وصلت حدها، استخدم المسار الأول.')}</p>
              <div className="pp-actions">
                <Button variant="primary" icon="sparkles" disabled={videoBusy} onClick={createVideoPrompt}>{videoBusy ? tr('جارٍ إنشاء برومبت الفيديو…') : tr('إنشاء برومبت للفيديو')}</Button>
              </div>
              {videoError && <p className="hook-error" role="alert">{videoError}</p>}
            </div>
            {flowText && <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('أمر الفيديو الجاهز')}</b><small className="muted">{tr('الصقه في Flow أو Vids كما هو، بلا تعديل')}</small></div>
              <textarea ref={promptRef} className="textarea hook-text" dir="auto" readOnly value={flowText} aria-label={tr('برومبت الفيديو الجاهز')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(flowText, promptRef, tr('تم نسخ البرومبت'))}>{tr('نسخ برومبت الفيديو')}</Button>
                <a className="btn" href={FLOW} target="_blank" rel="noopener noreferrer"><Icon name="video" size={19} />{tr('فتح Flow')}</a>
                <a className="btn" href={VIDS} target="_blank" rel="noopener noreferrer"><Icon name="play" size={19} />{tr('فتح Google Vids')}</a>
              </div>
              {videoMeta && <p className="muted tiny">{tr('{n} سطراً، {w} كلمة. النص المنطوق والنصوص على الشاشة بلغة الدرس، وجسم الأمر بالإنجليزية كما يقرأه Flow.', { n: videoMeta.lines, w: videoMeta.words })}</p>}
            </div>}
            {checks && <div className="hook-box">
              <div className="hook-prompt-h">
                <b>{tr('فحص الجاهزية')}</b>
                <small className="muted">{checks.ready ? tr('{n} من {t}: الأمر كامل وجاهز', { n: checks.passed, t: checks.total }) : tr('{n} من {t}: ينقص بند، أعد التوليد أو استخدم المسار الأول', { n: checks.passed, t: checks.total })}</small>
              </div>
              {checks.list.map((c) => (
                <div className="hook-src-row" key={c.id}>
                  <Icon name={c.ok ? 'check' : 'info'} size={16} />
                  <b>{tr(c.label)}</b>
                  <span className={c.ok ? 'muted' : 'hook-error'}>{tr(c.ok ? 'تم' : 'ناقص')}</span>
                </div>
              ))}
              {repaired && <p className="muted tiny">{tr('أُعيد بناء الأمر مرة واحدة لإكمال البنود الناقصة.')}</p>}
            </div>}
          </>
        )}

        <div className="hook-src">
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('خطة الدرس')}</b><span className="muted">{plan ? tr('جاهزة من البرنامج، وتُنسخ كاملة داخل الرسالة') : tr('لم تُولَّد بعد')}</span></div>
          <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والخطة مبنية على ما أدخلته')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('برومبتك')}</b><span className="muted">{path === 'separate' ? tr('البرومبت الأصلي وحده، كما أرسلته') : tr('البرومبت الأصلي مرجع للمنهج، ولا يُنسخ في المسار الثاني')}</span></div>
        </div>

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('بعد ما يرجع لك الأمر')}</b>
            <small className="muted">{tr('الصق أمر الفيديو هنا لتنسخه بضغطة وتفتح Google Vids أو Flow')}</small>
          </div>
          <textarea ref={outRef} className="textarea hook-out" dir="auto" value={result} onChange={(e) => setResult(e.target.value)} onBlur={() => { if (result.trim()) steps?.setVideoPrompt?.(result); }} placeholder={tr('الصق هنا أمر الفيديو الذي أعطاك إياه ChatGPT…')} aria-label={tr('أمر الفيديو')} />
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
