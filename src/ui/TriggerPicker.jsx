import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { tr } from '../lib/i18n.jsx';

/** قائمة منسدلة متعددة الاختيار للمحفزات، بأيقونات ملونة (خفيفة: CSS فقط). */
export default function TriggerPicker({ options, value, onToggle, label }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open]);
  const sel = value.map((id) => options.find((o) => o.id === id)).filter(Boolean);
  const toggle = (id) => onToggle(id);
  return (
    <div className="tpick" ref={box}>
      <button type="button" className={'tpick-btn' + (open ? ' open' : '')} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen((o) => !o)}>
        <span className="tpick-val">{sel.length ? sel.map((t) => <span key={t.id} className="tpick-tag"><span className="trig-ic mini" data-t={t.id}><Icon name={t.icon} size={13} /></span>{tr(t.name)}</span>) : <span className="tpick-ph">{tr('اختر محفزاً (أو اتركها للذكاء الاصطناعي)')}</span>}</span>
        <Icon name="chevron" size={17} />
      </button>
      {open && (
        <div className="tpick-list" role="listbox" aria-multiselectable="true" aria-label={label}>
          {options.map((t) => {
            const on = value.includes(t.id);
            return (
              <button key={t.id} type="button" role="option" aria-selected={on} className={'tpick-opt' + (on ? ' on' : '')} onClick={() => toggle(t.id)}>
                <span className="trig-ic" data-t={t.id}><Icon name={t.icon} size={18} /></span>
                <span className="tpick-name">{tr(t.name)}</span>
                {on && <Icon name="check" size={17} className="tpick-check" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
