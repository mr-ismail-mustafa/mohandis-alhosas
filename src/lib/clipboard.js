/* النسخ إلى الحافظة: وعد المتصفح قد يعلّق (صلاحية مرفوضة أو متصفح لا يجيب)،
   فنضرب مهلة قصيرة ثم نقع على الطريقة القديمة بدل أن يقف الزر بلا أي رد فعل. */
export const withTimeout = (promise, ms) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('clipboard_timeout')), ms)),
]);

export async function writeClipboard(text, { timeoutMs = 1500, nav, doc } = {}) {
  const value = String(text ?? '');
  const n = nav || (typeof navigator !== 'undefined' ? navigator : null);
  const d = doc || (typeof document !== 'undefined' ? document : null);
  try {
    if (n?.clipboard?.writeText) {
      await withTimeout(n.clipboard.writeText(value), timeoutMs);
      return true;
    }
  } catch { /* مهلة أو رفض: نكمل للطريقة القديمة */ }
  try {
    if (!d) return false;
    const area = d.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0';
    d.body.appendChild(area);
    area.select();
    const ok = d.execCommand('copy');
    area.remove();
    return ok !== false;
  } catch { return false; }
}
