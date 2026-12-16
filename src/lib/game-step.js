/* لعبة المعلم: تُستلم من خطوة تصميم الألعاب (ملف HTML أو نص)، تُحفظ على هذا الجهاز،
   وتُلعب من داخل الخطة نفسها في إطار معزول لا يصل إلى حساب المعلم ولا إلى بياناته.
   الحفظ بنفس أسلوب برومبت الفيديو (localStorage)، والحد ٢ ميجابايت لأن الملف يُخزَّن كنص. */

export const GAME_KEY = 'sab3a_game_html';
export const GAME_NAME_KEY = 'sab3a_game_name';
export const MAX_GAME_BYTES = 2 * 1024 * 1024;

/* اسم اللعبة من وسم <title> إن وُجد، وإلا من اسم الملف */
export function gameTitle(html, fileName) {
  const m = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const t = m ? m[1].replace(/\s+/g, ' ').trim() : '';
  if (t) return t;
  return String(fileName || '').replace(/\.html?$/i, '').trim();
}

/* هل النص صفحة HTML قائمة بذاتها؟ */
export function looksLikeGame(html) {
  const s = String(html || '');
  if (s.trim().length < 200) return { ok: false, error: 'too_short' };
  if (!/<html[\s>]/i.test(s) && !/<!doctype/i.test(s)) return { ok: false, error: 'not_html' };
  if (!/<script[\s>]/i.test(s)) return { ok: false, error: 'no_script' };
  return { ok: true };
}

export function gameBytes(html) {
  try { return new TextEncoder().encode(String(html || '')).byteLength; } catch { return String(html || '').length; }
}

export const GAME_ERR = {
  too_short: 'الملف أقصر من أن يكون لعبة كاملة',
  not_html: 'هذا ليس ملف HTML: اختر ملف اللعبة الذي نزّلته من Claude أو Gemini',
  no_script: 'الملف بلا أي كود، فلا يمكن أن تكون فيه لعبة تعمل',
  too_big: 'اللعبة أكبر من ٢ ميجابايت، وهذا أكثر من طاقة الحفظ على الجهاز',
};

export function readGame() {
  try {
    const html = localStorage.getItem(GAME_KEY) || '';
    if (!html) return null;
    return { html, name: localStorage.getItem(GAME_NAME_KEY) || '', bytes: gameBytes(html) };
  } catch { return null; }
}

export function saveGame(html, name) {
  const check = looksLikeGame(html);
  if (!check.ok) return { ok: false, error: check.error };
  const size = gameBytes(html);
  if (size > MAX_GAME_BYTES) return { ok: false, error: 'too_big' };
  try {
    localStorage.setItem(GAME_KEY, html);
    localStorage.setItem(GAME_NAME_KEY, String(name || ''));
    return { ok: true, name: String(name || ''), bytes: size };
  } catch { return { ok: false, error: 'too_big' }; }
}

export function clearGame() {
  try { localStorage.removeItem(GAME_KEY); localStorage.removeItem(GAME_NAME_KEY); } catch { /* تجاهل */ }
}

/* الإطار المعزول: يشغّل كود اللعبة بلا صلاحية الوصول إلى الصفحة أو الحساب */
export const GAME_SANDBOX = 'allow-scripts allow-modals allow-popups allow-pointer-lock';
