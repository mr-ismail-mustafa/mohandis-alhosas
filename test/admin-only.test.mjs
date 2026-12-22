/*
 * حراسة الواجهة: المفاتيح وقائمة النماذج للمالك وحده (٢١ ديسمبر ٢٠٢٦).
 * اختبار على نص الملفات كما في بقية اختبارات الشاشات (activity/games/hook…).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const settings = fs.readFileSync('src/screens/SettingsScreen.jsx', 'utf8');
const planner = fs.readFileSync('src/screens/PlannerScreen.jsx', 'utf8');
const api = fs.readFileSync('src/lib/api.js', 'utf8');
const modelsApi = fs.readFileSync('api/models.js', 'utf8');
const generateApi = fs.readFileSync('api/generate.js', 'utf8');

test('settings: the API-key card is inside an isAdmin guard', () => {
  const guard = settings.indexOf('{isAdmin && (');
  assert.ok(guard > 0, 'guard exists');
  const close = settings.indexOf('\n      )}', guard);
  assert.ok(close > guard, 'guard closes');
  const block = settings.slice(guard, close);
  assert.match(block, /خيارات متقدمة/, 'the advanced card is guarded');
  assert.match(block, /مفتاح Gemini \(اختياري\)/, 'the key field is guarded');
  assert.equal(settings.split('مفتاح Gemini (اختياري)').length - 1, 1, 'only one key field');
});

test('planner: the model picker disappears for a teacher', () => {
  assert.match(planner, /\{isAdmin && models\.length > 0 && \(/);
  assert.doesNotMatch(planner, /!isAdmin && anyExhausted/, 'no teacher-facing model line left');
});

test('planner: a teacher never calls /api/models and never reads a stored model or key', () => {
  assert.match(planner, /if \(!isAdmin\) \{ setModels\(\[\]\); return; \}/);
  assert.match(planner, /useState\(\(\) => \(isAdmin \? localStorage\.getItem\('sab3a_model'\) \|\| '' : ''\)\)/);
  assert.match(planner, /const ownKey = isAdmin \? localStorage\.getItem\('sab3a_key'\) : '';/);
});

test('planner: the models effect re-runs when the role changes', () => {
  assert.match(planner, /\}, \[session\?\.token, isAdmin\]\);/);
});

test('api client: no model is sent when none was chosen', () => {
  assert.match(api, /model \? \{ token, model, parts \} : \{ token, parts \}/);
});

test('models endpoint: an admin session is required', () => {
  assert.match(modelsApi, /if \(!u \|\| u\.role !== 'admin'\) \{ res\.status\(401\)/);
  assert.match(modelsApi, /quota\.shape\(base\.models, snap, true\)/, 'numbers are always shaped for the admin');
});

test('generate endpoint: owner-only details are stripped in the HTTP layer, not the core', () => {
  assert.match(generateApi, /if \(!isAdmin\) delete body\.model;/);
  assert.match(generateApi, /delete out\.provider;/);
  assert.match(generateApi, /delete out\.fellBack;/);
  assert.match(generateApi, /delete out\.usedSecondKey;/);
  const core = fs.readFileSync('api/_generate-core.js', 'utf8');
  assert.match(core, /served\.usedSecondKey = true;/, 'the core still records the key switch for the log');
});
