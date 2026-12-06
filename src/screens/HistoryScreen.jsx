import React, { useState } from 'react';
import { toAr } from '../lib/constants.js';
import { Card, Empty, IconButton } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

export const HIST_KEY = 'sab3a_history';
export const loadHistory = () => { try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); } catch { return []; } };
export const addHistory = (entry) => { const h = loadHistory(); h.unshift(entry); localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, 10))); };

export default function HistoryScreen({ onPick }) {
  useLang();
  const [list, setList] = useState(loadHistory);
  const del = (i) => { const l = loadHistory(); l.splice(i, 1); localStorage.setItem(HIST_KEY, JSON.stringify(l)); setList(l); };
  return (
    <Card>
      {list.length ? list.map((h, i) => (
        <div className="list-row clickable" key={h.t + '-' + i} tabIndex={0} role="button" onClick={() => onPick(h.plan)} onKeyDown={(e) => e.key === 'Enter' && onPick(h.plan)}>
          <div className="ic-chip"><Icon name="file" size={19} /></div>
          <div className="grow"><b>{h.lesson}</b><div className="muted tiny">{tr(h.subj)}{h.mode === "online" ? " \u00b7 " + tr('أونلاين') : h.mode === "inperson" ? " \u00b7 " + tr('حضوري') : ""}</div></div>
          <span className="muted tiny">{toAr(new Date(h.t).toLocaleDateString('ar-SA'))}</span>
          <IconButton icon="trash" label={tr('حذف')} onClick={(e) => { e.stopPropagation(); del(i); }} />
        </div>
      )) : <Empty icon="history">{tr('لا خطط محفوظة بعد. احفظ خطة من شاشة الإنشاء لتظهر هنا (آخر ١٠).')}</Empty>}
    </Card>
  );
}
