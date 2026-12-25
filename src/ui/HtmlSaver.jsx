import React, { useEffect, useRef, useState } from 'react';
import { Field, Input, Textarea, Button } from './index.jsx';
import Icon from './Icon.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { classifyPaste, downloadHtml, lessonFileName } from '../lib/html-saver.js';
import { loadHistory } from '../lib/history-store.js';
import { logEvent } from '../lib/api.js';
import { useSession } from '../state/session.jsx';

/* أداة تحويل كود جيميناي إلى ملف HTML — واجهة واحدة تظهر في مكانين:
   شاشة مستقلة (أيقونة الشريط)، وداخل خطوة «برنامج الشرح» تحت الأمثلة.
   المنطق كله في src/lib/html-saver.js، منقول من أداة المنصة بكل إصلاحاتها. */
export default function HtmlSaver() {
  useLang();
  const { session } = useSession();
  const [lesson, setLesson] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const boxRef = useRef(null);

  /* اسم الدرس يبدأ من آخر خطة محفوظة على الجهاز، ويقدر المعلم يغيّره */
  useEffect(() => {
    let live = true;
    loadHistory().then((rows) => {
      const first = rows && rows[0];
      if (live && first && first.lesson) setLesson((v) => (v ? v : first.lesson));
    }).catch(() => {});
    return () => { live = false; };
  }, []);

  const focusBox = () => boxRef.current?.querySelector('textarea')?.focus();

  const save = () => {
    const r = classifyPaste(code, lesson);
    if (r.kind === 'empty') {
      setMsg({ tone: 'bad', text: tr('الصندوق فاضي. الصق كود البرنامج اللي رجّعه جيميناي الأول.') });
      focusBox();
      return;
    }
    if (r.kind === 'python') {
      setMsg({ tone: 'bad', text: tr('الكود اللي في الصندوق مش HTML — شكله كود بايثون (فيه def أو import أو print). ارجع لجيميناي واكتب له: «رجّع البرنامج HTML وجافاسكريبت في ملف واحد، من غير بايثون»، والصق رده الجديد هنا. ما نزّلناش أي ملف.') });
      return;
    }
    if (r.kind === 'code') {
      setMsg({ tone: 'bad', text: tr('الكود اللي في الصندوق جافاسكريبت لوحده، مش ملف HTML. جيميناي لازم يرجّع الصفحة كاملة: اطلب منه «رجّع البرنامج HTML وجافاسكريبت في ملف واحد»، والصق رده كامل هنا. ما نزّلناش أي ملف.') });
      return;
    }
    if (r.kind === 'tags') {
      setMsg({ tone: 'bad', text: tr('الكود اللي في الصندوق مفيهوش وسوم HTML (زي <html> أو <div> أو <style>)، يعني مش برنامج شرح. اطلب من جيميناي: «رجّع البرنامج HTML وجافاسكريبت في ملف واحد»، والصق رده الجديد هنا. ما نزّلناش أي ملف.') });
      return;
    }
    const name = lessonFileName(lesson);
    downloadHtml(r.html, name);
    logEvent(session?.token, 'html', { lesson: lesson });
    if (r.truncated) {
      setMsg({ tone: 'warn', text: tr('اتنزّل ملف «{name}»، بس الكود ناقص: مفيش </html> في آخره، فممكن البرنامج ما يكمّلش. خد الكود كامل من جيميناي والصقه من الأول.', { name }) });
    } else {
      setMsg({ tone: 'ok', text: tr('اتنزّل ملف «{name}». افتحه على الجوال أو اللابتوب — البرنامج بيشتغل لوحده من غير المنصة.', { name }) });
    }
  };

  const clear = () => { setCode(''); setMsg(null); focusBox(); };

  return (
    <div className="saver">
      <p className="muted saver-intro">{tr('الصق كود البرنامج اللي رجّعه جيميناي زي ما هو، حتى لو جاي جوه أسوار ماركداون أو وراه كلام. الأداة تشيل الأسوار والكلام الزيادة، وتنزّل ملف .html باسم الدرس اللي تكتبه هنا. ولو الكود مش HTML (بايثون مثلًا) تقول لك قبل ما تنزّل أي ملف.')}</p>

      <Field label={tr('اسم الدرس (اسم الملف)')}>
        <Input value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder={tr('مثال: طرح الأعداد من رقمين')} aria-label={tr('اسم الدرس (اسم الملف)')} />
      </Field>

      <Field label={tr('كود جيميناي')}>
        <div ref={boxRef}><Textarea className="textarea saver-code" dir="auto" spellCheck={false} autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); if (msg) setMsg(null); }} placeholder={tr('الصق هنا الكود كامل…')} aria-label={tr('كود جيميناي')} /></div>
      </Field>

      <div className="saver-actions">
        <Button variant="primary" icon="download" onClick={save}>{tr('نزّل ملف HTML')}</Button>
        <Button icon="trash" onClick={clear}>{tr('تفريغ الصندوق')}</Button>
      </div>

      <p className={'saver-msg' + (msg ? ' on ' + msg.tone : '')} role="status" aria-live="polite">
        {msg && <><Icon name={msg.tone === 'ok' ? 'ok' : msg.tone === 'warn' ? 'warn' : 'fail'} size={18} /><span>{msg.text}</span></>}
      </p>

      <p className="muted tiny saver-note"><Icon name="info" size={14} /> {tr('البرنامج ملف واحد يفتح في كروم على الجوال أو اللابتوب، ويحتاج إنترنت أول مرة للخطوط والأيقونات.')}</p>
    </div>
  );
}
