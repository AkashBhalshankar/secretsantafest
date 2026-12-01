// Print a clean, branded document through a hidden frame, so the printout never depends on the app's own page.
// The page gets a header (name, title, date) and a footer on every sheet. window.__printHook lets tests look at the result.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `@page { size: A4; margin: 16mm 14mm 18mm; }
* { box-sizing: border-box; }
body { margin: 0; padding-bottom: 12mm; font: 11pt/1.45 system-ui, 'Segoe UI', Arial, sans-serif; color: #1b2238; }
.hd { display: grid; grid-template-columns: 1fr auto 1fr; align-items: baseline; border-bottom: 2px solid #b3261e; padding-bottom: 6px; margin-bottom: 14px; }
.brand { font-weight: 700; color: #b3261e; font-size: 13pt; }
.date { color: #5b6070; font-size: 10pt; text-align: right; }
.tool { font-weight: 600; font-size: 11pt; letter-spacing: 0.02em; text-align: center; }
h1 { font-size: 20pt; font-weight: 600; margin: 0 0 4px; }
h3 { font-size: 12pt; margin: 16px 0 6px; }
.sub { color: #5b6070; margin: 0 0 14px; font-size: 10pt; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
th { background: #f3eeea; text-align: left; font-weight: 600; font-size: 9.5pt; border-bottom: 1.5px solid #cfc7b6; }
th, td { padding: 6px 8px; border-bottom: 1px solid #e6e0d4; }
tr { break-inside: avoid; }
tbody tr:nth-child(even) td { background: #faf7f2; }
ol { margin: 0; padding-left: 20px; }
.proof { margin-top: 16px; font-size: 8.5pt; color: #5b6070; word-break: break-all; }
.ft { position: fixed; left: 0; right: 0; bottom: 0; display: flex; justify-content: space-between; gap: 12px; font-size: 8.5pt; color: #7a7f8c; border-top: 1px solid #e6e0d4; padding-top: 5px; }`;

/** rows: { head: string[], body: string[][] }; extraHtml is trusted markup that goes after the table. */
export function printReport({ tool = '', title, subtitle = '', head, body, extraHtml = '', proof = '' }) {
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>
    <div class="hd"><span class="brand">SecretSantaFest</span><span class="tool">${esc(tool)}</span><span class="date">${esc(date)}</span></div>
    ${title && title !== tool ? `<h1>${esc(title)}</h1>` : ''}${subtitle ? `<p class="sub">${esc(subtitle)}</p>` : ''}
    <table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${extraHtml}${proof ? `<p class="proof">Fairness code: ${esc(proof)}</p>` : ''}
    <div class="ft"><span>SecretSantaFest</span><span>Made in India by Akash Bhalshankar</span></div>
  </body></html>`;
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(html);
  d.close();
  const done = () => f.remove();
  const go = () => {
    try {
      if (window.__printHook) window.__printHook(f.contentWindow);
      else { f.contentWindow.addEventListener('afterprint', done); f.contentWindow.focus(); f.contentWindow.print(); }
    } finally { if (window.__printHook) setTimeout(done, 0); else setTimeout(done, 60000); }
  };
  setTimeout(go, 150);
}

/** Running header and footer for printed sheets, drawn in the page margins (Chrome and Edge; other browsers ignore them). */
export function pageFrame(title = '') {
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const q = (s) => '"' + String(s).replace(/["\\\n]/g, ' ') + '"';
  const base = "font: 8.5pt system-ui, 'Segoe UI', Arial, sans-serif; color: #7a7f8c;";
  return `@top-left { content: "SecretSantaFest"; font: 600 10pt system-ui, 'Segoe UI', Arial, sans-serif; color: #b3261e; }
    @top-center { content: ${q(title)}; font: 600 9.5pt system-ui, 'Segoe UI', Arial, sans-serif; color: #1b2238; }
    @top-right { content: ${q(date)}; ${base} }
    @bottom-left { content: "Page " counter(page) " of " counter(pages); ${base} }
    @bottom-right { content: "Made in India by Akash Bhalshankar"; ${base} }`;
}

/** Print sheets (badges, tent cards, certificates, chits, summaries) from a hidden frame that holds only the sheet. */
export async function printSheetDoc({ html, pageCss, cls = '', title = 'SecretSantaFest', frame = true, label = '' }) {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title></head><body><div id="print-area" class="${esc(cls)}">${html}</div></body></html>`);
  d.close();
  const loads = [];
  for (const n of document.querySelectorAll('link[rel="stylesheet"], style')) {
    const c = n.cloneNode(true);
    if (c.tagName === 'LINK') loads.push(new Promise((r) => { c.onload = c.onerror = r; setTimeout(r, 3000); }));
    d.head.appendChild(c);
  }
  const pageStyle = d.createElement('style');
  pageStyle.textContent = `@page { ${pageCss}; ${frame ? pageFrame(label) : ''} } html, body { background: #fff; margin: 0; }`;
  d.head.appendChild(pageStyle);
  for (const i of d.querySelectorAll('img')) if (!i.complete) loads.push(new Promise((r) => { i.onload = i.onerror = r; }));
  await Promise.all(loads);
  const done = () => f.remove();
  if (window.__printHook) { window.__printHook(f.contentWindow); setTimeout(done, 0); return; }
  f.contentWindow.addEventListener('afterprint', done);
  f.contentWindow.focus();
  f.contentWindow.print();
  setTimeout(done, 60000);
}
