import { createWorker } from 'tesseract.js';
import { resolve } from 'node:path';
const dir = resolve('web/public/ocr');
const w = await createWorker('eng', 1, { langPath: dir, gzip: true });
// 64x16 white 24-bit BMP (blank): proves worker + wasm + traineddata load and recognize runs
const W = 64, H = 16, rowSize = Math.ceil((W * 3) / 4) * 4, size = 54 + rowSize * H;
const b = Buffer.alloc(size, 0xff);
b.write('BM', 0); b.writeUInt32LE(size, 2); b.writeUInt32LE(0, 6); b.writeUInt32LE(54, 10);
b.writeUInt32LE(40, 14); b.writeInt32LE(W, 18); b.writeInt32LE(H, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28);
b.writeUInt32LE(0, 30); b.writeUInt32LE(rowSize * H, 34);
const { data } = await w.recognize(b);
console.log('OCR engine OK, recognized chars:', JSON.stringify(data.text.trim()));
await w.terminate();
