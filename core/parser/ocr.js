// OCR for images and scanned PDFs. Lazy: tesseract.js is only imported when OCR is used.
// Worker, wasm and language data are served from our own origin (see scripts/copy-ocr.mjs),
// so the image never leaves the browser and no CDN request is made.
import { parseText } from './text.js';

/** Turn raw OCR text into rows, dropping lines with no letters (noise, page numbers, rules). */
export function ocrTextToRows(text) {
  return parseText(String(text ?? ''))
    .map((r) => r.map((c) => c.replace(/[|_~`]+/g, ' ').replace(/\s+/g, ' ').trim()))
    .filter((r) => r.some((c) => /\p{L}{2,}/u.test(c)));
}

async function makeWorker({ basePath = '/ocr', onProgress } = {}) {
  const { createWorker } = await import('tesseract.js');
  return createWorker('eng', 1, {
    workerPath: `${basePath}/worker.min.js`,
    corePath: basePath,
    langPath: basePath,
    gzip: true,
    logger: (m) => onProgress?.(m),
  });
}

/** image: File, Blob, canvas or URL. Returns rows for the preview/correction step. */
export async function ocrImage(image, opts = {}) {
  const worker = await makeWorker(opts);
  try {
    const { data } = await worker.recognize(image);
    return ocrTextToRows(data.text);
  } finally {
    await worker.terminate();
  }
}

/** Scanned PDF (browser only): render each page to a canvas with pdf.js, then OCR it. */
export async function ocrPdf(arrayBuffer, pdfjs, opts = {}) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer), isEvalSupported: false }).promise;
  const worker = await makeWorker(opts);
  const rows = [];
  try {
    const pages = Math.min(doc.numPages, 20);
    for (let p = 1; p <= pages; p++) {
      opts.onPage?.(p, pages);
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport, canvas }).promise;
      const { data } = await worker.recognize(canvas);
      rows.push(...ocrTextToRows(data.text));
    }
  } finally {
    await worker.terminate();
  }
  return rows;
}
