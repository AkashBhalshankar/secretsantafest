// Draws the gift-box icon with a little snow and writes every icon size: website favicons, PWA icons and the
// extension icons. Uses the Playwright browser to turn the SVG into PNGs. Run: npm run icons
import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';

export const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#b3261e"/><rect x="13" y="30" width="38" height="22" rx="2" fill="#8a1c16"/><rect x="29" y="22" width="6" height="30" fill="#f5b731"/><rect x="13" y="35" width="38" height="5" fill="#f5b731"/><ellipse cx="25" cy="19" rx="8" ry="5" fill="#f5b731"/><ellipse cx="39" cy="19" rx="8" ry="5" fill="#f5b731"/><g fill="#fff"><circle cx="9" cy="10" r="2.2"/><circle cx="55" cy="9" r="1.6"/><circle cx="21" cy="5" r="1.3"/><circle cx="47" cy="4" r="1.2"/><circle cx="58" cy="26" r="2"/><circle cx="6" cy="31" r="1.4"/><circle cx="8" cy="57" r="1.8"/><circle cx="56" cy="57" r="2.2"/><circle cx="32" cy="59" r="1.3"/></g></svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
const png = async (size) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${ICON_SVG.replace('<svg ', `<svg width="${size}" height="${size}" `)}`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
};

mkdirSync('extension/public/icons', { recursive: true });
mkdirSync('web/public/icons', { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(`extension/public/icons/icon${s}.png`, await png(s));
for (const s of [192, 512]) writeFileSync(`web/public/icons/icon-${s}.png`, await png(s));
for (const s of [16, 32]) writeFileSync(`web/public/favicon-${s}.png`, await png(s));
const p32 = await png(32);
const ico = Buffer.alloc(22);
ico.writeUInt16LE(0, 0); ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4);
ico[6] = 32; ico[7] = 32; ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12);
ico.writeUInt32LE(p32.length, 14); ico.writeUInt32LE(22, 18);
writeFileSync('web/public/favicon.ico', Buffer.concat([ico, p32]));
writeFileSync('web/public/favicon.svg', ICON_SVG + '\n');
await browser.close();
console.log('icons written');
