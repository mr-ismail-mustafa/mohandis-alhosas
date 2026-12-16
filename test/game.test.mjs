import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { looksLikeGame, gameTitle, gameBytes, MAX_GAME_BYTES, GAME_SANDBOX, GAME_ERR } from '../src/lib/game-step.js';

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

test('step 7 receives the game, and the plan plays it', () => {
  assert.match(panel, /أضف ملف اللعبة/);
  assert.match(panel, /accept="\.html,\.htm,text\/html"/);
  assert.match(panel, /onGame\?\.\(\{ html, name: gameTitle\(html, name\) \}\)/);
  assert.match(panel, /العب اللعبة/);
  assert.match(panel, /استبدال اللعبة/);
  assert.match(planner, /\{game\?\.html && <Button variant="primary" icon="play"/, 'the plan only offers play when a game exists');
  assert.match(planner, /<GamePlayer open=\{playerOpen\}/);
});
