# Premavic Schools website

Kindergarten, nursery and primary school website for Premavic Schools — *Nurturing Role Models*.
Built with Next.js (App Router), ready for Vercel and Firebase Realtime Database.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Where things live

| What | Where |
| --- | --- |
| Phone numbers, email, campuses, nav links, motto | `lib/site.js` (edit once, updates everywhere) |
| Header and footer (shared by every page) | `components/Header.js`, `components/Footer.js`, wired in `app/layout.js` |
| Colours, type, spacing | top of `app/globals.css` |
| Pages | `app/page.js`, `app/about`, `app/programmes`, `app/admissions`, `app/contact` |
| Firebase | `lib/firebase.js`, rules in `database.rules.json` |

### Adding a new page

Create `app/<name>/page.js`. It automatically gets the header and footer.
Add it to `nav` in `lib/site.js` if it should appear in the menu.

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel, **Add New → Project**, import `majestyng/premavicschools`. Framework is detected as Next.js; keep defaults.
3. Add the Firebase environment variables (below), then deploy.

## Firebase Realtime Database

The admission and contact forms save to `/applications` and `/enquiries`.
Until Firebase is configured they fall back to opening the parent's email app, so the site works from day one.

1. Create a project at https://console.firebase.google.com, add a **Web app**, and create a **Realtime Database**.
2. Copy `.env.example` to `.env.local` and fill in the values. Add the same keys in Vercel → Settings → Environment Variables.
3. Paste `database.rules.json` into Realtime Database → Rules. These allow the public to submit forms but not read them.
