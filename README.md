# Bao Bao's Cafe

Ordering site for the cafe, built with Next.js (App Router).

- `/` — customer view: name, drink, modifiers, for here / to go
- `/barista` — password-protected: pending orders + fulfill, edit menu & images, custom modifiers, open/close orders

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000 and http://localhost:3000/barista (dev password: `baobao`).
Locally, data is stored in `.data/db.json` (git-ignored).

## Deploy on Vercel
1. Push this repo to GitHub and import it at vercel.com/new.
2. In the project, **Storage → Marketplace → Upstash Redis** → create & connect (adds the env vars automatically).
3. **Settings → Environment Variables**: add `BARISTA_PASSWORD`.
4. Redeploy.

## Branding
Replace `public/logo.svg` with your logo (or change the `src` in `app/page.tsx` to a `.png`).
