// Copies Tesseract worker, wasm core and English data into web/public/ocr so OCR runs
// fully from our own origin (no CDN requests, nothing leaves the browser).
import { mkdirSync, copyFileSync, readdirSync, statSync } from 'node:fs';
const out = 'web/public/ocr';
mkdirSync(out, { recursive: true });
copyFileSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`);
for (const f of readdirSync('node_modules/tesseract.js-core')) {
  if (/-lstm\.(wasm|wasm\.js|js)$/.test(f)) copyFileSync(`node_modules/tesseract.js-core/${f}`, `${out}/${f}`);
}
copyFileSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', `${out}/eng.traineddata.gz`);
let total = 0;
for (const f of readdirSync(out)) total += statSync(`${out}/${f}`).size;
console.log(`OCR assets copied (${(total / 1048576).toFixed(1)} MB)`);
