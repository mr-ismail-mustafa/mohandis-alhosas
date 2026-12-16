import React from 'react';
import Icon from './Icon.jsx';
import { Button } from './index.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { toAr } from '../lib/constants.js';
import { makerLine } from '../lib/game-step.js';

/* قائمة ألعاب الدرس: الاسم، وتحته سطر الصانع كما قاله المعلم، ثم زر اللعب.
   تُستخدم في الخطوة ٧ وفي وجهة اللعبة داخل الخطة، فلا تختلف القائمتان. */
export default function GameList({ games, onPlay, onRemove }) {
  useLang();
  if (!games || !games.length) return null;
  return (
    <ul className="game-list">
      {games.map((g) => (
        <li key={g.id} className="game-row">
          <span className="game-row-tx">
            <b>{g.name || tr('لعبة الدرس')}</b>
            {makerLine(g.maker) && <small>{tr(makerLine(g.maker))}</small>}
            <small className="muted tiny">{tr('{n} كيلوبايت', { n: toAr(Math.max(1, Math.round((g.bytes || 0) / 1024))) })}</small>
          </span>
          <span className="game-row-actions">
            <Button variant="primary" size="sm" icon="play" onClick={() => onPlay?.(g)}>{tr('العب')}</Button>
            {onRemove && !g.builtin && <Button size="sm" icon="trash" onClick={() => onRemove(g)}>{tr('إزالة')}</Button>}
          </span>
        </li>
      ))}
    </ul>
  );
}
