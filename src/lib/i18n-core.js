/* واجهة بلغتين (عربي/English). المفتاح هو النص العربي نفسه؛ القاموس الإنجليزي في src/i18n/en.js.
   tr(s, vars) يرجع الإنجليزية عند اختيارها، وإلا النص العربي كما هو. {name} يُستبدل من vars. */
import EN from '../i18n/en.js';

export const LANG_KEY = 'sab3a_lang';
export const LANGS = ['ar', 'en'];
export const dirOf = (l) => (l === 'en' ? 'ltr' : 'rtl');
export const normLang = (l) => (l === 'en' ? 'en' : 'ar');

let current = 'ar';
export const getLang = () => current;
export const setCurrentLang = (l) => { current = normLang(l); };

export function trIn(lang, s, vars) {
  let out = lang === 'en' && Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s;
  if (vars) out = String(out).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return out;
}
export const tr = (s, vars) => trIn(current, s, vars);

export function initialLang() {
  let stored = null; try { stored = localStorage.getItem(LANG_KEY); } catch { /* ignore */ }
  return normLang(stored);
}
