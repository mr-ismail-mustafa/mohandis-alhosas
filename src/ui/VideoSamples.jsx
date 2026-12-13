import React, { useEffect, useRef } from 'react';
import { tr, useLang } from '../lib/i18n.jsx';

/* مقطعان قصيران لفيديو الانتباه كعيّنة داخل الخطوة: صامتان، يعيدان التشغيل، وبملصق صورة (poster)
   حتى لا يُحمَّل شيء قبل ظهورهما في الشاشة. */
export const CLIPS = [
  { src: '/video-sample-1.mp4', poster: '/video-sample-1.jpg' },
  { src: '/video-sample-2.mp4', poster: '/video-sample-2.jpg' },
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
          <video
            key={c.src} className="sample-clip" src={c.src} poster={c.poster}
            muted loop playsInline preload="none" tabIndex={-1} disablePictureInPicture
            aria-label={tr('نموذج فيديو الانتباه {n}', { n: i + 1 })}
          />
        ))}
      </div>
      <figcaption>
        <b>{tr(label)}</b>
        {note && <small className="muted">{tr(note)}</small>}
      </figcaption>
    </figure>
  );
}
