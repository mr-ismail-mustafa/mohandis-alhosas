import test from 'node:test';
import assert from 'node:assert/strict';
import { optionLabel, optionDisabled, anyExhausted, firstAvailable, quotaText, quotaCompact, quotaParts, shortLabel } from '../src/lib/model-quota.js';

const lite = { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', used: 160, limit: 500, remaining: 340, exhausted: false };
const flash = { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', used: 20, limit: 20, remaining: 0, exhausted: true };

test('the picker keeps plain model names; the allowance lives on its own line under the field', () => {
  /* الأرقام لا تدخل نص الخيار: قائمة الجوال تقطع النص الطويل فيظهر رقم ناقص ومضلّل */
  assert.equal(optionLabel(lite, { isAdmin: true, lang: 'ar' }), 'Gemini 3.5 Flash Lite');
  assert.equal(optionLabel(lite, { isAdmin: true, lang: 'en' }), 'Gemini 3.5 Flash Lite');
  assert.equal(quotaCompact(lite, 'ar'), '٣٤٠/٥٠٠');
  assert.equal(quotaCompact(lite, 'en'), '340/500');
  assert.equal(shortLabel(lite), '3.5 Flash Lite');
  assert.equal(quotaText(lite, 'ar'), 'متبقٍ ٣٤٠ من ٥٠٠');
  assert.equal(quotaText(lite, 'en'), '340 of 500 left');
  assert.deepEqual(quotaParts(lite), { remaining: 340, limit: 500 });
  assert.equal(quotaCompact(lite, 'ar'), '٣٤٠/٥٠٠');
});

test('a teacher sees no number anywhere, only a neutral reason on an exhausted model', () => {
  const plain = optionLabel(lite, { isAdmin: false, lang: 'ar' });
  /* الاسم نفسه فيه أرقام الإصدار (3.5)؛ الممنوع أرقام الحصة: المتبقي والحد */
  assert.equal(plain, 'Gemini 3.5 Flash Lite');
  assert.equal(plain.includes('340') || plain.includes('٣٤٠') || plain.includes('500') || plain.includes('٥٠٠'), false);
  const spent = optionLabel(flash, { isAdmin: false, lang: 'ar' });
  assert.equal(spent, 'Gemini 3.8 Flash — غير متاح اليوم');
  assert.equal(spent.includes('20 من 20') || spent.includes('٢٠ من ٢٠'), false);
  assert.equal(optionLabel(flash, { isAdmin: false, lang: 'en' }), 'Gemini 3.8 Flash — Not available today');
});

test('an exhausted model is disabled for everyone, admin included', () => {
  assert.equal(optionDisabled(flash), true);
  assert.equal(optionDisabled(lite), false);
  assert.equal(optionDisabled({ id: 'x' }), false);
});

test('the selection moves to the first available model, and stays put when everything is spent', () => {
  const list = [flash, lite];
  assert.equal(firstAvailable(list, flash.id), lite.id);
  assert.equal(firstAvailable(list, lite.id), lite.id);
  assert.equal(firstAvailable(list, 'unknown'), lite.id);
  assert.equal(firstAvailable([flash], flash.id), flash.id);
  assert.equal(firstAvailable([], 'x'), '');
  assert.equal(anyExhausted(list), true);
  assert.equal(anyExhausted([lite]), false);
  assert.equal(anyExhausted(null), false);
});

test('a model with no known limit shows no numbers at all', () => {
  assert.equal(quotaText({ id: 'x', used: 3 }, 'ar'), '');
  assert.equal(quotaCompact({ id: 'x', used: 3 }, 'ar'), '');
  assert.equal(quotaParts({ id: 'x', used: 3 }), null);
  assert.equal(optionLabel({ id: 'x', label: 'X' }, { isAdmin: true, lang: 'ar' }), 'X');
});
