import React, { useEffect, useState } from 'react';
import { MODELS } from '../constants.js';
export default function Settings({ open, onClose, toast, isAdmin, openAdmin }) {
  const [key, setKey] = useState('');
  const model = localStorage.getItem('sab3a_model') || 'gemini-2.5-flash';
  const [testing, setTesting] = useState(false);
  useEffect(() => { if (open) { setKey(localStorage.getItem('sab3a_key') || ''); } }, [open]);
  const save = () => { if (key.trim()) localStorage.setItem('sab3a_key', key.trim()); onClose(); toast(key.trim() ? 'حُفظ المفتاح على جهازك ✓' : 'حُفظت الإعدادات ✓'); };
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
        <h3>⚙️ الإعدادات</h3>
        <div className="hint">التوليد يتم الآن عبر خدمة المهندس تلقائياً، ولا تحتاج مفتاحاً. اختر النموذج من شاشة الدرس.</div>
        <details className="guide">
          <summary>خيارات متقدمة: استخدام مفتاح Gemini الخاص بي</summary>
          <div className="steps">اختياري: إن وضعت مفتاحك، يُستخدم من جهازك بدل الخدمة. اتركه فارغاً للاستخدام العادي.<br />
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/app/apikey</a></div>
          <div className="keyrow">
            <input type="password" placeholder="AIza... (اختياري)" value={key} onChange={(e) => setKey(e.target.value)} />
            <button className="smallbtn" onClick={test}>{testing ? '…' : 'اختبار'}</button>
          </div>
          <div className="mrow" style={{ justifyContent: 'flex-start' }}><button className="tbtn" onClick={() => { localStorage.removeItem('sab3a_key'); setKey(''); toast('حُذف المفتاح من جهازك'); }}>🗑️ حذف مفتاحي</button></div>
        </details>
        {isAdmin && <div className="mrow" style={{ justifyContent: 'flex-start' }}><button className="tbtn" onClick={() => { onClose(); openAdmin(); }}>👑 لوحة المعلمين</button></div>}
        <div className="mrow"><button className="tbtn" onClick={save}>💾 حفظ</button><button className="tbtn" onClick={onClose}>إغلاق</button></div>
      </div>
    </div>
  );
}
