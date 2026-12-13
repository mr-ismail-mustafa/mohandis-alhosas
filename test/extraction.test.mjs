import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseExtraction, parseDerivedQuestions, buildOcrParts, buildQuestionParts, canSendOcrInline, pagesForPdf, sourceFilesForOcr } from '../src/lib/extraction.js';

test('parses structured exercise reads and preserves Arabic-Indic digits literally', () => {
  const parsed = parseExtraction('{"confidence":"medium","exercises":[{"number":"١","printed_text":"٧ + ١ = …","task":"أكمل الجملة العددية","quantities":[{"value":"٧","role":"عدد مطبوع"},{"value":"1","role":"invalid western digit"}],"unclear":""}]}');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.confidence, 'medium');
  assert.deepEqual(parsed.exercises[0].quantities, [{ value: '٧', role: 'عدد مطبوع' }]);
  assert.equal(parseExtraction('{"text":"old schema"}').ok, false);
  assert.equal(parseExtraction('not json').ok, false);
});

test('questions must cite same exercise printed evidence and cannot cite task description', () => {
  const extraction = { exercises: [
    { number: '٥', printed_text: '٧ + ١ = …', task: 'احسب النتيجة', quantities: [{ value: '٧', role: 'first' }, { value: '١', role: 'second' }] },
    { number: '١', printed_text: 'أكتب عدد الأشياء', task: 'عد الأشياء في الصورة', quantities: [] },
  ] };
  const out = parseDerivedQuestions('{"questions":[{"question":"ما العدد الأول؟","exercise_number":"٥","evidence":"٧"},{"question":"كم شيئاً؟","exercise_number":"١","evidence":"عد الأشياء في الصورة"},{"question":"سؤال من تمرين آخر","exercise_number":"١","evidence":"٧ + ١ = …"}]}', extraction);
  assert.deepEqual(out.questions, [{ question: 'ما العدد الأول؟', exercise_number: '٥', evidence: '٧' }]);
});

test('PDF page cap, vision-only source selection, and request-size guard', () => {
  assert.deepEqual(pagesForPdf(10), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(pagesForPdf(2), [1, 2]);
  const files = [{ kind: 'pdf', name: 'lesson.pdf', data: 'YWJj', mime: 'application/pdf' }, { kind: 'text', name: 'note.txt', text: 'hello' }];
  assert.deepEqual(sourceFilesForOcr(files), [files[0]]);
  assert.equal(canSendOcrInline([files[0]]), true);
  assert.equal(canSendOcrInline([{ data: 'x'.repeat(6 * 1024 * 1024), mime: 'image/png' }]), false);
  assert.ok(buildOcrParts([{ data: 'YWJj', mime: 'image/png' }]).some((p) => p.inlineData?.mimeType === 'image/png'));
  assert.ok(buildQuestionParts({ exercises: [] }).at(-1).text.includes('BEGIN_EXERCISES'));
});



test('modern published grade-2 Arabic math workbook page is preserved as the public OCR fixture', () => {
  const path = new URL('./fixtures/arabic-math-grade2-workbook-page.jpg', import.meta.url);
  const bytes = fs.readFileSync(path);
  assert.equal(bytes.subarray(0, 2).toString('hex'), 'ffd8');
  assert.ok(bytes.length > 100_000);
  assert.equal(sourceFilesForOcr([{ kind: 'image', name: 'workbook-page.jpg', data: bytes.toString('base64'), mime: 'image/jpeg' }]).length, 1);
});
