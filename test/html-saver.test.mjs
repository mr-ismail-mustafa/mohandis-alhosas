/* اختبارات أداة تحويل كود جيميناي إلى ملف HTML — نفس حالات أداة المنصة (٤٩ فحصاً + ٢٦ حالة حرجة)
   لكن على المنطق الصرف في src/lib/html-saver.js، بلا متصفح. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPaste, extractCode, lessonFileName, finishDocument, DEFAULT_FILE_NAME } from '../src/lib/html-saver.js';

const SMALL = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>اختبار</title></head>\n<body><h1>اختبار</h1><p>محتوى</p></body>\n</html>\n';
const FRAG = '<style>body{font-family:sans-serif;padding:2rem}</style>\n<div>مرحبا</div>\n<p>تجربة</p>';
const PY = '```python\ndef main():\n    print("hello")\n\nif __name__ == "__main__":\n    main()\n```';
const JS = 'const box = document.querySelector("#app");\nbox.innerHTML = "<div>hi</div><p>there</p>";\nconsole.log(box);';
const PLAIN = 'السلام عليكم، البرنامج جاهز بس مش عارف أحفظه إزاي.';

test('c1 كود جوه ```html ينزل زي ما هو', () => {
  const r = classifyPaste('```html\n' + SMALL.trim() + '\n```', 'اختبار');
  assert.equal(r.kind, 'html');
  assert.equal(r.html.trim(), SMALL.trim());
  assert.equal(r.truncated, false);
});

test('c2 كود جوه ``` من غير لغة', () => {
  assert.equal(classifyPaste('```\n' + SMALL.trim() + '\n```', 'اختبار').kind, 'html');
});

test('c3 كلام قبل الكود وبعده', () => {
  const r = classifyPaste('أهلاً يا أستاذ، ده البرنامج:\n\n```html\n' + SMALL.trim() + '\n```\n\nاتمنى يعجبك، ولو عايز تعديل قولي.', 'اختبار');
  assert.equal(r.kind, 'html');
  assert.equal(r.html.trim(), SMALL.trim());
});

test('c4 كود من غير أسوار خالص وسط كلام', () => {
  const r = classifyPaste('خد البرنامج:\n' + SMALL.trim() + '\nوبالتوفيق.', 'اختبار');
  assert.equal(r.kind, 'html');
  assert.equal(r.html.trim(), SMALL.trim());
});

test('c5 بايثون جوه سور يُرفض', () => {
  const r = classifyPaste(PY, 'اختبار');
  assert.equal(r.kind, 'python');
  assert.equal(r.html, undefined);
});

test('c6 بايثون من غير سور يُرفض', () => {
  assert.equal(classifyPaste('import random\n\ndef solve():\n    print("x")\n\nsolve()\n', 'اختبار').kind, 'python');
});

test('c7 جافاسكريبت لوحدها تُرفض', () => {
  assert.equal(classifyPaste(JS, 'اختبار').kind, 'code');
});

test('c8 نص عادي مش كود يُرفض', () => {
  assert.equal(classifyPaste(PLAIN, 'اختبار').kind, 'tags');
});

test('c9 لصق فاضي', () => {
  assert.equal(classifyPaste('', 'اختبار').kind, 'empty');
  assert.equal(classifyPaste('   ', 'اختبار').kind, 'empty');
});

test('c10 مسافات وسطور فاضية بس', () => {
  assert.equal(classifyPaste('   \n\n\t\n  \n', 'اختبار').kind, 'empty');
});

test('c11 مقطع من غير <html> يتلفّ في هيكل كامل', () => {
  const r = classifyPaste(FRAG, 'أجزاء النبات');
  assert.equal(r.kind, 'html');
  assert.ok(r.html.startsWith('<!DOCTYPE html>'));
  assert.ok(r.html.includes('<meta charset="utf-8">'));
  assert.ok(r.html.includes('<title>أجزاء النبات</title>'));
  assert.ok(r.html.includes('مرحبا'));
  assert.ok(r.html.trim().endsWith('</html>'));
});

test('c12 نص ماركداون (شرح) بدل كود يُرفض', () => {
  assert.equal(classifyPaste('# الدرس\n\n- هدف أول\n- هدف تاني\n\n**ملاحظة**', 'اختبار').kind, 'tags');
});

test('c13 علامات تنصيص مفردة/مزدوجة/باكتيك: الملف مطابق بايت ببايت', () => {
  const QUOTES = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>علامات</title></head>\n<body>\n<h1>علامات التنصيص</h1>\n<p>مفردة: \'نص\' ومزدوجة: "نص" وباكتيك: `نص`</p>\n<script>\nconst tpl = `قيمة: ${1 + 1}`;\nconst s = "خط \\"جوّه\\" النص";\nconst q = \'it\\\'s\';\ndocument.body.dataset.t = tpl + s + q;\n</script>\n</body>\n</html>\n';
  const r = classifyPaste('```html\n' + QUOTES.trim() + '\n```', 'علامات');
  assert.equal(r.kind, 'html');
  assert.equal(r.html.trim(), QUOTES.trim());
});

test('c14 ``` جوه نص في الكود ما يقصّش الملف', () => {
  const BACKTICKS = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>بكتيك جوه النص</title></head>\n<body>\n<h1 id="h">فحص</h1>\n<script>\nconst fence = "```html";\nconst single = \'```\';\nconst mixed = "```" + \'```\';\ndocument.getElementById("h").textContent = "طول: " + fence.length + " / " + single.length + " / " + mixed.length;\n</script>\n</body>\n</html>\n';
  const r = classifyPaste(BACKTICKS, 'بكتيك');
  assert.equal(r.kind, 'html');
  assert.equal(r.html.trim(), BACKTICKS.trim());
});

test('c15 عربي RTL + إيموجي في العنوان', () => {
  const RTL_EMOJI = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>🌱 أجزاء النبات 🌿 — درس تفاعلي</title></head>\n<body style="font-family:sans-serif;padding:2rem">\n<h1>🌱 أجزاء النبات 🌿</h1>\n<p>الجذر 🌿 يمتص الماء، والساق 🌱 تنقل الغذاء.</p>\n</body>\n</html>\n';
  const r = classifyPaste(RTL_EMOJI, 'أجزاء النبات');
  assert.equal(r.kind, 'html');
  assert.ok(r.html.includes('🌱 أجزاء النبات 🌿'));
  assert.ok(r.html.includes('dir="rtl"'));
});

test('c16 <!DOCTYPE> مكرر', () => {
  const DUP = '<!DOCTYPE html>\n<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>دوبل</title></head>\n<body><h1>دوبل</h1></body>\n</html>\n';
  const r = classifyPaste(DUP, 'دوبل');
  assert.equal(r.kind, 'html');
  assert.ok(r.html.startsWith('<!DOCTYPE html>'));
  assert.ok(r.html.trim().endsWith('</html>'));
});

test('c17 CRLF + BOM يتنضّفوا', () => {
  const r = classifyPaste('\uFEFF' + SMALL.trim().replace(/\n/g, '\r\n'), 'سي آر');
  assert.equal(r.kind, 'html');
  assert.notEqual(r.html.charCodeAt(0), 0xFEFF);
  assert.ok(!r.html.includes('\r'));
});

test('c18 اسم درس عربي', () => {
  assert.equal(lessonFileName('شرح الطرح للصف الثاني'), 'شرح-الطرح-للصف-الثاني.html');
});

test('c19 اسم فيه رموز : / ؟ *', () => {
  assert.equal(lessonFileName('الطرح: من رقمين/الاستلاف؟'), 'الطرح-من-رقمين-الاستلاف.html');
});

test('c20 اسم درس طويل جدًا يتقصّر', () => {
  const LONG = 'درس طويل جدًا في الرياضيات عن الجمع والطرح بإعادة التجميع للصف الثاني الابتدائي الفصل الدراسي الأول';
  const name = lessonFileName(LONG);
  assert.ok(name.endsWith('.html'));
  assert.ok(name.length <= 65, name);
});

test('c21 اسم فاضي → الاسم الافتراضي', () => {
  assert.equal(lessonFileName(''), DEFAULT_FILE_NAME + '.html');
  assert.equal(lessonFileName('   '), DEFAULT_FILE_NAME + '.html');
});

test('c22 ملف مقطوع من غير </html> ينزل بتحذير', () => {
  const cut = '<!DOCTYPE html>\n<html lang="ar"><head><title>ناقص</title></head>\n<body><h1>ناقص</h1>';
  const r = classifyPaste(cut, 'ناقص');
  assert.equal(r.kind, 'html');
  assert.equal(r.truncated, true);
});

test('c23 ملف كبير (~٢ ميجا) يتحوّل زي ما هو', () => {
  const pad = '<!-- ' + 'x'.repeat(2 * 1024 * 1024) + ' -->\n';
  const big = SMALL.trim().replace('</body>', pad + '</body>');
  const r = classifyPaste(big, 'كبير');
  assert.equal(r.kind, 'html');
  assert.equal(r.html.length, big.length);
});

test('c24 finishDocument يضيف الترميز لو الناقص', () => {
  const noCharset = '<!DOCTYPE html>\n<html lang="ar"><head><title>ت</title></head><body><p>س</p></body></html>';
  assert.ok(finishDocument(noCharset, true, '').includes('<meta charset="utf-8">'));
  const noHead = '<!DOCTYPE html>\n<html lang="ar"><body><p>س</p></body></html>';
  assert.ok(finishDocument(noHead, true, '').includes('<head>\n<meta charset="utf-8">\n</head>'));
});

test('c25 extractCode ياخد الملف الكامل قبل أي أسوار', () => {
  const ex = extractCode('مقدمة\n```html\n' + SMALL.trim() + '\n```\nنهاية');
  assert.equal(ex.code, SMALL.trim());
  assert.equal(ex.closed, true);
});

test('c26 بايثون جوه سور لكن مع ملف HTML كامل: الملف هو اللي ينزل', () => {
  const r = classifyPaste('شرح بايثون:\n```python\nprint(1)\n```\n' + SMALL.trim(), 'مختلط');
  assert.equal(r.kind, 'html');
});
