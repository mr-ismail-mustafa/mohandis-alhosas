import React, { useState } from 'react';
import { auth } from '../lib/api.js';
import { Card, SectionTitle, Field, Input, PasswordInput, Button, Notice, LogoutButton } from '../ui/index.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';

export default function SettingsScreen() {
  const { session, expired, logout } = useSession();
  const toast = useToast();
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [key, setKey] = useState(() => localStorage.getItem('sab3a_key') || '');
  const [busy, setBusy] = useState(false);

  const changePw = async () => {
    if (newPw.length < 8) return toast('كلمة المرور الجديدة ٨ خانات فأكثر', true);
    if (newPw !== newPw2) return toast('كلمتا المرور غير متطابقتين', true);
    setBusy(true);
    try {
      const r = await auth({ action: 'changePassword', token: session.token, oldPassword: oldPw, newPassword: newPw });
      if (r.ok) { toast('تم تغيير كلمة المرور وأُنهيت الجلسات الأخرى'); setOldPw(''); setNewPw(''); setNewPw2(''); }
      else if (r.error === 'unauthorized') expired();
      else toast((r.error === 'wrong_password' || r.error === 'invalid_credentials') ? 'كلمة المرور الحالية غير صحيحة' : r.error === 'weak_password' ? 'كلمة المرور الجديدة ضعيفة' : 'تعذر التغيير', true);
    } catch { toast('لا يوجد اتصال', true); }
    setBusy(false);
  };
  const saveKey = () => {
    if (key.trim()) localStorage.setItem('sab3a_key', key.trim()); else localStorage.removeItem('sab3a_key');
    toast(key.trim() ? 'حُفظ المفتاح على جهازك' : 'حُذف المفتاح من جهازك');
  };

  return (
    <div className="stack">
      <Card className="stack">
        <SectionTitle icon="key">تغيير كلمة المرور</SectionTitle>
        <Field label="كلمة المرور الحالية"><PasswordInput maxLength={128} autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} /></Field>
        <div className="grid-2 stack-sm">
          <Field label="الجديدة (٨ خانات فأكثر)"><PasswordInput maxLength={128} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></Field>
          <Field label="تأكيد الجديدة"><PasswordInput maxLength={128} autoComplete="new-password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} /></Field>
        </div>
        <div><Button variant="primary" icon="save" disabled={busy} onClick={changePw}>حفظ كلمة المرور</Button></div>
      </Card>
      <Card className="stack">
        <SectionTitle icon="cpu">خيارات متقدمة</SectionTitle>
        <Notice>التوليد يتم عبر خدمة المهندس تلقائياً ولا تحتاج مفتاحاً. إن وضعت مفتاح Gemini الخاص بك يُستخدم من جهازك بدل الخدمة. اتركه فارغاً للاستخدام العادي.</Notice>
        <Field label="مفتاح Gemini (اختياري)"><PasswordInput dir="ltr" placeholder="AIza..." value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /></Field>
        <div className="row"><Button icon="save" onClick={saveKey}>حفظ</Button>{key && <Button variant="danger" icon="trash" onClick={() => { setKey(''); localStorage.removeItem('sab3a_key'); toast('حُذف المفتاح من جهازك'); }}>حذف مفتاحي</Button>}</div>
      </Card>
      <Card className="stack">
        <SectionTitle icon="logout">الحساب</SectionTitle>
        <div><LogoutButton className="btn danger" onConfirm={() => logout()}>تسجيل الخروج</LogoutButton></div>
      </Card>
    </div>
  );
}
