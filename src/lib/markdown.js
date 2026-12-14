import { toAr } from './constants.js';
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
export function renderMarkdown(src, lang = 'ar') {
  const num = (n) => (lang === 'en' ? n : toAr(n));
  const lines = src.split('\n');
  let out = '';
  let i = 0;
  const isRow = (l) => /^\s*\|.*\|\s*$/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (isRow(l)) {
      const rows = [];
      while (i < lines.length && isRow(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(1).filter((r) => !/^[\s\-|:]+$/.test(r)).map(cells);
      out += '<table><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr>' +
        body.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</table>';
      continue;
    }
    let m;
    if ((m = l.match(/^###\s+(.*)/))) out += `<h3>${inline(m[1])}</h3>`;
    else if ((m = l.match(/^##\s+(.*)/)) || (m = l.match(/^#\s+(.*)/))) out += `<h2>${inline(m[1])}</h2>`;
    else if ((m = l.match(/^\s*[-•*]\s+(.*)/))) out += `<ul><li>${inline(m[1])}</li></ul>`;
    else if ((m = l.match(/^\s*([0-9٠-٩]+)[.)]\s+(.*)/))) out += `<ul><li><strong>${num(m[1])}.</strong> ${inline(m[2])}</li></ul>`;
    else if (l.trim() !== '') out += `<p>${inline(l)}</p>`;
    i++;
  }
  return out.replace(/<\/ul><ul>/g, '');
}
