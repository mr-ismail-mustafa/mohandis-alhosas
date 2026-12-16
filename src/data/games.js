/* ألعاب جاهزة مرفقة مع البرنامج: لعبتا المعلّم نفسه، واحدة صُنعت بكلود والأخرى بجيميناي.
   الملفان محفوظان كما وصلا، بلا أي تغيير، ويُعرضان في قائمة ألعاب الخطوة ٧ ويُلعبان من الخطة. */
import CLAUDE_GAME from './games/claude-game.html?raw';
import GEMINI_GAME from './games/gemini-game.html?raw';

export const BUILTIN_GAMES = [
  { id: 'builtin-claude', maker: 'claude', html: CLAUDE_GAME },
  { id: 'builtin-gemini', maker: 'gemini', html: GEMINI_GAME },
];
