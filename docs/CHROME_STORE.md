# Publish: Cloudflare Pages, then the Chrome Web Store

Do Cloudflare first. The store listing needs your live privacy page address.

## 1. Cloudflare Pages (the website)
1. `npm run build` (reads `.env`; `VITE_BASE_URL` must be your real address).
2. `npx wrangler login` (opens the browser), then `npx wrangler pages deploy dist --project-name secretsantafest`.
3. Cloudflare dashboard > Workers & Pages > secretsantafest > Settings > Variables and Secrets: add secret `RESEND_API_KEY`, and `FEEDBACK_TO` (your Resend account email while you use the test sender). Redeploy after adding.
4. Custom domains > add `santa.akashbhalshankar.com`. Add the CNAME shown if the DNS is not on Cloudflare.
5. Test on the live address: a draw, a reveal link on your phone, `/privacy/`, `/terms/`, the feedback form, the coffee card.
6. Optional: Security > WAF > rate limiting rule for `/api/feedback`.

## 2. Chrome Web Store (the extension)
Files are in `release/`:
- `secretsantafest-extension-0.1.0.zip` (upload this)
- `store-assets/promo-tile-440x280.png` (small promo tile)
- `store-assets/screenshot-1..5-*-1280x800.png` (screenshots, 1 to 5 allowed)

Steps:
1. Register at https://chrome.google.com/webstore/devconsole (one-time USD 5 fee, 2-step verification on).
2. New item > upload the zip.
3. Fill the Store listing with the text below. Category: Productivity. Language: English.
4. Privacy tab: paste the justifications below, tick the data-use declarations (no user data collected or sold), and set the privacy policy URL to `https://secretsantafest.akashavinash364.workers.dev/privacy/`.
5. Distribution: Public (or Unlisted to test first). Submit for review (usually a few days).
6. Every update: raise `version` in `extension/public/manifest.json`, `npm run build:ext`, zip again, upload.

### Short description (max 132 characters)
Quick Secret Santa draws and event reminders. Your list stays on your device.

### Detailed description
SecretSantaFest makes Secret Santa simple for office teams.

- Paste names, press Quick draw, and get a private reveal link for every person. Each link shows only that person's giftee.
- Right-click selected names on any page and choose "Add to Santa draw".
- Send each link by WhatsApp or copy it.
- Optional reminders: a toolbar countdown to the reveal day and notifications for the gift deadline.
- Hide the pairs from yourself if you are the organizer and want to stay surprised.
- Open the full app for more tools: team splitter, raffle, seating planner, badges and certificates.

Private by design: your list is kept in your browser's local storage on your own device. The extension makes no network requests of its own and has no account or login. Free.

### Single purpose
Run Secret Santa draws and event reminders for a team, using a list of names kept on the user's device.

### Permission justifications
- storage: saves the user's name list and event details on their device.
- contextMenus: adds the "Add to Santa draw" right-click item.
- notifications: shows the gift deadline and reveal day reminders the user turns on.
- alarms: runs an hourly check for the toolbar countdown and reminders.
- activeTab: reads the text the user selected on the current tab, only when they press "Read selection from tab".
- scripting: runs that single selection read on the active tab.
- Remote code: none. Host permissions: none.

### Data usage declarations
Collects no personal data. Nothing is sold or shared. The extension does not use or transfer user data for anything unrelated to its single purpose.
