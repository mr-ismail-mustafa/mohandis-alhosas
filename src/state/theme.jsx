import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const THEME_KEY = 'sab3a_theme';
export const THEMES = ['night', 'day'];

/** Stored choice wins; first visit follows the device colour scheme. */
export function resolveInitialTheme(stored, prefersLight) {
  if (THEMES.includes(stored)) return stored;
  return prefersLight ? 'day' : 'night';
}

const Ctx = createContext({ theme: 'night', toggle: () => {}, setTheme: () => {} });
export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    let stored = null; try { stored = localStorage.getItem(THEME_KEY); } catch {}
    const light = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches;
    return resolveInitialTheme(stored, light);
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'day' ? '#eef3fb' : '#060d1c');
  }, [theme]);
  const setTheme = useCallback((t) => { setThemeState(t); try { localStorage.setItem(THEME_KEY, t); } catch {} }, []);
  const toggle = useCallback(() => setTheme(theme === 'night' ? 'day' : 'night'), [theme, setTheme]);
  const value = useMemo(() => ({ theme, toggle, setTheme }), [theme, toggle, setTheme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
