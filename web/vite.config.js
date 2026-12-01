import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';

// Settings come from the .env file in the project folder (and from the real environment, which wins).
const ENV = { ...loadEnv('production', resolve(import.meta.dirname, '..'), ''), ...process.env };
const CONTACT = (ENV.VITE_CONTACT_EMAIL || 'akashbhalshankar07@gmail.com').trim();
const contactLine = CONTACT ? `<p>Questions, a privacy request or a complaint? Write to Akash Bhalshankar at <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>` : '';
const BASE = (ENV.VITE_BASE_URL || 'https://secretsantafest.akashavinash364.workers.dev').replace(/\/$/, '');
const seoSlugs = existsSync(resolve(import.meta.dirname, 'seo-pages.json')) ? JSON.parse(readFileSync(resolve(import.meta.dirname, 'seo-pages.json'), 'utf8')) : [];

// Serve /r (the reveal page) from r/index.html in dev and preview, like cleanUrls on Vercel.
const rewriteReveal = () => {
  const mw = (req, _res, next) => {
    if (req.url && /^\/r(\?|#|$)/.test(req.url)) req.url = '/r/index.html';
    next();
  };
  return {
    name: 'rewrite-reveal',
    // Must not return the value of use(): Vite would treat a returned function as a post-hook.
    configureServer(s) { s.middlewares.use(mw); },
    configurePreviewServer(s) { s.middlewares.use(mw); },
  };
};

// Dev only: serve /api/feedback from functions/api/feedback.js so the form works with "npm run dev" (RESEND_API_KEY read from .env).
const devApi = () => ({
  name: 'dev-api',
  configureServer(s) {
    Object.assign(process.env, { ...loadEnv('development', resolve(import.meta.dirname, '..'), ''), ...process.env });
    s.middlewares.use('/api/feedback', async (req, res) => {
      let raw = '';
      for await (const c of req) raw += c;
      const { onRequestPost } = await import('../functions/api/feedback.js');
      const r = req.method === 'POST'
        ? await onRequestPost({ request: new Request('http://localhost/api/feedback', { method: 'POST', body: raw }), env: process.env })
        : new Response('{"error":"Use POST."}', { status: 405 });
      res.statusCode = r.status;
      res.setHeader('content-type', 'application/json');
      res.end(await r.text());
    });
  },
});

// Fills __BASE_URL__ in every page and emits sitemap.xml and robots.txt for the chosen domain.
const seo = () => ({
  name: 'seo',
  transformIndexHtml: (html) => html.split('__BASE_URL__').join(BASE).split('__CONTACT_LINE__').join(contactLine),
  generateBundle() {
    const urls = ['/', '/privacy/', '/terms/', '/licenses/', ...seoSlugs.map((s) => `/${s}/`)];
    this.emitFile({
      type: 'asset',
      fileName: 'sitemap.xml',
      source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${BASE}${u}</loc></url>`).join('\n')}\n</urlset>\n`,
    });
    // Reveal pages are private links: keep them out of search results.
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nDisallow: /r$\nDisallow: /r/\nDisallow: /seasons/\nDisallow: /api/\n\nSitemap: ${BASE}/sitemap.xml\n` });
  },
});

export default defineConfig({
  root: import.meta.dirname,
  envDir: resolve(import.meta.dirname, '..'), // read .env from the project folder, not from web/
  plugins: [rewriteReveal(), devApi(), seo()],
  server: { fs: { allow: [resolve(import.meta.dirname, '..')] } },
  build: {
    outDir: resolve(import.meta.dirname, '../dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        reveal: resolve(import.meta.dirname, 'r/index.html'),
        privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        terms: resolve(import.meta.dirname, 'terms/index.html'),
        licenses: resolve(import.meta.dirname, 'licenses/index.html'),
        seasons: resolve(import.meta.dirname, 'seasons/index.html'),
        ...Object.fromEntries(seoSlugs.map((s) => [s, resolve(import.meta.dirname, s, 'index.html')])),
      },
    },
  },
});
