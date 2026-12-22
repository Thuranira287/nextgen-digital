#!/usr/bin/env python3
"""Static site generator for NextGen Digital Hub.
Combines shared header/footer with per-page content and writes final,
ready-to-publish HTML files (no build step needed at deploy time)."""
import os, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # site root is one level up from _source/
SITE_URL = "https://nextgendigitalhub.org"  # placeholder — update to real domain before publishing
ORG_NAME = "NextGen Digital Hub"

NAV = [
    ("Home", "index.html", None),
    ("About", "about.html", None),
    ("Programs", "programs.html", [
        ("Digital Literacy", "programs.html#digital-literacy"),
        ("Coding Academy", "programs.html#coding-academy"),
        ("AI Literacy", "programs.html#ai-literacy"),
        ("Cybersecurity Training", "programs.html#cybersecurity"),
    ]),
    ("Events", "events.html", None),
    ("Success Stories", "success-stories.html", None),
    ("Blog", "blog.html", None),
    ("Get Involved", None, [
        ("Volunteer", "volunteer.html"),
        ("Donate", "donate.html"),
        ("Partners", "partners.html"),
        ("Schools", "schools.html"),
        ("Careers", "careers.html"),
    ]),
    ("Contact", "contact.html", None),
]

FOOTER_PROGRAMS = [
    ("Digital Literacy", "programs.html#digital-literacy"),
    ("Coding Academy", "programs.html#coding-academy"),
    ("AI Literacy", "programs.html#ai-literacy"),
    ("Cybersecurity Training", "programs.html#cybersecurity"),
]
FOOTER_ORG = [
    ("About Us", "about.html"),
    ("Success Stories", "success-stories.html"),
    ("Events", "events.html"),
    ("Careers", "careers.html"),
    ("Trainers", "trainers.html"),
]
FOOTER_INVOLVED = [
    ("Donate", "donate.html"),
    ("Volunteer", "volunteer.html"),
    ("Partners", "partners.html"),
    ("Schools", "schools.html"),
    ("FAQ", "faq.html"),
]
FOOTER_RESOURCES = [
    ("Blog", "blog.html"),
    ("Downloads", "downloads.html"),
    ("Resources", "resources.html"),
    ("Gallery", "gallery.html"),
    ("Contact", "contact.html"),
]


def nav_html(current):
    out = []
    for label, href, sub in NAV:
        if sub:
            items = "".join(f'<a href="{h}">{l}</a>' for l, h in sub)
            top_href = href if href else sub[0][1]
            out.append(
                f'<li class="dropdown"><a class="nav-link" href="{top_href}">{label} ▾</a>'
                f'<div class="dropdown-panel">{items}</div></li>'
            )
        else:
            active = " active" if href == current else ""
            out.append(f'<li><a class="nav-link{active}" href="{href}">{label}</a></li>')
    return "\n".join(out)


def mobile_nav_html():
    out = []
    for label, href, sub in NAV:
        if sub:
            top_href = href if href else "#"
            sub_html = "".join(f'<a href="{h}">{l}</a>' for l, h in sub)
            out.append(f'<a href="{top_href}">{label}</a><div class="sub">{sub_html}</div>')
        else:
            out.append(f'<a href="{href}">{label}</a>')
    return "\n".join(out)


def header(current):
    return f"""
<a class="skip-link" href="#main">Skip to main content</a>
<header class="site-header">
  <div class="wrap nav-row">
    <a class="brand" href="index.html" aria-label="{ORG_NAME} — home">
      <img src="assets/img/logo.png" alt="{ORG_NAME} logo" width="40" height="40" />
      <span class="brand-text">{ORG_NAME}<small>Learn · Innovate · Empower</small></span>
    </a>
    <nav aria-label="Primary">
      <ul class="nav-links">
        {nav_html(current)}
      </ul>
    </nav>
    <div class="nav-actions">
      <button class="icon-btn" id="search-toggle" aria-label="Search"><span>🔍</span></button>
      <button class="icon-btn" data-theme-toggle aria-label="Toggle dark mode"><span data-theme-icon>☾</span></button>
      <a class="icon-btn" href="portal-login.html" aria-label="Student & staff portal login">👤</a>
      <a class="btn btn-ghost" href="volunteer.html">Volunteer</a>
      <a class="btn btn-gold" href="donate.html">Donate</a>
      <button class="icon-btn mobile-toggle" data-mobile-toggle aria-label="Open menu" aria-expanded="false">☰</button>
    </div>
  </div>
</header>
<div class="mobile-nav" data-mobile-nav>
  {mobile_nav_html()}
  <a href="portal-login.html">Student &amp; Staff Portal</a>
  <div style="display:flex;gap:10px;margin-top:24px;">
    <a class="btn btn-ghost btn-block" href="volunteer.html">Volunteer</a>
    <a class="btn btn-gold btn-block" href="donate.html">Donate</a>
  </div>
</div>
<div class="search-overlay" id="search-overlay">
  <div class="search-box">
    <input type="text" id="search-input" placeholder="Search courses and articles…" autocomplete="off" />
    <button class="icon-btn" id="search-close" aria-label="Close search">✕</button>
  </div>
  <div id="search-results" class="search-results"></div>
</div>
"""


def footer_col(title, links):
    items = "".join(f'<li><a href="{h}">{l}</a></li>' for l, h in links)
    return f'<div class="footer-col"><h5>{title}</h5><ul>{items}</ul></div>'


def footer():
    return f"""
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <div class="footer-brand">
          <img src="assets/img/logo.png" alt="{ORG_NAME} logo" width="36" height="36" />
          <span>{ORG_NAME}</span>
        </div>
        <p style="color:rgba(255,255,255,.6);font-size:14px;max-width:32ch;">
          Empowering Kenyan youth with digital literacy, coding, AI, and cybersecurity skills for the careers of tomorrow.
        </p>
        <div class="social-row">
          <a href="https://facebook.com" aria-label="Facebook" rel="noopener" target="_blank">f</a>
          <a href="https://x.com" aria-label="X (Twitter)" rel="noopener" target="_blank">𝕏</a>
          <a href="https://instagram.com" aria-label="Instagram" rel="noopener" target="_blank">ig</a>
          <a href="https://linkedin.com" aria-label="LinkedIn" rel="noopener" target="_blank">in</a>
        </div>
      </div>
      {footer_col("Programs", FOOTER_PROGRAMS)}
      {footer_col("Organization", FOOTER_ORG)}
      {footer_col("Get Involved", FOOTER_INVOLVED)}
      <div class="footer-col">
        <h5>Stay Updated</h5>
        <p style="color:rgba(255,255,255,.6);font-size:14px;">Monthly updates on programs, events &amp; impact.</p>
        <form class="newsletter-form" data-handle data-form-type="newsletter">
          <label class="sr-only" for="nl-email" style="position:absolute;left:-9999px;">Email address</label>
          <input id="nl-email" type="email" name="email" placeholder="you@email.com" required />
          <button class="btn btn-gold" type="submit" style="padding:10px 16px;">Join</button>
        </form>
        <div class="form-status" role="status" aria-live="polite"></div>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© <span data-year></span> {ORG_NAME}. All rights reserved. Registered Community-Based Organization, Kenya.</span>
      <div class="legal-links">
        <a href="privacy.html">Privacy Policy</a>
        <a href="terms.html">Terms of Use</a>
        <a href="cookies.html">Cookie Policy</a>
        <a href="accessibility.html">Accessibility</a>
      </div>
    </div>
    <div class="footer-bottom" style="border-top:1px solid rgba(255,255,255,.1);">
      <span class="footer-credit">Managed by {ORG_NAME} · Designed by <a href="https://almarktechsolutions.netlify.app" rel="noopener" target="_blank">Almark Tech Solutions Ltd</a></span>
      <span></span>
    </div>
  </div>
</footer>
"""


def page(slug, title, description, content, current=None, schema=None, extra_head=""):
    current = current or slug
    canonical = f"{SITE_URL}/{slug}"
    schema_tag = ""
    if schema:
        schema_tag = f'<script type="application/ld+json">{json.dumps(schema)}</script>'
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{title}</title>
<meta name="description" content="{description}" />
<link rel="canonical" href="{canonical}" />
<meta name="theme-color" content="#0a1a3c" />
<meta name="robots" content="index, follow, max-image-preview:large" />

<!-- Open Graph -->
<meta property="og:type" content="website" />
<meta property="og:site_name" content="{ORG_NAME}" />
<meta property="og:title" content="{title}" />
<meta property="og:description" content="{description}" />
<meta property="og:url" content="{canonical}" />
<meta property="og:image" content="{SITE_URL}/assets/img/icon-512.png" />
<meta property="og:locale" content="en_KE" />

<!-- X Card -->
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{title}" />
<meta name="twitter:description" content="{description}" />
<meta name="twitter:image" content="{SITE_URL}/assets/img/icon-512.png" />

<link rel="icon" type="image/png" sizes="32x32" href="assets/img/icon-32.png" />
<link rel="apple-touch-icon" href="assets/img/icon-180.png" />
<link rel="manifest" href="assets/manifest.json" />

<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500&display=swap" rel="stylesheet" />
<link rel="stylesheet" href="assets/css/style.css" />
{schema_tag}
{extra_head}
</head>
<body>
{header(current)}
<main id="main">
{content}
</main>
{footer()}
<div class="cookie-banner" id="cookie-banner" role="dialog" aria-label="Cookie preferences">
  <p>We use essential cookies to run this site, and optional analytics cookies to understand how it's used. See our <a href="cookies.html" style="color:var(--navy-600);font-weight:600;">Cookie Policy</a>.</p>
  <div class="row">
    <button class="btn btn-primary btn-xs" id="cookie-accept">Accept all</button>
    <button class="btn btn-ghost btn-xs" id="cookie-essential-only">Essential only</button>
  </div>
</div>
<script src="assets/js/config.js"></script>
<script src="assets/js/api.js"></script>
<script src="assets/js/main.js" defer></script>
</body>
</html>
"""
    with open(os.path.join(ROOT, slug), "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote", slug)


ORG_SCHEMA = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": ORG_NAME,
    "url": SITE_URL,
    "logo": f"{SITE_URL}/assets/img/logo.png",
    "description": "A Community-Based Organization empowering Kenyan youth through digital literacy, coding, AI literacy, and cybersecurity education.",
    "address": {
        "@type": "PostalAddress",
        "addressLocality": "Nairobi",
        "addressCountry": "KE",
    },
    "sameAs": ["https://facebook.com", "https://x.com", "https://instagram.com", "https://linkedin.com"],
}

print("Generator module loaded. Run individual page scripts to build.")
