import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lock, { loadSession, saveSession, clearSession } from './components/Lock.jsx';
import { auth } from './api.js';
import Planner from './components/Planner.jsx';
import Settings from './components/Settings.jsx';
import History from './components/History.jsx';
import Admin from './components/Admin.jsx';
import Logo from './components/Logo.jsx';
import { OWNER_NAME } from './constants.js';

export default function App() {
  const [session, setSession] = useState(null); // {code, role:'admin'|'teacher', name}
  const [modal, setModal] = useState(null); // 'settings' | 'history' | 'admin'
  const [toastState, setToast] = useState({ msg: '', err: false, show: false });
  const [loadedPlan, setLoadedPlan] = useState(null);
  const timer = useRef(null);

  const toast = useCallback((msg, err = false) => {
    setToast({ msg, err, show: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast((t) => ({ ...t, show: false })), 3500);
  }, []);

  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState('');

  const logout = useCallback(async (msg = '') => {
    const s = loadSession();
    clearSession(); setSession(null); setModal(null); setNotice(msg);
    if (s) { try { await auth({ action: 'logout', token: s.token }); } catch {} }
  }, []);
  const expired = useCallback(() => logout('انتهت جلستك — سجّل دخولك من جديد'), [logout]);

  useEffect(() => {
    const s = loadSession();
    if (!s) return setChecking(false);
    auth({ action: 'me', token: s.token }).then((r) => {
      if (r.ok) { const n = { ...s, role: r.role, name: r.name, email: r.email || s.email }; saveSession(n); setSession(n); }
      else clearSession();
    }).catch(() => setSession(s)) // offline: keep the stored session
      .finally(() => setChecking(false));
  }, []);

  if (checking) return <div id="lock"><div className="lbox"><div className="licon">🔒</div><h2>جارٍ التحقق…</h2></div></div>;
  if (!session) return <Lock onEnter={(s) => { setNotice(''); setSession(s); }} notice={notice} />;

  const isAdmin = session.role === 'admin';
  return (
    <>
      <div className="wrap">
        <header className="top">
          <Logo />
          <div className="htext">
            <h1>مهندس الحصص بالمحفزات السبعة</h1>
            <p>اكتب أي درس… وخذ خطة حصة كاملة مهندَسة بالمحفزات</p>
            <div className="teacher-badge">{isAdmin ? '👑 المسؤول' : 'أ. ' + session.name}</div>
          </div>
          <button className="iconbtn" title="الخطط المحفوظة" onClick={() => setModal('history')}>🗂️</button>
          <button className="iconbtn" title="الإعدادات" onClick={() => setModal('settings')}>⚙️</button>
          <button className="iconbtn" title="خروج" onClick={() => logout()}>🚪</button>
        </header>
        <Planner token={session.token} onUnauthorized={expired} toast={toast} loadedPlan={loadedPlan} openSettings={() => setModal('settings')} />
        <footer>
          مهندس الحصص بالمحفزات السبعة — يعمل على أي جهاز، ومفتاحك محفوظ على جهازك فقط.<br />
          إعداد: {OWNER_NAME}
        </footer>
      </div>
      <Settings token={session.token} onUnauthorized={expired} open={modal === 'settings'} onClose={() => setModal(null)} toast={toast} isAdmin={isAdmin} openAdmin={() => setModal('admin')} />
      <History open={modal === 'history'} onClose={() => setModal(null)} onPick={(p) => { setLoadedPlan({ plan: p, n: Date.now() }); setModal(null); }} />
      {isAdmin && <Admin open={modal === 'admin'} onClose={() => setModal(null)} token={session.token} onUnauthorized={expired} toast={toast} />}
      <div className={'toast' + (toastState.show ? ' show' : '') + (toastState.err ? ' err' : '')}>{toastState.msg}</div>
    </>
  );
}
