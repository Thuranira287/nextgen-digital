# NextGen Digital Hub — Website

A production-ready, static multi-page website: 22 pages, responsive, dark/light
theme, SEO metadata + JSON-LD schema on every page, WCAG-conscious markup, and
your logo throughout. Deploy it as-is (drag the folder into Netlify, Vercel,
GitHub Pages, or any static host) — no build step required.

## What's fully working out of the box
- All 26 pages of content, navigation, and internal linking (22 marketing pages + certificate verification + 3 portal pages)
- Responsive layout (mobile → desktop), dark/light theme toggle (saved locally)
- SEO: per-page titles/descriptions, canonical URLs, Open Graph + X Card tags,
  robots.txt, sitemap.xml, and JSON-LD (Organization, Course, Event, Article, FAQPage)
- Accessibility basics: skip link, visible focus states, semantic headings,
  alt text, reduced-motion support
- **Contact, Volunteer, Newsletter, and Donate forms are wired to a real backend API** — see "Backend integration" below
- **A working student portal and admin console** (`portal-login.html`, `portal-student.html`, `portal-admin.html`) — registration/login, browsing and enrolling in courses, tracking progress and certificates, and a staff console for course management, progress/certificate administration, donation reconciliation, and contact/volunteer moderation

## Backend integration

This site is built to run against the companion **NextGen Digital Hub API** (NestJS + Prisma + PostgreSQL — delivered separately). Two files control the connection:

- `assets/js/config.js` — sets the API base URL. Defaults to `http://localhost:3000/v1` when the site itself is served from `localhost`/`127.0.0.1`, otherwise falls back to a placeholder production URL you should update once your API has a real domain.
- `assets/js/api.js` — a small client wrapping every API endpoint (auth, courses, enrollments, certificates, donations, contact, volunteers, newsletter, and the admin actions). Access tokens live in memory only, never localStorage; the refresh token is an httpOnly cookie the browser manages automatically.

**To run the full stack locally:**
1. Start the API (see its own README) — `npm run start:dev` or `docker compose up`.
2. Serve this site with a local static server — **don't** open the HTML files via `file://`, since `fetch` with credentials behaves inconsistently for the `null` origin browsers send for local files. From this folder: `npx serve .` or `python3 -m http.server 5500`.
3. Add whatever origin that server uses (e.g. `http://localhost:5500`) to `CORS_ORIGINS` in the API's `.env`.
4. Visit the site, and use the 👤 icon in the header to reach the portal.

## What still needs real engineering — and why it's not faked here
This site now runs a real LMS, student/admin portals, RBAC, and a
provider-agnostic payments architecture, delivered as a companion NestJS API
(see its own README for what's been verified). A few things remain
genuinely outside what a marketing site + API can responsibly fake:

1. **Live money movement**: the donate form and admin reconciliation flow are
   real and functional, but M-Pesa/Stripe/PayPal only actually charge someone
   once you set real credentials in the API's `.env` (`MPESA_*`, `STRIPE_*`).
   Until then, all providers except Stripe fall back to a manual/pending
   donation an admin reconciles by hand — which is honest, not a shortcut.
2. **Contact details**: phone number, email addresses, exact hub address, and
   the Google Maps embed on `contact.html` are placeholders — search-replace
   before publishing.
3. **Social links** in the footer currently point to generic platform
   homepages — swap in your real profile URLs.
4. **Domain**: `SITE_URL` in `_source/build.py` is set to
   `https://nextgendigitalhub.org` (placeholder) — update and regenerate, or
   find-and-replace across the HTML files, once you have a real domain. The
   same placeholder appears in `assets/js/config.js` for the production API URL.
5. **Email delivery** (welcome emails, password reset, donation receipts) —
   the API models what's needed but isn't wired to a mail provider yet.

## Folder structure
```
/                     ← 26 pages: marketing site + certificate verification + portal
assets/css/style.css  ← design system (tokens, components, responsive rules, portal UI)
assets/js/main.js     ← theme toggle, mobile nav, scroll reveal, form routing, FAQ accordion
assets/js/config.js   ← API base URL (edit this to point at your API)
assets/js/api.js      ← API client used by forms and the portal (auth, courses, donations, admin actions)
assets/js/portal-*.js ← controllers for portal-login/student/admin.html
assets/img/           ← your logo + generated favicon/icon sizes
assets/manifest.json  ← PWA manifest
robots.txt, sitemap.xml
_source/              ← Python generator scripts (source of truth for the marketing
                         pages — edit these, not the HTML, then re-run `python3
                         <file>.py` from inside _source, with build.py on the path).
                         portal-*.html and verify.html are hand-written, not generated.
```

## Deploying today
1. Deploy the companion API somewhere with a real domain and HTTPS (see its README).
2. Update `assets/js/config.js` with that domain, and the placeholders listed above.
3. Drag the whole folder (minus `_source/` if you prefer) into Netlify, or run
   `netlify deploy` / push to a GitHub repo connected to Vercel/Pages.
4. Add your site's real domain to `CORS_ORIGINS` in the API's `.env`.
5. Point your domain's DNS at the host, and you're live.

Built by Almark Tech Solutions Ltd.
