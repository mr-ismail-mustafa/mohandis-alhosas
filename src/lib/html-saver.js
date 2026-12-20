/* أداة تحويل كود جيميناي إلى ملف HTML جاهز — منطق صرف بلا واجهة.
   منقولة كما هي بكل إصلاحاتها من أداة المنصة (gemini.html، كوميت 5374f9b):
   - تاخد الملف الكامل من <!DOCTYPE>/<html> لآخر </html> قبل أي كلام عن أسوار الماركداون،
     فأي ``` جوه نص أو كلام حوالين الكود ما يقصّش الملف.
   - ترفض أي كود مش HTML (بايثون، جافاسكريبت لوحدها، نص عادي) وما تنزّلش ملف بايظ.
   - تسمّي الملف باسم الدرس، وتشيل علامات الترقيم اللي بتكسر الأسماء. */

export const DEFAULT_FILE_NAME = 'برنامج-الشرح';

/* سطور مفيش زيها في HTML ولا في جافاسكريبت عادية */
const PY_LINE = /^[ \t]*(?:def\s+[A-Za-z_]\w*\s*\(|class\s+[A-Za-z_]\w*\s*[:(]|from\s+[\w.]+\s+import\s+|import\s+[A-Za-z_][\w.]*\s*(?:$|#|as\s)|print\s*\(|if\s+__name__\s*==|#\s*-\*-\s*coding)/m;

/* أكبر بلوك جوه أسوار ماركداون، وإلا الكود بعد أول سطر أسوار */
export function fencedBlock(text) {
  const re = /```[ \t]*([A-Za-z0-9+#._-]*)[ \t]*\r?\n([\s\S]*?)```/g;
  let m;
  let best = null;
  while ((m = re.exec(text))) {
    if (!best || m[2].length > best.body.length) best = { lang: (m[1] || '').toLowerCase(), body: m[2] };
  }
  if (best) return best;
  const i = text.indexOf('```');
  if (i === -1) return null;
  const lines = text.slice(i).split('\n');
  return { lang: lines[0].replace(/`/g, '').trim().toLowerCase(), body: lines.slice(1).join('\n') };
}

/* ملف كامل؟ ناخده من أول <!DOCTYPE>/<html> لآخر </html> — يسقط الأسوار والكلام وأي ``` جوه النص.
   مفيش ملف كامل؟ نجرّب الأسوار، ونقصّ من أول وسم HTML. */
export function extractCode(raw) {
  const t = String(raw || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const doc = /<!doctype\s+html|<html[\s>]/i.exec(t);
  if (doc) {
    let end = -1;
    const re = /<\/html\s*>/gi;
    let m;
    while ((m = re.exec(t))) end = m.index + m[0].length;
    return { code: (end > doc.index ? t.slice(doc.index, end) : t.slice(doc.index)).trim(), lang: '', closed: end > doc.index, body: t };
  }
  const f = fencedBlock(t);
  const body = f ? f.body : t;
  let start = 0;
  const tag = /<([a-zA-Z][a-zA-Z0-9-]*)(\s[^<>]*)?\/?>/.exec(body);
  if (tag) start = tag.index;
  return { code: body.slice(start).trim(), lang: f ? f.lang : '', closed: true, body };
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ملف ناقص من غير <html>: نلفّه في هيكل كامل، ونتأكد إن الترميز UTF-8 عشان العربي ما يبوظش */
export function finishDocument(code, hasDoc, lesson) {
  if (!hasDoc) {
    const title = escapeHtml(String(lesson || '').trim() || DEFAULT_FILE_NAME);
    return '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n'
      + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
      + '<title>' + title + '</title>\n</head>\n<body>\n' + code + '\n</body>\n</html>\n';
  }
  if (/<meta[^>]+charset\s*=/i.test(code)) return code;
  if (/<head[^>]*>/i.test(code)) return code.replace(/<head[^>]*>/i, (m) => m + '\n<meta charset="utf-8">');
  if (/<html[^>]*>/i.test(code)) return code.replace(/<html[^>]*>/i, (m) => m + '\n<head>\n<meta charset="utf-8">\n</head>');
  return code;
}

/* نوع اللصق: empty / python / code / tags / html (+ truncated لو الكود مقطوع) */
export function classifyPaste(raw, lesson) {
  if (!String(raw || '').trim()) return { kind: 'empty' };
  const ex = extractCode(raw);
  const code = ex.code;
  const hasDoc = /<!doctype\s+html|<html[\s>]|<body[\s>]/i.test(code);
  const tags = (code.match(/<\/?[a-zA-Z][a-zA-Z0-9-]*(\s[^<>]*)?\/?>/g) || []).length;
  const py = ex.lang === 'python' || ex.lang === 'py' || PY_LINE.test(code);
  const first = (ex.body || '').replace(/^\s+/, '').split('\n')[0];
  const js = /^(?:const|let|var|function|async\s+function|class)\s|=>|^console\./.test(first);
  if (!hasDoc && py) return { kind: 'python' };
  if (!hasDoc && js) return { kind: 'code' };
  if (tags < 2) return { kind: 'tags' };
  return { kind: 'html', html: finishDocument(code, hasDoc, lesson), truncated: hasDoc && !ex.closed };
}

/* اسم الملف من اسم الدرس، أو الاسم الافتراضي */
export function lessonFileName(lesson) {
  let name = String(lesson || '').replace(/[\\/:*?"<>|؟،؛«»\u0000-\u001f]/g, ' ').replace(/\s+/g, '-').replace(/^[-._]+|[-._]+$/g, '');
  if (name.length > 60) name = name.slice(0, 60).replace(/[-._]+$/, '');
  return (name || DEFAULT_FILE_NAME) + '.html';
}

/* تنزيل الملف في المتصفح */
export function downloadHtml(text, name) {
  const blob = new Blob([text], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 5000);
}
