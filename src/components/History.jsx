import React, { useEffect, useState } from 'react';
import { toAr } from '../constants.js';
const load = () => { try { return JSON.parse(localStorage.getItem('sab3a_history') || '[]'); } catch { return []; } };
export default function History({ open, onClose, onPick }) {
  const [list, setList] = useState([]);
  useEffect(() => { if (open) setList(load()); }, [open]);
  const del = (i) => { const l = load(); l.splice(i, 1); localStorage.setItem('sab3a_history', JSON.stringify(l)); setList(l); };
  return (
    <div className={'modal' + (open ? ' show' : '')}>
      <div className="mbox">
        <h3>🗂️ الخطط المحفوظة (آخر ١٠)</h3>
        {list.length ? list.map((h, i) => (
          <div className="hist-item" key={i} onClick={() => onPick(h.plan)}>
            <span>📄</span><span>{h.subj} — {h.lesson}</span>
            <span className="d">{toAr(new Date(h.t).toLocaleDateString('ar-SA'))}</span>
            <span className="del" onClick={(e) => { e.stopPropagation(); del(i); }}>✕</span>
          </div>
        )) : <div className="hint">لا خطط محفوظة بعد.</div>}
        <div className="mrow"><button className="tbtn" onClick={onClose}>إغلاق</button></div>
      </div>
    </div>
  );
}
