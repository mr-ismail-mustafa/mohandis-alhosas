import React, { useEffect, useRef } from 'react';
import { tr, useLang } from '../lib/i18n.jsx';

/* مقاطع قصيرة لفيديو الانتباه كعيّنة داخل الخطوة: صامتة، تعيد التشغيل، وبملصق صورة (poster)
   حتى لا يُحمَّل شيء قبل ظهورها في الشاشة. واحد للغتي واثنان للرياضيات. */
export const CLIPS = [
  { src: '/video-sample-arabic.mp4', poster: '/video-sample-arabic.jpg', label: 'مثال لغتي' },
  { src: '/video-sample-math-1.mp4', poster: '/video-sample-math-1.jpg', label: 'مثال رياضيات ١' },
  { src: '/video-sample-math-2.mp4', poster: '/video-sample-math-2.jpg', label: 'مثال رياضيات ٢' },
];

export default function VideoSamples({ label, note }) {
  useLang();
  const boxRef = useRef(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const clips = Array.from(box.querySelectorAll('video'));
    if (typeof IntersectionObserver !== 'function') return undefined;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const v = e.target;
        if (e.isIntersecting) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
        else v.pause();
      }
    }, { threshold: 0.3 });
    clips.forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, []);
  return (
    <figure className="sample sample-row" ref={boxRef}>
      <div className="sample-clips">
        {CLIPS.map((c, i) => (
          <div className="sample-clip-cell" key={c.src}>
            <video
              className="sample-clip" src={c.src} poster={c.poster}
              muted loop playsInline preload="none" tabIndex={-1} disablePictureInPicture
              aria-label={tr('نموذج فيديو الانتباه {n}', { n: i + 1 })}
            />
            {c.label && <small className="sample-clip-label">{tr(c.label)}</small>}
          </div>
        ))}
      </div>
      <figcaption>
        <b>{tr(label)}</b>
        {note && <small className="muted">{tr(note)}</small>}
      </figcaption>
    </figure>
  );
}
