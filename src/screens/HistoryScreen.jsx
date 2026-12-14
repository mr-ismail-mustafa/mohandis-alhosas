import React, { useEffect, useState } from 'react';
import { toAr } from '../lib/constants.js';
import { deleteHistory, loadHistory } from '../lib/history-store.js';
import { Card, Empty, IconButton } from '../ui/index.jsx';
import Icon from '../ui/Icon.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

export { HIST_KEY, addHistory, loadHistory } from '../lib/history-store.js';

export default function HistoryScreen({ onPick }) {
  const { lang } = useLang();
  const [list, setList] = useState([]);
  useEffect(() => { let live = true; loadHistory().then((rows) => { if (live) setList(rows); }); return () => { live = false; }; }, []);
  const del = async (id) => { await deleteHistory(id); setList(await loadHistory()); };
  return (
    <Card>
      {list.length ? list.map((h) => (
        <div className="list-row clickable" key={h.id} tabIndex={0} role="button" onClick={() => onPick(h)} onKeyDown={(e) => e.key === 'Enter' && onPick(h)}>
          <div className="ic-chip"><Icon name="file" size={19} /></div>
          <div className="grow"><b>{h.lesson}</b><div className="muted tiny">{tr(h.subj)}{h.mode === "online" ? " · " + tr('أونلاين') : h.mode === "inperson" ? " · " + tr('حضوري') : ""}{h.form ? ' · ' + tr('جاهزة للتعديل') : ''}{h.hasFiles ? ' · ' + tr('ملف مرفق') : ''}</div></div>
          <span className="muted tiny">{lang === 'en' ? new Date(h.t).toLocaleDateString('en-GB') : toAr(new Date(h.t).toLocaleDateString('ar-SA'))}</span>
          <button type="button" className="btn sm" onClick={(e) => { e.stopPropagation(); onPick(h); }}>{tr('فتح للتعديل')}</button>
          <IconButton icon="trash" label={tr('حذف')} onClick={(e) => { e.stopPropagation(); del(h.id); }} />
        </div>
      )) : <Empty icon="history">{tr('لا خطط محفوظة بعد. احفظ خطة من شاشة الإنشاء لتظهر هنا (آخر ١٠).')}</Empty>}
    </Card>
  );
}
