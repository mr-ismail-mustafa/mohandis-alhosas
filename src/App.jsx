import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lock from './components/Lock.jsx';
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

  const logout = () => { localStorage.removeItem('sab3a_sess'); setSession(null); setModal(null); };

  if (!session) return <><Lock onEnter={setSession} /></>;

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
          <button className="iconbtn" title="خروج" onClick={logout}>🚪</button>
        </header>
        <Planner code={session.code} toast={toast} loadedPlan={loadedPlan} openSettings={() => setModal('settings')} />
        <footer>
          مهندس الحصص بالمحفزات السبعة — يعمل على أي جهاز، ومفتاحك محفوظ على جهازك فقط.<br />
          إعداد: {OWNER_NAME}
        </footer>
      </div>
      <Settings open={modal === 'settings'} onClose={() => setModal(null)} toast={toast} isAdmin={isAdmin} openAdmin={() => setModal('admin')} />
      <History open={modal === 'history'} onClose={() => setModal(null)} onPick={(p) => { setLoadedPlan({ plan: p, n: Date.now() }); setModal(null); }} />
      {isAdmin && <Admin open={modal === 'admin'} onClose={() => setModal(null)} master={session.code} toast={toast} />}
      <div className={'toast' + (toastState.show ? ' show' : '') + (toastState.err ? ' err' : '')}>{toastState.msg}</div>
    </>
  );
}
