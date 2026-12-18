import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth } from '../lib/api.js';
import { tr } from '../lib/i18n-core.js';

const KEY = 'sab3a_auth';
export const loadSession = () => {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.token && (!s.expiresAt || new Date(s.expiresAt) > new Date())) return s; } catch {}
  return null;
};
export const saveSession = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
export const clearSession = () => { try { localStorage.removeItem(KEY); } catch {} };

const Ctx = createContext(null);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState('');

  const login = useCallback((s) => { saveSession(s); setNotice(''); setSession(s); }, []);
  const logout = useCallback(async (msg = '') => {
    const s = loadSession();
    clearSession(); setSession(null); setNotice(msg);
    if (s) { try { await auth({ action: 'logout', token: s.token }); } catch {} }
  }, []);
  const expired = useCallback(() => logout(tr('انتهت جلستك، سجّل دخولك من جديد')), [logout]);

  useEffect(() => {
    const s = loadSession();
    if (!s) { setChecking(false); return; }
    auth({ action: 'me', token: s.token })
      .then((r) => {
        if (r.ok) { const n = { ...s, role: r.role, name: r.name, email: r.email || s.email, school: r.school || s.school || '', stage: r.stage || s.stage || '', section: r.section || s.section || '' }; saveSession(n); setSession(n); }
        /* خطأ من الخادم (٥٠٠ أو رد غير مفهوم) لا يعني انتهاء الجلسة: نبقيه حتى لا يُطرد المعلم من شاشته */
        else if (r.error === 'unauthorized') clearSession();
        else setSession(s);
      })
      .catch(() => setSession(s)) // offline: keep the stored session
      .finally(() => setChecking(false));
  }, []);

  const value = useMemo(() => ({ session, checking, notice, login, logout, expired, isAdmin: session?.role === 'admin' }), [session, checking, notice, login, logout, expired]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
