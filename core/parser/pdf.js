import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseText } from './text.js';

// In the browser the host app should set pdfjs.GlobalWorkerOptions.workerSrc.
// In Node (tests) pdf.js falls back to a fake worker automatically.

/** Group text items into lines by their y position, ordered left to right. */
function linesFromItems(items) {
  const lines = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const y = it.transform[5];
    const x = it.transform[4];
    let line = lines.find((l) => Math.abs(l.y - y) < 3);
    if (!line) {
      line = { y, parts: [] };
      lines.push(line);
    }
    line.parts.push({ x, str: it.str });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((l) => l.parts.sort((a, b) => a.x - b.x));
}

/**
 * Text PDFs only (scanned PDFs need OCR, a later step).
 * Returns { rows, garbled } where garbled warns the UI to show a correction preview.
 */
export async function parsePdf(arrayBuffer) {
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
    isEvalSupported: false,
  }).promise;
  const rows = [];
  let chars = 0;
  let weird = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    for (const parts of linesFromItems(content.items)) {
      // Wide gaps between items = column breaks; otherwise join into one cell.
      const cells = [];
      let cur = '';
      let lastEnd = null;
      for (const part of parts) {
        if (lastEnd !== null && part.x - lastEnd > 25) {
          cells.push(cur.trim());
          cur = '';
        }
        cur += (cur && !cur.endsWith(' ') && !part.str.startsWith(' ') && lastEnd !== null && part.x - lastEnd > 2 ? ' ' : '') + part.str;
        lastEnd = part.x + part.str.length * 5;
      }
      cells.push(cur.trim());
      const row = cells.filter((c, i) => c || i < cells.length);
      for (const c of row) {
        chars += c.length;
        weird += (c.match(/[�\u0000-\u0008]/g) || []).length;
      }
      if (row.some(Boolean)) rows.push(row);
    }
  }
  const garbled = chars === 0 || weird / Math.max(chars, 1) > 0.05;
  return { rows, garbled, scanned: chars === 0 };
}

export { parseText };
