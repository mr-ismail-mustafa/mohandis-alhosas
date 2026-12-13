import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseExtraction, parseDerivedQuestions, buildOcrParts, buildQuestionParts, canSendOcrInline, pagesForPdf, sourceFilesForOcr } from '../src/lib/extraction.js';

test('parses OCR JSON and marks absent/invalid confidence as low', () => {
  assert.deepEqual(parseExtraction('{"text":"  نص عربي  ","unclear":"رقم واحد","confidence":"medium"}'), { ok: true, text: 'نص عربي', unclear: 'رقم واحد', confidence: 'medium' });
  assert.equal(parseExtraction('{"text":"نص"}').confidence, 'low');
  assert.equal(parseExtraction('not json').ok, false);
  assert.equal(parseExtraction('{"text":"   "}').ok, false);
});

test('questions are only accepted with exact evidence found in extracted source', () => {
  const source = 'أكمل: ٤ + [ ] = ٧';
  const out = parseDerivedQuestions('{"questions":[{"question":"ما العدد الناقص؟","evidence":"٤ + [ ] = ٧"},{"question":"كم ٩+٩؟","evidence":"9+9"}]}', source);
  assert.deepEqual(out.questions, [{ question: 'ما العدد الناقص؟', evidence: '٤ + [ ] = ٧' }]);
});

test('PDF page cap, vision-only source selection, and request-size guard', () => {
  assert.deepEqual(pagesForPdf(10), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(pagesForPdf(2), [1, 2]);
  const files = [{ kind: 'pdf', name: 'lesson.pdf', data: 'YWJj', mime: 'application/pdf' }, { kind: 'text', name: 'note.txt', text: 'hello' }];
  assert.deepEqual(sourceFilesForOcr(files), [files[0]]);
  assert.equal(canSendOcrInline([files[0]]), true);
  assert.equal(canSendOcrInline([{ data: 'x'.repeat(6 * 1024 * 1024), mime: 'image/png' }]), false);
  assert.ok(buildOcrParts([{ data: 'YWJj', mime: 'image/png' }]).some((p) => p.inlineData?.mimeType === 'image/png'));
  assert.ok(buildQuestionParts('صفحة: ٤ + ٣ = ٧').at(-1).text.includes('BEGIN_EXTRACTED_TEXT'));
});



test('modern published grade-2 Arabic math workbook page is preserved as the public OCR fixture', () => {
  const path = new URL('./fixtures/arabic-math-grade2-workbook-page.jpg', import.meta.url);
  const bytes = fs.readFileSync(path);
  assert.equal(bytes.subarray(0, 2).toString('hex'), 'ffd8');
  assert.ok(bytes.length > 100_000);
  assert.equal(sourceFilesForOcr([{ kind: 'image', name: 'workbook-page.jpg', data: bytes.toString('base64'), mime: 'image/jpeg' }]).length, 1);
});
