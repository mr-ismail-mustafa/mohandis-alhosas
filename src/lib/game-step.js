/* ألعاب المعلم: تُستلم في خطوة تصميم الألعاب (ملف HTML أو نص)، تُحفظ على هذا الجهاز في قائمة،
   وتُلعب من داخل الخطة نفسها في إطار معزول لا يصل إلى حساب المعلم ولا إلى بياناته.
   كل لعبة تحمل اسم صانعها كما يقوله المعلم عند الإضافة: التطبيق لا يستطيع أن يعرف من أنشأ الملف،
   فلا يخمّنه أبداً، ويعرض السطر «صُممت من …» تحته مباشرة. */

export const GAMES_KEY = 'sab3a_games';
export const MAX_GAME_BYTES = 2 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

/* الصانعان اللذان يقود إليهما أمر التصميم نفسه (الخطوة ٤ في أمر المعلم) */
export const MAKERS = [
  { id: 'claude', name: 'كلود' },
  { id: 'gemini', name: 'جيميناي' },
];

export const makerName = (id) => (MAKERS.find((m) => m.id === id) || {}).name || '';
export const makerLine = (id) => (makerName(id) ? 'صُممت من ' + makerName(id) : '');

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
  total_big: 'مجموع الألعاب بلغ ٤ ميجابايت، احذف لعبة قديمة ثم أضف الجديدة',
  no_maker: 'اختر من أنشأ اللعبة أولاً: كلود أو جيميناي',
};

const sortByAdded = (list) => [...list].sort((a, b) => Number(b.addedAt || 0) - Number(a.addedAt || 0));

/* الألعاب الجاهزة تسبق ألعاب المعلم، ولكل واحدة سطر صانعها كما كتبه هو */
export function readGames(builtins = []) {
  const ready = (builtins || []).map((g) => ({
    id: String(g.id || ''),
    name: String(g.name || gameTitle(g.html, '')),
    maker: String(g.maker || ''),
    html: String(g.html || ''),
    bytes: gameBytes(g.html),
    builtin: true,
    addedAt: 0,
  }));
  return [...ready, ...readStored()];
}

function readStored() {
  try {
    const raw = JSON.parse(localStorage.getItem(GAMES_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return sortByAdded(raw.filter((g) => g && g.html).map((g) => ({
      id: String(g.id || ''),
      name: String(g.name || ''),
      maker: String(g.maker || ''),
      html: String(g.html),
      bytes: Number(g.bytes || gameBytes(g.html)),
      addedAt: Number(g.addedAt || 0),
    })));
  } catch { return []; }
}

function writeGames(list) {
  try { localStorage.setItem(GAMES_KEY, JSON.stringify(list)); return true; } catch { return false; }
}

export function addGame({ html, name, maker } = {}) {
  if (!makerName(maker)) return { ok: false, error: 'no_maker' };
  const check = looksLikeGame(html);
  if (!check.ok) return { ok: false, error: check.error };
  const size = gameBytes(html);
  if (size > MAX_GAME_BYTES) return { ok: false, error: 'too_big' };
  const list = readStored();
  const total = list.reduce((n, g) => n + g.bytes, 0) + size;
  if (total > MAX_TOTAL_BYTES) return { ok: false, error: 'total_big' };
  const game = { id: 'g-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), name: String(name || ''), maker: String(maker), html: String(html), bytes: size, addedAt: Date.now() };
  const next = [game, ...list];
  if (!writeGames(next)) return { ok: false, error: 'total_big' };
  return { ok: true, game };
}

export function removeGame(id) {
  const next = readStored().filter((g) => g.id !== id);
  writeGames(next);
  return next;
}

export function clearGames() {
  try { localStorage.removeItem(GAMES_KEY); } catch { /* تجاهل */ }
}

/* الإطار المعزول: يشغّل كود اللعبة بلا صلاحية الوصول إلى الصفحة أو الحساب */
export const GAME_SANDBOX = 'allow-scripts allow-modals allow-popups allow-pointer-lock';
