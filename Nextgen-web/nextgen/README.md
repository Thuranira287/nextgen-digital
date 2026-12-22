# NextGen Digital Hub — Website

The public site and student/admin portals for NextGen Digital Hub, a
Community-Based Organization delivering digital literacy, coding, AI, and
cybersecurity training to youth in Kenya.

Static HTML, CSS, and vanilla JavaScript — no build step, no framework
runtime. Every page renders instantly and is fully indexable by search
engines, including crawlers that don't execute JavaScript.

## Structure

```
/                      27 pages: marketing site, blog, portals, legal
assets/css/style.css   design system
assets/js/api.js       client for the NextGen Digital Hub API
assets/js/config.js    API base URL
assets/js/main.js      navigation, theming, forms, cookie consent
assets/js/portal-*.js  student and admin portal logic
_source/                generator scripts for the marketing pages
```

## Portals

- **`portal-login.html`** — email/password and Google/Microsoft sign-in,
  with a two-factor authentication challenge step when enabled.
- **`portal-student.html`** — enrollments, course catalogue, certificates,
  donation history, and account settings (two-factor setup, data export,
  account deletion).
- **`portal-admin.html`** — analytics, course and enrollment management,
  certificate sign-off, donation reconciliation, blog and newsletter
  management, contact and volunteer moderation, user roles, and site
  settings.

## Blog

Blog content is pre-rendered at build time (`_source/generate_blog_static.py`)
rather than fetched by JavaScript at request time, so every post is fully
crawlable. Run it after publishing new content:

```
python3 _source/generate_blog_static.py --api-url https://api.nextgendigitalhub.org/v1
```

## Development

Serve the site with any static server — don't open the HTML files directly
via `file://`, since browser cookie/credential handling behaves
inconsistently for that origin.

```
npx serve .
```

or

```
python3 -m http.server 5500
```

See **[SETUP.md](./SETUP.md)** for what needs to be configured before this
goes live — the API connection, placeholder content, and deployment steps.

## License

Proprietary — NextGen Digital Hub / Almark Tech Solutions Ltd.
