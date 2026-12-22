import React, { useState } from 'react';
import { auth } from '../lib/api.js';
import { Card, SectionTitle, Field, Input, PasswordInput, Button, Notice, LogoutButton } from '../ui/index.jsx';
import { useToast } from '../state/toast.jsx';
import { useSession } from '../state/session.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

export default function SettingsScreen() {
  useLang();
  const { session, expired, logout, isAdmin } = useSession();
  const toast = useToast();
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [key, setKey] = useState(() => localStorage.getItem('sab3a_key') || '');
  const [busy, setBusy] = useState(false);

  const changePw = async () => {
    if (!newPw) return toast(tr('اكتب كلمة المرور الجديدة'), true);
    if (newPw !== newPw2) return toast(tr('كلمتا المرور غير متطابقتين'), true);
    setBusy(true);
    try {
      const r = await auth({ action: 'changePassword', token: session.token, oldPassword: oldPw, newPassword: newPw });
      if (r.ok) { toast(tr('تم تغيير كلمة المرور وأُنهيت الجلسات الأخرى')); setOldPw(''); setNewPw(''); setNewPw2(''); }
      else if (r.error === 'unauthorized') expired();
      else toast((r.error === 'wrong_password' || r.error === 'invalid_credentials') ? tr('كلمة المرور الحالية غير صحيحة') : r.error === 'weak_password' ? tr('كلمة المرور الجديدة ضعيفة') : tr('تعذر التغيير'), true);
    } catch { toast(tr('لا يوجد اتصال'), true); }
    setBusy(false);
  };
  const saveKey = () => {
    if (key.trim()) localStorage.setItem('sab3a_key', key.trim()); else localStorage.removeItem('sab3a_key');
    toast(key.trim() ? tr('حُفظ المفتاح على جهازك') : tr('حُذف المفتاح من جهازك'));
  };

  return (
    <div className="stack">
      <Card className="stack">
        <SectionTitle icon="key">{tr('تغيير كلمة المرور')}</SectionTitle>
        <Field label={tr('كلمة المرور الحالية')}><PasswordInput maxLength={128} autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} /></Field>
        <div className="grid-2 stack-sm">
          <Field label={tr('الجديدة')}><PasswordInput maxLength={128} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></Field>
          <Field label={tr('تأكيد الجديدة')}><PasswordInput maxLength={128} autoComplete="new-password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} /></Field>
        </div>
        <div><Button variant="primary" icon="save" disabled={busy} onClick={changePw}>{tr('حفظ كلمة المرور')}</Button></div>
      </Card>
      {/* بطاقة المفتاح للمالك وحده: المعلم لا يرى مفاتيح API ولا يضبطها (٢١ ديسمبر ٢٠٢٦) */}
      {isAdmin && (
      <Card className="stack">
        <SectionTitle icon="cpu">{tr('خيارات متقدمة')}</SectionTitle>
        <Notice>{tr('التوليد يتم عبر خدمة المهندس تلقائياً ولا تحتاج مفتاحاً. إن وضعت مفتاح Gemini الخاص بك يُستخدم من جهازك بدل الخدمة. اتركه فارغاً للاستخدام العادي.')}</Notice>
        <Field label={tr('مفتاح Gemini (اختياري)')}><PasswordInput dir="ltr" placeholder="AIza..." value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /></Field>
        <div className="row"><Button icon="save" onClick={saveKey}>{tr('حفظ')}</Button>{key && <Button variant="danger" icon="trash" onClick={() => { setKey(''); localStorage.removeItem('sab3a_key'); toast(tr('حُذف المفتاح من جهازك')); }}>{tr('حذف مفتاحي')}</Button>}</div>
      </Card>
      )}
      <Card className="stack">
        <SectionTitle icon="logout">{tr('الحساب')}</SectionTitle>
        <div><LogoutButton className="btn danger" onConfirm={() => logout()}>{tr('تسجيل الخروج')}</LogoutButton></div>
      </Card>
    </div>
  );
}
