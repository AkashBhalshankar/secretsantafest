import mammoth from 'mammoth/mammoth.browser.js';
import { parseText } from './text.js';

// Tables in Word become HTML tables (real rows/columns); anything else falls back to
// paragraph text, one person per line.
function tablesFromHtml(html) {
  const rows = [];
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let tr;
  while ((tr = trRe.exec(html))) {
    const cells = [];
    const tdRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let td;
    while ((td = tdRe.exec(tr[1]))) {
      cells.push(
        td[1]
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/\s+/g, ' ')
          .trim(),
      );
    }
    if (cells.some(Boolean)) rows.push(cells);
  }
  return rows;
}

export async function parseDocx(arrayBuffer) {
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer });
  const table = tablesFromHtml(html);
  if (table.length) return table;
  const { value: text } = await mammoth.extractRawText({ arrayBuffer });
  return parseText(text);
}
