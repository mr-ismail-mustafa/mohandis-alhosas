import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Card, Spinner } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { auth, fetchSlide, downloadDeckFile, logEvent } from '../lib/api.js';
import { useSession } from '../state/session.jsx';
import { toAr } from '../lib/constants.js';
import { tr, useLang } from '../lib/i18n.jsx';

/* الشرح: شرائح للعرض داخل البرنامج فقط. تُجلب بجلسة المعلم وتُرسم على canvas، بلا زر تنزيل أو طباعة. */
export const DECKS = [
  { id: 'triggers', title: 'محفزات الانتباه (حضوري وأونلاين)', total: 67 },
  { id: 'lecture', title: 'شرح دورة هندسة الانتباه', total: 79 },
];

export default function ExplainScreen() {
  const { lang } = useLang();
  const { session, logout } = useSession();
  const [canDl, setCanDl] = useState(!!session.canDownload);
  const [dl, setDl] = useState(null);
  const [dlErr, setDlErr] = useState('');
  const rtl = lang !== 'en';
  const [deck, setDeck] = useState(DECKS[0].id);
  const [pos, setPos] = useState({ triggers: 1, lecture: 1 });
  const [state, setState] = useState('loading');
  const [full, setFull] = useState(false);
  const [tick, setTick] = useState(0);
  const canvas = useRef(null);
  const wrap = useRef(null);
  const cache = useRef(new Map());
  const reqId = useRef(0);
  const d = DECKS.find((x) => x.id === deck);
  const n = pos[deck];

  const draw = (bmp) => {
    const c = canvas.current; if (!c || !bmp) return;
    c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0);
  };
  const load = useCallback(async (dk, k) => {
    const key = dk + ':' + k;
    if (!cache.current.has(key)) {
      const blob = await fetchSlide({ token: session.token, deck: dk, n: k });
      const bmp = await createImageBitmap(blob);
      cache.current.set(key, bmp);
      if (cache.current.size > 6) { const first = cache.current.keys().next().value; cache.current.get(first)?.close?.(); cache.current.delete(first); }
    }
    return cache.current.get(key);
  }, [session.token]);

  useEffect(() => {
    const id = ++reqId.current;
    setState('loading');
    load(deck, n).then((bmp) => {
      if (id !== reqId.current) return;
      draw(bmp);
      setState('ok');
      const total = DECKS.find((x) => x.id === deck).total;
      for (const k of [n + 1, n + 2]) if (k <= total) load(deck, k).catch(() => {});
    }).catch((e) => { if (id !== reqId.current) return; if (e.code === 'unauthorized') { logout(); return; } setState('error'); });
  }, [deck, n, tick, load, logout]);

  /* الزر يظهر فقط بمنحة المسؤول؛ نتحقق من الخادم عند فتح القسم، والخادم يرفض بـ ٤٠٣ بدونها */
  useEffect(() => {
    let off = false;
    auth({ action: 'me', token: session.token }).then((r) => { if (!off && r?.ok) setCanDl(r.canDownload === true); }).catch(() => {});
    return () => { off = true; };
  }, [session.token]);
  const download = async (kind) => {
    if (dl) return;
    setDl({ kind, p: 0 }); setDlErr('');
    try {
      const { blob, name } = await downloadDeckFile({ token: session.token, deck, kind, onProgress: (p) => setDl({ kind, p }) });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      logEvent(session.token, 'download', { kind: kind, lesson: deck });
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) {
      if (e.code === 'unauthorized') { logout(); return; }
      if (e.code === 'forbidden') setCanDl(false);
      setDlErr(e.code === 'forbidden' ? tr('لا تملك صلاحية التنزيل') : tr('تعذر تنزيل الملف'));
    } finally { setDl(null); }
  };

  const go = useCallback((k) => setPos((p) => ({ ...p, [deck]: Math.max(1, Math.min(d.total, k)) })), [deck, d.total]);
  const next = () => go(n + 1); const prev = () => go(n - 1);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(String(e.key).toLowerCase())) { e.preventDefault(); return; }
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(n + (rtl ? -1 : 1)); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(n + (rtl ? 1 : -1)); }
      else if (e.key === 'Home') go(1); else if (e.key === 'End') go(d.total);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, n, rtl, d.total]);

  /* ملء الشاشة: طبقة ثابتة تغطي الشاشة كلها (تعمل على آيفون بلا واجهة fullscreen)، ونطلب الشاشة الكاملة الأصلية إن وُجدت */
  const [vh, setVh] = useState(0);
  const [vw, setVw] = useState(0);
  const [turnPref, setTurnPref] = useState(null);
  const portrait = full && vw > 0 && vh > vw;
  const turned = portrait && turnPref !== false;
  const [idle, setIdle] = useState(false);
  const idleT = useRef(0);
  const touch = useRef(null);
  const wake = useCallback(() => { setIdle(false); clearTimeout(idleT.current); idleT.current = setTimeout(() => setIdle(true), 3200); }, []);
  const nativeFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  useEffect(() => {
    if (!full) { clearTimeout(idleT.current); setIdle(false); return undefined; }
    const el = wrap.current;
    try { const p = (el?.requestFullscreen || el?.webkitRequestFullscreen)?.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch { /* iOS: يبقى الغطاء بالـCSS */ }
    const prevOv = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const size = () => { setVh(Math.round(window.visualViewport?.height || window.innerHeight)); setVw(Math.round(window.visualViewport?.width || window.innerWidth)); };
    size(); wake();
    window.addEventListener('resize', size); window.addEventListener('orientationchange', size); window.visualViewport?.addEventListener('resize', size);
    const f = () => { if (!nativeFull()) setFull(false); };
    document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f);
    return () => {
      document.body.style.overflow = prevOv;
      window.removeEventListener('resize', size); window.removeEventListener('orientationchange', size); window.visualViewport?.removeEventListener('resize', size);
      document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f);
      try { if (nativeFull()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {}); } catch { /* ignore */ }
    };
  }, [full, wake]);
  /* القماش يُعاد إنشاؤه عند التبديل، فنرسم الشريحة المخزنة مجدداً */
  useEffect(() => { draw(cache.current.get(deck + ':' + n)); }, [full]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!full) return undefined;
    const k = (e) => { if (e.key === 'Escape') setFull(false); else if (e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(n + 1); } else if (e.key === 'PageUp') { e.preventDefault(); go(n - 1); } wake(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [full, go, n, wake]);
  const toggleFull = () => setFull((f) => !f);
  const onTouchStart = (e) => { const t = e.touches[0]; touch.current = t ? { x: t.clientX, y: t.clientY } : null; };
  const onTouchEnd = (e) => {
    const s0 = touch.current; touch.current = null; const t = e.changedTouches[0]; if (!s0 || !t) return;
    const dx0 = t.clientX - s0.x, dy0 = t.clientY - s0.y;
    const dx = turned ? dy0 : dx0, dy = turned ? -dx0 : dy0; /* الشريحة المدارة: محورها الأفقي هو رأسي على الشاشة */
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { go(n + ((rtl ? dx > 0 : dx < 0) ? 1 : -1)); wake(); }
    else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) { if (idle) wake(); else { clearTimeout(idleT.current); setIdle(true); } }
  };
  const block = (e) => e.preventDefault();

  const stageEl = (
  <div className={'explain explain-stage' + (full ? ' full' : '') + (full && idle ? ' idle' : '') + (turned ? ' turned' : '')} ref={wrap} dir={rtl ? 'rtl' : 'ltr'} style={full && vh ? { height: vh + 'px' } : undefined} onContextMenu={block} onMouseMove={full ? wake : undefined} onTouchStart={full ? onTouchStart : undefined} onTouchEnd={full ? onTouchEnd : undefined}>
    <div className="explain-view">
      <canvas ref={canvas} className="explain-canvas" style={turned && vw && vh ? { width: vh + 'px', height: vw + 'px' } : undefined} aria-label={tr(d.title)} onContextMenu={block} />
      {state === 'loading' && <div className="explain-over"><Spinner /></div>}
      {state === 'error' && (
        <div className="explain-over err">
          <div>{tr('تعذر تحميل الشريحة')}</div>
          <button type="button" className="btn sm" onClick={() => setTick((t) => t + 1)}>{tr('إعادة المحاولة')}</button>
        </div>
      )}
    </div>
    <div className="explain-bar">
      <button type="button" className="btn icon" onClick={prev} disabled={n <= 1} aria-label={tr('السابق')} title={tr('السابق')}><Icon name={rtl ? 'right' : 'left'} size={22} /></button>
      <div className="explain-mid">
        <input type="range" min="1" max={d.total} value={n} onChange={(e) => go(+e.target.value)} aria-label={tr('رقم الشريحة')} />
        <div className="explain-count" dir="ltr">{toAr(n)} / {toAr(d.total)}</div>
      </div>
      <button type="button" className="btn icon" onClick={next} disabled={n >= d.total} aria-label={tr('التالي')} title={tr('التالي')}><Icon name={rtl ? 'left' : 'right'} size={22} /></button>
      {portrait && <button type="button" className="btn icon" onClick={() => setTurnPref(turned ? false : true)} aria-pressed={turned} aria-label={tr('تدوير الشريحة')} title={tr('تدوير الشريحة')}><Icon name="rotate" size={20} /></button>}
      <button type="button" className="btn icon" onClick={toggleFull} aria-label={full ? tr('إنهاء ملء الشاشة') : tr('ملء الشاشة')} title={full ? tr('إنهاء ملء الشاشة') : tr('ملء الشاشة')}><Icon name={full ? 'minimize' : 'maximize'} size={20} /></button>
    </div>
  </div>
  );
  return (
    <div className="explain" onContextMenu={block} onDragStart={block} onCopy={block} onCut={block}>
      <Card>
        <div className="chips explain-decks" role="tablist">
          {DECKS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={deck === x.id} className={'chip' + (deck === x.id ? ' on' : '')} onClick={() => setDeck(x.id)}>
              {tr(x.title)} <span className="muted tiny">({toAr(x.total)})</span>
            </button>
          ))}
        </div>
        {full ? createPortal(stageEl, document.body) : stageEl}
        {canDl && (
          <div className="explain-dl">
            {['pdf', 'pptx'].map((k) => (
              <Button key={k} size="sm" icon="download" disabled={!!dl} onClick={() => download(k)}>
                {dl?.kind === k ? tr('جارٍ التنزيل…') + ' ' + toAr(Math.round(dl.p * 100)) + '٪' : tr('تنزيل') + ' ' + (k === 'pdf' ? 'PDF' : 'PPTX')}
              </Button>
            ))}
          </div>
        )}
        {dlErr && <p className="explain-err tiny" role="alert">{dlErr}</p>}
        <p className="muted tiny explain-note"><Icon name="lock" size={14} /> {canDl ? tr('التنزيل متاح لك بإذن من المسؤول.') : tr('الشرائح للعرض داخل البرنامج فقط، ولا يمكن تنزيلها أو طباعتها.')} {lang === 'en' ? tr('الشرائح بالعربية.') : ''}</p>
      </Card>
    </div>
  );
}
