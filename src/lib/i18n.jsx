/* واجهة بلغتين (عربي/English). المفتاح هو النص العربي نفسه؛ القاموس الإنجليزي في src/i18n/en.js.
   tr(s, vars) يرجع الإنجليزية عند اختيارها، وإلا النص العربي كما هو. {name} يُستبدل من vars. */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LANG_KEY, dirOf, normLang, getLang, setCurrentLang, initialLang, trIn, tr } from './i18n-core.js';
export { tr, LANG_KEY };

const Ctx = createContext({ lang: 'ar', setLang: () => {}, toggle: () => {} });
export const useLang = () => useContext(Ctx);

export function LangProvider({ children }) {
  const [lang, setL] = useState(() => { const l = initialLang(); setCurrentLang(l); return l; });
  const setLang = useCallback((l) => { const n = normLang(l); setCurrentLang(n); setL(n); try { localStorage.setItem(LANG_KEY, n); } catch { /* ignore */ } }, []);
  const toggle = useCallback(() => setLang(getLang() === 'en' ? 'ar' : 'en'), [setLang]);
  useEffect(() => {
    const h = document.documentElement;
    h.lang = lang; h.dir = dirOf(lang);
    document.title = trIn(lang, 'مهندس الحصص بالمحفزات السبعة');
  }, [lang]);
  const value = useMemo(() => ({ lang, setLang, toggle }), [lang, setLang, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
