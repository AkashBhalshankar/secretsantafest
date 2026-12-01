# Deploying SecretSantaFest (free)

Static site, no backend. Build output is `dist/`.

## Option A: Vercel (recommended, free hobby plan)
1. Put the project in a GitHub repo (`git init`, commit, push). Do not commit `.env*` files with secrets (there are none, only public values).
2. vercel.com > Add New Project > import the repo. Vercel reads `vercel.json` (build `npm run build`, output `dist`, clean URLs so `/r#...` works).
3. Project > Settings > Environment Variables: set `VITE_BASE_URL` (see `.env.example`). Optional: `VITE_PLAUSIBLE_DOMAIN`.
4. Project > Settings > Domains: add `santa.akashbhalshankar.com`.
5. At your DNS provider add: `CNAME  santa  cname.vercel-dns.com` (Vercel shows the exact value).
6. Redeploy once after env vars are set.

## Option B: GitHub Pages
Not recommended: GitHub Pages cannot serve `/r` as a clean URL without extra workarounds (links would need to be `/r/#...`). Use Vercel or Cloudflare Pages.

## Option C: Cloudflare Pages (free)
Build command `npm run build`, output `dist`, set the same env vars. Clean URLs work by default.

## Moving to secretsantafest.com / .in later
Links already created embed the old origin, so keep the old domain redirecting to the new one (path and fragment are preserved by browsers on a 301). Then change `VITE_BASE_URL` and redeploy.

## After deploy, verify
- Open `/`, `/privacy/`, and a reveal link from a test draw.
- DevTools > Network: running a draw makes no request containing names, emails or links.
- Templates download: `/secretsantafest-template.xlsx` and `.csv`.
- If analytics is on: only `Draw` events with a `size` bucket appear in Plausible.

## Cloudflare Pages (free)

The app is a static site, so Pages hosts it for free. `web/public/_redirects` and `_headers` are copied into `dist/` by the build.

**Route A: direct upload (no Git needed)**
1. Create a free Cloudflare account.
2. In a terminal: `set VITE_BASE_URL=https://santa.akashbhalshankar.com` (PowerShell: `$env:VITE_BASE_URL="https://santa.akashbhalshankar.com"`), then `npm run build`.
3. `npx wrangler login`, then `npx wrangler pages deploy dist --project-name secretsantafest`.
4. Open the `https://secretsantafest.pages.dev` address it prints and test a full draw and a reveal link.

**Route B: from GitHub**
1. Push the project to a GitHub repository.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Build command `npm run build`, output directory `dist`.
4. Environment variables: `NODE_VERSION=24`, `VITE_BASE_URL=https://santa.akashbhalshankar.com` (add `VITE_FEEDBACK_EMAIL` or the Plausible ones if you use them).

**Custom domain**
Pages project > Custom domains > Set up a domain > `santa.akashbhalshankar.com`. If the domain's DNS is on Cloudflare it is added for you; otherwise add the CNAME record it shows at your registrar. Rebuild with the right `VITE_BASE_URL` so the sitemap and links use the real address.

The `api/` folder is not used (gift ideas run in the browser), so nothing else is needed.

## Feedback form (Resend) and coffee pop-up

- The form posts to `/api/feedback`, a Cloudflare Pages Function in `functions/api/feedback.js`. It is picked up automatically when you deploy with `npx wrangler pages deploy dist` from the project folder, or from Git.
- In Cloudflare: Pages project > Settings > Variables and Secrets. Add the **secret** `RESEND_API_KEY` (never put it in the code or in `VITE_` variables). Optional: `FEEDBACK_TO` (default is the contact email) and `FEEDBACK_FROM` (needs a domain verified in Resend; the default `onboarding@resend.dev` only delivers to the email on your Resend account).
- Add a Cloudflare rate-limiting rule for `/api/feedback` (Security > WAF) to stop spam.
- For `npm run dev`, put `RESEND_API_KEY=...` in a `.env` file (git-ignored).
- The coffee pop-up appears only when `VITE_UPI_ID` (or `VITE_COFFEE_URL`) is set at build time.

## Cloudflare Workers (what the dashboard now offers)
`wrangler.jsonc` and `worker/index.js` serve `dist/` and handle `POST /api/feedback`.
- Build command: `npm run build`. Deploy command: `npx wrangler deploy`.
- Build variables (Settings > Build > Variables and secrets): `NODE_VERSION=22`, `VITE_BASE_URL`, `VITE_UPI_ID`.
- Runtime secrets (Settings > Variables and secrets): `RESEND_API_KEY`, `FEEDBACK_TO`.
- Domain: Settings > Domains & routes > Add > Custom domain.

## Cloudflare Pages (recommended when the domain's DNS stays at your registrar)
Dashboard: Workers & Pages > Create > "Looking to deploy Pages? Get started" > Import an existing Git repository.
- Build command `npm run build`, output directory `dist`, framework preset None.
- Variables: `NODE_VERSION=22`, `VITE_BASE_URL`, `VITE_UPI_ID`. Secrets (Settings > Variables and Secrets): `RESEND_API_KEY`, `FEEDBACK_TO`.
- Custom domain: project > Custom domains > add `santa.yourdomain.com`, then add the CNAME it shows at your registrar.
- `functions/api/feedback.js` becomes the `/api/feedback` endpoint automatically. The Worker config lives in `worker/` so Pages ignores it.
