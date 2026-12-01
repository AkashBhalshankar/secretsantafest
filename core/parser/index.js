import { parseCsv, parseText } from './text.js';

/**
 * Unified entry point (browser: pass File data; Node tests: pass a Buffer).
 * input: { name: string, data: ArrayBuffer | Uint8Array | string }
 * Returns { sheets: [{ name, rows }], warnings: string[] }
 * Heavy parsers are imported lazily so the landing page stays small.
 */
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', bmp: 'image/bmp', gif: 'image/gif' };

/**
 * ocr (optional, browser): { pdfjs, basePath, onProgress, onPage }. Without it, images are
 * rejected with a clear message and scanned PDFs only produce a warning.
 */
export async function parseInput({ name = '', data, ocr }) {
  const ext = name.toLowerCase().split('.').pop();
  const warnings = [];
  const toBuffer = (d) =>
    typeof d === 'string' ? new TextEncoder().encode(d).buffer : d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d;
  const toText = (d) => (typeof d === 'string' ? d : new TextDecoder('utf-8').decode(d));

  if (typeof data === 'string' && !name) {
    return { sheets: [{ name: 'Pasted', rows: parseText(data) }], warnings };
  }
  switch (ext) {
    case 'xlsx':
    case 'xlsm':
    case 'xls': {
      const { parseXlsx } = await import('./xlsx.js');
      const sheets = parseXlsx(new Uint8Array(toBuffer(data)));
      if (sheets.length > 1) warnings.push('This file has several sheets. Pick the one with your people.');
      return { sheets, warnings };
    }
    case 'csv':
    case 'tsv':
      return { sheets: [{ name: 'CSV', rows: parseCsv(toText(data)) }], warnings };
    case 'docx': {
      const { parseDocx } = await import('./docx.js');
      return { sheets: [{ name: 'Document', rows: await parseDocx(toBuffer(data)) }], warnings };
    }
    case 'pdf': {
      const { parsePdf } = await import('./pdf.js');
      const { rows, garbled, scanned } = await parsePdf(toBuffer(data));
      if (scanned && ocr?.pdfjs) {
        const { ocrPdf } = await import('./ocr.js');
        const ocrRows = await ocrPdf(toBuffer(data), ocr.pdfjs, ocr);
        warnings.push('Names were read from a scanned PDF using OCR. Please check the list carefully and fix any mistakes.');
        return { sheets: [{ name: 'Scanned PDF', rows: ocrRows }], warnings };
      }
      if (scanned) warnings.push('No text found. This looks like a scanned PDF. Use the image/OCR option or paste the names.');
      else if (garbled) warnings.push('The PDF text looks garbled. Please check and fix the preview, or paste the names.');
      return { sheets: [{ name: 'PDF', rows }], warnings };
    }
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'webp':
    case 'bmp':
    case 'gif': {
      if (!ocr) throw new Error('Reading images needs OCR, which is only available in the web app. Paste the names instead.');
      const { ocrImage } = await import('./ocr.js');
      const blob = new Blob([toBuffer(data)], { type: MIME[ext] });
      const rows = await ocrImage(blob, ocr);
      warnings.push('Names were read from an image using OCR. Please check the list carefully and fix any mistakes.');
      return { sheets: [{ name: 'Image', rows }], warnings };
    }
    case 'txt':
    case 'text':
    case '':
      return { sheets: [{ name: 'Text', rows: parseText(toText(data)) }], warnings };
    default:
      throw new Error(`Unsupported file type ".${ext}". Use xlsx, xls, csv, docx, pdf, txt or paste your list.`);
  }
}
