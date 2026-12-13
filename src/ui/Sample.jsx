import React from 'react';
import Icon from './Icon.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

/* نموذج مرئي داخل الخطوة: يُظهر شكل النتيجة قبل أي عمل.
   بدون src يظهر مكان الصورة (إطار داكن مع أيقونة تشغيل) حتى تصل اللقطة الحقيقية. */
export default function Sample({ src, alt, label, note, ratio = '16 / 9' }) {
  useLang();
  return (
    <figure className="sample">
      {src ? (
        <a className="sample-frame" href={src} target="_blank" rel="noopener noreferrer" style={{ aspectRatio: ratio }}>
          <img src={src} alt={tr(alt || label)} width="960" height="540" loading="lazy" decoding="async" />
        </a>
      ) : (
        <div className="sample-frame sample-ph" style={{ aspectRatio: ratio }} role="img" aria-label={tr(alt || label)}>
          <Icon name="play" size={34} />
          <span>{tr('مكان الصورة')}</span>
        </div>
      )}
      <figcaption>
        <b>{tr(label)}</b>
        {note && <small className="muted">{tr(note)}</small>}
      </figcaption>
    </figure>
  );
}
