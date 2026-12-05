import React, { useEffect, useState } from 'react';
import { auth } from '../api.js';
export default function Settings({ open, onClose, toast, isAdmin, openAdmin, token, onUnauthorized }) {
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const changePw = async () => {
    if (newPw.length < 8) return toast('كلمة المرور الجديدة ٨ خانات فأكثر', true);
    if (newPw !== newPw2) return toast('كلمتا المرور غير متطابقتين', true);
    try {
      const r = await auth({ action: 'changePassword', token, oldPassword: oldPw, newPassword: newPw });
      if (r.ok) { toast('تم تغيير كلمة المرور ✓ وأُنهيت الجلسات الأخرى'); setOldPw(''); setNewPw(''); setNewPw2(''); setShowPw(false); }
      else if (r.error === 'unauthorized') onUnauthorized();
      else toast(r.error === 'invalid_credentials' ? 'كلمة المرور الحالية غير صحيحة' : r.error === 'weak_password' ? 'كلمة المرور الجديدة ضعيفة' : 'تعذر التغيير', true);
    } catch { toast('لا يوجد اتصال', true); }
  };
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
        <div className="mrow" style={{ justifyContent: 'flex-start' }}><button className="tbtn" onClick={() => setShowPw(!showPw)}>🔑 تغيير كلمة المرور</button></div>
        {showPw && (<div>
          <label>كلمة المرور الحالية</label><input type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
          <label>كلمة المرور الجديدة (٨ خانات فأكثر)</label><input type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          <label>تأكيد كلمة المرور الجديدة</label><input type="password" autoComplete="new-password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} />
          <div className="mrow"><button className="tbtn" onClick={changePw}>حفظ كلمة المرور</button></div>
        </div>)}
        {isAdmin && <div className="mrow" style={{ justifyContent: 'flex-start' }}><button className="tbtn" onClick={() => { onClose(); openAdmin(); }}>👑 لوحة المعلمين</button></div>}
        <div className="mrow"><button className="tbtn" onClick={save}>💾 حفظ</button><button className="tbtn" onClick={onClose}>إغلاق</button></div>
      </div>
    </div>
  );
}
