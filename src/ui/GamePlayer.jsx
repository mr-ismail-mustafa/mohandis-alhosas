import { createPortal } from 'react-dom';
import React, { useEffect } from 'react';
import Icon from './Icon.jsx';
import FullscreenButton from './FullscreenButton.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { toAr } from '../lib/constants.js';
import { GAME_SANDBOX, makerLine } from '../lib/game-step.js';

/* وجهة اللعبة: تُفتح من الخطة وتُلعب في الصفحة نفسها.
   الإطار معزول (sandbox بلا allow-same-origin) فلا يصل كود اللعبة إلى حساب المعلم ولا إلى بياناته. */
export default function GamePlayer({ open, onClose, game, toast }) {
  useLang();
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open, onClose]);
  if (!open || !game?.html) return null;
  const kb = Math.max(1, Math.round((game.bytes || 0) / 1024));
  return createPortal(
    <div className="game-player" role="dialog" aria-modal="true" aria-label={tr('لعبة الدرس')}>
      <div className="game-bar">
        <button type="button" className="btn sm" onClick={onClose}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
        <span className="game-title-tx">
          <b className="game-name" title={game.name}>{game.name || tr('لعبة الدرس')}</b>
          {makerLine(game.maker) && <small className="game-maker">{tr(makerLine(game.maker))}</small>}
        </span>
        <span className="game-bar-actions">
          <small className="muted tiny">{tr('{n} كيلوبايت', { n: toAr(kb) })}</small>
          <FullscreenButton />
          <button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button>
        </span>
      </div>
      <iframe
        className="game-frame"
        title={game.name || tr('لعبة الدرس')}
        sandbox={GAME_SANDBOX}
        srcDoc={game.html}
        allow="autoplay; fullscreen"
      />
    </div>,
    document.body,
  );
}
