/* ملء الشاشة عبر واجهة المتصفح نفسها على جذر التطبيق (html)، لا بإخفاء عناصر يدوياً،
   فتبقى كل الشاشات ولوحة الخطوات تعمل داخل ملء الشاشة.
   كل دالة ترجع نتيجة واضحة بدل أن تفشل بصمت:
   unsupported = المتصفح لا يوفر الواجهة (شائع على سفاري الجوال)،
   refused = المتصفح رفض الطلب (لم تصل اللمسة كإجراء من المستخدم أو منعها النظام). */
export const fsElement = (doc = document) => doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement || null;

export const fsSupported = (doc = document) => {
  const el = doc && doc.documentElement;
  return Boolean(el && (el.requestFullscreen || el.webkitRequestFullscreen));
};

export async function enterFullscreen(doc = document) {
  if (fsElement(doc)) return { ok: true };
  const el = doc && doc.documentElement;
  const req = el && (el.requestFullscreen || el.webkitRequestFullscreen);
  if (!req) return { ok: false, reason: 'unsupported' };
  try {
    await req.call(el);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'refused' };
  }
}

export async function exitFullscreen(doc = document) {
  if (!fsElement(doc)) return { ok: true };
  const ex = doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
  if (!ex) return { ok: false, reason: 'unsupported' };
  try {
    await ex.call(doc);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'refused' };
  }
}

export const toggleFullscreen = (doc = document) => (fsElement(doc) ? exitFullscreen(doc) : enterFullscreen(doc));
