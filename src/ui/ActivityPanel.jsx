import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Button } from './index.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { generateRemote } from '../lib/api.js';
import { prepareFile, remoteError, stripEmoji, stripLeak } from '../lib/plan.js';
import { ACTIVITY_LAYOUT_AR } from '../lib/activity-layout.js';
import { buildActivityPrompt, lessonBrief } from '../lib/lesson-brief.js';
import { detectLessonLang, guardBlocks } from '../lib/prompt-guard.js';
import { buildActivityMessage, buildActivityParts, buildActivityPlan, extractImagePrompt } from '../lib/activity-step.js';
import { lessonSourceLine } from '../lib/hook-step.js';
import Sample from './Sample.jsx';

const GEMINI = 'https://gemini.google.com/app';
const CHATGPT = 'https://chatgpt.com/';
const CREATE_IMAGE = 'create image';

/* الخطوة الخامسة في سلسلة الحصة: النشاط التابع للفيديو.
   نفس مسارات خطوة الفيديو: الخطة وملف الدرس وبرومبت الفيديو وبرومبت المعلم على حدة،
   أو رسالة واحدة تجمعها، أو أن ينشئ التطبيق FINAL IMAGE PROMPT عبر سلسلة التوليد الموجودة.
   الصورة نفسها تُنشأ عند المعلم في ChatGPT أو Gemini بكلمة create image. */
export default function ActivityPanel({ open, onClose, plan, files, lessonText, session, expired, model, toast, videoPrompt, setVideoPrompt, form }) {
  const { lang: uiLang } = useLang();
  const promptRef = useRef();
  const planRef = useRef();
  const videoRef = useRef();
  const layoutRef = useRef();
  const originalRef = useRef();
  const fileRef = useRef();
  const [path, setPath] = useState('combined');
  const [video, setVideo] = useState(videoPrompt || '');
  const [frame, setFrame] = useState(null);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const detected = useMemo(() => detectLessonLang({ lesson: form?.lesson, lessonText, files, plan, lang: uiLang }), [form, lessonText, files, plan, uiLang]);
  const [lang, setLang] = useState(detected);
  const guard = useMemo(() => guardBlocks({ kind: 'image', lang }), [lang]);
  const src = lessonSourceLine(files, lessonText);
  const planText = useMemo(() => buildActivityPlan({ plan }), [plan]);
  const text = useMemo(() => buildActivityMessage({ plan, files, lessonText, videoPrompt: video, frame, form, lang, guard }), [plan, files, lessonText, video, frame, form, lang, guard]);
  const promptText = useMemo(() => buildActivityPrompt({ form, plan, videoPrompt: video, lang, guard }), [form, plan, video, lang, guard]);
  const brief = useMemo(() => lessonBrief({ form, plan, videoPrompt: video, lang }), [form, plan, video, lang]);
  const imagePrompt = useMemo(() => extractImagePrompt(result), [result]);

  useEffect(() => {
    if (!open) return undefined;
    setVideo(videoPrompt || '');
    setLang(detected);
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const createPrompt = async () => {
    if (busy) return;
    if (!session?.token) { setError(tr('يلزم تسجيل الدخول لاستخدام هذا الخيار؛ يمكنك اختيار أحد المسارين الآخرين.')); return; }
    if (!String(plan || '').trim()) { setError(tr('لا توجد خطة بعد: ولّد الخطة أو افتح خطة محفوظة، ثم أعد المحاولة.')); return; }
    setBusy(true); setError(''); setResult('');
    try {
      const parts = buildActivityParts({ plan, files, lessonText, videoPrompt: video, frame, form, lang, guard });
      const r = await generateRemote({ token: session.token, model, parts });
      if (!r?.ok) {
        if (r?.error === 'unauthorized') expired?.();
        setError(tr('تعذر إنشاء البرومبت الآن. {reason} المساران الأول والثاني ما زالا متاحين.', { reason: remoteError(r) }));
      } else if (!String(r.text || '').trim()) {
        setError(tr('لم يصل نص صالح. حاول مرة أخرى أو استخدم أحد المسارين الآخرين.'));
      } else {
        setResult(stripEmoji(stripLeak(r.text)).trim());
      }
    } catch (e) {
      setError(e.name === 'AbortError' ? tr('انتهت مهلة التوليد. المساران الأول والثاني ما زالا متاحين.') : tr('تعذر الاتصال بخدمة التوليد. المساران الأول والثاني ما زالا متاحين.'));
    } finally { setBusy(false); }
  };

  const onFrame = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const r = await prepareFile(file);
      if (r && r.data) setFrame({ name: r.name, mime: r.mime || 'image/jpeg', data: r.data });
      else toast(tr('تعذر قراءة الصورة'), true);
    } catch { toast(tr('تعذر قراءة الصورة'), true); }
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

  const videoBox = (
    <div className="hook-box">
      <div className="hook-prompt-h">
        <b>{tr('برومبت الفيديو (من الخطوة ٤)')}</b>
        <small className="muted">{tr('الصقه هنا أو خذه من خطوة الفيديو، ليكمل النشاط نفس المشهد والسؤال')}</small>
      </div>
      <textarea
        ref={videoRef} className="textarea hook-text" dir="auto" value={video}
        onChange={(e) => setVideo(e.target.value)} onBlur={() => setVideoPrompt?.(video)}
        placeholder={tr('الصق هنا أمر الفيديو أو برومبت الفيديو الجاهز…')} aria-label={tr('برومبت الفيديو')}
      />
      <div className="pp-actions">
        <Button icon="copy" disabled={!video.trim()} onClick={() => copy(video, videoRef, tr('تم نسخ برومبت الفيديو'))}>{tr('نسخ برومبت الفيديو')}</Button>
        {!video.trim() && <small className="muted tiny">{tr('لم يُرفق برومبت الفيديو بعد؛ سيُبنى النشاط على الخطة وملف الدرس.')}</small>}
      </div>
    </div>
  );

  const frameBox = (
    <div className="hook-box">
      <div className="hook-prompt-h">
        <b>{tr('لقطة من الفيديو (اختياري)')}</b>
        <small className="muted">{tr('صورة من الفيديو تجعل النشاط بنفس الشخصية والألوان')}</small>
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFrame} aria-label={tr('لقطة من الفيديو (اختياري)')} />
      <div className="pp-actions">
        <Button icon="image" onClick={() => fileRef.current?.click()}>{tr('إرفاق صورة')}</Button>
        {frame && <span className="file-chip"><Icon name="image" size={16} /><span className="nm">{frame.name}</span><button type="button" aria-label={tr('إزالة')} onClick={() => setFrame(null)}><Icon name="close" size={14} /></button></span>}
      </div>
    </div>
  );

  return createPortal(
    <div className="hook-step" role="dialog" aria-modal="true" aria-label={tr('النشاط التابع للفيديو')}>
      <div className="hook-wrap">
        <div className="hook-top">
          <button type="button" className="btn sm" onClick={onClose}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
          <button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button>
        </div>

        <div className="hook-title">
          <span className="hook-num">{tr('٥')}</span>
          <div>
            <b>{tr('النشاط التابع للفيديو')}</b>
            <small>{tr('اختر طريقة الإرسال')}</small>
          </div>
        </div>

        <div className="hook-chain" aria-hidden="true">
          <span className="on"><Icon name="check" size={14} />{tr('١ معلومات الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٢ محتوى الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٣ المحفزات')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٤ فيديو الانتباه')}</span>
          <span className="now">{tr('٥ النشاط التابع')}</span>
        </div>

        <Sample
          src="/activity-sample.jpg"
          alt={tr('شكل النشاط التابع للفيديو')}
          label={tr('شكل النشاط (نموذج)')}
          note={tr('نموذج لما ستُنتجه الصورة: شريط عنوان، سؤال الفيديو، المشهد، بطاقات الاختيار، وخطوات مرقّمة. ليس نشاطاً لدرسك.')}
        />

        <div className="hook-box">
          <div className="hook-prompt-h">
            <b>{tr('ملخص الدرس الذي يُضاف تلقائياً')}</b>
            <small className="muted">{tr('يُقرأ من درسك وخطتك وبرومبت الفيديو، ويتغيّر مع كل درس')}</small>
          </div>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <b style={{ fontSize: 13 }}>{tr('لغة المخرَج')}</b>
            <div className="chips" role="radiogroup" aria-label={tr('لغة المخرَج')}>
              {[['ar', 'العربية'], ['en', 'الإنجليزية']].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={lang === id} className={'chip' + (lang === id ? ' on' : '')} onClick={() => setLang(id)}>{tr(label)}</button>
              ))}
            </div>
            <small className="muted tiny">{lang === detected ? tr('من ملف الدرس') : tr('تغيير يدوي')}</small>
          </div>
          <textarea className="textarea hook-text" dir="rtl" readOnly value={brief} aria-label={tr('ملخص الدرس الذي يُضاف تلقائياً')} onFocus={(e) => e.target.select()} />
        </div>

        <div className="hook-choice" role="group" aria-label={tr('اختر طريقة الإرسال')}>
          <button type="button" className={`hook-choice-card${path === 'separate' ? ' selected' : ''}`} aria-pressed={path === 'separate'} onClick={() => setPath('separate')}>
            <span className="hook-choice-num">١</span><span><b>{tr('ملفات وبرومبت منفصل')}</b><small>{tr('ارفع ملف الدرس والخطة في Gemini، ثم أرسل البرومبت الأصلي وحده.')}</small></span>
          </button>
          <button type="button" className={`hook-choice-card${path === 'combined' ? ' selected' : ''}`} aria-pressed={path === 'combined'} onClick={() => setPath('combined')}>
            <span className="hook-choice-num">٢</span><span><b>{tr('رسالة كاملة مرة واحدة')}</b><small>{tr('الخطة وملف الدرس والفيديو والبرومبت في نص واحد لـ Gemini أو ChatGPT.')}</small></span>
          </button>
          <button type="button" className={`hook-choice-card${path === 'app' ? ' selected' : ''}`} aria-pressed={path === 'app'} onClick={() => setPath('app')}>
            <span className="hook-choice-num">٣</span><span><b>{tr('إنشاء البرومبت للنشاط')}</b><small>{tr('يجهّز التطبيق FINAL IMAGE PROMPT لك عبر خدمة التوليد الموجودة.')}</small></span>
          </button>
        </div>

        {path === 'separate' ? (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الأول: كل شيء منفصل')}</div>
              <ol className="pp-steps">
                <li><span>{tr('١')}</span>{tr('ارفع ملف الدرس والخطة إلى Gemini أو ChatGPT بنفسك.')}</li>
                <li><span>{tr('٢')}</span>{tr('انسخ برومبت الفيديو وتخطيط الصورة، ثم البرومبت الأصلي وحده.')}</li>
                <li><span>{tr('٣')}</span>{tr('خذ FINAL IMAGE PROMPT الناتج، وأرسله مع كلمة create image لتطلع الصورة.')}</li>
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
            {videoBox}
            {frameBox}
            <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('تخطيط الصورة المطلوب')}</b><small className="muted">{tr('أضفه بعد البرومبت في نفس الرسالة')}</small></div>
              <textarea ref={layoutRef} className="textarea hook-text" dir="rtl" readOnly value={ACTIVITY_LAYOUT_AR} aria-label={tr('تخطيط الصورة المطلوب')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button icon="copy" onClick={() => copy(ACTIVITY_LAYOUT_AR, layoutRef, tr('تم نسخ التخطيط'))}>{tr('نسخ التخطيط')}</Button>
              </div>
            </div>
            <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('البرومبت (ثابت + ملخص درسك)')}</b><small className="muted">{tr('تعليماتك الثابتة، وآخر فقرة تتغيّر تلقائياً على درسك')}</small></div>
              <textarea ref={originalRef} className="textarea hook-text" dir="rtl" readOnly value={promptText} aria-label={tr('البرومبت الأصلي')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(promptText, originalRef, tr('تم نسخ البرومبت'))}>{tr('نسخ البرومبت')}</Button>
                <a className="btn" href={GEMINI} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
                <a className="btn" href={CHATGPT} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={19} />{tr('فتح ChatGPT')}</a>
              </div>
            </div>
            <p className="muted tiny">{tr('في ChatGPT أو Gemini اكتب مع الرسالة: create image')}</p>
          </>
        ) : path === 'combined' ? (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الثاني: نص واحد كامل')}</div>
              <p>{tr('انسخ النص الكامل والصقه مرة واحدة في Gemini أو ChatGPT. أرفق ملف الدرس إذا لم يكن نصه ظاهراً في الخطة.')}</p>
              <p className="muted tiny">{tr('البرنامج لا ينشئ الصورة ولا يتصل بأي نموذج في هذا المسار: هو يجهّز النص وأنت تنسخه.')}</p>
            </div>
            {videoBox}
            {frameBox}
            <div className="hook-box">
              <div className="hook-prompt-h">
                <b>{tr('الرسالة الجاهزة')}</b>
                <small className="muted">{tr('برومبتك كامل + خطة الدرس + ملف الدرس + برومبت الفيديو + تخطيط الصورة')}</small>
              </div>
              <textarea ref={promptRef} className="textarea hook-text" dir="rtl" readOnly value={text} aria-label={tr('نص الرسالة الجاهزة')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(text, promptRef, tr('تم نسخ البرومبت'))}>{tr('نسخ الرسالة كاملة')}</Button>
                <Button icon="copy" onClick={() => copy(CREATE_IMAGE, null, tr('تم نسخ create image'))}>create image</Button>
                <a className="btn" href={GEMINI} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
                <a className="btn" href={CHATGPT} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={19} />{tr('فتح ChatGPT')}</a>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('المسار الثالث: التطبيق ينشئ برومبت الصورة')}</div>
              <p>{tr('يرسل التطبيق خطتك وملف الدرس وبرومبت الفيديو وبرومبتك الأصلي عبر سلسلة التوليد الحالية، ثم يعرض FINAL IMAGE PROMPT جاهزاً. لا يفتح ChatGPT.')}</p>
              <p className="muted tiny">{tr('إذا تعذرت الخدمة أو وصلت حدها، استخدم المسار الأول أو الثاني.')}</p>
              <div className="pp-actions">
                <Button variant="primary" icon="sparkles" disabled={busy} onClick={createPrompt}>{busy ? tr('جارٍ إنشاء برومبت النشاط…') : tr('إنشاء برومبت للنشاط')}</Button>
              </div>
              {error && <p className="hook-error" role="alert">{error}</p>}
            </div>
            {result && <div className="hook-box">
              <div className="hook-prompt-h"><b>{tr('برومبت الصورة الجاهز')}</b><small className="muted">{tr('النتيجة من سلسلة التوليد الموجودة')}</small></div>
              <textarea ref={promptRef} className="textarea hook-text" dir="auto" readOnly value={result} aria-label={tr('برومبت الصورة الجاهز')} onFocus={(e) => e.target.select()} />
              <div className="pp-actions">
                <Button variant="primary" icon="copy" onClick={() => copy(imagePrompt, promptRef, tr('تم نسخ برومبت الصورة'))}>{tr('نسخ البرومبت النهائي')}</Button>
                <Button icon="copy" onClick={() => copy(result, promptRef, tr('تم نسخ الرد كاملاً'))}>{tr('نسخ الرد')}</Button>
                <Button icon="copy" onClick={() => copy(CREATE_IMAGE, null, tr('تم نسخ create image'))}>create image</Button>
                <a className="btn" href={CHATGPT} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={19} />{tr('فتح ChatGPT')}</a>
                <a className="btn" href={GEMINI} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={19} />{tr('فتح Gemini')}</a>
              </div>
              <p className="muted tiny">{tr('في ChatGPT أو Gemini اكتب مع الرسالة: create image')}</p>
            </div>}
            {videoBox}
            {frameBox}
          </>
        )}

        <div className="hook-src">
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('الدرس')}</b><span className="muted">{[(form && form.lesson) || tr('بدون عنوان'), form && form.subject, form && form.grade].filter(Boolean).join(' — ') + ' · ' + tr('مأخوذ تلقائياً من الخطة وملف الدرس')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('خطة الدرس')}</b><span className="muted">{plan ? tr('جاهزة من البرنامج، وتُنسخ كاملة داخل الرسالة') : tr('لم تُولَّد بعد')}</span></div>
          <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والخطة مبنية على ما أدخلته')}</span></div>
          <div className="hook-src-row"><Icon name={video.trim() ? 'check' : 'info'} size={16} /><b>{tr('برومبت الفيديو')}</b><span className="muted">{video.trim() ? tr('مستخدم، ليكمل النشاط نفس المشهد والسؤال') : tr('لم يُرفق بعد')}</span></div>
          <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('برومبتك')}</b><span className="muted">{path === 'separate' ? tr('البرومبت الأصلي وحده، كما أرسلته') : tr('البرومبت كما هو، بدون تغيير')}</span></div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
