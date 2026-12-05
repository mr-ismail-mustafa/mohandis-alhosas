import React, { useEffect, useState } from 'react';
import { MODELS } from '../constants.js';
export default function Settings({ open, onClose, toast, isAdmin, openAdmin }) {
  const [key, setKey] = useState('');
  const [model, setModel] = useState(MODELS[0]);
  const [testing, setTesting] = useState(false);
  useEffect(() => { if (open) { setKey(localStorage.getItem('sab3a_key') || ''); setModel(localStorage.getItem('sab3a_model') || MODELS[0]); } }, [open]);
  const save = () => { if (key.trim()) localStorage.setItem('sab3a_key', key.trim()); localStorage.setItem('sab3a_model', model); onClose(); toast(key.trim() ? 'حُفظ المفتاح على جهازك ✓' : 'حُفظت الإعدادات ✓'); };
  const test = async () => {
    if (!key.trim()) return toast('الصق المفتاح أولاً', true);
    setTesting(true);
    try { const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}`, { headers: { 'x-goog-api-key': key.trim() } }); toast(r.ok ? 'المفتاح يعمل ✓ جاهز للتوليد' : 'المفتاح مرفوض — تحقق منه', !r.ok); }
    catch { toast('تعذر الاتصال — تحقق من الإنترنت', true); }
    setTesting(false);
  };
  return (
    <div className={'modal' + (open ? ' show' : '')}>
      <div className="mbox">
        <h3>⚙️ الإعدادات — مفتاح Gemini المجاني</h3>
        <div className="steps">
          <b>كيف تجيب المفتاح (دقيقتان، مرة واحدة فقط):</b><br />
          ١. افتح <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/app/apikey</a><br />
          ٢. سجّل دخولك بحساب جوجل ثم اضغط <b>Create API key</b> وانسخ المفتاح.<br />
          ٣. الصقه هنا مرة واحدة — يُحفظ في متصفحك فقط.
        </div>
        <label>مفتاح API</label>
        <div className="keyrow">
          <input type="password" placeholder="AIza..." value={key} onChange={(e) => setKey(e.target.value)} />
          <button className="smallbtn" onClick={test}>{testing ? '…' : 'اختبار'}</button>
        </div>
        <label>النموذج</label>
        <select value={model} onChange={(e) => setModel(e.target.value)}>
          <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (الأحدث — موصى به)</option>
          <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (سريع وخفيف)</option>
          <option value="gemini-3.8-flash">Gemini 3.8 Flash (أقوى للدروس المعقدة)</option>
        </select>
        <div className="hint">إذا تعذّر نموذج، يجرّب البرنامج النماذج الأخرى تلقائياً ويخبرك.</div>
        {isAdmin && <div className="mrow" style={{ justifyContent: 'flex-start' }}><button className="tbtn" onClick={() => { onClose(); openAdmin(); }}>👑 لوحة المعلمين</button></div>}
        <div className="mrow"><button className="tbtn" onClick={save}>💾 حفظ</button><button className="tbtn" onClick={onClose}>إغلاق</button></div>
      </div>
    </div>
  );
}
