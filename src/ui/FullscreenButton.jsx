import React, { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { useToast } from '../state/toast.jsx';
import { fsElement, toggleFullscreen } from '../lib/fullscreen.js';

/* زر ملء الشاشة: أيقونة واحدة تكفي، وتتحول إلى «إنهاء ملء الشاشة» مع خروج واضح.
   يبقى ملء الشاشة حتى يخرج المعلم (بالزر أو بمفتاح Escape)، ويعمل التنقل بين الشاشات والخطوات داخله.
   إن رفض المتصفح الطلب لا يحدث شيء صامت: تظهر رسالة تشرح السبب وما يفعله بدلاً منه. */
export default function FullscreenButton({ className = '', size = 20 }) {
  useLang();
  const toast = useToast();
  const [on, setOn] = useState(() => Boolean(fsElement()));
  useEffect(() => {
    const h = () => setOn(Boolean(fsElement()));
    document.addEventListener('fullscreenchange', h);
    document.addEventListener('webkitfullscreenchange', h);
    return () => { document.removeEventListener('fullscreenchange', h); document.removeEventListener('webkitfullscreenchange', h); };
  }, []);
  const label = on ? tr('إنهاء ملء الشاشة') : tr('ملء الشاشة');
  const click = async () => {
    const r = await toggleFullscreen();
    setOn(Boolean(fsElement()));
    if (r.ok) return;
    toast(tr(r.reason === 'unsupported'
      ? 'المتصفح لا يدعم ملء الشاشة هنا. استخدم قائمة المتصفح أو أضف الصفحة إلى الشاشة الرئيسية.'
      : 'المتصفح رفض ملء الشاشة. جرّب مرة أخرى بلمسة مباشرة على الزر.'), true);
  };
  return (
    <button type="button" className={'btn icon ' + className} aria-label={label} title={label} aria-pressed={on} onClick={click}>
      <Icon name={on ? 'minimize' : 'maximize'} size={size} />
    </button>
  );
}
