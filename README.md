# Tiny Call Sheet

A tiny, zero-dependency, no-sign-in call sheet web app for film shoots. Enter the shoot day, scenes, and cast, then view, share, or print a clean, mobile-friendly call sheet sorted in chronological order.

## What it does

- **Shoot day details**: Production/shoot title (optional), date, location, and general call time.
- **Scenes & Cast**: Add scenes (scene number, time, short description) and cast (actor name, character, personal call time).
- **Time-ordered Call Sheet**: View a unified **Timeline** (General Call + Cast Calls + Scenes merged in chronological order) or filter by **Scenes** or **Cast**.
- **No sign-in**: Auto-saves locally in `localStorage`.
- **Shareable links**: Generates a `#s=...` URL encoding the sheet state directly in the hash so anyone on set can open it on their phone in read-only sheet mode, with a one-click **Edit a copy** action.
- **Print / Save PDF**: Clean `@media print` layout that strips editor controls and formats a single-page call sheet.

## Running locally

Because the app uses native ES modules (`<script type="module">`), serve the folder over HTTP (for example with Python or Node):

```bash
python -m http.server 4173 --bind 127.0.0.1
```

Then open `http://127.0.0.1:4173/`.

## Running tests

Requires Node.js 20+:

```bash
npm test
```

## Project structure

- `index.html` — Semantic markup for Edit and Call Sheet views
- `styles.css` — Responsive mobile-first styles and `@media print` rules
- `src/sheet.js` — Pure functions for normalization, time formatting, chronological sorting, timeline merging, and URL hash encoding/decoding
- `src/app.js` — DOM bindings, `localStorage` persistence, and share/print handlers
- `tests/sheet.test.mjs` — Automated unit tests using `node:test`

## Deploying

This is a static site with no build step. You can deploy the repository root directly to **GitHub Pages**, **Netlify**, or **Vercel**.
