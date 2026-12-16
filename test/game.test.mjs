import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { looksLikeGame, gameTitle, gameBytes, MAX_GAME_BYTES, MAX_TOTAL_BYTES, GAME_SANDBOX, GAME_ERR, MAKERS, makerLine, readGames } from '../src/lib/game-step.js';

const panel = fs.readFileSync('src/ui/GamesPanel.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');
const player = fs.readFileSync('src/ui/GamePlayer.jsx', 'utf8');
const html = fs.readFileSync('test/fixtures/game-sample.html', 'utf8');

/* اللعبة وجهة داخل الخطة: تُستلم في الخطوة ٧، تُحفظ على الجهاز، وتُلعب من الخطة نفسها */
test('a self-contained game page is accepted', () => {
  const r = looksLikeGame(html);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(gameTitle(html), 'لعبة تجريبية');
  assert.ok(gameBytes(html) > 200);
});

test('anything that is not a game page is refused with a reason', () => {
  assert.equal(looksLikeGame('<html><body>قصير</body></html>').error, 'too_short');
  assert.equal(looksLikeGame('x'.repeat(400)).error, 'not_html');
  assert.equal(looksLikeGame('<!doctype html><html><body>' + 'نص '.repeat(200) + '</body></html>').error, 'no_script');
  for (const k of ['too_short', 'not_html', 'no_script', 'too_big']) assert.ok(GAME_ERR[k], 'missing message ' + k);
  assert.ok(!/[A-Za-z]{4,}/.test(GAME_ERR.no_script.replace(/HTML|Claude|Gemini/g, '')), 'the message is Arabic');
});

test('the name falls back to the file name when the page has no title', () => {
  const noTitle = '<!doctype html><html><body><script>1</script>' + ' '.repeat(250) + '</body></html>';
  assert.equal(gameTitle(noTitle, 'مغامرة-القسمة.html'), 'مغامرة-القسمة');
  assert.equal(gameTitle('<title>  سرّ العشرات  </title><script>1</script>', 'x.html'), 'سرّ العشرات');
});

test('the size limit is two megabytes and it is enforced before saving', () => {
  assert.equal(MAX_GAME_BYTES, 2 * 1024 * 1024);
  const src = fs.readFileSync('src/lib/game-step.js', 'utf8');
  assert.match(src, /if \(size > MAX_GAME_BYTES\) return \{ ok: false, error: 'too_big' \}/);
});

test('the game runs in an isolated frame that cannot reach the teacher account', () => {
  assert.match(GAME_SANDBOX, /allow-scripts/);
  assert.doesNotMatch(GAME_SANDBOX, /allow-same-origin/, 'the game must not share the app origin');
  assert.match(player, /sandbox=\{GAME_SANDBOX\}/);
  assert.match(player, /srcDoc=\{game\.html\}/);
});

test('step 7 keeps a list of games, not a single slot', () => {
  assert.match(panel, /أضف ملف اللعبة/);
  assert.match(panel, /accept="\.html,\.htm,text\/html"/);
  assert.match(panel, /<GameList games=\{games\}/);
  assert.match(panel, /onAddGame\?\.\(\{ html, name: gameTitle\(html, name\), maker \}\)/);
  assert.match(planner, /<GameList games=\{games\}/, 'the plan shows the same list');
  assert.match(planner, /readGames\(BUILTIN_GAMES\)/);
  assert.match(planner, /<GamePlayer open=\{playerOpen\}/);
});

test('each game carries the maker the teacher states, never a guess', () => {
  assert.deepEqual(MAKERS.map((m) => m.id), ['claude', 'gemini']);
  assert.equal(makerLine('claude'), 'صُممت من كلود');
  assert.equal(makerLine('gemini'), 'صُممت من جيميناي');
  assert.equal(makerLine(''), '');
  assert.equal(makerLine('openai'), '', 'an unknown maker never becomes a label');
  /* لا يقرأ المحتوى ليخمّن الصانع: لا فحص لأي أثر داخل الملف */
  const src = fs.readFileSync('src/lib/game-step.js', 'utf8');
  assert.doesNotMatch(src, /html\.match\([^)]*(claude|gemini)/i, 'the maker is never inferred from the file');
  assert.match(src, /if \(!makerName\(maker\)\) return \{ ok: false, error: 'no_maker' \}/, 'adding without a maker is refused');
  assert.match(panel, /من أنشأ اللعبة؟/);
  assert.match(panel, /MAKERS\.map/);
});

test('the two games he sent ship with the app, each with its own maker line', async () => {
  const fs2 = fs;
  const a = fs2.readFileSync('src/data/games/claude-game.html', 'utf8');
  const b = fs2.readFileSync('src/data/games/gemini-game.html', 'utf8');
  assert.ok(a.length > 20000 && b.length > 70000, 'both files are the full games');
  assert.equal(looksLikeGame(a).ok, true);
  assert.equal(looksLikeGame(b).ok, true);
  assert.equal(gameTitle(a), gameTitle(b), 'the two share one title, so the maker line is what tells them apart');
  const data = fs2.readFileSync('src/data/games.js', 'utf8');
  assert.match(data, /id: 'builtin-claude', maker: 'claude'/);
  assert.match(data, /id: 'builtin-gemini', maker: 'gemini'/);
  const list = readGames([{ id: 'builtin-claude', maker: 'claude', html: a }, { id: 'builtin-gemini', maker: 'gemini', html: b }]);
  assert.equal(list.length, 2);
  assert.deepEqual(list.map((g) => g.maker), ['claude', 'gemini']);
  assert.ok(list.every((g) => g.builtin && g.name && g.bytes > 20000));
});
