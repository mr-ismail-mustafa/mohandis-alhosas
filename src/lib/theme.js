export const THEME_KEY = 'sab3a_theme';
export const THEMES = ['night', 'day'];
/** Stored choice wins; first visit follows the device colour scheme. */
export function resolveInitialTheme(stored, prefersLight) {
  if (THEMES.includes(stored)) return stored;
  return prefersLight ? 'day' : 'night';
}
