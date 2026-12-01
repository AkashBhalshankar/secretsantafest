# SecretSantaFest browser extension

Manifest V3 wrapper that reuses `/core` (draw, link, handoff). Works in Chrome, Edge, Brave.

## Build and load
1. `npm run build:ext` (set `VITE_BASE_URL` first if your site is not the default, see `.env.example`).
2. Chrome > `chrome://extensions` > turn on Developer mode > **Load unpacked** > choose the `dist-extension` folder.

## What it does
- **Quick-draw popup:** paste names, set event, budget and dates, press Quick draw. Copy a reveal link or open WhatsApp per person. "Hide pairs from me" hides who got whom on screen.
- **Right-click "Add to Santa draw":** select names on any page, right-click, add. The list is saved locally.
- **Read selection from tab:** pulls the text you selected on the current tab (works on normal web pages).
- **Open full app:** opens the web app with your list loaded. Names travel in the URL fragment (`#list=...`), which browsers never send to a server, and the web app removes it from the address bar on load.
- **Badge countdown and reminders:** days to the reveal date on the toolbar icon, plus notifications: "buy your gift by <weekday>" two days before the gift deadline, deadline day, and the day before and day of the reveal. Each reminder fires once.

## Permissions (and why)
| Permission | Used for |
| --- | --- |
| `storage` | Saving your list and event in `chrome.storage.local` (never synced, never sent) |
| `contextMenus` | The "Add to Santa draw" right-click item |
| `notifications` | Gift and reveal reminders |
| `activeTab` | Reading your selection from the current tab, only when you press the button |
| `scripting` | Running that one selection read (needs `activeTab`) |
| `alarms` | An hourly check for the badge countdown and reminders |

No host permissions, no remote code, no network requests of its own. `scripting` and `alarms` go beyond the four permissions in the original spec, because the selection read and the countdown need them.

## Known limits
- Google Sheets and Excel Online draw their grids on a canvas, so selected cells cannot be read directly. Copy the cells and paste them into the popup instead.
- Browser internal pages (chrome://, the Web Store) block selection reading.
- The extension finds reveal links by your site address, so rebuild after changing `VITE_BASE_URL`.
- Publishing to the Chrome Web Store needs a developer account and store listing, which you would do yourself.
